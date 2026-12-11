-- Gym Wars - stap 3a: gyms (uit OpenStreetMap) en het home gym in je profiel
-- Plak dit hele bestand in Supabase -> SQL Editor en klik op "Run".
-- (Eerst 0001 en 0002, daarna dit bestand.)

-- 1. PostGIS: de uitbreiding van Postgres voor locaties en afstanden.
create extension if not exists postgis with schema extensions;

-- 2. De tabel met gyms.
create table if not exists public.gyms (
  id          uuid primary key default gen_random_uuid(),
  osm_type    text not null check (osm_type in ('node', 'way', 'relation')),
  osm_id      bigint not null,
  name        text not null check (length(trim(name)) > 0),
  city        text,
  street      text,
  location    extensions.geography(point, 4326) not null,
  status      text not null default 'active' check (status in ('active', 'pending')),
  created_at  timestamptz not null default now(),
  -- Een gym uit OpenStreetMap kan nooit dubbel in de lijst komen.
  unique (osm_type, osm_id)
);

-- Snel zoeken op afstand en op plaats.
create index if not exists gyms_location_idx on public.gyms using gist (location);
create index if not exists gyms_city_idx on public.gyms (lower(city));

-- 3. Row Level Security: ingelogde gebruikers mogen actieve gyms LEZEN. Niemand kan ze via de app aanpassen.
alter table public.gyms enable row level security;

drop policy if exists "Actieve gyms lezen" on public.gyms;
create policy "Actieve gyms lezen"
  on public.gyms for select
  to authenticated
  using (status = 'active');

revoke all on public.gyms from anon;
revoke insert, update, delete on public.gyms from authenticated;

-- 4. Tijdelijke tabel voor het importeren van het CSV-bestand (zie scripts/fetch-gyms.mjs).
--    Blijft dicht voor de app: alleen jij importeert hierin via het Supabase-dashboard.
create table if not exists public.gyms_import (
  osm_type  text,
  osm_id    bigint,
  name      text,
  city      text,
  street    text,
  lat       double precision,
  lon       double precision
);
alter table public.gyms_import enable row level security;
revoke all on public.gyms_import from anon, authenticated;

-- 5. Het home gym van een gebruiker.
alter table public.profiles
  add column if not exists home_gym_id uuid references public.gyms (id) on delete set null;

create index if not exists profiles_home_gym_idx on public.profiles (home_gym_id);

-- 6. Gyms zoeken op afstand (voor de knop "Gyms bij mij in de buurt").
--    De locatie die je meegeeft wordt NIET opgeslagen.
create or replace function public.gyms_nearby(
  user_lat double precision,
  user_lon double precision,
  max_distance_m integer default 25000,
  max_results integer default 50
)
returns table (
  id uuid,
  name text,
  city text,
  street text,
  lat double precision,
  lon double precision,
  distance_m double precision
)
language sql
stable
set search_path = ''
as $$
  select
    g.id, g.name, g.city, g.street,
    extensions.st_y(g.location::extensions.geometry) as lat,
    extensions.st_x(g.location::extensions.geometry) as lon,
    extensions.st_distance(
      g.location,
      extensions.st_setsrid(extensions.st_makepoint(user_lon, user_lat), 4326)::extensions.geography
    ) as distance_m
  from public.gyms g
  where g.status = 'active'
    and extensions.st_dwithin(
      g.location,
      extensions.st_setsrid(extensions.st_makepoint(user_lon, user_lat), 4326)::extensions.geography,
      least(max_distance_m, 100000)
    )
  order by distance_m
  limit least(max_results, 100);
$$;

revoke all on function public.gyms_nearby(double precision, double precision, integer, integer) from public, anon;
grant execute on function public.gyms_nearby(double precision, double precision, integer, integer) to authenticated;
