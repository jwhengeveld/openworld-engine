# Deel 2: actie (botsingen, schade, ontploffingen, politie, vijanden, wapens, missies, mensen, HUD)

Alles is alleen gelezen: niets uitgevoerd, gebouwd of gewijzigd. Beeldsnelheid en moeite zijn schattingen op grond van de code, geen metingen.
"Onze" bestanden staan onder `game/`, repo-paden beginnen bij de map van elke bekeken repository (`eigenaar__naam`, zie `bronnen.md`). Bestandsnamen zonder map slaan op de indeling van toen; die bestanden staan nu onder `game/engine/` en `game/spellen/`.
Bij onze dichtgeschreven bestanden staat één regel vaak voor een hele functie.

## Licenties

| Repo | Licentie en houder | Gebruik |
|---|---|---|
| bridge-mind__leonida | MIT, (c) 2026 BridgeMind | code mag |
| depixeled-chris__gta7 | MIT, (c) 2026 Chris Sparks | code mag |
| mikenevermiss__midnight-grid | MIT, (c) 2026 mikenevermiss | code mag |
| mrdoob__slop-newyork-desurfofficial | MIT, (c) 2026 Mr.doob | code mag |
| sumitaich1998__ai-game-engine | MIT, (c) 2026 VICE contributors | code mag, niets bruikbaars voor dit deel |
| Liyucheng1997__90_game-GTA6 | MIT, (c) 2026 Liyucheng | Python en Unreal-pijplijn, geen spelcode gevonden |
| raphaelaxiom__raphael-drive | MIT, (c) 2026 Raphael | cannon-es, niet nodig |
| lampdotdev__newyork | MIT, (c) 2026 Roo Code, Inc. | alleen doorzocht op trefwoorden, niets beters gevonden |
| donmutti__gta, warrenseine__gta-paris, Faizankhan17623__OpenCity, sumuhridoy2002__sunset-city, mahfuz10-max__neon-drive-city, AlexanderLeusch__shard-heist, obecerra3__OpenWorldJS | geen LICENSE-bestand gevonden | alleen idee, geen code |

Bij overgenomen MIT-code hoort de copyrightregel plus licentietekst mee te gaan.

## 1. Botsingen: impuls met massa en contactpunt

**Onze code nu.** `player.js:172`: `j = -rn * .62`, voor elke auto gelijk (een bus weegt evenveel als een Isetta). De andere auto krijgt een *willekeurige* draai, `(Math.random() - .5) * j * .25`; de eigen auto draait niet bij auto-auto. `actors.js:84` (`slide`): losgeraakte auto's botsen niet met andere auto's. `player.js:180` (`crash`): vonken altijd 1,8 m voor het midden, ook bij een klap van achteren. In onze js staat nergens een massa per type.

**Beste vondst: `mikenevermiss__midnight-grid/index.html:486-499` (`collideCars`, MIT).** Klein, compleet en zonder toewijzingen: twee cirkels per auto, diepste paar wint.
```
wa = mb/(ma+mb)                        lichtste auto wijkt het meest
jn = -1.35 * vn / (1/ma + 1/mb)        restitutie 0,35; alleen als vn < 0
v  += n * jn/m                         (tegengesteld voor b)
av += ((pz-z)*nx - (px-x)*nz) * jn / (m*3.2)     3,2 = traagheid per kg (m2)
```
- De draairichting past bij ons: ook bij ons is +h een draai om +y. Nagerekend met de bestaande muurregel in `player.js:172` (zelfde teken voor `pl.yr`).
- 3,2 is speels gekozen. Echt is (L2+b2)/12, ongeveer 1,9 voor een personenauto; een bus van 12 m komt op ongeveer 12,5. Neem per type `k2 = 1.6*(L*L+B*B)/12`.
- Massa per type als nieuw veld in `TYPES` (kg): Isetta 350, hatch 1100, estate 1500, sprinter 2300, bus 12000. Zonder veld: `L*B*190`.

