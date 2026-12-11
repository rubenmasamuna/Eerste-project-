# Apex Society – Spec versie 1

Dec 9, 2026 · @Ruben

## Concept

Apex Society is de kantine van je gym: regulars vormen clans, pinnen hun gym als home base en strijden om titels en badges op het scoreboard van die gym.

- **Doelgroep:** vaste sporters, mannen en vrouwen, die naast trainen ook herkenning, rivaliteit en een groep zoeken.
- **Gevoel:** de kantine van de middelbare school. Je kent de gezichten, hebt een vaste tafel en weet wie bij welke groep hoort.
- **Start:** de app werkt meteen voor alle gyms in Nederland. Actief werven begint in Eindhoven.

## Scope versie 1

Versie 1 draait om clans, scores en de gym als ontmoetingsplek; muziek en deals komen later.

| Onderdeel | Wanneer |
| --- | --- |
| Inloggen en profiel | Versie 1 |
| Gymkaart met requests | Versie 1 |
| Clans | Versie 1 |
| Scores en seizoenen | Versie 1 |
| Challenges, titels en badges | Versie 1 |
| Controle en meldingen | Versie 1 |
| Social hub (tijdlijn per gym en clan, met likes en reacties) | Versie 1 |
| Clan-chat | Versie 1 |
| Muziekpagina (links naar Spotify, eigen stemmen) | Later |
| Deals van merken en supermarkten | Later |
| Privécontact tussen gebruikers | Niet gepland: dat gaat in het echt |
| Profielen en volgen | Versie 1 |

## Gebruikers, inloggen en taal

Gebruikers loggen alleen in met Apple of Google; de app is in het Nederlands en Engels.

- **Inloggen:** Sign in with Apple en Google. Geen e-mail met wachtwoord, minder nepaccounts. Minimumleeftijd 16 jaar: bij aanmelden vult de gebruiker zijn geboortedatum in, aangevuld met een leeftijdscheck via het Apple- of Google-account waar dat kan.
- **Profiel:** gebruikersnaam, profielfoto, home gym, clan en lichaamsgewicht.
- **Lichaamsgewicht:** altijd gedeeld met minstens de eigen clan. De gebruiker kiest of het ook openbaar is.
- **Taal:** volgt de taal van de telefoon en is te wisselen in de instellingen.

## Gyms, kaart en home base

Alle gyms in Nederland staan vanaf de lancering op de kaart; ontbrekende gyms voegen gebruikers zelf toe.

- **Bron:** gyms worden bij de lancering ingeladen uit OpenStreetMap (label `fitness_centre`). Dus ook alle Basic-Fits, SportCity's en kleinere gyms.
- **Weergave:** naam en locatie van de gym. Geen logo's van ketens en geen suggestie van samenwerking.
- **Requests:** een gebruiker pint een ontbrekende gym op de kaart. De gym gaat live na aanvragen van 3 verschillende gebruikers.
- **Home base:** elke gebruiker kiest één home gym. Daarmee ben je lid van die gym en zie je de tijdlijn.
- **Lege gyms:** een gym zonder clan staat als "Nog niet geclaimd: start de eerste clan hier".

## Clans

Een clan heeft maximaal 25 leden, en iedere gebruiker zit in hooguit één clan.

- **Gemengd:** alle clans zijn gemengd en de app vraagt niet naar geslacht. De leider bepaalt zelf wie er lid wordt, door uit te nodigen en aanvragen goed te keuren of af te wijzen. Een clan kan dus in de praktijk alleen uit vrouwen of alleen uit mannen bestaan, zonder dat de app dat vastlegt.
- **Lid worden:** op uitnodiging, of via een aanvraag die de leider goedkeurt. Vertrekt de leider, dan wijst die een opvolger aan. Doet hij dat niet, dan wordt het langstzittende lid leider.
- **Home base:** de clan hoort bij een gym en strijdt op het scoreboard van die gym. Elk lid heeft verplicht dezelfde home gym als de clan. Van home gym wisselen kan 1x per seizoen en betekent dat je de clan verlaat. Je punten blijven tot het eind van het seizoen bij je oude clan.
- **Profiel:** clannaam, logo, leden, behaalde titels en badges.

## Scores, eerlijkheid en seizoenen

Clans verdienen punten met aanwezigheid, PR's op vaste lifts en totaal volume, in seizoenen van 3 maanden.

