-- Beheer van clans en het naamfilter. Plak het stuk dat je nodig hebt in de Supabase SQL Editor
-- en klik op Run. Vervang tekst tussen < > door je eigen waarde (zonder de < >).

-- Alle clans met aantal leden:
select c.id, c.name, c.kind, g.name as gym, count(m.user_id) as leden
from public.clans c
join public.gyms g on g.id = c.gym_id
left join public.clan_members m on m.clan_id = c.id
group by c.id, g.name
order by g.name, c.name;

-- Een clan hernoemen:
-- update public.clans set name = '<nieuwe naam>' where id = '<clan-id>';

-- Een clan verwijderen (de leden zijn daarna clanloos):
-- delete from public.clans where id = '<clan-id>';
-- Let op: eerst de leden eruit halen, anders blokkeert de leider-koppeling niet maar zijn de leden weg.
-- delete from public.clan_members where clan_id = '<clan-id>';

-- Een woord aan het naamfilter toevoegen (geldt voor clannamen en nieuwe gebruikersnamen):
-- insert into public.banned_words (word) values ('<woord>') on conflict do nothing;

-- Een woord uit het naamfilter halen:
-- delete from public.banned_words where word = '<woord>';

-- Het maximum aantal clans per gym of leden per clan aanpassen:
-- update public.app_settings set value = 100 where key = 'clan_max_per_gym';
-- update public.app_settings set value = 25 where key = 'clan_max_members';
