-- Next Step: accounts and sync.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- Every table has row-level security: a signed-in person can only read and write their own rows.

-- One row per task. The whole task is stored as JSON; updated_at is the app's own
-- millisecond timestamp, so "newest edit wins" compares exactly what the app compares.
create table if not exists public.tasks (
  user_id    uuid    not null references auth.users (id) on delete cascade,
  id         text    not null check (char_length(id) between 1 and 64),
  data       jsonb   not null default '{}'::jsonb,
  updated_at bigint  not null,
  deleted    boolean not null default false,
  primary key (user_id, id)
);

-- Profile answers and a few preferences.
create table if not exists public.profiles (
  user_id    uuid   primary key references auth.users (id) on delete cascade,
  data       jsonb  not null default '{}'::jsonb,
  updated_at bigint not null
);

-- Keep rows small: a task over 200 KB is almost certainly a mistake.
alter table public.tasks    drop constraint if exists tasks_data_size;
alter table public.tasks    add  constraint tasks_data_size    check (pg_column_size(data) < 200000);
alter table public.profiles drop constraint if exists profiles_data_size;
alter table public.profiles add  constraint profiles_data_size check (pg_column_size(data) < 50000);

-- Newest edit wins on the server too: an older copy from a device that was offline
-- can never overwrite a newer one.
create or replace function public.keep_newest()
returns trigger language plpgsql as $$
begin
  if new.updated_at < old.updated_at then
    return old;
  end if;
  return new;
end $$;

drop trigger if exists tasks_keep_newest on public.tasks;
create trigger tasks_keep_newest before update on public.tasks
  for each row execute function public.keep_newest();

drop trigger if exists profiles_keep_newest on public.profiles;
create trigger profiles_keep_newest before update on public.profiles
  for each row execute function public.keep_newest();

-- Row-level security.
alter table public.tasks    enable row level security;
alter table public.profiles enable row level security;

drop policy if exists "own tasks" on public.tasks;
create policy "own tasks" on public.tasks
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Guests (the anon role) get nothing.
revoke all on public.tasks, public.profiles from anon;
grant select, insert, update, delete on public.tasks, public.profiles to authenticated;
-- Server functions (keep-alive) use the secret key, which acts as service_role.
grant select, insert, update, delete on public.tasks, public.profiles to service_role;
