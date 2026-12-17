-- Neura Muse · security hardening (safe to re-run)
-- Run once in the Supabase SQL editor on an EXISTING project. supabase/schema.sql
-- already contains these changes for fresh installs.

-- 1. SECURITY DEFINER functions must pin search_path, otherwise a caller who can
--    create objects in a schema on the path could shadow public.admins.
create or replace function public.is_admin()
returns boolean language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql
set search_path = ''
as $$
begin new.updated_at = now(); return new; end; $$;

-- 2. Fan uploads: anonymous inserts were `with check (true)`, so anyone could write
--    rows impersonating another user_id or stuff arbitrary payloads.
drop policy if exists "insert uploads" on public.uploads;
create policy "insert uploads" on public.uploads
  for insert with check (
    (user_id is null or user_id = auth.uid())
    and char_length(image_url) <= 2048
    and image_url like 'https://%'
    and (analysis_result is null or pg_column_size(analysis_result) <= 16384)
  );

-- 3. Storage: a SELECT policy on storage.objects lets anyone LIST every file in the
--    bucket (including all fan uploads). Public buckets serve files by URL without
--    one, so drop it.
drop policy if exists "public read character assets" on storage.objects;

-- 4. Anonymous fan uploads: images only, 10 MB cap, flat sane file names.
update storage.buckets
  set file_size_limit = 10485760,
      allowed_mime_types = array['image/png','image/jpeg','image/webp','image/gif','image/avif']
  where id = 'uploads';

drop policy if exists "anyone can add fan uploads" on storage.objects;
create policy "anyone can add fan uploads" on storage.objects
  for insert with check (
    bucket_id = 'uploads'
    and char_length(name) <= 200
    and name ~ '^[A-Za-z0-9][A-Za-z0-9._-]*$'
  );

-- 5. Legacy media buckets (now served from R2) — keep them image/video/audio only.
update storage.buckets
  set allowed_mime_types = array['image/png','image/jpeg','image/webp','image/gif','image/avif',
                                 'video/mp4','video/webm','video/quicktime',
                                 'audio/mpeg','audio/mp4','audio/aac','audio/ogg','audio/wav',
                                 'model/gltf-binary','model/gltf+json','application/octet-stream']
  where id in ('characters','models','videos');

-- 6. The admins table must never be writable from the API (only via SQL / service role).
revoke insert, update, delete on public.admins from anon, authenticated;
