-- ZaNiheza: choose which hosts appear in the slider on the Become a host page (zaniheza.com/hosts),
-- and the new About us intro line.
-- Run ONCE in Supabase > SQL Editor, after migration-2026-12-host-id.sql. Safe to run again.
-- Later, tick or untick "Featured on Become a host" in Admin > Hosts (3 at most look best).

alter table hosts add column if not exists is_featured boolean not null default false;

-- Start with Rukundo, Parfait and Kayijuka
update hosts set is_featured = true
  where status = 'approved' and (name ilike '%rukundo%' or name ilike '%parfait%' or name ilike '%kayijuka%');

-- About us intro line (also editable in Admin > Website settings > About us: intro line)
update site_settings set about_text = 'An in-person social travel app where AI matches travelers with young local hosts and each other for meetups, group plans and shared experiences across Africa.' where id = 1;

-- CHECK: who is featured now (should be your 3 hosts)
select name, town, status, is_featured from hosts where is_featured order by name;
