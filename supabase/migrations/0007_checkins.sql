-- Apex Society - stap 6: GPS-check-ins en punten.
-- Draai dit bestand in de Supabase SQL Editor (na 0006). Het is veilig om het opnieuw te draaien.

-- 1. Instellingen -----------------------------------------------------------------------------
insert into public.app_settings (key, value) values
  ('checkin_radius_m', 150),        -- binnen zoveel meter van je home gym mag je inchecken
  ('checkin_max_accuracy_m', 100),  -- de GPS mag hoogstens zoveel meter onnauwkeurig zijn
  ('checkin_points', 10)            -- punten per check-in
on conflict (key) do nothing;

-- 2. Tabel ------------------------------------------------------------------------------------
-- We bewaren NIET waar je was (geen coordinaten), alleen de afstand tot je gym op dat moment.
create table if not exists public.checkins (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  gym_id        uuid not null references public.gyms (id),
  clan_id       uuid references public.clans (id) on delete set null, -- clan op het moment van inchecken
  checked_in_at timestamptz not null default now(),
  local_day     date not null,                                        -- dag in Nederlandse tijd
  distance_m    integer not null,
  points        integer not null,
  unique (user_id, local_day)                                         -- maximaal 1 per dag
);
create index if not exists checkins_user_idx on public.checkins (user_id);
create index if not exists checkins_clan_idx on public.checkins (clan_id);

alter table public.checkins enable row level security;
revoke all on public.checkins from anon, authenticated;

-- 3. Inchecken --------------------------------------------------------------------------------
-- Geeft een jsonb terug:
--   {result:'ok', points, distance_m, total_points, total_checkins}
--   {result:'too_far', distance_m, radius_m}
--   {result:'already'}
-- Andere problemen (geen home gym, nepplek, slechte GPS) komen als foutmelding.
create or replace function public.check_in(
  p_lat double precision,
  p_lon double precision,
  p_accuracy_m double precision default null,
  p_mocked boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_gym uuid;
  v_clan uuid;
  v_dist integer;
  v_radius integer := public.gym_setting('checkin_radius_m');
  v_points integer := public.gym_setting('checkin_points');
  v_day date := (now() at time zone 'Europe/Amsterdam')::date;
  v_total_points integer;
  v_total_checkins integer;
begin
  if uid is null then
    raise exception 'Je bent niet ingelogd';
  end if;
  if p_lat is null or p_lon is null or p_lat not between -90 and 90 or p_lon not between -180 and 180 then
    raise exception 'Je locatie kon niet worden bepaald. Probeer het opnieuw.';
  end if;
  if coalesce(p_mocked, false) then
    raise exception 'Een nep-locatie is niet toegestaan. Zet die uit en probeer het opnieuw.';
  end if;
  if p_accuracy_m is not null and p_accuracy_m > public.gym_setting('checkin_max_accuracy_m') then
    raise exception 'Je GPS is nu te onnauwkeurig (%). Ga naar buiten of wacht even en probeer het opnieuw.',
      round(p_accuracy_m)::text || ' m';
  end if;

  select home_gym_id into v_gym from public.profiles where id = uid;
  if v_gym is null then
    raise exception 'Je hebt eerst een home gym nodig om in te checken.';
  end if;

  if exists (select 1 from public.checkins where user_id = uid and local_day = v_day) then
    return jsonb_build_object('result', 'already');
  end if;

  select round(extensions.st_distance(
           g.location,
           extensions.st_setsrid(extensions.st_makepoint(p_lon, p_lat), 4326)::extensions.geography
         ))::integer
    into v_dist
  from public.gyms g
  where g.id = v_gym;

  if v_dist is null or v_dist > v_radius then
    return jsonb_build_object('result', 'too_far', 'distance_m', v_dist, 'radius_m', v_radius);
  end if;

  select clan_id into v_clan from public.clan_members where user_id = uid;

  insert into public.checkins (user_id, gym_id, clan_id, local_day, distance_m, points)
  values (uid, v_gym, v_clan, v_day, v_dist, v_points)
  on conflict (user_id, local_day) do nothing;
  if not found then
    return jsonb_build_object('result', 'already');
  end if;

  select coalesce(sum(points), 0)::integer, count(*)::integer
    into v_total_points, v_total_checkins
  from public.checkins where user_id = uid;

  return jsonb_build_object(
    'result', 'ok',
    'points', v_points,
    'distance_m', v_dist,
    'total_points', v_total_points,
    'total_checkins', v_total_checkins
  );
end;
$$;

-- 4. Eigen stand ------------------------------------------------------------------------------
create or replace function public.my_checkin_stats()
returns table (total_checkins integer, total_points integer, checked_in_today boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select
    count(*)::integer,
    coalesce(sum(c.points), 0)::integer,
    coalesce(bool_or(c.local_day = (now() at time zone 'Europe/Amsterdam')::date), false)
  from public.checkins c
  where c.user_id = auth.uid();
$$;

-- 5. Clanscore op het clanscherm --------------------------------------------------------------
-- Punten van de clan (check-ins die voor deze clan zijn gedaan) gedeeld door het aantal leden.
drop function if exists public.my_clan();
create or replace function public.my_clan()
returns table (
  id uuid, name text, kind text, gym_id uuid, gym_name text, gym_city text,
  member_count integer, max_members integer, is_leader boolean, pending_requests integer,
  clan_points integer, clan_score numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name, c.kind, c.gym_id, g.name, g.city,
    (select count(*)::integer from public.clan_members m2 where m2.clan_id = c.id),
    public.gym_setting('clan_max_members'),
    c.leader_id = auth.uid(),
    case when c.leader_id = auth.uid()
      then (select count(*)::integer from public.clan_join_requests r where r.clan_id = c.id)
      else 0 end,
    (select coalesce(sum(k.points), 0)::integer from public.checkins k where k.clan_id = c.id),
    round(
      (select coalesce(sum(k.points), 0) from public.checkins k where k.clan_id = c.id)::numeric
      / greatest((select count(*) from public.clan_members m3 where m3.clan_id = c.id), 1),
      1)
  from public.clan_members m
  join public.clans c on c.id = m.clan_id
  join public.gyms g on g.id = c.gym_id
  where m.user_id = auth.uid();
$$;

-- Rechten: alleen ingelogde gebruikers.
do $$
declare
  f text;
begin
  foreach f in array array[
    'check_in(double precision, double precision, double precision, boolean)',
    'my_checkin_stats()',
    'my_clan()'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