**Aanvulling: `mrdoob__slop-newyork-desurfofficial/js/traffic.js` (MIT).**
- r.1174-1230 `overlapWithPlayer`: rechthoek tegen rechthoek met 4 assen, geeft normaal en diepte. Nauwkeuriger dan cirkels bij lange voertuigen. Alleen gebruiken voor bus en vrachtwagen; onze 9 cirkels voldoen verder.
- r.1275-1278: contactpunt = midden van de ander, geklemd op de halve maten. Daar horen vonken, deuk en geluid.
- r.1142-1169 `knockOn`: een aangestoten auto stoot de volgende aan (overdracht .68, eigen verlies .45, draai naar kant van de klap). Dit is precies wat bij `slide` ontbreekt.
- r.1122-1128: carrosserie op een veer: `rollVel += ((doel-roll)*68 - rollVel*10.8)*dt`, begrensd op .26 rad (knik .22). De klap geeft de veer een zet (r.1271-1272). Verkoopt een botsing sterker dan extra deeltjes.

Mijn voorstel: `botsAuto(a, b)` in een eigen bestand, aangeroepen door speler, `slide`, politie en racers. Losse auto's zoeken buren via `cars.near` en slapen als `rest` waar is; hoogstens 8 paren per stap.
**Kosten:** verwaarloosbaar (tientallen vermenigvuldigingen per paar). **Moeite:** klein tot midden (alle modi natesten, ook karts en gedeeld scherm).

Schade bij een lange aanraking telt nu elke .35 s opnieuw (`klapT`, `player.js:172`). Idee uit shard-heist (`room-2-chase/js/core.js:521-532`, geen licentie): binnen .35 s hoort alles bij dezelfde klap en telt alleen het verschil met een hardere klap. Onder 4 m/s is een stootje gratis.
Bij gta7 (`src/vehicles/VehicleModel.ts:151-157`, MIT): 12 m/s gratis en hoogstens 30 % per klap, dus nooit in een keer total loss.

## 2. Schade aan het model: deuken, glas, lampen, losse delen

**Onze code nu.** `combat.js:209-232`: rook boven 210, brand boven 430, na 3,6 s ontploffing, 26 s zwart wrak. Goede volgorde, maar de auto blijft tot het eind gaaf. De eigen auto wordt overgeslagen (`c.driven && !klap`).

**Wat de repo's doen.** Geen enkele MIT-repo in mijn lijst vervormt een auto. leonida maakt de lak alleen donkerder per trap (`src/systems/vehicles/config.ts`, `tierDarkening` 1/.8/.55/.12). Wel een deukshader heeft shard-heist (`room-2-chase/js/game.js:2972-3002`, **geen licentie, alleen idee**): ruis duwt de lak naar binnen, het meest bij neus en staart, de normalen kreukelen mee, met krassen en vuil in de kleur. Losse delen hangen vanaf 50 en 75 % aan scharnieren (r.3761-3767).

**Eigen uitwerking voor `wagens.js` (zelf schrijven).**
- `EX.extra` in `wagens.js:93` krijgt `iSch: 4` = schade voor, achter, links, rechts (0..1). `Veel` weeft extra's in een buffer (`mat.js:103`), dus geen extra tekenopdracht en geen extra vertexbuffer.
- `put()` (`wagens.js:96`) schrijft vast 5 getallen met stap 5; dat wordt 9. Alle aanroepers van `zetWagen` nalopen.
- Vertex (`VB`, `wagens.js:16`), alleen lak- en glasklassen, niet de wielen: gewicht per zijde uit `vO`, verplaatsing langs `-normal * .10 m * schade * ruis(vO*2)`. In `VN` de normaal verstoren met dezelfde ruis, anders blijft de glans glad.
- Fragment: glas (klasse 4/5) boven .5 wit gebarsten, boven .8 weg via doorzichtigheid; lamp (klasse 6) uit bij schade voor of achter boven .4.
- Bij de klap: zijde kiezen met het contactpunt uit deel 1, `iSch[zijde] += (v-4)*.03`.
- Losse delen (bumper, spiegel, wieldop): laat ze als brokstuk uit de pool van deel 4 wegspringen in plaats van scharnieren. Goedkoper en bijna net zo leesbaar.

**Kosten:** een paar ruisberekeningen per hoekpunt, ook in de schaduwpas. Zet het uit op detailniveau 2 (ver) en op "laag". **Moeite:** midden. De ruis moet door onze GLSL-omzetter (`glsl.js`); controleer dat op WebGPU en op de WebGL2-terugval.

