-- Keep profile editing available. Only trusted server roles can promote a user.
create or replace function public.flora_guard_admin() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      if new.is_admin is true then raise insufficient_privilege; end if;
    elsif new.is_admin is distinct from old.is_admin then
      raise insufficient_privilege;
    end if;
  end if;
  return new;
end;
$$;

create trigger flora_guard_admin before insert or update on public.profiles
for each row execute function public.flora_guard_admin();

create or replace function public.flora_migration_inventory()
returns table(tablename text, row_count bigint, column_count bigint)
language sql stable security definer set search_path = '' as $$
  select c.relname::text, coalesce(s.n_live_tup, 0)::bigint,
    (select count(*) from pg_catalog.pg_attribute a
      where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped)
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  left join pg_catalog.pg_stat_user_tables s on s.relid = c.oid
  where n.nspname = 'public' and c.relkind = 'r' and public.is_admin_user()
  order by c.relname;
$$;
revoke all on function public.flora_migration_inventory() from public, anon;
grant execute on function public.flora_migration_inventory() to authenticated;
