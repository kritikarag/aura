-- Aura: optional encrypted sync.
-- Run this once in Supabase → SQL Editor → New query → Run.
--
-- The server only ever stores ciphertext. Journal text is encrypted on the phone with a key
-- made from the person's sync passphrase, which never leaves their device.

-- One row per person: the salt for their passphrase and a small encrypted "check" value,
-- so a new device can tell whether a typed passphrase is right.
create table if not exists public.vaults (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  salt       text not null,
  check_iv   text not null,
  check_data text not null,
  created_at timestamptz not null default now()
);

-- One row per synced item (each journal entry, My Story, the pause plan, settings...).
-- "key" is a label like "entry:abc123" or "k:story"; "data" is AES-GCM ciphertext.
create table if not exists public.items (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key        text not null,
  iv         text not null default '',
  data       text not null default '',
  deleted    boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
create index if not exists items_user_updated on public.items (user_id, updated_at);

-- The server sets the time, so phones with wrong clocks can't confuse syncing.
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists items_touch on public.items;
create trigger items_touch before insert or update on public.items
  for each row execute function public.touch_updated_at();

-- Row-level security: each signed-in person can only see and change their own rows.
alter table public.vaults enable row level security;
alter table public.items  enable row level security;

drop policy if exists "own vault" on public.vaults;
create policy "own vault" on public.vaults for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own items" on public.items;
create policy "own items" on public.items for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- "Delete my account": removes the person's sign-in and, through the cascades above,
-- every row they own. It can only ever delete the account that calls it.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
