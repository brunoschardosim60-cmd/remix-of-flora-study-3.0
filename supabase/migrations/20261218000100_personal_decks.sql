-- One versioned snapshot per account. Optimistic writes use the previous revision.
create table public.personal_decks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision uuid not null,
  payload jsonb not null check (
    jsonb_typeof(payload) = 'object'
    and octet_length(payload::text) <= 8388608
    and payload ? 'cards'
    and jsonb_typeof(payload->'cards') = 'array'
  )
);
alter table public.personal_decks enable row level security;
revoke all privileges on table public.personal_decks from public, anon, authenticated;
grant select, insert, update on table public.personal_decks to authenticated;
create policy "Owner reads personal deck" on public.personal_decks
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Owner creates personal deck" on public.personal_decks
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Owner updates personal deck" on public.personal_decks
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
