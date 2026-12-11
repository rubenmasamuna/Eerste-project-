-- Gym Wars - stap 4: gym-requests
-- Plak dit hele bestand in Supabase -> SQL Editor en klik op "Run".
-- (Eerst 0001 t/m 0004, daarna dit bestand.)
--
-- Hoe het werkt: een gebruiker pint een ontbrekende gym. Zodra genoeg VERSCHILLENDE gebruikers
-- de aanvraag steunen (standaard 3), komt de gym automatisch live. Alles gaat via beveiligde
-- functies, zodat niemand de aantallen kan vervalsen.

-- 1. Instellingen die je later kunt aanpassen (zie supabase/scripts/gym-requests-admin.sql).
create table if not exists public.app_settings (
  key    text primary key,
  value  integer not null
);
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;

insert into public.app_settings (key, value) values
  ('gym_request_threshold', 3),         -- aantal steunen voordat een gym live gaat
  ('gym_request_expiry_days', 30),      -- na zoveel dagen vervalt een aanvraag zonder genoeg steun
  ('gym_request_max_open', 3),          -- maximaal aantal open aanvragen per gebruiker
  ('gym_min_distance_m', 50),           -- binnen zoveel meter van een bestaande gym geen nieuwe aanvraag
  ('gym_request_merge_distance_m', 100) -- binnen zoveel meter van een andere aanvraag telt het als steun
on conflict (key) do nothing;

