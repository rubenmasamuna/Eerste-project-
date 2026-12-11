-- Apex Society - Tijdlijn: berichten van jouw gym die jij mag zien (inclusief je eigen berichten).
-- Draai dit bestand in de Supabase SQL Editor (na 0009). Het is veilig om het opnieuw te draaien.
--
-- Regel: je ziet berichten van spelers met dezelfde home gym als jij, voor zover het niveau
-- van het bericht (clan / gym / openbaar) het toestaat. Openbare berichten van andere gyms
-- staan alleen op het profiel van de auteur.
create or replace function public.timeline_posts(p_limit integer default 20, p_before timestamptz default null)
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
  where p.gym_id = (select me.home_gym_id from public.profiles me where me.id = auth.uid())
    and public._can_view_post(p.id, auth.uid())
    and (p_before is null or p.created_at < p_before)
  order by p.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

revoke all on function public.timeline_posts(integer, timestamptz) from public, anon;
grant execute on function public.timeline_posts(integer, timestamptz) to authenticated;