- **Aanwezigheid:** 10 punten per GPS-check-in bij de home gym, maximaal 1 check-in per persoon per dag.
- **PR's:** nieuwe persoonlijke records op vijf vaste lifts: squat, hacksquat, bench press, hip thrust en leg press. 50 punten per PR.
- **Totaal volume:** kilo's maal herhalingen over het seizoen. 5 punten per 1.000 kg.
- **Eerlijkheid:** scores kunnen relatief aan lichaamsgewicht tellen. Dat is een keuze per challenge.
- **Seizoen:** 3 maanden, de tijd die je nodig hebt om echt vooruitgang te boeken. Daarna gaat de stand terug naar nul en krijgen de winnaars hun titel of badge.

**Clanscore:** de punten van alle leden worden opgeteld en gedeeld door het aantal leden. Zo kan een clan van 5 eerlijk strijden tegen een clan van 25.

## Challenges, titels en badges

Clans dagen elkaar uit of doen mee aan open challenges van hun gym, en strijden zo om titels en gekleurde badges.

- **Vormen:** clan tegen clan, of open voor alle clans van de gym.
- **Instellingen per challenge:** wel of niet relatief aan lichaamsgewicht, op totaal volume, en het maximum aantal deelnemers per clan.
- **Titels:** de beste clans krijgen een titel per categorie, bijvoorbeeld meeste aanwezigheid, meeste volume of sterkste clan.
- **Badges:** oplopend van brons, zilver, goud en platina naar diamant. Brons, zilver en goud bestaan in twee soorten: persoonlijk en voor de clan. Platina en diamant zijn alleen als clan te halen. Persoonlijke badges gaan op aanwezigheid per seizoen: brons 30 check-ins (ongeveer 3x per week), zilver 40 (4x per week), goud 55 (5x per week). Clanbadges: brons, zilver en goud voor een weekdoel op totaal volume, gemiddeld per lid: 15.000, 25.000 en 35.000 kg in één week (1 week halen is genoeg), platina voor de top 10 en diamant voor de top 5 van de ranglijst. De top 5 heet de battle of the last five: de strijd om de eerste plek, herkenbaar aan de diamant badge tijdens het seizoen. Daarboven staan twee exclusieve clanbadges: zwart voor het winnen van een seizoen, en damascus voor 5 gewonnen seizoenen in totaal.

## Controle, bewijs en meldingen

Scores worden gecontroleerd met GPS-check-ins en videobewijs; de rest gaat op vertrouwen, met een meldknop als achtervang.

- **GPS-check-in:** aanwezigheid telt alleen als je echt bij de gym bent.
- **Videobewijs:** verplicht bij een PR.
- **Vertrouwen:** overige scores tellen zonder bewijs vooraf.
- **Melden:** een clan kan een score van een andere clan melden. De melding is gekoppeld aan het bewijs van die score.
- **Na een melding:** de score wordt bevroren. Zonder bewijs binnen 48 uur vervalt hij. Komt er wel bewijs, dan beoordeelt de tegenstander het. Komen de clans er niet uit, dan kunnen ze het doorzetten naar een externe beoordeling door het Apex Society-team, binnen 5 dagen. Tot die uitspraak blijft de score bevroren.

## Social hub (tijdlijn per gym en clan)

De social hub is de tijdlijn van de app: één plek waar je posts van leden van je gym en je clan voorbij ziet komen. Wat jij te zien krijgt, hangt af van de privacy-instelling die de auteur bij die post koos.

- **Wie ziet wat:** de auteur kiest per post wie hem mag zien (zie Open punten voor de precieze niveaus). In de hub zie je alleen posts waarvoor jij mag kijken. Dezelfde regel geldt op profielen.
- **Automatisch:** nieuwe PR's en gewonnen challenges.
- **Eigen posts:** leden en clans plaatsen posts om te flexen en elkaar uit te dagen.
- **Foto's:** leden kiezen per foto of ze die met de gym of alleen met hun clan delen.
- **Liken:** iedere lezer die de post mag zien, kan hem liken.
- **Reageren:** iedere lezer die de post mag zien, kan reageren. Reacties zijn zichtbaar voor dezelfde mensen als de post.
- **Eigen inhoud:** je kunt je eigen posts en reacties verwijderen.
- **Moderatie (voorstel):** meldknop voor ongepaste posts en reacties.

## Profielen en volgen

Gebruikers kunnen elkaars profiel volgen; een profiel toont de eerdere posts van die persoon, binnen de zichtbaarheid die hij of zij koos.

