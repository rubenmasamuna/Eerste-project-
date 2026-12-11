-- Gym Wars - stap 3c: alle gyms met coordinaten ophalen voor de kaart
-- Plak dit hele bestand in Supabase -> SQL Editor en klik op "Run".
-- (Eerst 0001, 0002 en 0003, daarna dit bestand.)

create or replace function public.gyms_all()
returns table (
  id uuid,
  name text,
  city text,
  street text,
  lat double precision,
  lon double precision
)
language sql
stable
set search_path = ''
as $$
  select
    g.id, g.name, g.city, g.street,
    extensions.st_y(g.location::extensions.geometry) as lat,
    extensions.st_x(g.location::extensions.geometry) as lon
  from public.gyms g
  where g.status = 'active'
  order by g.id;
$$;

revoke all on function public.gyms_all() from public, anon;
grant execute on function public.gyms_all() to authenticated;
