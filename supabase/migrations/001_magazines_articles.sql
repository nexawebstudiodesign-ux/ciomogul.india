-- Magazines and Articles tables in the cio_india schema.
-- Run this once in the Supabase SQL editor.

create table if not exists cio_india.magazines (
  slug        text primary key,
  edition_label    text not null,
  featured_person  text not null,
  title            text not null,
  subtitle         text default '',
  cover_url        text default '',
  pdf_url          text default '',
  published_year   int not null,
  description      text default '',
  role_tags        text[] default '{}',
  synced_at        timestamptz default now()
);

create table if not exists cio_india.articles (
  slug          text primary key,
  title         text not null,
  excerpt       text default '',
  category      text default '',
  author        text default '',
  publish_date  date,
  read_time     text default '',
  image_url     text default '',
  is_top_story  boolean default false,
  industries    text[] default '{}',
  synced_at     timestamptz default now()
);

-- RLS: public read, service-role write
alter table cio_india.magazines enable row level security;
alter table cio_india.articles  enable row level security;

create policy "Public read magazines" on cio_india.magazines
  for select using (true);

create policy "Service write magazines" on cio_india.magazines
  for all using (auth.role() = 'service_role');

create policy "Public read articles" on cio_india.articles
  for select using (true);

create policy "Service write articles" on cio_india.articles
  for all using (auth.role() = 'service_role');
