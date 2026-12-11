-- Gym Wars - gyms van de tijdelijke importtabel naar de echte tabel zetten.
-- Voer dit uit NADAT je gyms.csv hebt geimporteerd in de tabel "gyms_import"
-- (Supabase -> Table Editor -> gyms_import -> Insert -> Import data from CSV).
-- Dit bestand mag je opnieuw uitvoeren: bestaande gyms worden bijgewerkt, niet dubbel gemaakt.

insert into public.gyms (osm_type, osm_id, name, city, street, location)
select
  osm_type,
  osm_id,
  trim(name),
  nullif(trim(city), ''),
  nullif(trim(street), ''),
  extensions.st_setsrid(extensions.st_makepoint(lon, lat), 4326)::extensions.geography
from public.gyms_import
where osm_type in ('node', 'way', 'relation')
  and osm_id is not null
  and name is not null and trim(name) <> ''           -- gyms zonder naam slaan we over
  and lat between 50.7 and 53.7 and lon between 3.2 and 7.3  -- grofweg Nederland
on conflict (osm_type, osm_id) do update
  set name = excluded.name,
      city = excluded.city,
      street = excluded.street,
      location = excluded.location;

-- Resultaat: hoeveel gyms staan er nu in?
select count(*) as aantal_gyms from public.gyms;

-- Als alles klopt, mag je de tijdelijke tabel opruimen. Haal de twee streepjes weg om uit te voeren:
-- truncate public.gyms_import;
