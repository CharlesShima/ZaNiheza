-- ZaNiheza, Dec 2026: likes, comments and reposts on every post; messages (one-to-one and event group chats);
-- "what's new" on the bell; one listing per event. Run after migration-2026-12-photos-trips-notifications.sql.
-- Safe to run more than once.

-- ============ 1. LIKES ON POSTS (a like is only a like: never a booking, never on a host's list) ============
create table if not exists post_likes (
  post_id uuid not null references posts on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table post_likes enable row level security;
grant select, insert, delete on post_likes to authenticated;
drop policy if exists "own post likes" on post_likes;
create policy "own post likes" on post_likes for select using (user_id = auth.uid());
drop policy if exists "like as yourself" on post_likes;
create policy "like as yourself" on post_likes for insert with check (user_id = auth.uid());
drop policy if exists "unlike as yourself" on post_likes;
create policy "unlike as yourself" on post_likes for delete using (user_id = auth.uid());

-- ============ 2. REPOSTS ============
alter table posts add column if not exists repost_of uuid references posts on delete cascade;
alter table posts drop constraint if exists posts_kind_check;
alter table posts add constraint posts_kind_check check (kind in ('text', 'plan', 'event_share', 'trip_share', 'repost'));
alter table posts drop constraint if exists posts_repost_check;
alter table posts add constraint posts_repost_check check ((kind = 'repost') = (repost_of is not null)) not valid;
create unique index if not exists posts_one_repost_each on posts (author_id, repost_of) where repost_of is not null;

-- A repost always points at the original, never at another repost; you can't repost your own post
create or replace function posts_repost_rules() returns trigger
language plpgsql security definer set search_path = public as $$
declare orig posts;
begin
  if new.repost_of is null then return new; end if;
  select * into orig from posts where id = new.repost_of;
  if not found or orig.status <> 'published' then raise exception 'This post is no longer available.'; end if;
  if orig.repost_of is not null then new.repost_of := orig.repost_of; select * into orig from posts where id = new.repost_of; end if;
  if orig.author_id = new.author_id then raise exception 'You can’t repost your own post.'; end if;
  new.kind := 'repost'; new.event_id := orig.event_id; new.photos := '{}'; new.tags := '{}'; new.as_team := false;
  return new;
end $$;
drop trigger if exists posts_repost_rules on posts;
create trigger posts_repost_rules before insert on posts for each row execute function posts_repost_rules();

-- ============ 3. COMMENTS ============
create table if not exists post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts on delete cascade,
  author_id uuid not null references profiles on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 500),
  status text not null default 'published' check (status in ('published', 'hidden')),
  reports int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists post_comments_post_idx on post_comments (post_id, created_at);
alter table post_comments enable row level security;
grant select, insert, delete on post_comments to authenticated;
grant select on post_comments to anon;
grant update on post_comments to authenticated;
drop policy if exists "read comments" on post_comments;
create policy "read comments" on post_comments for select using (status = 'published' or author_id = auth.uid() or has_role(array['advisor','admin']));
drop policy if exists "comment as yourself" on post_comments;
create policy "comment as yourself" on post_comments for insert with check (author_id = auth.uid() and status = 'published' and reports = 0);
drop policy if exists "remove comments" on post_comments;
create policy "remove comments" on post_comments for delete using (
  author_id = auth.uid() or has_role(array['advisor','admin'])
  or exists (select 1 from posts p where p.id = post_id and p.author_id = auth.uid()));   -- the post's author can remove comments
drop policy if exists "staff moderate comments" on post_comments;
create policy "staff moderate comments" on post_comments for update using (has_role(array['advisor','admin'])) with check (has_role(array['advisor','admin']));

-- Slow down floods: 10 comments a minute per person
create or replace function comments_rules() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from post_comments where author_id = new.author_id and created_at > now() - interval '1 minute') >= 10 then
    raise exception 'You’re commenting very fast. Please wait a moment.';
  end if;
  new.body := trim(new.body);
  return new;
end $$;
drop trigger if exists comments_rules on post_comments;
create trigger comments_rules before insert on post_comments for each row execute function comments_rules();

