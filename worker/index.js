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

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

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
    headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' }
  });
}

// Ask Supabase whether the bearer token belongs to a registered admin.
async function isAdmin(env, token) {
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
  try {
    const token = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
    if (!token) return json(401, { error: 'Not authenticated' });
    const denied = await isAdmin(env, token);
    if (denied) return json(denied.status, { error: denied.error });

    const params = new URL(request.url).searchParams;
    const bucket = params.get('bucket');
    const path = params.get('path');
    if (!ALLOWED_BUCKETS.includes(bucket) || !path || path.includes('..')) {
      return json(400, { error: 'Bad request: invalid bucket or path' });
    }

    const key = `${bucket}/${path}`;
    await env.MEDIA.put(key, request.body, {
      httpMetadata: {
        contentType: request.headers.get('Content-Type') || 'application/octet-stream',
        cacheControl: 'public, max-age=31536000, immutable'
      }
    });
    return json(200, { publicUrl: `${env.R2_PUBLIC_BASE.replace(/\/$/, '')}/${key}` });
  } catch (err) {
    return json(500, { error: err?.message || 'upload failed' });
  }
}
