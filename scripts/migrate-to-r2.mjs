// One-time migration: copy existing Supabase Storage files into Cloudflare R2 and
// rewrite the URLs stored in the database. Run locally with Node 18+.
//
//   node scripts/migrate-to-r2.mjs            # copy files + rewrite DB URLs (safe, idempotent)
//   node scripts/migrate-to-r2.mjs --purge    # ALSO delete the copied files from Supabase Storage
//
// Config is read from scripts/.env.migrate (see .env.migrate.example). This uses
// the Supabase SERVICE ROLE key, which bypasses RLS — keep that file out of git.

import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import WebSocket from 'ws';

// supabase-js instantiates a realtime client on createClient() and needs a global
// WebSocket. Node < 22 has none; provide one (we never actually use realtime here).
globalThis.WebSocket ||= WebSocket;

const __dirname = dirname(fileURLToPath(import.meta.url));

// ---- tiny .env loader (no dependency) ----
function loadEnv() {
  const p = join(__dirname, '.env.migrate');
  if (!existsSync(p)) return;
  for (const line of readFileSync(p, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
loadEnv();

const {
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  R2_ACCOUNT_ID,
  R2_ACCESS_KEY_ID,
  R2_SECRET_ACCESS_KEY,
  R2_BUCKET,
  R2_PUBLIC_BASE
} = process.env;

for (const [k, v] of Object.entries({
  SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, R2_ACCOUNT_ID,
  R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_BASE
})) {
  if (!v) { console.error(`Missing env: ${k}`); process.exit(1); }
}

const PURGE = process.argv.includes('--purge');
const BUCKETS = ['characters', 'models', 'videos'];
const PUBLIC_BASE = R2_PUBLIC_BASE.replace(/\/$/, '');
const SB_PUBLIC_PREFIX = `${SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/public`;

const supa = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});
const s3 = new S3Client({
  region: 'auto',
  endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY }
});

// ---- recursively list every object in a Supabase bucket ----
async function listAll(bucket, prefix = '') {
  const out = [];
  const limit = 100;
  let offset = 0;
  for (;;) {
    const { data, error } = await supa.storage.from(bucket).list(prefix, {
      limit, offset, sortBy: { column: 'name', order: 'asc' }
    });
    if (error) throw error;
    if (!data || data.length === 0) break;
    for (const item of data) {
      const full = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id === null) out.push(...await listAll(bucket, full)); // folder
      else out.push({ path: full, contentType: item.metadata?.mimetype });
    }
    if (data.length < limit) break;
    offset += limit;
  }
  return out;
}

// ---- copy files ----
async function copyFiles() {
  const copied = [];
  for (const bucket of BUCKETS) {
    let objects;
    try {
      objects = await listAll(bucket);
    } catch (e) {
      console.log(`  (skipping bucket "${bucket}": ${e.message})`);
      continue;
    }
    console.log(`\nBucket "${bucket}": ${objects.length} file(s)`);
    for (const { path, contentType } of objects) {
      const { data, error } = await supa.storage.from(bucket).download(path);
      if (error) { console.log(`  ✗ download ${path}: ${error.message}`); continue; }
      const body = Buffer.from(await data.arrayBuffer());
      const key = `${bucket}/${path}`;
      await s3.send(new PutObjectCommand({
        Bucket: R2_BUCKET,
        Key: key,
        Body: body,
        ContentType: contentType || data.type || 'application/octet-stream'
      }));
      copied.push({ bucket, path });
      console.log(`  ✓ ${key} (${(body.length / 1024).toFixed(0)} KB)`);
    }
  }
  return copied;
}

// ---- rewrite one URL string (or leave it untouched) ----
function rewriteUrl(value) {
  if (typeof value !== 'string') return value;
  let out = value;
  for (const bucket of BUCKETS) {
    out = out.replaceAll(`${SB_PUBLIC_PREFIX}/${bucket}/`, `${PUBLIC_BASE}/${bucket}/`);
  }
  return out;
}

// ---- rewrite DB URL columns ----
const TABLES = [
  { table: 'characters', cols: ['cover_image_url', 'model_url', 'video_url'], jsonCols: ['gallery_images'] },
  { table: 'weapons', cols: ['preview_image_url'] },
  { table: 'storyboards', cols: ['image_url'] },
  { table: 'videos', cols: ['video_url', 'poster_url'] },
  { table: 'soundtracks', cols: ['audio_url'] },
  { table: 'intro_videos', cols: ['video_url', 'poster_url'] }
];

async function rewriteDb() {
  for (const { table, cols = [], jsonCols = [] } of TABLES) {
    const { data, error } = await supa.from(table).select('*');
    if (error) { console.log(`  (skipping table "${table}": ${error.message})`); continue; }
    let changed = 0;
    for (const row of data) {
      const patch = {};
      for (const c of cols) {
        const next = rewriteUrl(row[c]);
        if (next !== row[c]) patch[c] = next;
      }
      for (const c of jsonCols) {
        if (Array.isArray(row[c])) {
          const next = row[c].map(rewriteUrl);
          if (JSON.stringify(next) !== JSON.stringify(row[c])) patch[c] = next;
        }
      }
      if (Object.keys(patch).length) {
        const { error: upErr } = await supa.from(table).update(patch).eq('id', row.id);
        if (upErr) console.log(`  ✗ ${table}/${row.id}: ${upErr.message}`);
        else changed++;
      }
    }
    console.log(`  ${table}: ${changed} row(s) rewritten`);
  }
}

// ---- optionally delete originals from Supabase Storage ----
async function purge(copied) {
  const byBucket = {};
  for (const { bucket, path } of copied) (byBucket[bucket] ||= []).push(path);
  for (const [bucket, paths] of Object.entries(byBucket)) {
    const { error } = await supa.storage.from(bucket).remove(paths);
    if (error) console.log(`  ✗ purge ${bucket}: ${error.message}`);
    else console.log(`  ✓ removed ${paths.length} file(s) from Supabase bucket "${bucket}"`);
  }
}

// ---- run ----
console.log('== Copy files to R2 ==');
const copied = await copyFiles();
console.log('\n== Rewrite database URLs ==');
await rewriteDb();
if (PURGE) {
  console.log('\n== Purge originals from Supabase ==');
  await purge(copied);
} else {
  console.log('\nDone. Verify the site works, then re-run with --purge to free Supabase storage.');
}