## 3. Ontploffing in lagen

**Onze code nu.** `combat.js:151-206`: 16 wolken (vuur en grijs door elkaar), 36 vonken, `sfx.boom()` zonder afstand, schermschok zonder afstand (minstens .35, ook op 300 m), geen flits, geen schokgolf, geen brandplek, geen brokstukken, en **de speler krijgt geen schade**. Kettingreactie, palen, bomen en wegduwen zijn wel goed.

**Vindplaatsen.**
- `bridge-mind__leonida/src/systems/damage/index.ts:63-119` (MIT): een `explode()` voor alles. Volle schade binnen een derde van de straal, daarna lineair (`falloff.ts:6-11`). Camera: `k = 1 - afstand/60`, sterkte `.5*k`, duur `.6*(.5+.5k)`.
- `bridge-mind__leonida/src/systems/particles/effects.ts:196-222` (MIT): 30 optellende deeltjes (0xffd890 naar 0xff3000, .4-.8 s, 6-14 m/s, .8 naar 1.6 m, rem 2.5) plus 20 rook (0x555555 naar 0x1e1e1e, 1.2-2 s, 3-7 m/s, 1 naar 2.6 m).
- OpenCity `js/effects.js:125-144` en `:36,165-166` (geen licentie, idee): een vaste lamp voor alle klappen, een ring over de grond, en shaders vooraf opwarmen.
- OpenCity `js/scars.js` (idee): brandplekken blijven liggen, hoogstens 90, vervagen pas ver van de speler.

**Tijdlijn voor ons.**

| t (s) | Laag | Getallen |
|---|---|---|
| 0-.08 | flits | `puntLamp` (licht.js) helder warmwit, bereik 3x de straal, dooft in .35 s; een heldere quad van 1 beeld |
| 0-.5 | vuurbal | 24 optellend, snel uit elkaar, sterke rem |
| 0-.35 | schokgolf | platte ring over de grond, straal `R*(1-(1-t)^2)`, hoogstens 4 tegelijk in een instanced quad |
| .05-3 | rook | 14 donker en opstijgend, start na het vuur |
| 0-2.5 | brokstukken | 14 uit de pool van deel 4, met zwaartekracht en een stuiter |
| blijvend | brandplek | ring van 48 platte quads, zoals onze bandensporen in fx.js |
| afstand/343 | knal | zie deel 9 |

Schade speler: `damagePlayer(90*k)` (bestaat al, `combat.js:320`) te voet, in de auto 35 % en de rest naar `iSch`. Schok: `k = 1 - d/70`, onder 0 niets.
**Kosten:** een extra tekenopdracht voor optellende deeltjes, een voor ringen en een voor brandplekken. **Moeite:** klein tot midden.

## 4. Deeltjes en brokstukken zonder haperingen

**Onze code nu.**
- `fx.js:5`: elke `puff` maakt een object plus kleurenlijst; vol betekent `p.shift()`, verlopen betekent `p.splice` (`fx.js:13`). Beide schuiven de hele lijst op. Alles deelt 900 plekken, dus regen of rook duwt vonken weg.
- `fx.js:20` markeert drie buffers in hun geheel als gewijzigd, ook bij 5 deeltjes.
- `sloop.js:36-62`: elk scherfje is een eigen `T.Mesh` met schaduw: hoogstens 64 extra tekenopdrachten, plus nog eens in de schaduwpas. `sloop.js:109` en `:125` maken nieuw materiaal tijdens het rijden, `combat.js:142` per kogelspoor. Dat zijn plekken waar een hapering kan ontstaan.

**Beste vondst: `bridge-mind__leonida/src/systems/particles/ParticleBuffer.ts` (202 regels, MIT).** Losse vaste rijen getallen per eigenschap, alles vooraf gemaakt. Verlopen deeltje: laatste op die plek zetten (`swapRemove`, r.170-192), dus altijd evenveel werk. Per deeltje begin- en eindmaat en -kleur, rem `max(0, 1-rem*dt)`, zichtbaarheid `a0*min(1,10t)*(1-t)*(1-t/2)` (zachte start tegen plotseling verschijnen). Effecten staan als data in `effects.ts:29-254`; `index.ts:71-134` spuit op naam, met richting, schaal en tint.

