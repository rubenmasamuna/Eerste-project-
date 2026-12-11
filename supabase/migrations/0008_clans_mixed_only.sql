-- Apex Society - clans zijn altijd gemengd; geslacht wordt niet meer gevraagd.
-- Draai dit bestand in de Supabase SQL Editor (na 0007). Het is veilig om het opnieuw te draaien.
-- Let op: hiermee verdwijnt de kolom "gender" uit profiles (met de ingevulde waarden) en
-- de kolom "kind" uit clans. Leiders bepalen zelf wie erin komt via uitnodigen en goedkeuren.

-- 1. Sloten op het profiel: alleen nog het slot op home gym wisselen -------------------------
create or replace function public.guard_profile_clan_rules()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.home_gym_id is not null
     and new.home_gym_id is distinct from old.home_gym_id
     and current_user in ('authenticated', 'anon') then
    raise exception 'Wisselen van home gym kan nog niet.';
  end if;
  return new;
end;
$$;

-- 2. Functies zonder type- en geslachtscontrole ----------------------------------------------
create or replace function public._join_clan(p_user uuid, p_clan uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c record;
  p record;
begin
  select * into c from public.clans where id = p_clan for update;
  if not found then
    raise exception 'Deze clan bestaat niet meer.';
  end if;

  select home_gym_id into p from public.profiles where id = p_user;
  if p.home_gym_id is distinct from c.gym_id then
    raise exception 'Deze clan hoort bij een andere gym dan jouw home gym.';
  end if;
  if exists (select 1 from public.clan_members where user_id = p_user and clan_id = p_clan) then
    raise exception 'Je zit al in deze clan.';
  end if;
  if (select count(*) from public.clan_members where clan_id = p_clan) >= public.gym_setting('clan_max_members') then
    raise exception 'Deze clan is vol.';
  end if;

  perform public._leave_clan(p_user);
  insert into public.clan_members (clan_id, user_id) values (p_clan, p_user);
  delete from public.clan_join_requests where user_id = p_user and kind = 'request';
end;
$$;
revoke all on function public._join_clan(uuid, uuid) from public, anon, authenticated;

drop function if exists public.create_clan(text, text);
create or replace function public.create_clan(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_gym uuid;
  v_clan uuid;
begin
  if uid is null then
    raise exception 'Je bent niet ingelogd';
  end if;
  if char_length(v_name) < 3 or char_length(v_name) > 24 then
    raise exception 'Een clannaam heeft 3 tot 24 tekens.';
  end if;
  if v_name !~ '^[A-Za-z0-9À-ÿ _.&''-]+$' then
    raise exception 'Gebruik alleen letters, cijfers, spaties en . - _ & in de clannaam.';
  end if;
  if not public.is_name_allowed(v_name) then
    raise exception 'Deze naam is niet toegestaan. Kies een andere.';
  end if;

  select home_gym_id into v_gym from public.profiles where id = uid;
  if v_gym is null then
    raise exception 'Je hebt eerst een home gym nodig om een clan te starten.';
  end if;

  perform pg_advisory_xact_lock(hashtext('clans:' || v_gym::text));
  if (select count(*) from public.clans where gym_id = v_gym) >= public.gym_setting('clan_max_per_gym') then
    raise exception 'Deze gym heeft het maximum aantal clans bereikt. Aan het eind van het seizoen komt er ruimte vrij.';
  end if;
  if exists (select 1 from public.clans where gym_id = v_gym and lower(name) = lower(v_name)) then
    raise exception 'Er is al een clan met deze naam in jouw gym.';
  end if;

  perform public._leave_clan(uid);
  insert into public.clans (gym_id, name, leader_id) values (v_gym, v_name, uid)
  returning id into v_clan;
  insert into public.clan_members (clan_id, user_id) values (v_clan, uid);
  delete from public.clan_join_requests where user_id = uid and kind = 'request';
  return v_clan;
end;
$$;

create or replace function public.request_join_clan(p_clan_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  c record;
  p record;
  v_id uuid;
begin
  if uid is null then
    raise exception 'Je bent niet ingelogd';
  end if;
  select * into c from public.clans where id = p_clan_id;
  if not found then
    raise exception 'Deze clan bestaat niet meer.';
  end if;
  select home_gym_id into p from public.profiles where id = uid;
  if p.home_gym_id is distinct from c.gym_id then
    raise exception 'Deze clan hoort bij een andere gym dan jouw home gym.';
  end if;
  if exists (select 1 from public.clan_members where user_id = uid and clan_id = p_clan_id) then
    raise exception 'Je zit al in deze clan.';
  end if;
  if (select count(*) from public.clan_members where clan_id = p_clan_id) >= public.gym_setting('clan_max_members') then
    raise exception 'Deze clan is vol.';
  end if;
  if exists (select 1 from public.clan_join_requests where clan_id = p_clan_id and user_id = uid and kind = 'invite') then
    raise exception 'Deze clan heeft je al uitgenodigd. Accepteer de uitnodiging.';
  end if;
  if exists (select 1 from public.clan_join_requests where user_id = uid and kind = 'request') then
    raise exception 'Je hebt al een open aanvraag. Trek die eerst in.';
  end if;

  insert into public.clan_join_requests (clan_id, user_id, kind)
  values (p_clan_id, uid, 'request')
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.invite_to_clan(p_username text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  c record;
  t record;
  v_id uuid;
begin
  if uid is null then
    raise exception 'Je bent niet ingelogd';
  end if;
  select c2.* into c
  from public.clans c2
  where c2.leader_id = uid and exists (select 1 from public.clan_members m where m.clan_id = c2.id and m.user_id = uid);
  if not found then
    raise exception 'Alleen de leider van een clan kan uitnodigen.';
  end if;

  select id, home_gym_id into t from public.profiles where lower(username) = lower(btrim(coalesce(p_username, '')));
  if not found then
    raise exception 'Geen speler gevonden met die gebruikersnaam.';
  end if;
  if t.home_gym_id is distinct from c.gym_id then
    raise exception 'Deze speler traint bij een andere gym.';
  end if;
  if exists (select 1 from public.clan_members where clan_id = c.id and user_id = t.id) then
    raise exception 'Deze speler zit al in jouw clan.';
  end if;
  if (select count(*) from public.clan_members where clan_id = c.id) >= public.gym_setting('clan_max_members') then
    raise exception 'Je clan is vol.';
  end if;
  if exists (select 1 from public.clan_join_requests where clan_id = c.id and user_id = t.id) then
    raise exception 'Er staat al een aanvraag of uitnodiging open voor deze speler.';
  end if;
  if (select count(*) from public.clan_join_requests where clan_id = c.id and kind = 'invite')
       >= public.gym_setting('clan_max_pending_invites') then
    raise exception 'Je hebt al te veel openstaande uitnodigingen. Wacht tot er een is beantwoord.';
  end if;

  insert into public.clan_join_requests (clan_id, user_id, kind)
  values (c.id, t.id, 'invite')
  returning id into v_id;
  return v_id;
end;
$$;

-- 3. Leesfuncties zonder type ----------------------------------------------------------------
drop function if exists public.clans_in_gym(uuid);
create or replace function public.clans_in_gym(p_gym_id uuid)
returns table (
  id uuid, name text, member_count integer, max_members integer,
  leader_username text, has_request boolean, has_invite boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name,
    (select count(*)::integer from public.clan_members m where m.clan_id = c.id),
    public.gym_setting('clan_max_members'),
    (select p.username from public.profiles p where p.id = c.leader_id),
    exists (select 1 from public.clan_join_requests r where r.clan_id = c.id and r.user_id = auth.uid() and r.kind = 'request'),
    exists (select 1 from public.clan_join_requests r where r.clan_id = c.id and r.user_id = auth.uid() and r.kind = 'invite')
  from public.clans c
  where c.gym_id = p_gym_id
  order by 3 desc, c.name
  limit 100;
$$;

drop function if exists public.my_clan();
create or replace function public.my_clan()
returns table (
  id uuid, name text, gym_id uuid, gym_name text, gym_city text,
  member_count integer, max_members integer, is_leader boolean, pending_requests integer,
  clan_points integer, clan_score numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name, c.gym_id, g.name, g.city,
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

drop function if exists public.my_invites();
create or replace function public.my_invites()
returns table (request_id uuid, clan_id uuid, clan_name text, member_count integer, invited_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.clan_id, c.name,
    (select count(*)::integer from public.clan_members m where m.clan_id = c.id),
    r.created_at
  from public.clan_join_requests r
  join public.clans c on c.id = r.clan_id
  where r.user_id = auth.uid() and r.kind = 'invite'
  order by r.created_at desc;
$$;

-- 4. Rechten voor de opnieuw gemaakte functies -----------------------------------------------
do $$
declare
  f text;
begin
  foreach f in array array[
    'create_clan(text)',
    'clans_in_gym(uuid)',
    'my_clan()',
    'my_invites()'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- 5. Oude hulpfunctie en kolommen opruimen ---------------------------------------------------
drop function if exists public._clan_kind_ok(text, text);
alter table public.clans drop column if exists kind;
alter table public.profiles drop constraint if exists profiles_gender_check;
alter table public.profiles drop column if exists gender;