-- Report a comment: hidden for everyone after 3 reports, until staff look at it
create table if not exists comment_reports (
  comment_id uuid not null references post_comments on delete cascade,
  reporter_id uuid not null references profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, reporter_id)
);
alter table comment_reports enable row level security;
create or replace function report_comment(p_comment uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  insert into comment_reports (comment_id, reporter_id) values (p_comment, auth.uid()) on conflict do nothing;
  if found then
    update post_comments set reports = reports + 1, status = case when reports + 1 >= 3 then 'hidden' else status end where id = p_comment;
  end if;
end $$;
grant execute on function report_comment(uuid) to authenticated;

-- Counts for everyone: likes, comments, reposts
create or replace view post_counts as
  select p.id as post_id,
         (select count(*) from post_likes l where l.post_id = p.id) as likes,
         (select count(*) from post_comments c where c.post_id = p.id and c.status = 'published') as comments,
         (select count(*) from posts r where r.repost_of = p.id and r.status = 'published') as reposts
  from posts p where p.status = 'published';
grant select on post_counts to anon, authenticated;

-- Activity and notifications for likes, comments and reposts
create or replace function log_post_like() returns trigger
language plpgsql security definer set search_path = public as $$
declare a uuid; who text;
begin
  if tg_op = 'INSERT' then
    insert into activity (user_id, action, target_type, target_id) values (new.user_id, 'like', 'post', new.post_id);
    select author_id into a from posts where id = new.post_id;
    who := coalesce(public_first_name(new.user_id), 'Someone');
    if not exists (select 1 from notifications where user_id = a and actor_id = new.user_id and kind = 'post_like' and link = '/feed?post=' || new.post_id) then
      perform notify(a, 'post_like', who || ' liked your post', '/feed?post=' || new.post_id, new.user_id);
    end if;
  else
    insert into activity (user_id, action, target_type, target_id) values (old.user_id, 'unlike', 'post', old.post_id);
  end if;
  return null;
end $$;
drop trigger if exists log_post_like on post_likes;
create trigger log_post_like after insert or delete on post_likes for each row execute function log_post_like();

create or replace function log_comment() returns trigger
language plpgsql security definer set search_path = public as $$
declare a uuid;
begin
  insert into activity (user_id, action, target_type, target_id) values (new.author_id, 'comment', 'post', new.post_id);
  select author_id into a from posts where id = new.post_id;
  perform notify(a, 'comment', coalesce(public_first_name(new.author_id), 'Someone') || ' commented: “' || left(new.body, 80) || case when length(new.body) > 80 then '…' else '' end || '”',
                 '/feed?post=' || new.post_id, new.author_id);
  return null;
end $$;
drop trigger if exists log_comment on post_comments;
create trigger log_comment after insert on post_comments for each row execute function log_comment();

create or replace function log_repost() returns trigger
language plpgsql security definer set search_path = public as $$
declare a uuid;
begin
  if new.repost_of is null then return null; end if;
  insert into activity (user_id, action, target_type, target_id) values (new.author_id, 'repost', 'post', new.repost_of);
  select author_id into a from posts where id = new.repost_of;
  perform notify(a, 'repost', coalesce(public_first_name(new.author_id), 'Someone') || ' reposted your post', '/feed?post=' || new.repost_of, new.author_id);
  return null;
end $$;
drop trigger if exists log_repost on posts;
create trigger log_repost after insert on posts for each row execute function log_repost();

-- ============ 4. MESSAGES ============
-- direct: two people. pool: the people who saved an event and tapped "Connect with others who saved this"
-- (they are the rows in event_interest). A pool closes once a host leads a group to the event.
create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('direct', 'pool')),
  user_a uuid references profiles on delete cascade,
  user_b uuid references profiles on delete cascade,
  event_id uuid references events on delete cascade,
  last_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check ((kind = 'direct' and user_a is not null and user_b is not null and user_a < user_b and event_id is null)
      or (kind = 'pool' and event_id is not null and user_a is null and user_b is null))
);
create unique index if not exists conversations_direct_pair on conversations (user_a, user_b) where kind = 'direct';
create unique index if not exists conversations_pool_event on conversations (event_id) where kind = 'pool';

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations on delete cascade,
  sender_id uuid references profiles on delete set null,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists messages_conv_idx on messages (conversation_id, created_at desc);