- **Volgen:** iedere gebruiker kan een profiel volgen. Volgen geeft geen mogelijkheid tot privéberichten.
- **Gym-posts:** posts die iemand op het prikbord van de gym deelde, staan ook op het profiel.
- **Clan-posts:** posts op het privéprikbord van de clan staan niet op het profiel, tenzij de gebruiker dat per post aanzet.
- **Zichtbaarheid:** wie een post niet openbaar en niet in de clan deelde, ziet die alleen terug als hij of zij daarvoor gekozen heeft. Niet iedereen ziet alles.
- **Andere gyms:** gym-posts op een profiel zijn alleen zichtbaar voor leden van dezelfde gym. Volgers van een andere gym zien alleen badges en titels.

## Clan-chat

Elke clan heeft een privé-groepschat; privéberichten tussen losse gebruikers bestaan niet.

- **Wie:** alleen leden van de clan.
- **Geen DM's:** niemand kan een ander privé benaderen of lastigvallen. Wie elkaar beter wil leren kennen, regelt dat in het echt.
- **Moderatie (voorstel):** meldknop per bericht, en de leider kan een lid verwijderen.

## Privacy en veiligheid

De app slaat locaties, foto's, video's en lichaamsgewicht op, dus privacy en beveiliging horen er vanaf dag 1 in.

- **Locatie:** alleen op het moment van een check-in. Geen continue tracking en geen live overzicht van wie er nu in de gym is.
- **Database:** Row Level Security in Supabase, zodat gebruikers alleen zien wat voor hen bedoeld is.
- **AVG:** privacyverklaring, toestemming bij aanmelden, en account plus alle data zelf te verwijderen.
- **Media:** vaste bewaartermijn voor bewijsvideo's na afloop van het seizoen.
- **Moderatie:** meldknoppen op posts, reacties en chatberichten, en een manier om gebruikers te blokkeren of te verwijderen.

## Techniek en bouwvolgorde

De app wordt gebouwd met Expo en Supabase, met Claude Code als codeerassistent, één onderdeel tegelijk.

- **App:** Expo (React Native), één codebase voor iPhone en Android.
- **Backend:** Supabase voor inloggen, database (Postgres met PostGIS voor locaties), opslag van foto's en video's, en realtime chat.
- **Kaart:** MapLibre of react-native-maps, met gyms uit OpenStreetMap.
- **Versiebeheer:** Git, met een commit na elk werkend onderdeel.
- **Kosten:** Apple Developer €99 per jaar, Google Play eenmalig $25. Supabase is gratis om te starten.

Bouwvolgorde:

1. Project opzetten en inloggen met Apple en Google
2. Profiel en lichaamsgewicht met zichtbaarheid
3. Gyms inladen uit OpenStreetMap, kaart en home gym kiezen
4. Gym-requests
5. Clans: oprichten, uitnodigen, aanvragen en goedkeuren
6. GPS-check-ins en scores loggen
7. Scoreboard per gym en seizoenen
7b. Trainingen invoeren (sets en herhalingen) voor totaal volume en PR's op de vijf vaste lifts
8. Challenges, titels en badges
9. Videobewijs en meldingen
10. Social hub: posts van gym en clan, privacy per post, likes en reacties
11. Clan-chat
12. Beveiligingscheck, privacy, testen en publiceren via TestFlight en Google Play

## Open punten

Alle eerdere open punten zijn beslist en verwerkt in de spec. Nieuwe vragen die tijdens het bouwen opkomen, komen hier.

**Social hub (nog te beslissen voor stap 10):**

- **Zichtbaarheidsniveaus per post:** welke keuzes heeft de auteur? Voorstel: alleen mijn clan, mijn gym, openbaar. Niveau "openbaar" botst met de regel dat alleen gymleden de tijdlijn zien: zien niet-gymleden openbare posts alleen op het profiel van de auteur, of ook ergens in de hub?
- **Standaardkeuze:** welk niveau staat voorgeselecteerd bij een nieuwe post? Voorstel: alleen mijn clan, zodat niemand per ongeluk te veel deelt.
- **Zichtbaarheid wijzigen:** mag een auteur het niveau achteraf aanpassen? En wat gebeurt er met bestaande likes en reacties als een post kleiner wordt gedeeld?
- **Inhoud van een post:** alleen tekst en foto's, of ook korte video's?
- **Reacties:** een niveau diep, of mogen reacties op reacties?
- **Blokkeren:** mag je posts en reacties van een geblokkeerd lid uit je hub weren?
