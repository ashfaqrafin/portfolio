-- Sources an article cites, numbered in order, and the images articles show.
-- Run this before deploying the code that reads `sources`: the site selects that column.
alter table articles add column if not exists sources jsonb not null default '[]';

-- Images uploaded in the studio, already resized and re-encoded to WebP (lib/assets).
-- The id is a content hash plus the pixel size, so a URL never changes meaning and
-- can be cached forever: /media/<id>.webp
create table if not exists assets (
  id          text primary key check (id ~ '^[a-f0-9]{16}-[0-9]{1,5}x[0-9]{1,5}$'),
  name        text not null default '' check (length(name) <= 120),
  width       int  not null check (width between 1 and 20000),
  height      int  not null check (height between 1 and 20000),
  size        int  not null check (size between 1 and 8000000),
  data        bytea not null,
  created_at  timestamptz not null default now()
);
create index if not exists assets_created_idx on assets (created_at desc);
-- like the other tables: invisible to Supabase's Data API (see 0004)
alter table assets enable row level security;