create table if not exists conversation_reads (
  conversation_id uuid not null references conversations on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

alter table conversations enable row level security;
alter table messages enable row level security;
alter table conversation_reads enable row level security;
-- No table access for members: everything goes through the functions below, which check membership

create or replace function is_member(p_conv uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from conversations c where c.id = p_conv and (
    (c.kind = 'direct' and auth.uid() in (c.user_a, c.user_b)) or
    (c.kind = 'pool' and exists (select 1 from event_interest i where i.event_id = c.event_id and i.user_id = auth.uid()))))
$$;

-- How a person shows up in messages: host name, or first name; nothing for a private, non-host profile
create or replace function chat_name(p_user uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select h.name from hosts h where h.user_id = p_user and h.status = 'approved' limit 1),
                  (select o.name from organizers o where o.owner_id = p_user and o.status = 'approved' limit 1),
                  nullif(split_part(coalesce(p.full_name, ''), ' ', 1), ''), 'Member')
  from profiles p where p.id = p_user
$$;
create or replace function chat_photo(p_user uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select h.photo_url from hosts h where h.user_id = p_user and h.status = 'approved' limit 1),
                  (select o.logo_url from organizers o where o.owner_id = p_user and o.status = 'approved' limit 1),
                  p.avatar_url)
  from profiles p where p.id = p_user
$$;

-- Start (or reopen) a conversation with someone. You can message verified hosts and venues;
-- hosts and venues can message people who booked with them; anyone can keep talking once a conversation exists.
create or replace function start_direct(p_other uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); a uuid; b uuid; cid uuid;
begin
  if me is null then raise exception 'Please sign in first.'; end if;
  if p_other is null or p_other = me then raise exception 'Choose someone to message.'; end if;
  a := least(me, p_other); b := greatest(me, p_other);
  select id into cid from conversations where kind = 'direct' and user_a = a and user_b = b;
  if found then return cid; end if;
  if not (
    exists (select 1 from hosts h where h.user_id = p_other and h.status = 'approved')
    or exists (select 1 from organizers o where o.owner_id = p_other and o.status = 'approved')
    or exists (select 1 from bookings bk
               left join trips t on t.id = bk.trip_id left join events e on e.id = bk.event_id
               left join hosts h on h.id = coalesce(bk.host_id, t.host_id, e.host_id)
               left join organizers o on o.id = e.organizer_id
               where bk.user_id = p_other and (h.user_id = me or o.owner_id = me))
    or has_role(array['advisor','admin'])
  ) then
    raise exception 'You can message verified hosts and venues, and people who booked with you.';
  end if;
  insert into conversations (kind, user_a, user_b) values ('direct', a, b) returning id into cid;
  return cid;
end $$;
grant execute on function start_direct(uuid) to authenticated;

