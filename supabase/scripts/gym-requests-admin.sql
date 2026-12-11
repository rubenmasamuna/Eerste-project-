-- Gym Wars - beheer van gym-aanvragen. Dit voer jij uit in Supabase -> SQL Editor.
-- Voer steeds maar EEN blok per keer uit (selecteer het blok en klik op "Run selected").

-- 1. Alle open aanvragen bekijken, met het aantal steunen:
select r.id, r.name, r.city, r.created_at, r.expires_at,
       (select count(*) from public.gym_request_supporters s where s.request_id = r.id) as steunen
  from public.gym_requests r
 where r.status = 'pending'
 order by r.created_at desc;

-- 2. Een aanvraag meteen live zetten, zonder te wachten op genoeg steun.
--    Vervang het id door het id uit blok 1.
-- select public.approve_gym_request('00000000-0000-0000-0000-000000000000');

-- 3. Een aanvraag afwijzen (bijvoorbeeld bij een ongepaste naam).
-- update public.gym_requests set status = 'rejected' where id = '00000000-0000-0000-0000-000000000000';

-- 4. Hoeveel steunen een aanvraag nodig heeft veranderen (nu 3). Geldt meteen voor alle nieuwe steunen.
-- update public.app_settings set value = 2 where key = 'gym_request_threshold';

-- 5. Andere instellingen: gym_request_expiry_days (30), gym_request_max_open (3),
--    gym_min_distance_m (50), gym_request_merge_distance_m (100). Zie alle waarden:
select * from public.app_settings order by key;

-- 6. De naam van een live gym aanpassen of een gym verwijderen (wie hem als home gym had, moet opnieuw kiezen).
-- update public.gyms set name = 'Nieuwe naam' where id = '00000000-0000-0000-0000-000000000000';
-- delete from public.gyms where id = '00000000-0000-0000-0000-000000000000';
