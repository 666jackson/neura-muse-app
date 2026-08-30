// Vercel serverless function: hand the browser a short-lived presigned PUT URL
// for Cloudflare R2. R2 credentials never leave the server. Direct browser->R2
// uploads sidestep Vercel's 4.5MB request-body limit (videos are far bigger).
//
// Required environment variables (set in the Vercel dashboard, NOT committed):
//   R2_ACCOUNT_ID          Cloudflare account id
//   R2_ACCESS_KEY_ID       R2 API token access key
//   R2_SECRET_ACCESS_KEY   R2 API token secret
//   R2_BUCKET              bucket name (a single bucket holds every prefix)
//   R2_PUBLIC_BASE         public base URL, e.g. https://pub-xxxx.r2.dev  (no trailing slash needed)
//   SUPABASE_URL           same value as VITE_SUPABASE_URL
//   SUPABASE_ANON_KEY      same value as VITE_SUPABASE_ANON_KEY

import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createClient } from '@supabase/supabase-js';

// Buckets that route through R2. The fan-lab "uploads" bucket deliberately stays
// on Supabase — it accepts anonymous uploads, which we don't want to expose on R2.
const ALLOWED_BUCKETS = ['characters', 'models', 'videos'];

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // ---- verify the caller is a signed-in admin ----
    const authHeader = req.headers.authorization || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) return res.status(401).json({ error: 'Not authenticated' });

    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false }
    });

    const { data: userData, error: userErr } = await supabase.auth.getUser(token);
    if (userErr || !userData?.user) {
      return res.status(401).json({ error: 'Session expired — sign out and sign back in.' });
    }

    // is_admin() reads auth.uid() from the forwarded JWT, so this respects RLS.
    const { data: isAdmin, error: adminErr } = await supabase.rpc('is_admin');
    if (adminErr || !isAdmin) {
      return res.status(403).json({ error: 'row-level security: account is not a registered admin' });
    }

    // ---- build the presigned upload URL ----
    const { bucket, path, contentType } = req.body || {};
    if (!ALLOWED_BUCKETS.includes(bucket) || !path || typeof path !== 'string') {
      return res.status(400).json({ error: 'Bad request: invalid bucket or path' });
    }

    const key = `${bucket}/${path}`;
    const s3 = new S3Client({
      region: 'auto',
      endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY
      }
    });

    const command = new PutObjectCommand({
      Bucket: process.env.R2_BUCKET,
      Key: key,
      ContentType: contentType || 'application/octet-stream'
    });

    const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 600 });
    const publicUrl = `${process.env.R2_PUBLIC_BASE.replace(/\/$/, '')}/${key}`;

    return res.status(200).json({ uploadUrl, publicUrl });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'presign failed' });
  }
}
