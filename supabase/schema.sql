-- The whole database behind optional accounts, as applied to the Supabase project (migration "records_and_sync").
-- Change it there as a migration first, then here.
-- One setting lives outside this file: Authentication, Sign In / Providers, Email, "Confirm email" has to be off,
-- because the free plan's built-in email only reaches the project's own team.

create sequence public.record_rev;
create table public.records (
  user_id uuid not null references auth.users (id) on delete cascade,
  coll text not null check (coll in ('settings','facts','todos','drills','interviews','jobs','strategies','reviews','abilities','skills','topics')),
  id text not null check (id ~ '^[A-Za-z0-9_.-]{1,60}$'),
  updated bigint not null,
  deleted boolean not null default false,
  body jsonb,
  rev bigint not null default nextval('public.record_rev'),
  primary key (user_id, coll, id),
  check (deleted = (body is null)),
  check (body is null or (jsonb_typeof(body) = 'object' and octet_length(body::text) <= 40000))
);
create index records_by_rev on public.records (user_id, rev);
alter table public.records enable row level security;
revoke all on public.records from anon, authenticated;
revoke all on sequence public.record_rev from anon, authenticated;
grant select on public.records to authenticated;
create policy "people read only their own records" on public.records for select to authenticated using ((select auth.uid()) = user_id);

-- The only way to write. The newest change wins, a person can only write their own records, and each person has a size limit.
create function public.push(rows jsonb) returns integer language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); n integer; total bigint; latest bigint := (extract(epoch from now()) * 1000)::bigint + 86400000;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if jsonb_typeof(rows) is distinct from 'array' or jsonb_array_length(rows) > 500 then raise exception 'bad request' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  insert into public.records as r (user_id, coll, id, updated, deleted, body)
    select distinct on (x.coll, x.id) me, x.coll, x.id, least(x.updated, latest), coalesce(x.deleted, false), case when coalesce(x.deleted, false) then null else x.body end
    from jsonb_to_recordset(rows) as x(coll text, id text, updated bigint, deleted boolean, body jsonb) order by x.coll, x.id, x.updated desc
  on conflict (user_id, coll, id) do update set updated = excluded.updated, deleted = excluded.deleted, body = excluded.body, rev = nextval('public.record_rev')
    where excluded.updated > r.updated;
  get diagnostics n = row_count;
  select count(*) * 200 + coalesce(sum(octet_length(body::text)), 0) into total from public.records where user_id = me;
  if total > 6000000 then raise exception 'over the size limit' using errcode = '54000'; end if;
  return n;
end $$;

-- Deletes the signed-in person's account. Their records go with it.
create function public.delete_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.push(jsonb), public.delete_account() from public, anon;
grant execute on function public.push(jsonb), public.delete_account() to authenticated;