Overnemen met twee wijzigingen: onze instanced quads houden (hun `Points` is op WebGPU 1 pixel groot) en `addUpdateRange` gebruiken zoals `Veel.klaar()` (`mat.js:108`). Twee lagen: gewoon 900, optellend 600.

**Brokstukken (idee uit donmutti `src/render/debris.js`, geen licentie; zelf schrijven).** Een instanced mesh met 320 scherven, ringteller, kleur per scherf en een recept per voorwerp (aantal, kleuren, spreiding, wat blijft staan; r.59-68). Vallende paal: alleen de instance-matrix kantelen, geen nieuw object. Er blijft altijd een stomp of voetplaat staan. Bij ons past dit in `Veel`, met een materiaal en de kleur per instance in plaats van zes materialen.

**Kosten:** wordt sneller: tot 64 (128 met schaduw) tekenopdrachten worden er 1 (2), en minder geheugenopruiming. **Moeite:** klein (scherven, sporen) tot midden (fx.js).

## 5. Politie en achtervolging

**Onze code nu.** `politie.js:308-425`: drie rollen (voor, links, rechts), voorsprong .15-1.6 s, vastloper na 1,5 s achteruit. Dat is al beter dan gta7. Zwak:
1. Ontsnappen is vooral afstand (`politie.js:635-638`: verder dan 105 m, 8 + 1,8 s per ster); uit het zicht zijn geeft alleen factor 1,45. Verstoppen in een straat of parkeergarage werkt dus nauwelijks.
2. `vindSpawn` (r.175-192) kijkt niet of de plek in beeld is, en 55 % komt voor de speler. Ook `updateCop` r.312-321 verplaatst auto's op meer dan 360 m naar 110-175 m, vooruit.
3. Scheiding pas onder 5 m en zwak (r.406-414); geen voelspriet voor muren.
4. Wegblokkade (r.242-282): een melding verraadt hem, geen spijkermat.
5. Getuigen (`G.getuige`) tellen alleen bij autodiefstal (`player.js:81`).