create or replace function public.gym_setting(p_key text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select value from public.app_settings where key = p_key;
$$;
revoke all on function public.gym_setting(text) from public, anon, authenticated;

-- 2. Gyms mogen nu ook door gebruikers zijn aangemaakt (dan zonder OpenStreetMap-id).
alter table public.gyms drop constraint if exists gyms_osm_type_check;
alter table public.gyms alter column osm_type drop not null;
alter table public.gyms alter column osm_id drop not null;
alter table public.gyms add constraint gyms_osm_type_check
  check (osm_type is null or osm_type in ('node', 'way', 'relation'));
alter table public.gyms add column if not exists source text not null default 'osm';
alter table public.gyms drop constraint if exists gyms_source_check;
alter table public.gyms add constraint gyms_source_check check (source in ('osm', 'user'));

-- 3. Aanvragen en wie ze steunt.
create table if not exists public.gym_requests (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (length(trim(name)) between 2 and 80),
  city          text check (city is null or length(trim(city)) <= 60),
  location      extensions.geography(point, 4326) not null,
  requested_by  uuid not null references auth.users (id) on delete cascade,
  status        text not null default 'pending'
                check (status in ('pending', 'approved', 'expired', 'cancelled', 'rejected')),
  gym_id        uuid references public.gyms (id) on delete set null,
  expires_at    timestamptz not null,
  created_at    timestamptz not null default now()
);
create index if not exists gym_requests_location_idx on public.gym_requests using gist (location);
create index if not exists gym_requests_status_idx on public.gym_requests (status);
create index if not exists gym_requests_user_idx on public.gym_requests (requested_by);

create table if not exists public.gym_request_supporters (
  request_id     uuid not null references public.gym_requests (id) on delete cascade,
  user_id        uuid not null references auth.users (id) on delete cascade,
  wants_as_home  boolean not null default false,
  created_at     timestamptz not null default now(),
  primary key (request_id, user_id)
);
create index if not exists gym_request_supporters_user_idx on public.gym_request_supporters (user_id);

-- Deze tabellen zijn dicht voor de app zelf: alles gaat via de functies hieronder.
alter table public.gym_requests enable row level security;
alter table public.gym_request_supporters enable row level security;
revoke all on public.gym_requests from anon, authenticated;
revoke all on public.gym_request_supporters from anon, authenticated;

-- 4. Een aanvraag live zetten (alleen intern gebruikt, en door jou via de SQL Editor).
create or replace function public.approve_gym_request(p_request_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.gym_requests%rowtype;
  new_gym_id uuid;
begin
  select * into r from public.gym_requests where id = p_request_id for update;
  if not found then
    raise exception 'Aanvraag niet gevonden';
  end if;
  if r.status <> 'pending' then
    raise exception 'Deze aanvraag is niet meer open';
  end if;

  insert into public.gyms (osm_type, osm_id, name, city, location, source)
  values (null, null, r.name, r.city, r.location, 'user')
  returning id into new_gym_id;

  update public.gym_requests set status = 'approved', gym_id = new_gym_id where id = p_request_id;

  -- Wie deze gym als home gym wilde en er nog geen heeft, krijgt hem nu.
  update public.profiles p
     set home_gym_id = new_gym_id
    from public.gym_request_supporters s
   where s.request_id = p_request_id
     and s.wants_as_home
     and p.id = s.user_id
     and p.home_gym_id is null;

  return new_gym_id;
end;
$$;
revoke all on function public.approve_gym_request(uuid) from public, anon, authenticated;

-- 5. Een bestaande aanvraag steunen ("Ik train hier ook").
create or replace function public.support_gym_request(p_request_id uuid, p_as_home boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  r public.gym_requests%rowtype;
  v_has_home boolean;
  v_count integer;
  v_needed integer := public.gym_setting('gym_request_threshold');
  v_gym uuid;
begin
  if uid is null then
    raise exception 'Je bent niet ingelogd';
  end if;

  perform pg_advisory_xact_lock(hashtext('gym_requests'));
  update public.gym_requests set status = 'expired' where status = 'pending' and expires_at < now();

  select * into r from public.gym_requests where id = p_request_id;
  if not found or r.status <> 'pending' then
    raise exception 'Deze aanvraag is niet meer open';
  end if;
  if exists (
    select 1 from public.gym_request_supporters s where s.request_id = p_request_id and s.user_id = uid
  ) then
    raise exception 'Je steunt deze aanvraag al';
  end if;

  select (home_gym_id is not null) into v_has_home from public.profiles where id = uid;

  insert into public.gym_request_supporters (request_id, user_id, wants_as_home)
  values (p_request_id, uid, coalesce(p_as_home, false) and not coalesce(v_has_home, false));

  select count(*)::integer into v_count from public.gym_request_supporters where request_id = p_request_id;

  if v_count >= v_needed then
    v_gym := public.approve_gym_request(p_request_id);
    return jsonb_build_object('result', 'approved', 'request_id', p_request_id, 'gym_id', v_gym,
                              'supporters', v_count, 'needed', v_needed);
  end if;
  return jsonb_build_object('result', 'supported', 'request_id', p_request_id,
                            'supporters', v_count, 'needed', v_needed);
end;
$$;

-- 6. Een nieuwe aanvraag doen. Ligt er al een aanvraag vlakbij, dan telt het als steun.
create or replace function public.create_gym_request(
  p_name text,
  p_city text,
  p_lat double precision,
  p_lon double precision,
  p_as_home boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_name text := trim(coalesce(p_name, ''));
  v_city text := nullif(trim(coalesce(p_city, '')), '');
  v_point extensions.geography;
  v_existing text;
  v_near uuid;
  v_open integer;
  v_has_home boolean;
  v_req_id uuid;
  v_count integer;
  v_needed integer := public.gym_setting('gym_request_threshold');
  v_gym uuid;
begin
  if uid is null then
    raise exception 'Je bent niet ingelogd';
  end if;
  if length(v_name) < 2 or length(v_name) > 80 then
    raise exception 'Vul een naam in van 2 tot 80 tekens';
  end if;
  if v_city is not null and length(v_city) > 60 then
    raise exception 'De plaatsnaam is te lang';
  end if;
  if p_lat is null or p_lon is null
     or p_lat not between 50.7 and 53.7 or p_lon not between 3.2 and 7.3 then
    raise exception 'Kies een plek in Nederland';
  end if;

  perform pg_advisory_xact_lock(hashtext('gym_requests'));
  update public.gym_requests set status = 'expired' where status = 'pending' and expires_at < now();

  v_point := extensions.st_setsrid(extensions.st_makepoint(p_lon, p_lat), 4326)::extensions.geography;

  -- Staat er al een gym vlakbij?
  select g.name into v_existing
    from public.gyms g
   where g.status = 'active'
     and extensions.st_dwithin(g.location, v_point, public.gym_setting('gym_min_distance_m'))
   order by extensions.st_distance(g.location, v_point)
   limit 1;
  if v_existing is not null then
    raise exception 'Deze gym staat er al: %', v_existing;
  end if;

  -- Ligt er al een open aanvraag vlakbij? Dan steun je die.
  select r.id into v_near
    from public.gym_requests r
   where r.status = 'pending'
     and extensions.st_dwithin(r.location, v_point, public.gym_setting('gym_request_merge_distance_m'))
   order by extensions.st_distance(r.location, v_point)
   limit 1;
  if v_near is not null then
    return public.support_gym_request(v_near, p_as_home);
  end if;

  select count(*)::integer into v_open
    from public.gym_requests where requested_by = uid and status = 'pending';
  if v_open >= public.gym_setting('gym_request_max_open') then
    raise exception 'Je hebt al % open aanvragen. Trek er een in of wacht tot er een live gaat.',
      public.gym_setting('gym_request_max_open');
  end if;

  select (home_gym_id is not null) into v_has_home from public.profiles where id = uid;

  insert into public.gym_requests (name, city, location, requested_by, expires_at)
  values (v_name, v_city, v_point, uid,
          now() + make_interval(days => public.gym_setting('gym_request_expiry_days')))
  returning id into v_req_id;

  insert into public.gym_request_supporters (request_id, user_id, wants_as_home)
  values (v_req_id, uid, coalesce(p_as_home, false) and not coalesce(v_has_home, false));

  select count(*)::integer into v_count from public.gym_request_supporters where request_id = v_req_id;

  if v_count >= v_needed then
    v_gym := public.approve_gym_request(v_req_id);
    return jsonb_build_object('result', 'approved', 'request_id', v_req_id, 'gym_id', v_gym,
                              'supporters', v_count, 'needed', v_needed);
  end if;
  return jsonb_build_object('result', 'created', 'request_id', v_req_id,
                            'supporters', v_count, 'needed', v_needed);
end;
$$;

-- 7. Je eigen aanvraag intrekken (alleen als niemand anders hem steunt).
create or replace function public.cancel_gym_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  r public.gym_requests%rowtype;
begin
  if uid is null then
    raise exception 'Je bent niet ingelogd';
  end if;
  perform pg_advisory_xact_lock(hashtext('gym_requests'));
  select * into r from public.gym_requests where id = p_request_id;
  if not found or r.requested_by <> uid then
    raise exception 'Aanvraag niet gevonden';
  end if;
  if r.status <> 'pending' then
    raise exception 'Deze aanvraag is niet meer open';
  end if;
  if (select count(*) from public.gym_request_supporters where request_id = p_request_id) > 1 then
    raise exception 'Anderen steunen deze aanvraag al, dus je kunt hem niet meer intrekken';
  end if;
  update public.gym_requests set status = 'cancelled' where id = p_request_id;
end;
$$;

-- 8. Open aanvragen in de buurt van een plek (voor het aanvraagscherm).
create or replace function public.gym_requests_nearby(
  p_lat double precision,
  p_lon double precision,
  p_radius_m integer default 300
)
returns table (
  id uuid,
  name text,
  city text,
  lat double precision,
  lon double precision,
  supporters integer,
  needed integer,
  supported_by_me boolean,
  distance_m double precision
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.id, r.name, r.city,
    extensions.st_y(r.location::extensions.geometry),
    extensions.st_x(r.location::extensions.geometry),
    (select count(*)::integer from public.gym_request_supporters s where s.request_id = r.id),
    public.gym_setting('gym_request_threshold'),
    exists (select 1 from public.gym_request_supporters s
             where s.request_id = r.id and s.user_id = (select auth.uid())),
    extensions.st_distance(
      r.location,
      extensions.st_setsrid(extensions.st_makepoint(p_lon, p_lat), 4326)::extensions.geography)
  from public.gym_requests r
  where r.status = 'pending'
    and r.expires_at > now()
    and (select auth.uid()) is not null
    and extensions.st_dwithin(
      r.location,
      extensions.st_setsrid(extensions.st_makepoint(p_lon, p_lat), 4326)::extensions.geography,
      least(p_radius_m, 5000))
  order by 9
  limit 30;
$$;

-- 9. Jouw aanvraag waar je op wacht als home gym (voor de "wachtstand" in de app).
create or replace function public.my_waiting_gym()
returns table (
  request_id uuid,
  request_name text,
  request_city text,
  supporters integer,
  needed integer,
  expires_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.id, r.name, r.city,
    (select count(*)::integer from public.gym_request_supporters s where s.request_id = r.id),
    public.gym_setting('gym_request_threshold'),
    r.expires_at
  from public.gym_requests r
  join public.gym_request_supporters me
    on me.request_id = r.id and me.user_id = (select auth.uid()) and me.wants_as_home
  where r.status = 'pending'
    and r.expires_at > now()
    and not exists (
      select 1 from public.profiles p where p.id = (select auth.uid()) and p.home_gym_id is not null)
  order by r.created_at
  limit 1;
$$;

-- 10. Al jouw aanvragen (zelf gedaan of gesteund) van de laatste 90 dagen.
create or replace function public.my_gym_requests()
returns table (
  request_id uuid,
  request_name text,
  request_city text,
  status text,
  supporters integer,
  needed integer,
  expires_at timestamptz,
  is_requester boolean,
  wants_as_home boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.id, r.name, r.city,
    case when r.status = 'pending' and r.expires_at <= now() then 'expired' else r.status end,
    (select count(*)::integer from public.gym_request_supporters s where s.request_id = r.id),
    public.gym_setting('gym_request_threshold'),
    r.expires_at,
    (r.requested_by = (select auth.uid())),
    me.wants_as_home
  from public.gym_requests r
  join public.gym_request_supporters me
    on me.request_id = r.id and me.user_id = (select auth.uid())
  where r.created_at > now() - interval '90 days'
  order by r.created_at desc;
$$;

-- 11. Rechten: alleen ingelogde gebruikers mogen deze functies aanroepen.
revoke all on function public.support_gym_request(uuid, boolean) from public, anon;
revoke all on function public.create_gym_request(text, text, double precision, double precision, boolean) from public, anon;
revoke all on function public.cancel_gym_request(uuid) from public, anon;
revoke all on function public.gym_requests_nearby(double precision, double precision, integer) from public, anon;
revoke all on function public.my_waiting_gym() from public, anon;
revoke all on function public.my_gym_requests() from public, anon;

grant execute on function public.support_gym_request(uuid, boolean) to authenticated;
grant execute on function public.create_gym_request(text, text, double precision, double precision, boolean) to authenticated;
grant execute on function public.cancel_gym_request(uuid) to authenticated;
grant execute on function public.gym_requests_nearby(double precision, double precision, integer) to authenticated;
grant execute on function public.my_waiting_gym() to authenticated;
grant execute on function public.my_gym_requests() to authenticated;
