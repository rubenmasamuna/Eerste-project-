-- Stap 5: clans.
-- Draai dit bestand in de Supabase SQL Editor (na 0005). Het is veilig om het opnieuw te draaien.
--
-- Wat zit erin:
--   1. Geslacht in het profiel (man / vrouw / zeg ik liever niet)
--   2. Naamfilter (lijst met verboden woorden) voor clannamen en gebruikersnamen
--   3. Slot op home gym wisselen en op geslacht wijzigen als dat de clan raakt
--   4. Tabellen: clans, clan_members, clan_join_requests (alleen bereikbaar via functies)
--   5. Functies voor de app: aanmaken, aanvragen, uitnodigen, goedkeuren, verlaten

-- 1. Geslacht ---------------------------------------------------------------------------------
alter table public.profiles add column if not exists gender text;
alter table public.profiles drop constraint if exists profiles_gender_check;
alter table public.profiles
  add constraint profiles_gender_check check (gender is null or gender in ('male', 'female', 'undisclosed'));

-- 2. Instellingen -----------------------------------------------------------------------------
insert into public.app_settings (key, value) values
  ('clan_max_members', 25),
  ('clan_max_per_gym', 100),
  ('clan_max_pending_invites', 10)
on conflict (key) do nothing;

-- 3. Naamfilter -------------------------------------------------------------------------------
create table if not exists public.banned_words (
  word text primary key,
  created_at timestamptz not null default now()
);
alter table public.banned_words enable row level security;
revoke all on public.banned_words from anon, authenticated;

