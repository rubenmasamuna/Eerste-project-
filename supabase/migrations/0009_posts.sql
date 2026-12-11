-- Apex Society - berichten op je profiel (Facebook-stijl): tekst met of zonder foto, likes en reacties.
-- Draai dit bestand in de Supabase SQL Editor (na 0008). Het is veilig om het opnieuw te draaien.
--
-- Zichtbaarheid per bericht:
--   clan   = alleen leden van de clan waar de auteur in zat op het moment van posten
--   gym    = iedereen met dezelfde home gym als de auteur
--   public = elke ingelogde gebruiker
-- De auteur ziet zijn eigen berichten altijd.

-- 1. Tabellen ---------------------------------------------------------------------------------
create table if not exists public.posts (
  id          uuid primary key default gen_random_uuid(),
  author_id   uuid not null references public.profiles (id) on delete cascade,
  body        text not null default '' check (char_length(body) <= 2000),
  image_path  text,
  visibility  text not null default 'clan' check (visibility in ('clan', 'gym', 'public')),
  gym_id      uuid references public.gyms (id) on delete set null,
  clan_id     uuid references public.clans (id) on delete set null,
  created_at  timestamptz not null default now(),
  check (body <> '' or image_path is not null)
);
create index if not exists posts_author_idx on public.posts (author_id, created_at desc);

create table if not exists public.post_likes (
  post_id    uuid not null references public.posts (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.post_comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists post_comments_post_idx on public.post_comments (post_id, created_at);

alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_comments enable row level security;
revoke all on public.posts, public.post_likes, public.post_comments from anon, authenticated;

-- 2. Woordenfilter voor lopende tekst ---------------------------------------------------------
-- Kijkt per woord (niet over woorden heen, anders geeft lange tekst te veel valse meldingen).
create or replace function public.is_text_allowed(p text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1
    from regexp_split_to_table(lower(coalesce(p, '')), '[^a-z0-9@$!|áàäâéèëêíìïîóòöôúùüûçñ]+') as t(tok)
    join public.banned_words w
      on length(public.normalize_name(w.word)) >= 3
     and position(public.normalize_name(w.word) in public.normalize_name(t.tok)) > 0
    where t.tok <> ''
  );
$$;
revoke all on function public.is_text_allowed(text) from public, anon, authenticated;

-- 3. Wie mag een bericht zien? ----------------------------------------------------------------
create or replace function public._can_view_post(p_post uuid, p_viewer uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.posts p
    where p.id = p_post
      and (
        p.author_id = p_viewer
        or p.visibility = 'public'
        or (p.visibility = 'gym'
            and p.gym_id is not null
            and p.gym_id = (select home_gym_id from public.profiles where id = p_viewer))
        or (p.visibility = 'clan'
            and p.clan_id is not null
            and exists (select 1 from public.clan_members m where m.clan_id = p.clan_id and m.user_id = p_viewer))
      )
  );
$$;
revoke all on function public._can_view_post(uuid, uuid) from public, anon, authenticated;

-- Voor de opslag: mag ik de foto bij dit pad zien?
create or replace function public.can_view_post_image(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.posts p
    where p.image_path = p_name and public._can_view_post(p.id, auth.uid())
  );
$$;
revoke all on function public.can_view_post_image(text) from public, anon;
grant execute on function public.can_view_post_image(text) to authenticated;

-- 4. Opslag voor foto's bij berichten (privé, signed URLs) -----------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-images', 'post-images', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Postfotos: eigen map uploaden" on storage.objects;
create policy "Postfotos: eigen map uploaden"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'post-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Postfotos: zien" on storage.objects;
create policy "Postfotos: zien"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'post-images'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or public.can_view_post_image(name))
  );

