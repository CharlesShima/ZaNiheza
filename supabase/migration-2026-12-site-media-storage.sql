-- Site media: About page photos and press logos in Supabase Storage.
-- Run in the Supabase dashboard (SQL editor). Then upload the six files
-- below into the site-media bucket at the listed paths. Until the files
-- are uploaded, do NOT push the code that references them, or the About
-- page images will break.
--
-- Files to upload (same filenames as in the repo under public/media/):
--   about/roche-host.jpg                  <- roche-host.jpg
--   about/global-african-diaspora.jpg     <- global-african-diaspora.jpg
--   press/press-travel-noire.png          <- press-travel-noire.png
--   press/press-phocuswire.png            <- press-phocuswire.png
--   press/press-vancouver-tech-journal.png <- press-vancouver-tech-journal.png
--   press/press-radio-canada.png          <- press-radio-canada.png
-- Public URLs are then:
--   https://<project>.supabase.co/storage/v1/object/public/site-media/<path>
-- The site builds these URLs at runtime from its configured Supabase
-- project (see siteMediaUrl in src/lib/supabase.js), so no project URL
-- is hardcoded in the code.

insert into storage.buckets (id, name, public) values ('site-media', 'site-media', true)
  on conflict (id) do nothing;

-- Public read, same as the media bucket. Staff upload and update,
-- admin-only delete, same as the media bucket.
drop policy if exists "site-media public read" on storage.objects;
create policy "site-media public read" on storage.objects for select using (bucket_id = 'site-media');

drop policy if exists "site-media staff upload" on storage.objects;
create policy "site-media staff upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'site-media' and has_role(array['advisor','admin']));

drop policy if exists "site-media staff update" on storage.objects;
create policy "site-media staff update" on storage.objects for update to authenticated
  using (bucket_id = 'site-media' and has_role(array['advisor','admin']));

drop policy if exists "site-media admin delete" on storage.objects;
create policy "site-media admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'site-media' and has_role(array['admin']));

-- Verify: one row, bucket site-media, public.
select id, name, public from storage.buckets where id = 'site-media';