-- Maakt een naam "plat": kleine letters, cijfertrucjes (n4zi -> nazi), geen spaties of tekens,
-- en herhaalde letters worden 1 letter (fuuuck -> fuck).
create or replace function public.normalize_name(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(
    regexp_replace(
      translate(
        lower(coalesce(p, '')),
        '0134578@$!|áàäâéèëêíìïîóòöôúùüûçñ',
        'oieastbasiiaaaaeeeeiiiioooouuuucn'
      ),
      '[^a-z]', '', 'g'
    ),
    '(.)\1+', '\1', 'g'
  );
$$;

create or replace function public.is_name_allowed(p text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1
    from public.banned_words w
    where length(public.normalize_name(w.word)) >= 3
      and position(public.normalize_name(w.word) in public.normalize_name(p)) > 0
  );
$$;
revoke all on function public.is_name_allowed(text) from public, anon;
grant execute on function public.is_name_allowed(text) to authenticated;

insert into public.banned_words (word) values
  ('nazi'), ('hitler'), ('nsdap'), ('siegheil'), ('whitepower'), ('whitepride'), ('gaskamer'),
  ('nigger'), ('nigga'), ('neger'), ('zandneger'), ('bosneger'), ('faggot'), ('retard'),
  ('fuck'), ('shit'), ('bitch'), ('cunt'), ('whore'), ('slut'), ('pussy'), ('asshole'), ('bastard'),
  ('rapist'), ('pedo'), ('paedo'), ('molest'), ('terrorist'),
  ('kanker'), ('kankerhoer'), ('teringlijer'), ('tyfuslijer'), ('klootzak'), ('hoer'), ('sletje'),
  ('mongool'), ('debiel'), ('neuken'), ('pedofiel'), ('verkrachter'), ('verkrachten'),
  ('kutmarokkaan'), ('kutjood'), ('kankerjood'), ('gasjood'), ('makak')
on conflict (word) do nothing;

-- Controle op nieuwe en gewijzigde gebruikersnamen (bestaande namen blijven ongemoeid).
create or replace function public.check_username_allowed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.username is not null
     and (tg_op = 'INSERT' or new.username is distinct from old.username)
     and not public.is_name_allowed(new.username) then
    raise exception 'Deze gebruikersnaam is niet toegestaan. Kies een andere.';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_check_username on public.profiles;
create trigger profiles_check_username
  before insert or update of username on public.profiles
  for each row execute function public.check_username_allowed();

-- 4. Clan-tabellen ----------------------------------------------------------------------------
-- Let op voor stap 12 (account verwijderen): eerst public._leave_clan(<gebruiker>) aanroepen.
create table if not exists public.clans (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms (id) on delete cascade,
  name text not null check (char_length(name) between 3 and 24),
  kind text not null default 'mixed' check (kind in ('mixed', 'women', 'men')),
  leader_id uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);
create unique index if not exists clans_gym_name_unique on public.clans (gym_id, lower(name));
create index if not exists clans_gym_idx on public.clans (gym_id);

create table if not exists public.clan_members (
  clan_id uuid not null references public.clans (id) on delete cascade,
  user_id uuid primary key references public.profiles (id) on delete cascade, -- 1 clan per gebruiker
  joined_at timestamptz not null default now()
);
create index if not exists clan_members_clan_idx on public.clan_members (clan_id);

-- Open aanvragen ("request": speler wil erin) en uitnodigingen ("invite": leider nodigt uit).
-- Een rij bestaat alleen zolang hij openstaat.
create table if not exists public.clan_join_requests (
  id uuid primary key default gen_random_uuid(),
  clan_id uuid not null references public.clans (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('request', 'invite')),
  created_at timestamptz not null default now(),
  unique (clan_id, user_id)
);
-- Maximaal 1 open aanvraag per account.
create unique index if not exists clan_one_open_request
  on public.clan_join_requests (user_id) where kind = 'request';

alter table public.clans enable row level security;
alter table public.clan_members enable row level security;
alter table public.clan_join_requests enable row level security;
revoke all on public.clans, public.clan_members, public.clan_join_requests from anon, authenticated;

-- 5. Sloten op het profiel --------------------------------------------------------------------
create or replace function public.guard_profile_clan_rules()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Home gym wisselen kan nog niet via de app (komt bij de seizoenen). Alleen de allereerste keer mag.
  -- Het beheer in de SQL Editor en de eigen functies van de database zijn hiervan uitgezonderd.
  if old.home_gym_id is not null
     and new.home_gym_id is distinct from old.home_gym_id
     and current_user in ('authenticated', 'anon') then
    raise exception 'Wisselen van home gym kan nog niet.';
  end if;

  -- Geslacht wijzigen mag niet als je in een clan zit waar je dan niet meer in past.
  if new.gender is distinct from old.gender and exists (
    select 1
    from public.clan_members m
    join public.clans c on c.id = m.clan_id
    where m.user_id = new.id
      and ((c.kind = 'women' and new.gender is distinct from 'female')
        or (c.kind = 'men' and new.gender is distinct from 'male'))
  ) then
    raise exception 'Verlaat eerst je clan voordat je dit wijzigt.';
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_guard_clan_rules on public.profiles;
create trigger profiles_guard_clan_rules
  before update on public.profiles
  for each row execute function public.guard_profile_clan_rules();

-- 6. Interne hulpfuncties (niet aanroepbaar vanuit de app) ------------------------------------
create or replace function public._clan_kind_ok(p_kind text, p_gender text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case p_kind
    when 'mixed' then true
    when 'women' then p_gender = 'female'
    when 'men' then p_gender = 'male'
    else false
  end;
$$;
revoke all on function public._clan_kind_ok(text, text) from public, anon, authenticated;

-- Haalt een gebruiker uit zijn clan. Verlaat de leider, dan komt de opvolger (of anders het
-- langstzittende lid) aan het roer. Een lege clan wordt opgeruimd.
create or replace function public._leave_clan(p_user uuid, p_successor uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clan uuid;
  v_leader uuid;
  v_new uuid;
begin
  select clan_id into v_clan from public.clan_members where user_id = p_user;
  if v_clan is null then
    return;
  end if;

  select leader_id into v_leader from public.clans where id = v_clan for update;
  delete from public.clan_members where user_id = p_user;

  if not exists (select 1 from public.clan_members where clan_id = v_clan) then
    delete from public.clans where id = v_clan;
    return;
  end if;

  if v_leader = p_user then
    if p_successor is not null
       and exists (select 1 from public.clan_members where clan_id = v_clan and user_id = p_successor) then
      v_new := p_successor;
    else
      select user_id into v_new
      from public.clan_members
      where clan_id = v_clan
      order by joined_at, user_id
      limit 1;
    end if;
    update public.clans set leader_id = v_new where id = v_clan;
  end if;
end;
$$;
revoke all on function public._leave_clan(uuid, uuid) from public, anon, authenticated;

-- Voegt een gebruiker toe aan een clan en controleert alle regels. Zit hij in een andere clan,
-- dan verlaat hij die (wisselen).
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

  select home_gym_id, gender into p from public.profiles where id = p_user;
  if p.home_gym_id is distinct from c.gym_id then
    raise exception 'Deze clan hoort bij een andere gym dan jouw home gym.';
  end if;
  if not public._clan_kind_ok(c.kind, p.gender) then
    raise exception 'Je kunt niet in een clan van dit type.';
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

-- 7. Functies voor de app ---------------------------------------------------------------------
create or replace function public.create_clan(p_name text, p_kind text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  p record;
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
  if p_kind not in ('mixed', 'women', 'men') then
    raise exception 'Kies een geldig type clan.';
  end if;

  select home_gym_id, gender into p from public.profiles where id = uid;
  if p.home_gym_id is null then
    raise exception 'Je hebt eerst een home gym nodig om een clan te starten.';
  end if;
  if p.gender is null then
    raise exception 'Vul eerst je geslacht in je profiel in.';
  end if;
  if not public._clan_kind_ok(p_kind, p.gender) then
    raise exception 'Met jouw profielinstelling kun je geen clan van dit type starten.';
  end if;

  perform pg_advisory_xact_lock(hashtext('clans:' || p.home_gym_id::text));
  if (select count(*) from public.clans where gym_id = p.home_gym_id) >= public.gym_setting('clan_max_per_gym') then
    raise exception 'Deze gym heeft het maximum aantal clans bereikt. Aan het eind van het seizoen komt er ruimte vrij.';
  end if;
  if exists (select 1 from public.clans where gym_id = p.home_gym_id and lower(name) = lower(v_name)) then
    raise exception 'Er is al een clan met deze naam in jouw gym.';
  end if;

  perform public._leave_clan(uid);
  insert into public.clans (gym_id, name, kind, leader_id)
  values (p.home_gym_id, v_name, p_kind, uid)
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
  select home_gym_id, gender into p from public.profiles where id = uid;
  if p.home_gym_id is distinct from c.gym_id then
    raise exception 'Deze clan hoort bij een andere gym dan jouw home gym.';
  end if;
  if p.gender is null or not public._clan_kind_ok(c.kind, p.gender) then
    raise exception 'Je kunt niet in een clan van dit type.';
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

-- Trekt een aanvraag of uitnodiging in (door de speler zelf) of wijst hem af (door de leider).
create or replace function public.cancel_join_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  r record;
begin
  select r2.*, c.leader_id into r
  from public.clan_join_requests r2
  join public.clans c on c.id = r2.clan_id
  where r2.id = p_request_id;
  if not found then
    return;
  end if;
  if r.user_id <> uid and r.leader_id <> uid then
    raise exception 'Dit mag je niet doen.';
  end if;
  delete from public.clan_join_requests where id = p_request_id;
end;
$$;

create or replace function public.decide_join_request(p_request_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  r record;
begin
  select r2.*, c.leader_id into r
  from public.clan_join_requests r2
  join public.clans c on c.id = r2.clan_id
  where r2.id = p_request_id and r2.kind = 'request';
  if not found then
    raise exception 'Deze aanvraag bestaat niet meer.';
  end if;
  if r.leader_id <> uid then
    raise exception 'Alleen de leider kan aanvragen beoordelen.';
  end if;
  if p_accept then
    perform public._join_clan(r.user_id, r.clan_id);
  end if;
  delete from public.clan_join_requests where id = p_request_id;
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

  select id, home_gym_id, gender into t from public.profiles where lower(username) = lower(btrim(coalesce(p_username, '')));
  if not found then
    raise exception 'Geen speler gevonden met die gebruikersnaam.';
  end if;
  if t.home_gym_id is distinct from c.gym_id then
    raise exception 'Deze speler traint bij een andere gym.';
  end if;
  if t.gender is null or not public._clan_kind_ok(c.kind, t.gender) then
    raise exception 'Deze speler kan niet worden uitgenodigd voor deze clan.';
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

create or replace function public.answer_invite(p_request_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  r record;
begin
  select * into r from public.clan_join_requests
  where id = p_request_id and user_id = uid and kind = 'invite';
  if not found then
    raise exception 'Deze uitnodiging bestaat niet meer.';
  end if;
  if p_accept then
    perform public._join_clan(uid, r.clan_id);
  end if;
  delete from public.clan_join_requests where id = p_request_id;
end;
$$;

create or replace function public.leave_clan(p_successor uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Je bent niet ingelogd';
  end if;
  perform public._leave_clan(auth.uid(), p_successor);
end;
$$;

-- Lezen ----------------------------------------------------------------------------------------
create or replace function public.clans_in_gym(p_gym_id uuid)
returns table (
  id uuid, name text, kind text, member_count integer, max_members integer,
  leader_username text, has_request boolean, has_invite boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name, c.kind,
    (select count(*)::integer from public.clan_members m where m.clan_id = c.id),
    public.gym_setting('clan_max_members'),
    (select p.username from public.profiles p where p.id = c.leader_id),
    exists (select 1 from public.clan_join_requests r where r.clan_id = c.id and r.user_id = auth.uid() and r.kind = 'request'),
    exists (select 1 from public.clan_join_requests r where r.clan_id = c.id and r.user_id = auth.uid() and r.kind = 'invite')
  from public.clans c
  where c.gym_id = p_gym_id
  order by 4 desc, c.name
  limit 100;
$$;

create or replace function public.my_clan()
returns table (
  id uuid, name text, kind text, gym_id uuid, gym_name text, gym_city text,
  member_count integer, max_members integer, is_leader boolean, pending_requests integer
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
      else 0 end
  from public.clan_members m
  join public.clans c on c.id = m.clan_id
  join public.gyms g on g.id = c.gym_id
  where m.user_id = auth.uid();
$$;

-- Ledenlijst. Gewicht zie je alleen als het openbaar is, of als je zelf in die clan zit.
create or replace function public.clan_member_list(p_clan_id uuid)
returns table (
  user_id uuid, username text, avatar_url text, is_leader boolean, joined_at timestamptz, weight_kg numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id, p.username, p.avatar_url, c.leader_id = m.user_id, m.joined_at,
    case when p.weight_public
           or exists (select 1 from public.clan_members me where me.clan_id = p_clan_id and me.user_id = auth.uid())
         then p.weight_kg end
  from public.clan_members m
  join public.clans c on c.id = m.clan_id
  join public.profiles p on p.id = m.user_id
  where m.clan_id = p_clan_id
  order by (c.leader_id = m.user_id) desc, m.joined_at;
$$;

create or replace function public.my_join_request()
returns table (request_id uuid, clan_id uuid, clan_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.clan_id, c.name
  from public.clan_join_requests r
  join public.clans c on c.id = r.clan_id
  where r.user_id = auth.uid() and r.kind = 'request';
$$;

create or replace function public.my_invites()
returns table (request_id uuid, clan_id uuid, clan_name text, clan_kind text, member_count integer, invited_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.clan_id, c.name, c.kind,
    (select count(*)::integer from public.clan_members m where m.clan_id = c.id),
    r.created_at
  from public.clan_join_requests r
  join public.clans c on c.id = r.clan_id
  where r.user_id = auth.uid() and r.kind = 'invite'
  order by r.created_at desc;
$$;

-- Voor de leider: open aanvragen en verstuurde uitnodigingen van zijn clan.
create or replace function public.clan_open_requests(p_clan_id uuid)
returns table (request_id uuid, user_id uuid, username text, avatar_url text, kind text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.user_id, p.username, p.avatar_url, r.kind, r.created_at
  from public.clan_join_requests r
  join public.profiles p on p.id = r.user_id
  where r.clan_id = p_clan_id
    and exists (select 1 from public.clans c where c.id = p_clan_id and c.leader_id = auth.uid())
  order by r.created_at;
$$;

-- Rechten: alleen ingelogde gebruikers mogen deze functies aanroepen.
do $$
declare
  f text;
begin
  foreach f in array array[
    'create_clan(text, text)',
    'request_join_clan(uuid)',
    'cancel_join_request(uuid)',
    'decide_join_request(uuid, boolean)',
    'invite_to_clan(text)',
    'answer_invite(uuid, boolean)',
    'leave_clan(uuid)',
    'clans_in_gym(uuid)',
    'my_clan()',
    'clan_member_list(uuid)',
    'my_join_request()',
    'my_invites()',
    'clan_open_requests(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