-- The group chat for an event's pool (you must have opted in)
create or replace function pool_conversation(p_event uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  if not exists (select 1 from event_interest where event_id = p_event and user_id = auth.uid()) then
    raise exception 'Tap “Connect with others who saved this” first.';
  end if;
  select id into cid from conversations where kind = 'pool' and event_id = p_event;
  if not found then insert into conversations (kind, event_id) values ('pool', p_event) returning id into cid; end if;
  return cid;
end $$;
grant execute on function pool_conversation(uuid) to authenticated;

-- Is this pool closed? (a host is leading a group to the event, or the event is over)
create or replace function pool_closed(p_event uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from event_hosts g where g.event_id = p_event and g.role = 'go_together' and g.status = 'active')
      or exists (select 1 from events e where e.id = p_event and (e.status <> 'approved' or coalesce(e.ends_at, e.starts_at) < now() - interval '1 day'))
$$;

create or replace function send_message(p_conv uuid, p_body text) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c conversations; mid uuid; r record; ev events; v_link text;
begin
  if me is null then raise exception 'Please sign in first.'; end if;
  if not is_member(p_conv) then raise exception 'You’re not in this conversation.'; end if;
  if char_length(trim(coalesce(p_body, ''))) = 0 then raise exception 'Write a message first.'; end if;
  select * into c from conversations where id = p_conv;
  if c.kind = 'pool' and pool_closed(c.event_id) then raise exception 'This group chat is closed. Join the host’s group instead.'; end if;
  if (select count(*) from messages where sender_id = me and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'You’re sending messages very fast. Please wait a moment.';
  end if;
  insert into messages (conversation_id, sender_id, body) values (p_conv, me, left(trim(p_body), 2000)) returning id into mid;
  update conversations set last_at = now() where id = p_conv;
  insert into conversation_reads (conversation_id, user_id, read_at) values (p_conv, me, now())
    on conflict (conversation_id, user_id) do update set read_at = now();
  v_link := '/messages/' || p_conv;
  -- one unread "new message" notification per conversation at a time
  for r in
    select u as uid from (select c.user_a as u union select c.user_b) x where c.kind = 'direct' and u is distinct from me
    union
    select i.user_id from event_interest i where c.kind = 'pool' and i.event_id = c.event_id and i.user_id <> me
  loop
    if not exists (select 1 from notifications n where n.user_id = r.uid and n.kind = 'message' and n.link = v_link and n.read_at is null) then
      if c.kind = 'pool' then
        select * into ev from events where id = c.event_id;
        perform notify(r.uid, 'message', 'New message in the group for ' || ev.title, v_link, me);
      else
        perform notify(r.uid, 'message', 'New message from ' || chat_name(me), v_link, me);
      end if;
    end if;
  end loop;
  return mid;
end $$;
grant execute on function send_message(uuid, text) to authenticated;

-- My conversations, newest first, with who it's with and how many unread
create or replace function my_conversations() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by (x->>'last_at') desc), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', c.id, 'kind', c.kind, 'last_at', c.last_at,
      'title', case when c.kind = 'pool' then e.title else chat_name(case when c.user_a = auth.uid() then c.user_b else c.user_a end) end,
      'photo', case when c.kind = 'pool' then e.cover_image else chat_photo(case when c.user_a = auth.uid() then c.user_b else c.user_a end) end,
      'other', case when c.kind = 'direct' then case when c.user_a = auth.uid() then c.user_b else c.user_a end end,
      'event_slug', e.slug,
      'members', case when c.kind = 'pool' then (select count(*) from event_interest i where i.event_id = c.event_id) end,
      'closed', case when c.kind = 'pool' then pool_closed(c.event_id) else false end,
      'last', (select left(m.body, 120) from messages m where m.conversation_id = c.id order by m.created_at desc limit 1),
      'unread', (select count(*) from messages m where m.conversation_id = c.id and m.sender_id is distinct from auth.uid()
                   and m.created_at > coalesce((select r.read_at from conversation_reads r where r.conversation_id = c.id and r.user_id = auth.uid()), '-infinity'))
    ) as x
    from conversations c left join events e on e.id = c.event_id
    where ((c.kind = 'direct' and auth.uid() in (c.user_a, c.user_b))
        or (c.kind = 'pool' and exists (select 1 from event_interest i where i.event_id = c.event_id and i.user_id = auth.uid())))
      and (c.kind = 'pool' or exists (select 1 from messages m where m.conversation_id = c.id))
  ) q
$$;
grant execute on function my_conversations() to authenticated;

create or replace function unread_messages() returns int
language sql stable security definer set search_path = public as $$
  select coalesce(sum((x->>'unread')::int), 0)::int from jsonb_array_elements(my_conversations()) x
$$;
grant execute on function unread_messages() to authenticated;

