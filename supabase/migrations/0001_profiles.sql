-- Gym Wars - onderdeel 3: profielen
-- Plak dit hele bestand in Supabase -> SQL Editor en klik op "Run".

-- 1. De tabel. Elke rij hoort bij precies een gebruiker uit Supabase Auth.
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  avatar_url  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- 2. Row Level Security aan: standaard mag niemand iets.
alter table public.profiles enable row level security;

-- 3. Regels: iedereen mag alleen zijn EIGEN rij lezen en aanpassen.
drop policy if exists "Eigen profiel lezen" on public.profiles;
create policy "Eigen profiel lezen"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Eigen profiel aanpassen" on public.profiles;
create policy "Eigen profiel aanpassen"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Bewust GEEN insert- en delete-regels: de rij wordt automatisch gemaakt
-- (zie hieronder) en verdwijnt automatisch als het account wordt verwijderd.

-- 4. Niet-ingelogde bezoekers (anon) krijgen helemaal geen toegang.
revoke all on public.profiles from anon;

-- 5. Automatisch een profiel maken bij een nieuwe gebruiker.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 6. updated_at automatisch bijwerken bij elke wijziging.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();
