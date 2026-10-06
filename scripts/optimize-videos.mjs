// Re-encode every video referenced in the DB for fast web playback, then point the
// DB rows at the optimized copies. Run locally with Node 18+ and ffmpeg on PATH.
//
//   node scripts/optimize-videos.mjs --dry-run   # encode + report sizes, change nothing
//   node scripts/optimize-videos.mjs             # encode, upload to R2, rewrite DB URLs
//
// Why: many uploads (.mov, AI-generator exports) keep the "moov" index at the END of
// the file, so the browser can't start playback until it has fetched the tail. This
// produces H.264/AAC MP4 with +faststart, caps resolution at 1080x1920, generates a
// poster frame, and uploads with a long immutable Cache-Control. Originals are left
// in R2 untouched, so a row can be reverted by restoring its old URL.
//
// Already-optimized rows (URL under videos/optimized/) are skipped, so re-run it any
// time after uploading new clips. Config: scripts/.env.migrate (same as migrate-to-r2).
// Set FFMPEG=/path/to/ffmpeg if ffmpeg is not on PATH.

import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import WebSocket from 'ws';

globalThis.WebSocket ||= WebSocket;

const __dirname = dirname(fileURLToPath(import.meta.url));

function loadEnv() {
  const p = join(__dirname, '.env.migrate');
  if (!existsSync(p)) return;
  for (const line of readFileSync(p, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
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
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const DRY = process.argv.includes('--dry-run');

for (const [k, v] of Object.entries({
  SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, R2_ACCOUNT_ID,
  R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_BASE
})) {
  if (!v) { console.error(`Missing env: ${k}`); process.exit(1); }
}

const PUBLIC_BASE = R2_PUBLIC_BASE.replace(/\/$/, '');
const CACHE = 'public, max-age=31536000, immutable';

// table -> whether it has a poster_url column to fill in
const TABLES = [
  { table: 'intro_videos', poster: true },
  { table: 'videos', poster: true },
  { table: 'characters', poster: false } // cover_image_url already serves as the poster
];

const supa = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const s3 = new S3Client({
  region: 'auto',
  endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY }
});

const mb = (n) => (n / 1e6).toFixed(1) + 'MB';

function ffmpeg(args) {
  execFileSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
}

async function put(key, file, contentType) {
  await s3.send(new PutObjectCommand({
    Bucket: R2_BUCKET, Key: key, Body: readFileSync(file),
    ContentType: contentType, CacheControl: CACHE
  }));
  return `${PUBLIC_BASE}/${key}`;
}

async function optimize(url, work) {
  const res = await fetch(encodeURI(decodeURI(url)));
  if (!res.ok) throw new Error(`download ${res.status}`);
  const src = join(work, 'src');
  writeFileSync(src, Buffer.from(await res.arrayBuffer()));

  const out = join(work, 'out.mp4');
  ffmpeg([
    '-i', src,
    '-map', '0:v:0', '-map', '0:a:0?',
    // fit inside 1080x1920 (either orientation), never upscale, keep even dimensions
    '-vf', "scale='if(gt(iw,ih),min(1920,iw),min(1080,iw))':'if(gt(iw,ih),min(1080,ih),min(1920,ih))':force_original_aspect_ratio=decrease:force_divisible_by=2",
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k',
    '-movflags', '+faststart',
    out
  ]);

  const poster = join(work, 'poster.jpg');
  ffmpeg(['-ss', '0.1', '-i', out, '-frames:v', '1', '-vf', "scale='min(720,iw)':-2", '-q:v', '4', poster]);

  return { before: statSync(src).size, after: statSync(out).size, out, poster };
}

let saved = 0;
for (const { table, poster } of TABLES) {
  const cols = poster ? 'id, video_url, poster_url' : 'id, video_url';
  const { data: rows, error } = await supa.from(table).select(cols).not('video_url', 'is', null);
  if (error) { console.warn(`[${table}] skipped: ${error.message}`); continue; }

  for (const row of rows) {
    const url = row.video_url;
    if (!url || !url.startsWith(PUBLIC_BASE + '/') || url.includes('/videos/optimized/')) continue;

    const name = decodeURIComponent(url.split('/').pop()).replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]/g, '_');
    const work = mkdtempSync(join(tmpdir(), 'nm-opt-'));
    try {
      const r = await optimize(url, work);
      saved += r.before - r.after;
      console.log(`[${table}] ${mb(r.before)} -> ${mb(r.after)}  ${name}`);
      if (DRY) continue;

      const key = `videos/optimized/${Date.now()}-${name}`;
      const patch = { video_url: await put(key + '.mp4', r.out, 'video/mp4') };
      if (poster && !row.poster_url) patch.poster_url = await put(key + '.jpg', r.poster, 'image/jpeg');

      const { error: upErr } = await supa.from(table).update(patch).eq('id', row.id);
      if (upErr) throw upErr;
      console.log(`    old: ${url}\n    new: ${patch.video_url}`);
    } catch (e) {
      console.error(`[${table}] FAILED ${url}: ${e.message || e}`);
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  }
}
console.log(`\n${DRY ? '(dry run) ' : ''}total size reduction: ${mb(saved)}`);