-- One conversation: its header and the latest 100 messages. Opening it marks it read.
create or replace function conversation_view(p_conv uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c conversations; e events; n int; other uuid; g_name text; g_slug text; res jsonb;
begin
  if not is_member(p_conv) then raise exception 'You’re not in this conversation.'; end if;
  select * into c from conversations where id = p_conv;
  insert into conversation_reads (conversation_id, user_id, read_at) values (p_conv, auth.uid(), now())
    on conflict (conversation_id, user_id) do update set read_at = now();
  update notifications set read_at = now() where user_id = auth.uid() and kind = 'message' and link = '/messages/' || p_conv and read_at is null;
  if c.kind = 'pool' then
    select * into e from events where id = c.event_id;
    select count(*) into n from event_interest where event_id = c.event_id;
    select h.name, h.slug into g_name, g_slug from event_hosts g2 join hosts h on h.id = g2.host_id
      where g2.event_id = c.event_id and g2.role = 'go_together' and g2.status = 'active' order by g2.created_at limit 1;
  else
    other := case when c.user_a = auth.uid() then c.user_b else c.user_a end;
  end if;
  res := jsonb_build_object(
    'id', c.id, 'kind', c.kind,
    'title', case when c.kind = 'pool' then e.title else chat_name(other) end,
    'photo', case when c.kind = 'pool' then e.cover_image else chat_photo(other) end,
    'link', case when c.kind = 'pool' then '/events/' || e.slug
                 else coalesce((select '/hosts/' || h.slug from hosts h where h.user_id = other and h.status = 'approved' limit 1),
                               (select '/venues/' || o.slug from organizers o where o.owner_id = other and o.status = 'approved' limit 1),
                               (select '/travelers/' || p.slug from profiles p where p.id = other and p.is_public)) end,
    'members', n,
    'closed', case when c.kind = 'pool' then pool_closed(c.event_id) else false end,
    'host', case when g_name is not null then jsonb_build_object('name', g_name, 'slug', g_slug) end,
    'messages', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'mine', m.sender_id = auth.uid(), 'at', m.created_at, 'body', m.body,
                    -- in a pool, names stay hidden until at least 2 people have opted in
                    'name', case when m.sender_id = auth.uid() then 'You' when c.kind = 'pool' and n < 2 then 'Someone' else chat_name(m.sender_id) end)
                  order by m.created_at), '[]'::jsonb)
                 from (select * from messages where conversation_id = p_conv order by created_at desc limit 100) m)
  );
  return res;
end $$;
grant execute on function conversation_view(uuid) to authenticated;

-- Pool signal for event cards: how many saved it, how many opted in to connect (no names)
create or replace view event_pool_counts as
  select e.id as event_id,
         (select count(*) from event_reactions r where r.event_id = e.id and r.kind = 'save') as saves,
         (select count(*) from event_interest i where i.event_id = e.id) as pool
  from events e where e.status = 'approved';
grant select on event_pool_counts to anon, authenticated;

-- When a host starts a group, tell the pool (the existing notify_group trigger already does: "Aline is taking a group to …")

-- ============ 5. WHAT'S NEW ON THE BELL ============
alter table profiles add column if not exists seen_events_at timestamptz;

-- New public events since your last look: "3 new events in Kigali this weekend"
create or replace function whats_new() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare since timestamptz; v_town text := 'Kigali'; sat date; total int; weekend int;
begin
  if auth.uid() is null then return '{}'::jsonb; end if;
  select coalesce(seen_events_at, now() - interval '7 days'), coalesce(nullif((towns)[1], ''), 'Kigali') into since, v_town from profiles where id = auth.uid();
  sat := (now() at time zone 'Africa/Kigali')::date + ((6 - extract(dow from now() at time zone 'Africa/Kigali')::int + 7) % 7);
  select count(*), count(*) filter (where (starts_at at time zone 'Africa/Kigali')::date between sat - 1 and sat + 1)
    into total, weekend
    from events where status = 'approved' and visibility = 'public' and created_at > since and starts_at > now()
      and (events.town = v_town or (v_town = 'Kigali' and events.town is null));
  return jsonb_build_object('count', total, 'weekend', weekend, 'town', v_town, 'since', since);
end $$;
grant execute on function whats_new() to authenticated;

create or replace function mark_events_seen() returns void
language sql security definer set search_path = public as $$
  update profiles set seen_events_at = now() where id = auth.uid()
$$;
grant execute on function mark_events_seen() to authenticated;

-- ============ 6. ONE LISTING PER EVENT ============
-- The same event posted twice (same name, same day, same town) is stopped, and the person is sent to the one already listed
create or replace function event_key(t text) returns text
language sql immutable as $$
  select regexp_replace(regexp_replace(lower(coalesce(t, '')), '\m(the|a|an|20[0-9][0-9]|edition|season)\M', '', 'g'), '[^a-z0-9]+', '', 'g')
