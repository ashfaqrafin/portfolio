-- A fifth topic: geopolitics. Run this before saving a geopolitics article
-- (the site itself reads nothing new, so the build doesn't wait on it).
-- 0001 wrote the topic check inline, so Postgres named it; drop whatever
-- check mentions the topic, by any name, then add the wider one.
do $$
declare c text;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'articles'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%topic%'
  loop
    execute format('alter table articles drop constraint %I', c);
  end loop;
end $$;
alter table articles add constraint articles_topic_check
  check (topic in ('tailoring','fashion','unified','linux','geopolitics'));
