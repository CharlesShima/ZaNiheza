-- Let a community moderator hide a post in their community.
-- Run this in the Supabase SQL editor (one time). Until it is run, the
-- Hide button a moderator sees in a community throws a plain-English
-- error instead of hiding anything — nothing is faked.
--
-- How it works: a post is "in" a community when its tags contain the
-- group's slug. A moderator is the host picked in Admin > Communities
-- (groups.moderator_host_id). The policy lets that host set status to
-- 'hidden' on published posts tagged with their community. Admins and the
-- author keep their existing rights (delete own / staff moderate).
--
-- Safety: the policy only allows updates that end with status 'hidden'
-- (the app sends only the status change). A moderator cannot unhide a post
-- or touch posts in other communities.

alter table public.posts enable row level security;

drop policy if exists "moderator hide posts" on public.posts;
create policy "moderator hide posts" on public.posts
for update
to authenticated
using (
  status = 'published'
  and exists (
    select 1
    from public.groups g
    join public.hosts h on h.id = g.moderator_host_id
    where h.user_id = auth.uid()
      and g.slug = any (tags)
  )
)
with check (
  status = 'hidden'
);
