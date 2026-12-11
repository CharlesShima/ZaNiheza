-- Blog: editorial stories, tips and hidden gems, published by admin, internal
-- and guest writers. Not for sharing meetups. Run in the Supabase dashboard;
-- until it runs, /blog shows an empty state and the admin Blog section cannot save.
create table if not exists blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  summary text not null default '',
  body text not null default '',
  cover_image text,
  topic text not null default 'Stories'
    check (topic in ('What''s new', 'Stories', 'Tips', 'Hidden gems')),
  writer_type text not null default 'admin'
    check (writer_type in ('admin', 'internal', 'guest')),
  author_name text,
  status text not null default 'draft'
    check (status in ('draft', 'published')),
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists blog_posts_topic_idx on blog_posts (topic);
create index if not exists blog_posts_status_idx on blog_posts (status);
alter table blog_posts enable row level security;
drop policy if exists "read blog posts" on blog_posts;
create policy "read blog posts" on blog_posts for select using (status = 'published' or has_role(array['advisor','admin']));
drop policy if exists "staff manage blog posts" on blog_posts;
create policy "staff manage blog posts" on blog_posts for all
  using (has_role(array['advisor','admin'])) with check (has_role(array['advisor','admin']));
