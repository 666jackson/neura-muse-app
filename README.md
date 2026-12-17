# Neura Muse — Cybernetic Character Archive

Cinematic cyber-character archive: public site + admin CMS.
React + Tailwind + Framer Motion + Supabase (Postgres / Auth / Storage), PWA-ready, deployed on Cloudflare Workers + R2.

## Setup

1. **Supabase**
   - Create a project at supabase.com
   - Run `supabase/schema.sql` in the SQL editor (tables, RLS, storage buckets)
   - Authentication → Users → create your admin account
   - SQL: `insert into public.admins (user_id) values ('<your-user-uuid>');`

2. **Env**
   ```
   cp .env.example .env
   # fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (Project Settings → API)
   ```

3. **Run**
   ```
   npm install
   npm run dev
   ```

4. **Deploy (Cloudflare Workers)** — needs Node.js ≥ 22.12 for wrangler
   ```
   npx wrangler secret put SUPABASE_URL
   npx wrangler secret put SUPABASE_ANON_KEY
   npx wrangler secret put R2_PUBLIC_BASE
   npm run deploy
   ```
   No key is committed or baked into the build: the Worker serves it at `/api/config.js`.

## Security
- **Existing projects:** run `supabase/security-hardening.sql` once in the SQL editor
  (pins `search_path` on SECURITY DEFINER functions, stops anonymous `user_id` spoofing on
  `uploads`, removes public bucket listing, limits fan uploads to images ≤ 10 MB).
- Only the Supabase **anon** key ever reaches the browser. The **service_role** key and R2
  credentials are only for `scripts/` and live in the git-ignored `scripts/.env.migrate`.
- `/api/r2-upload` requires an admin JWT, same-origin requests, a safe path and an
  allow-listed media content type (no HTML / SVG / JS).
- `public/_headers` sets CSP, HSTS, X-Frame-Options and friends on every static asset.
- Recommended in the Supabase dashboard: Authentication → disable *Allow new users to sign up*
  (admins are created manually), and enable leaked-password protection.

## Routes
- `/` — public archive (reads only `is_public = true` characters)
- `/admin/login` — Supabase Auth sign-in
- `/admin/dashboard` — character CRUD, cover upload, .glb/.gltf model upload, video import, publish toggle

## Motion reels (video)
Each character has a `video_url`. In the admin **Motion Reel** panel, use **導入影片
(Import video)** to upload a clip into the `videos` bucket. Reels play full-bleed as the
home hero background, in the archive detail panel, and on card hover.

## Notes
- 3D Showroom renders `model_url` (.glb/.gltf) via <model-viewer>; falls back to a CSS hologram when absent.
- Upload Lab stores fan images in the `uploads` bucket and logs the mock analysis to the `uploads` table.
- PWA via vite-plugin-pwa — add real icons at `public/icons/icon-192.png` and `icon-512.png`.
- Run the migration block at the bottom of `supabase/schema.sql` on existing projects to add the video columns + bucket.