drop policy if exists "Postfotos: eigen map verwijderen" on storage.objects;
create policy "Postfotos: eigen map verwijderen"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'post-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 5. Berichten plaatsen en verwijderen --------------------------------------------------------
create or replace function public.create_post(p_body text, p_image_path text, p_visibility text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_body text := btrim(coalesce(p_body, ''));
  v_gym uuid;
  v_clan uuid;
  v_id uuid;
begin
  if uid is null then
    raise exception 'Je bent niet ingelogd';
  end if;
  if v_body = '' and p_image_path is null then
    raise exception 'Schrijf iets of kies een foto.';
  end if;
  if char_length(v_body) > 2000 then
    raise exception 'Je bericht is te lang (maximaal 2000 tekens).';
  end if;
  if p_visibility not in ('clan', 'gym', 'public') then
    raise exception 'Kies wie je bericht mag zien.';
  end if;
  if not public.is_text_allowed(v_body) then
    raise exception 'Je bericht bevat woorden die niet zijn toegestaan.';
  end if;

  select home_gym_id into v_gym from public.profiles where id = uid;
  if v_gym is null then
    raise exception 'Je hebt eerst een home gym nodig om te posten.';
  end if;
  select clan_id into v_clan from public.clan_members where user_id = uid;
  if p_visibility = 'clan' and v_clan is null then
    raise exception 'Je zit in geen clan. Kies "Mijn gym" of "Openbaar".';
  end if;

  if p_image_path is not null then
    if split_part(p_image_path, '/', 1) <> uid::text
       or not exists (select 1 from storage.objects o where o.bucket_id = 'post-images' and o.name = p_image_path) then
      raise exception 'De foto is niet gevonden. Probeer het opnieuw.';
    end if;
  end if;

  if (select count(*) from public.posts where author_id = uid and created_at > now() - interval '10 minutes') >= 10 then
    raise exception 'Je plaatst te snel. Wacht even en probeer het opnieuw.';
  end if;

  insert into public.posts (author_id, body, image_path, visibility, gym_id, clan_id)
  values (uid, v_body, p_image_path, p_visibility, v_gym, v_clan)
  returning id into v_id;
  return v_id;
end;
$$;

-- Geeft het fotopad terug (of null) zodat de app de foto uit de opslag kan halen.
create or replace function public.delete_post(p_post_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_path text;
begin
  delete from public.posts
  where id = p_post_id and author_id = auth.uid()
  returning image_path into v_path;
  if not found then
    raise exception 'Dit bericht kan niet worden verwijderd.';
  end if;
  return v_path;
end;
$$;

-- 6. Likes en reacties ------------------------------------------------------------------------
create or replace function public.toggle_like(p_post_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_liked boolean;
begin
  if uid is null or not public._can_view_post(p_post_id, uid) then
    raise exception 'Dit bericht is niet beschikbaar.';
  end if;
  delete from public.post_likes where post_id = p_post_id and user_id = uid;
  if found then
    v_liked := false;
  else
    insert into public.post_likes (post_id, user_id) values (p_post_id, uid);
    v_liked := true;
  end if;
  return jsonb_build_object(
    'liked', v_liked,
    'like_count', (select count(*)::integer from public.post_likes where post_id = p_post_id)
  );
end;
$$;

create or replace function public.add_comment(p_post_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_body text := btrim(coalesce(p_body, ''));
  v_id uuid;
begin
  if uid is null or not public._can_view_post(p_post_id, uid) then
    raise exception 'Dit bericht is niet beschikbaar.';
  end if;
  if char_length(v_body) < 1 or char_length(v_body) > 500 then
    raise exception 'Een reactie heeft 1 tot 500 tekens.';
  end if;
  if not public.is_text_allowed(v_body) then
    raise exception 'Je reactie bevat woorden die niet zijn toegestaan.';
  end if;
  if (select count(*) from public.post_comments where author_id = uid and created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'Je reageert te snel. Wacht even en probeer het opnieuw.';
  end if;
  insert into public.post_comments (post_id, author_id, body) values (p_post_id, uid, v_body)
  returning id into v_id;
  return v_id;
end;
$$;

-- Verwijderen mag de schrijver van de reactie, of de auteur van het bericht.
create or replace function public.delete_comment(p_comment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.post_comments c
  using public.posts p
  where c.id = p_comment_id
    and p.id = c.post_id
    and (c.author_id = auth.uid() or p.author_id = auth.uid());
  if not found then
    raise exception 'Deze reactie kan niet worden verwijderd.';
  end if;
end;
$$;

-- 7. Lezen -----------------------------------------------------------------------------------
create or replace function public.profile_posts(p_user_id uuid, p_limit integer default 20, p_before timestamptz default null)
returns table (
  post_id uuid, author_id uuid, author_username text, author_avatar_url text,
  body text, image_path text, visibility text, created_at timestamptz,
  like_count integer, comment_count integer, liked_by_me boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.author_id, a.username, a.avatar_url, p.body, p.image_path, p.visibility, p.created_at,
    (select count(*)::integer from public.post_likes l where l.post_id = p.id),
    (select count(*)::integer from public.post_comments c where c.post_id = p.id),
    exists (select 1 from public.post_likes l where l.post_id = p.id and l.user_id = auth.uid())
  from public.posts p
  join public.profiles a on a.id = p.author_id
  where p.author_id = p_user_id
    and public._can_view_post(p.id, auth.uid())
    and (p_before is null or p.created_at < p_before)
  order by p.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

create or replace function public.post_comment_list(p_post_id uuid)
returns table (
  comment_id uuid, author_id uuid, author_username text, author_avatar_url text,
  body text, created_at timestamptz, can_delete boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.author_id, a.username, a.avatar_url, c.body, c.created_at,
    (c.author_id = auth.uid() or p.author_id = auth.uid())
  from public.post_comments c
  join public.posts p on p.id = c.post_id
  join public.profiles a on a.id = c.author_id
  where c.post_id = p_post_id
    and public._can_view_post(p_post_id, auth.uid())
  order by c.created_at;
$$;

-- Profiel van een speler. Gewicht zie je alleen als het openbaar is, of als je in dezelfde clan zit.
create or replace function public.public_profile(p_user_id uuid)
returns table (
  id uuid, username text, avatar_url text, gym_name text, gym_city text, clan_name text,
  weight_kg numeric, total_points integer, total_checkins integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username, p.avatar_url, g.name, g.city, cl.name,
    case when p.weight_public
           or p.id = auth.uid()
           or exists (
             select 1 from public.clan_members a, public.clan_members b
             where a.user_id = auth.uid() and b.user_id = p.id and a.clan_id = b.clan_id)
         then p.weight_kg end,
    (select coalesce(sum(k.points), 0)::integer from public.checkins k where k.user_id = p.id),
    (select count(*)::integer from public.checkins k where k.user_id = p.id)
  from public.profiles p
  left join public.gyms g on g.id = p.home_gym_id
  left join public.clan_members cm on cm.user_id = p.id
  left join public.clans cl on cl.id = cm.clan_id
  where p.id = p_user_id and p.onboarded_at is not null;
$$;

-- Rechten: alleen ingelogde gebruikers.
do $$
declare
  f text;
begin
  foreach f in array array[
    'create_post(text, text, text)',
    'delete_post(uuid)',
    'toggle_like(uuid)',
    'add_comment(uuid, text)',
    'delete_comment(uuid)',
    'profile_posts(uuid, integer, timestamptz)',
    'post_comment_list(uuid)',
    'public_profile(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