$$;

create or replace function events_no_duplicates() returns trigger
language plpgsql security definer set search_path = public as $$
declare k text := event_key(new.title); twin events;
begin
  if auth.uid() is null or has_role(array['advisor','admin']) or length(k) < 5 then return new; end if;
  select * into twin from events e
   where e.status in ('approved', 'pending') and e.visibility = 'public' and new.visibility = 'public'
     and (e.starts_at at time zone 'Africa/Kigali')::date = (new.starts_at at time zone 'Africa/Kigali')::date
     and coalesce(e.town, '') = coalesce(new.town, '')
     and (event_key(e.title) = k or (length(event_key(e.title)) >= 6 and (position(event_key(e.title) in k) > 0 or position(k in event_key(e.title)) > 0)))
   limit 1;
  if found then
    raise exception 'already_listed:%', twin.slug using hint = 'This event is already on ZaNiheza.';
  end if;
  return new;
end $$;
drop trigger if exists events_no_duplicates on events;
create trigger events_no_duplicates before insert on events for each row execute function events_no_duplicates();

-- ============ 7. STATS: likes, comments and reposts count for hosts too ============
create or replace function host_post_stats(p_user uuid, p_days int) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'likes', (select count(*) from activity a join posts p on p.id = a.target_id where a.target_type = 'post' and a.action = 'like' and p.author_id = p_user and a.at > now() - make_interval(days => p_days)),
    'comments', (select count(*) from activity a join posts p on p.id = a.target_id where a.target_type = 'post' and a.action = 'comment' and p.author_id = p_user and a.at > now() - make_interval(days => p_days)),
    'reposts', (select count(*) from activity a join posts p on p.id = a.target_id where a.target_type = 'post' and a.action = 'repost' and p.author_id = p_user and a.at > now() - make_interval(days => p_days)))
$$;
revoke all on function host_post_stats(uuid, int) from public, anon, authenticated;

create or replace function my_post_stats(p_days int default 30) returns jsonb
language sql stable security definer set search_path = public as $$
  select host_post_stats(auth.uid(), least(greatest(coalesce(p_days, 30), 1), 365))
$$;
grant execute on function my_post_stats(int) to authenticated;

-- ============ 8. "MESSAGE" NEXT TO EACH PERSON ON A HOST'S OR VENUE'S LIST ============
create or replace view host_bookings as
  select b.id, b.kind, b.status, b.seats, b.starts_at, b.rate_unit, b.hours, b.created_at,
         coalesce(t.title, e.title, 'Book me'::text) as title,
         coalesce(t.starts_at, e.starts_at, b.starts_at) as happens_at,
         split_part(coalesce(p.full_name, b.name, ''::text), ' '::text, 1) as first_name,
         b.event_id,
         coalesce(nullif(trim(p.full_name), ''), b.name) as full_name,
         b.trip_id, b.event_host_id, b.user_id
  from bookings b
  left join trips t on t.id = b.trip_id
  left join events e on e.id = b.event_id
  left join profiles p on p.id = b.user_id
  where b.status = any (array['requested', 'confirmed', 'going', 'paid', 'refunded'])
    and (exists (select 1 from hosts h where h.user_id = auth.uid() and (h.id = t.host_id or h.id = e.host_id or h.id = b.host_id))
         or e.created_by = auth.uid());
grant select on host_bookings to authenticated;

create or replace view organizer_bookings as
  select b.id, b.status, b.seats, b.created_at, e.id as event_id, e.title, e.starts_at,
         split_part(coalesce(p.full_name, b.name, ''::text), ' '::text, 1) as first_name,
         coalesce(nullif(trim(p.full_name), ''), b.name) as full_name, b.user_id
  from bookings b
  join events e on e.id = b.event_id
  join organizers o on o.id = e.organizer_id
  left join profiles p on p.id = b.user_id
  where o.owner_id = auth.uid() and b.status = any (array['requested', 'confirmed', 'going', 'paid', 'refunded']);
grant select on organizer_bookings to authenticated;
