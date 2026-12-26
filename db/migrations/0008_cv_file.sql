-- The CV visitors download from /cv, uploaded in the studio (lib/cv). One row,
-- replaced by each upload. The site reads this table but doesn't need it: until
-- this has been run, /cv simply has no PDF to offer and an upload says so.
create table if not exists cv_file (
  id           int  primary key check (id = 1),
  name         text not null check (length(name) between 1 and 120),
  size         int  not null check (size between 1 and 8000000),
  data         bytea not null,
  uploaded_at  timestamptz not null default now()
);
-- like the other tables: invisible to Supabase's Data API (see 0004)
alter table cv_file enable row level security;