**Beste vondst: `bridge-mind__leonida/src/systems/wanted/machine.ts` (313 regels, MIT), pure logica zonder three.js.**
- r.75-112: `active` wordt `searching` na 3 s zonder zicht. Zoekcirkel begint op de **laatst geziene plek** met 40 m, groeit 8 m/s tot 220+30 per ster. Ontsnapt na 20+20 per ster seconden; verstopt binnen de cirkel telt 1,5 keer zo langzaam. Weer gezien zet de teller op nul. Getallen in `wanted/config.ts`.
- `wanted/vision.ts:40-86`: vier keer per seconde hoogstens 6 zichtstralen, om de beurt. Te voet 60 m, auto 90 m, helikopter 250 m, onder 6 m altijd. Wij hebben `rayWalls` al.
- r.241-291: plaats delict blijft 120 s "heet" (60 m); terugkomen geeft weer een ster.
- `src/data/police.ts:24-37` en `:63-71`: misdrijven en inzet per ster als tabel (sterren, getuige nodig, wachttijd; auto's, helikopter, blokkade, matten, rammen).
- Kaart: `src/ui/MapDraw.ts:90-111` tekent de knipperende zoekcirkel en hete plekken. Voor de speler is dat de helft van het effect.

Wij hebben 5 sterren; neem 12+10 per ster seconden als start, 62 s bij 5 sterren is genoeg. Neon-drive-city (`src/police.js:41-53`, geen licentie) kiest dezelfde opzet met een vaste cirkel van 85 m en 14 s.

**Rijgedrag.**
- `depixeled-chris__gta7/src/systems/Vehicles.ts:409-452` (MIT): richting = achtervolgen (gewicht 1) + scheiding (binnen 14 m, som van 1/d, gewicht 1,7) + voelspriet voor muren (`lengte = basis + .25*snelheid`, gewicht 3). Bij ons: `collide()` op het punt vooruit geeft al de uitduwrichting. Niet overnemen: r.396-403 zet achterblijvers zichtbaar dichtbij neer.
- `bridge-mind__leonida/src/systems/police/PoliceDriver.ts:109-122` (MIT): bij lage sterren volgen met 9 m gat, snelheid `vSpeler + sqrt(2*6*gat)`; rammen pas vanaf ster 2. Maakt een ster beleefd en vijf sterren dreigend.
- `bridge-mind__leonida/src/systems/police/dispatch.ts:53-77` (MIT): plek op de rijbaan 150-250 m weg, buiten het camerabeeld, 8 m vrij, 6 pogingen.
- Inhalen en klemrijden: geen enkele repo in mijn lijst heeft dat beter dan onze drie rollen. Eigen voorstel: rolverdeling elke 1 s opnieuw op kortste afstand tot de plek, en als er een voor en een naast zit remt de voorste met 5 m/s2 af.

**Wegblokkade** `bridge-mind__leonida/src/systems/police/Roadblock.ts:31-43, 96-135` (MIT): afkeuren als de weg meer dan 60 m van de rechte lijn af buigt; spijkermat 7 m ervoor, halve lengte 6 m, wachttijd 3 s; weg na 320 m. Bij ons: mat vanaf ster 5, lekke band = 35 % minder grip en trekt naar een kant, en **altijd een gat van 3,2 m** aan een zijde (eigen toevoeging). Melding weg; laat de zwaailichten het vertellen.

**Kosten:** 24 stralen per seconde, verwaarloosbaar. **Moeite:** midden (toestand, tests, kaart), kleine stukken los te doen.

## 6. Mensen

**Onze code is beter in de kern, houden.** `actors.js:103-111` (`meetDreiging`, `spring`): iedereen springt opzij of over de auto, niemand wordt geraakt. gta7 (`Pedestrians.ts:145-179`) doet hetzelfde eenvoudiger, plus omvallen en stukken; dat past niet bij ons spel.

Wel beter elders:
- **Eerder zien aankomen.** `slop-newyork js/pedestrian-system.js:191-224` en `:234-284` (MIT): bereken per 120 ms het moment van aanraking binnen 1,5 s tegen de *gedraaide* autorechthoek; vergelijk doorlopen, omkeren en stilstaan en kies wat het langst goed gaat (3,4 m/s, versnelling 5). Daarna weer verder naar het oude doel. Zet dit voor onze sprong: eerst wegstappen, springen als laatste redmiddel.
- **Vluchten van het gevaar af.** `actors.js:63` laat mensen hun eigen route aflopen, soms de vuurbal in. leonida `src/systems/peds/brains/CivilianBrain.ts:184-207` (MIT) kiest elke 2 s opnieuw de stoeprichting van het gevaar af, 12 s en minstens 60 m. Klein: bij `duik` 0 de looprichting omkeren als het scalair product positief is.
- **112 bellen.** Zelfde bestand r.112-119 en r.284-296: 10 % van de getuigen belt 4 s, dan pas een melding. De speler ziet waar de ster vandaan komt.

**Dag en nacht.** Geen enkele bekeken repo geeft mensen een echt dagritme (huis, werk, terug). leonida gebruikt `nightFactor .6` en 1.3 bij het strand (`peds/config.ts:40-41`, `PedSpawner.ts:38-39`). OpenCity (`js/npc.js:124-125, 322-327`, idee) heeft minder mensen 's nachts en trager verkeer in de spits. Wij hebben iets beters: de urenkromme `doelN` in `gasten.js:108` voor een plek. Maak die algemeen: `drukte[soortPlek][uur]` voor winkel, station, woonstraat, horeca, park en school, met de functie uit de BGT/BAG, in plaats van alleen `night ? .45 : 1` (`actors.js:36`). Fietsers en auto's krijgen een spitskromme (7-9 en 16-18.30 uur).
**Kosten:** geen, de aantallen blijven begrensd. **Moeite:** klein per kromme, midden met plekken uit data.

## 7. Zombies en vijanden

**Ons `zombies.js` houden.** Golven, drie soorten, kopschoten, wankelen, buit en geluid met richting. OpenCity `js/zombies.js` (216 regels) is eenvoudiger. Zwak bij ons is alleen het zoeken van de weg (`omweg`, r.98-113).
Eigen voorstel, in geen repo gevonden: een stroomveld rond de speler van 64x64 vakken van 2 m, elke .5 s opnieuw uitgerekend in stukjes. Elke zombie leest een richting; goedkoper dan een route per zombie en dan mag `MAXZ` naar 60. **Moeite:** midden.

Omvallen: donmutti `src/game/ragdoll.js` (geen licentie, idee) gebruikt een stijve staaf met vijf contactpunten en geveerde ledematen in plaats van een natuurkundemotor. Alleen interessant voor zombies bij een ontploffing; burgers worden bij ons nooit geraakt. Later.

## 8. Wapens

**Houden.** Gegevenstabel (`wapens.js`), terugslag, spreiding, richten, herladen, hulzen en gaten zijn in orde. In leonida `src/systems/weapons/` zag ik alleen de bestandsindeling; niet inhoudelijk vergeleken. Twee kleine punten:
- `addTracer` (`combat.js:138-149`): pool van 32 streken in een instanced mesh, helderheid per instance. Vergelijk leonida `systems/particles/TracerBuffer.ts` (110 regels, 128 plekken, .07 s; MIT).
- Kogels in het achterste derde van een auto (tank) doen dubbele schade: leonida `src/entities/Vehicle.ts:313-318`.

## 9. Geluid bij actie

**Onze code nu.** `audio.js:62` en `:95`: `boom()` zonder afstand, richting of vertraging, terwijl `boomKraak(d)` en `inslag` dat al wel hebben.
- leonida `src/systems/audio/recipes/explosions.ts:18-23, 47-68` (MIT): aparte klank dichtbij (laagdoorlaat 3200 naar 140 Hz, bas 46 Hz, krak, rommel na .3 s) en ver weg (320 naar 60 Hz, geen krak).
- slop-newyork `js/audio-system.js:71-75` (MIT): luchtdemping `1800 + 14000*exp(-d/70)` Hz; achter een gebouw `* .065^blokkade` en volume `1 - .78*blokkade`. `js/audio-acoustics.js:3-37, 76-94` berekent de blokkade met drie lijnen door gebouwdozen, elke .28-.40 s. Kan bij ons met `rayWalls`.
- leonida `src/systems/audio/voicePool.ts` (81 regels, MIT): hoogstens N stemmen, de zachtste valt af. Beschermt tegen kraken bij kettingreacties.

Voor ons: `boom(x,y,z)`: vertraging `min(d,700)/343`, volume `1/(1+d/25)`, filter als boven, links/rechts uit de camera, onder 80 m opname `knal`, daarboven de verre variant. **Moeite:** klein.

## 10. Missies als data

**Onze code nu.** `missies.js:53-234`: teksten zijn data, maar het verloop is vast (ophalen, actie, afleveren). Een nieuw soort opdracht vraagt nieuwe code, en opruimen gebeurt met de hand.

**Beste vondst: leonida `src/missions/` (MIT).**
- `types.ts:11-52`: een doel = `{ text, target(), start, update -> running|done|failed, skip, stop }`; een missie = `build(ctx)` die een lijst doelen geeft.
- `objectives.ts`: `goto` r.80, `enterVehicle` r.111, `deliver` r.134, `kill` r.200, `survive` r.230, `waitFor` r.257, `custom` r.291, `action` r.307, `timed` r.338 (tijdslimiet om elk doel heen). `objectivesWorld.ts`: `escapeWanted` r.26, `reachWanted` r.59.
- `systems/missions/Runner.ts:151-164`: alles wat een missie neerzet meldt een opruimfunctie aan; die draaien in omgekeerde volgorde, hoe de missie ook eindigt.
- `skip` maakt elke missie in seconden testbaar.

Voor onze motor: doelen beschrijven met **plaatssoorten** ("dichtstbijzijnde supermarkt", "station") in plaats van coordinaten. Dan werkt een missie in elke stad. Politie, brandweer, ambulance en taxi kunnen op dezelfde loper.
**Kosten:** geen. **Moeite:** midden; oude missies kunnen blijven tot ze zijn omgezet.

## 11. Voortgang opslaan

**Onze code nu.** Minstens tien losse sleutels zonder versienummer in `game.js:45`, `ui.js:156-160`, `player.js:15-25`, `modes.js:43-49`, `kart.js:12`, `politiedienst.js:46,395`, `zombies.js:19` en meer.
- leonida `src/core/Save.ts` (117 regels, MIT): elk onderdeel meldt `serialize/deserialize` aan (r.31), een pakket met versie (r.52-58), fout in een deel breekt de rest niet (r.92-96). Zwak: andere versie = opslag genegeerd (r.86-88).
- slop-newyork `js/game-state.js:61-131` (MIT): `sanitize` controleert elk veld en klemt getallen. Dat combineren.

Voor ons: `bewaar.js` met een sleutel per stad, `versie`, een lijst omzetstappen `van[n]`, en eenmalig de oude sleutels inlezen (niet wissen). **Moeite:** klein tot midden.

## 12. HUD

Onze HUD is rustig en werkt alleen bij verandering bij. Toevoegen, op volgorde: zoekcirkel op de kaart (deel 5), schadestand van de eigen auto (vier zijden, zelfde `iSch`), en een boogje aan de rand van het scherm in de richting van de klap. Voor dat laatste vond ik geen uitgewerkte code (leonida heeft alleen het signaal, `core/Events.ts:79`): eigen werk, een draaiend element, dooft in .6 s.

## Top 10 op effect per moeite

| # | Wat | Vindplaats | Moeite |
|---|---|---|---|
| 1 | Botsing met massa, contactpunt en echte draai; losse auto's stoten elkaar aan | midnight-grid `index.html:486-499`; slop-newyork `traffic.js:1142-1169, 1275-1278` | klein-midden |
| 2 | Ontploffing in lagen, afhankelijk van afstand, met schade voor de speler | leonida `damage/index.ts:63-119`, `effects.ts:196-222` | klein-midden |
| 3 | Knal met vertraging, demping en verre variant | leonida `explosions.ts:18-68`; slop-newyork `audio-system.js:71-75` | klein |
| 4 | Scherven en kogelsporen in een instanced pool | onze `Veel` (`mat.js:98`); leonida `TracerBuffer.ts` | klein |
| 5 | Zoekcirkel vanaf laatst geziene plek, met kaart | leonida `wanted/machine.ts:75-112`, `vision.ts:40-86`, `MapDraw.ts:90-111` | midden |
| 6 | Politie buiten beeld laten komen, voelspriet, sterkere scheiding, volggat | leonida `dispatch.ts:53-77`, `PoliceDriver.ts:109-122`; gta7 `Vehicles.ts:409-452` | klein |
| 7 | Deeltjes als vaste rijen, effecten als data, optellende laag | leonida `ParticleBuffer.ts:134-192`, `effects.ts:29-254` | midden |
| 8 | Deuken, gebarsten glas en dode lampen in de wagenshader | eigen werk in `wagens.js:16, 93, 96` (idee: shard-heist) | midden |
| 9 | Missies als lijst doelen met opruimlijst | leonida `missions/types.ts:11-52`, `objectives.ts:80-338`, `Runner.ts:151-164` | midden |
| 10 | Een opslag met versie en omzetting | leonida `core/Save.ts`; slop-newyork `game-state.js:61-131` | klein-midden |

Net erbuiten: carrosserie op een veer (`traffic.js:1122-1128`, klein), mensen die eerder wegstappen, 112 bellen, drukte per uur en plek, stroomveld voor zombies.

## Niet doen

- Geen natuurkundemotor (Rapier in leonida, cannon-es in raphael-drive) alleen voor botsingen: extra pakket, en ons eigen model werkt al.
- Geen aparte mesh of materiaalkopie per deeltje, scherf, spoor of ster (gta7 `Debris.ts`, OpenCity `effects.js`, gta-paris `effects.ts`): precies de haperingen die we kwijt willen.
- Geen `Points` voor deeltjes op WebGPU: 1 pixel groot.
- Geen achterblijvende politie in beeld neerzetten (gta7 `Vehicles.ts:396-403`); onze eigen variant in `updateCop` ook aanpassen.
- Geen omvergereden mensen of stukken; ons wegspringen is beter en past bij het spel.
- Geen taalmodel per figuur (ai-game-engine `npc_brains.js:1-17`): vraagt een server, denkt eens in de 22 s, hoogstens 4 figuren.
- Geen code uit de zeven repo's zonder licentie, ook geen vertaalde versie van de deukshader van shard-heist of de ragdoll van donmutti.
- Opslag niet weggooien bij een nieuwe versie, zoals leonida doet.
