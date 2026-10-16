import { createClient } from '@supabase/supabase-js';

// Production config is served at runtime by the Worker (/api/config.js, loaded in
// index.html), so no key is ever baked into a build. Local `vite` dev falls back to .env.
const runtime = (typeof window !== 'undefined' && window.__NM_CONFIG__) || {};
const url = runtime.supabaseUrl || import.meta.env.VITE_SUPABASE_URL;
const anonKey = runtime.supabaseAnonKey || import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  console.warn('Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY');
}

export const supabase = createClient(url, anonKey);

// ---- characters ----
export async function fetchPublicCharacters() {
  const { data, error } = await supabase
    .from('characters')
    .select('*')
    .eq('is_public', true)
    .order('order_index', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data;
}

export async function fetchAllCharacters() {
  const { data, error } = await supabase
    .from('characters')
    .select('*')
    .order('order_index', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data;
}

export async function upsertCharacter(character) {
  const { data, error } = await supabase
    .from('characters')
    .upsert({ ...character, updated_at: new Date().toISOString() })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteCharacter(id) {
  const { error } = await supabase.from('characters').delete().eq('id', id);
  if (error) throw error;
}

// ---- storage ----

// Turn an opaque Supabase error into an actionable message. Uploads can fail for
// a few recurring reasons that otherwise surface as a blank or cryptic string.
export function explainError(error, context = 'upload') {
  const msg = (error && (error.message || error.error || String(error))) || 'Unknown error';
  const status = error && (error.statusCode || error.status);
  const low = msg.toLowerCase();
  if (low.includes('row-level security') || low.includes('violates') || low.includes('policy') || status === 403 || status === '403') {
    return 'Permission denied — your logged-in account is not registered as an admin, so ' + context + ' is blocked by row-level security. Add your user to the public.admins table in Supabase.';
  }
  if (low.includes('exceeded') || low.includes('maximum allowed size') || low.includes('too large') || low.includes('payload') || status === 413 || status === '413') {
    return 'File too large — it exceeds the storage bucket size limit. Raise file_size_limit on the "videos" bucket in Supabase (Storage → bucket settings).';
  }
  if (low.includes('bucket not found') || low.includes('not found') || status === 404 || status === '404') {
    return 'Storage bucket "videos" was not found — run supabase/schema.sql against your project to create it.';
  }
  if (low.includes('jwt') || low.includes('not authenticated') || low.includes('unauthorized') || status === 401 || status === '401') {
    return 'Session expired — sign out and sign back in, then retry.';
  }
  return msg;
}

// Heavy assets (character art, models, videos) live in Cloudflare R2 to keep off
// Supabase's storage/egress quota. The fan-lab "uploads" bucket stays on Supabase
// because it accepts anonymous uploads we don't want to expose on R2.
const R2_BUCKETS = new Set(['characters', 'models', 'videos']);

// Upload to R2 through the Worker (/api/r2-upload), which checks the caller is an
// admin and writes via its R2 binding — no R2 credentials anywhere. Worker request
// bodies are capped at 100MB on the free plan; run `npm run optimize:videos` to shrink
// big clips afterwards.
async function uploadToR2(bucket, file, prefix = '') {
  const path = prefix + Date.now() + '-' + file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const contentType = file.type || 'application/octet-stream';

  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  if (!token) throw new Error('Session expired — sign out and sign back in, then retry.');

  const qs = new URLSearchParams({ bucket, path });
  const res = await fetch('/api/r2-upload?' + qs, {
    method: 'PUT',
    headers: { 'Content-Type': contentType, Authorization: `Bearer ${token}` },
    body: file
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(explainError({ message: body.error || `R2 upload failed (${res.status})`, status: res.status }, 'upload'));
  return body.publicUrl;
}

// Legacy Supabase Storage upload — still used for the anonymous fan-lab bucket.
async function uploadToSupabase(bucket, file, prefix = '') {
  const path = prefix + Date.now() + '-' + file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    upsert: false,
    cacheControl: '31536000',
    contentType: file.type || undefined
  });
  if (error) throw new Error(explainError(error, 'upload'));
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

// Signature unchanged, so every call site keeps working — routing is by bucket.
export async function uploadAsset(bucket, file, prefix = '') {
  if (R2_BUCKETS.has(bucket)) return uploadToR2(bucket, file, prefix);
  return uploadToSupabase(bucket, file, prefix);
}

// ---- video (import) ----

// Import an existing video file into the "videos" bucket.
export async function uploadVideo(file, prefix = 'imports/') {
  return uploadAsset('videos', file, prefix);
}

// ---- videos (standalone library) ----
export async function fetchPublicVideos() {
  const { data, error } = await supabase
    .from('videos')
    .select('*')
    .eq('is_public', true)
    .order('order_index', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data;
}

export async function fetchAllVideos() {
  const { data, error } = await supabase
    .from('videos')
    .select('*')
    .order('order_index', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data;
}

export async function upsertVideo(video) {
  const { data, error } = await supabase
    .from('videos')
    .upsert({ ...video, updated_at: new Date().toISOString() })
    .select()
    .single();
  if (error) throw new Error(explainError(error, 'saving the video'));
  return data;
}

export async function deleteVideo(id) {
  const { error } = await supabase.from('videos').delete().eq('id', id);
  if (error) throw error;
}

// ---- intro animations (two cinematic clips played before the hero rotation) ----

// Stored in the "videos" bucket under an intro/ prefix; own table so the reel
// library above stays untouched. Tolerant: returns [] if the table isn't provisioned.
export async function uploadIntroVideo(file, prefix = 'intro/') {
  return uploadAsset('videos', file, prefix);
}

export async function fetchIntroVideos() {
  const { data, error } = await supabase
    .from('intro_videos')
    .select('*')
    .eq('is_public', true)
    .order('order_index', { ascending: true })
    .order('created_at', { ascending: true })
    .limit(10);
  if (error) throw error;
  return data || [];
}

export async function fetchAllIntroVideos() {
  const { data, error } = await supabase
    .from('intro_videos')
    .select('*')
    .order('order_index', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function upsertIntroVideo(row) {
  const { data, error } = await supabase
    .from('intro_videos')
    .upsert({ ...row, updated_at: new Date().toISOString() })
    .select()
    .single();
  if (error) throw new Error(explainError(error, 'saving the intro clip'));
  return data;
}

export async function deleteIntroVideo(id) {
  const { error } = await supabase.from('intro_videos').delete().eq('id', id);
  if (error) throw error;
}

// ---- soundtracks (background music) ----

// Audio files live in the "videos" bucket under an audio/ prefix (no extra bucket to provision).
export async function uploadAudio(file, prefix = 'audio/') {
  return uploadAsset('videos', file, prefix);
}

// The homepage plays the first published soundtrack (lowest order_index).
export async function fetchPublicSoundtrack() {
  const { data, error } = await supabase
    .from('soundtracks')
    .select('*')
    .eq('is_public', true)
    .order('order_index', { ascending: true })
    .order('created_at', { ascending: true })
    .limit(1);
  if (error) throw error;
  return data && data[0] ? data[0] : null;
}

export async function fetchAllSoundtracks() {
  const { data, error } = await supabase
    .from('soundtracks')
    .select('*')
    .order('order_index', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data;
}

export async function upsertSoundtrack(track) {
  const { data, error } = await supabase
    .from('soundtracks')
    .upsert({ ...track, updated_at: new Date().toISOString() })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteSoundtrack(id) {
  const { error } = await supabase.from('soundtracks').delete().eq('id', id);
  if (error) throw error;
}

// ---- uploads (fan lab) ----
export async function recordUpload(imageUrl, analysisResult) {
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from('uploads').insert({
    user_id: user ? user.id : null,
    image_url: imageUrl,
    analysis_result: analysisResult
  });
  if (error) throw error;
}

// ---- auth ----
export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signOut() {
  await supabase.auth.signOut();
}

export function onAuthChange(cb) {
  return supabase.auth.onAuthStateChange((_event, session) => cb(session));
}