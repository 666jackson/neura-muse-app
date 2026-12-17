// Cloudflare Worker: serves the built SPA (dist/) and the small /api surface.
//
// Nothing secret lives in the repo. Configure once per environment with:
//   npx wrangler secret put SUPABASE_URL
//   npx wrangler secret put SUPABASE_ANON_KEY
//   npx wrangler secret put R2_PUBLIC_BASE      # e.g. https://pub-xxxx.r2.dev or https://media.example.com
//
// Routes (everything else falls through to the static assets / SPA):
//   GET /api/config.js   runtime Supabase config for the browser, so builds need no env vars
//   PUT /api/r2-upload   admin-only upload straight into R2 via the MEDIA binding

// Buckets that route through R2. The fan-lab "uploads" bucket deliberately stays
// on Supabase — it accepts anonymous uploads, which we don't want to expose on R2.
const ALLOWED_BUCKETS = ['characters', 'models', 'videos'];

// Content types each bucket accepts. Anything else (text/html, image/svg+xml, JS…)
// is refused so the public media domain can never serve active content.
const ALLOWED_TYPES = {
  characters: /^image\/(png|jpe?g|webp|gif|avif)$/,
  models: /^(model\/gltf-binary|model\/gltf\+json|application\/octet-stream)$/,
  videos: /^(video\/(mp4|webm|quicktime)|audio\/(mpeg|mp3|mp4|x-m4a|aac|ogg|wav|x-wav|webm)|image\/(png|jpe?g|webp|gif|avif))$/
};
// Matches what the client builds: <prefix>/<timestamp>-<sanitized name>.
const SAFE_PATH = /^[A-Za-z0-9][A-Za-z0-9._-]*(\/[A-Za-z0-9][A-Za-z0-9._-]*){0,4}$/;
const MAX_UPLOAD_BYTES = 100 * 1024 * 1024; // Workers request-body cap on the free plan

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Cache-Control': 'no-store'
};

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...SECURITY_HEADERS, 'Content-Type': 'application/json; charset=utf-8' }
  });

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/config.js') return config(env);
    if (pathname === '/api/r2-upload') return upload(request, env);
    if (pathname.startsWith('/api/')) return json(404, { error: 'Not found' });
    return env.ASSETS.fetch(request);
  }
};

function config(env) {
  // The anon key is public by design (RLS protects the data); it is served here only
  // so it never has to be committed or baked into a build.
  const cfg = { supabaseUrl: env.SUPABASE_URL || '', supabaseAnonKey: env.SUPABASE_ANON_KEY || '' };
  return new Response(`window.__NM_CONFIG__=${JSON.stringify(cfg)};`, {
    headers: {
      ...SECURITY_HEADERS,
      'Content-Type': 'text/javascript; charset=utf-8',
      'Cache-Control': 'public, max-age=300'
    }
  });
}

// Ask Supabase whether the bearer token belongs to a registered admin.
async function isAdmin(env, token) {
  // Supabase access tokens are JWTs; reject junk before spending two subrequests.
  if (token.length > 4096 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) {
    return { status: 401, error: 'Not authenticated' };
  }
  const headers = { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` };
  const user = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers });
  if (!user.ok) return { status: 401, error: 'Session expired — sign out and sign back in.' };
  // is_admin() reads auth.uid() from the forwarded JWT, so this respects RLS.
  const rpc = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/is_admin`, {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}'
  });
  if (!rpc.ok || (await rpc.json()) !== true) {
    return { status: 403, error: 'row-level security: account is not a registered admin' };
  }
  return null;
}

async function upload(request, env) {
  if (request.method !== 'PUT') return json(405, { error: 'Method not allowed' });
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY || !env.R2_PUBLIC_BASE) {
    return json(500, { error: 'Server is not configured' });
  }
  // Same-origin only: the admin UI calls this from the site itself.
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return json(403, { error: 'Forbidden' });
  try {
    const token = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
    if (!token) return json(401, { error: 'Not authenticated' });
    const denied = await isAdmin(env, token);
    if (denied) return json(denied.status, { error: denied.error });

    const params = new URL(request.url).searchParams;
    const bucket = params.get('bucket');
    const path = params.get('path');
    if (!ALLOWED_BUCKETS.includes(bucket) || !path || path.length > 255 ||
        path.includes('..') || !SAFE_PATH.test(path)) {
      return json(400, { error: 'Bad request: invalid bucket or path' });
    }

    const contentType = (request.headers.get('Content-Type') || 'application/octet-stream')
      .split(';')[0].trim().toLowerCase();
    if (!ALLOWED_TYPES[bucket].test(contentType)) {
      return json(415, { error: `Unsupported file type for ${bucket}: ${contentType}` });
    }
    const length = Number(request.headers.get('Content-Length') || 0);
    if (length > MAX_UPLOAD_BYTES) return json(413, { error: 'File too large (max 100MB)' });
    if (!request.body) return json(400, { error: 'Empty upload' });

    const key = `${bucket}/${path}`;
    await env.MEDIA.put(key, request.body, {
      httpMetadata: {
        contentType,
        cacheControl: 'public, max-age=31536000, immutable'
      }
    });
    return json(200, { publicUrl: `${env.R2_PUBLIC_BASE.replace(/\/$/, '')}/${key}` });
  } catch (err) {
    // Log details server-side (Workers observability); keep the client message generic.
    console.error('r2-upload failed', err);
    return json(500, { error: 'Upload failed' });
  }
}
