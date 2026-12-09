-- Gym Wars - stap 2: profielvelden, leeftijdscontrole en opslag voor profielfoto's
-- Plak dit hele bestand in Supabase -> SQL Editor en klik op "Run".
-- (Eerst 0001_profiles.sql, daarna dit bestand.)

-- 1. Extra velden bij het profiel.
alter table public.profiles
  add column if not exists username        text,
  add column if not exists date_of_birth   date,
  add column if not exists weight_kg       numeric(4,1),
  add column if not exists weight_public   boolean not null default false,
  add column if not exists consent_at      timestamptz,
  add column if not exists onboarded_at    timestamptz;

-- 2. Regels voor de velden.
alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles add constraint profiles_username_format
  check (username ~ '^[A-Za-z0-9_]{3,20}$');

alter table public.profiles drop constraint if exists profiles_weight_range;
alter table public.profiles add constraint profiles_weight_range
  check (weight_kg is null or (weight_kg >= 30 and weight_kg <= 300));

-- Een profiel mag pas "klaar" zijn als alle verplichte onderdelen er zijn.
alter table public.profiles drop constraint if exists profiles_onboarded_complete;
alter table public.profiles add constraint profiles_onboarded_complete
  check (
    onboarded_at is null
    or (username is not null
        and date_of_birth is not null
        and avatar_url is not null
        and consent_at is not null)
  );

-- Gebruikersnaam is uniek, hoofdletters tellen niet mee ("Ruben" = "ruben").
create unique index if not exists profiles_username_lower_key
  on public.profiles (lower(username));

-- 3. Leeftijdscontrole in de database (minimaal 16 jaar), zodat niemand
--    de app kan omzeilen. De geboortedatum kan na invullen niet meer wijzigen.
create or replace function public.enforce_profile_rules()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.date_of_birth is not null then
    if new.date_of_birth > current_date then
      raise exception 'Geboortedatum ligt in de toekomst';
    end if;
    if age(current_date, new.date_of_birth) < interval '16 years' then
      raise exception 'Je moet minimaal 16 jaar zijn om Gym Wars te gebruiken';
    end if;
  end if;

  if tg_op = 'UPDATE'
     and old.date_of_birth is not null
     and new.date_of_birth is distinct from old.date_of_birth then
    raise exception 'De geboortedatum kan niet meer worden gewijzigd';
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_enforce_rules on public.profiles;
create trigger profiles_enforce_rules
  before insert or update on public.profiles
  for each row execute function public.enforce_profile_rules();

-- 4. Opslag voor profielfoto's: een openbare map "avatars" (max 2 MB, alleen afbeeldingen).
--    Bestanden staan in een eigen map per gebruiker: <gebruikers-id>/<willekeurige-naam>.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Iedereen die is ingelogd mag alleen in zijn EIGEN map uploaden, lezen en verwijderen.
drop policy if exists "Avatars: eigen map uploaden" on storage.objects;
create policy "Avatars: eigen map uploaden"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Avatars: eigen map lezen" on storage.objects;
create policy "Avatars: eigen map lezen"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Avatars: eigen map verwijderen" on storage.objects;
create policy "Avatars: eigen map verwijderen"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
