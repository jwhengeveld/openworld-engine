# 4. Opbouw van de engine, stad/engine scheiden, stadsdata, streamen, prestaties, verkeer

Alleen gelezen, niets uitgevoerd uit de repo's. Repo-paden staan onder `.../scratchpad/repos/`, "ons" is `/Volumes/JWH/Developer/Webapps/Nieuwegein-soepel`.
Kosten met "schatting" zijn van mij, niet gemeten. Getallen met "zegt repo" staan letterlijk in die repo.
MIT = code mag mee met auteursregel. Onze regels zijn erg lang: een regelnummer kan tientallen opdrachten bevatten.

## 0. Oordeel in het kort

- **Ons streamen is al goed** en blijft: tegels van 250 m, werkers, gequantiseerde meshes, voorspelling 1,5 s vooruit. Geen van de repo's is hier over de hele linie beter. Wat ontbreekt is **voorrang** in de wachtrij en een limiet op uploads.
- **Grootste gat 1: de koppeling.** 20 bestanden importeren elkaar in één kluwen, en Nieuwegein zit in circa 50 van de 97 bestanden (14 geheel, de rest gemengd). Daardoor is er geen engine los te halen.
- **Grootste gat 2: verkeer.** Wij hebben geen volgmodel (IDM), geen voorrang op kruispunten zonder lichten, geen rotonderegel; fietsers en voetgangers kijken niet naar verkeerslichten.
- **Grootste gat 3: shaders vooraf.** `compileAsync` komt in game/js nergens voor.
- **Beste voorbeeld voor "elke stad":** zz85__slop-singapore (één stadsbestand + `?city=`). Beste voorbeeld voor voorrang bij laden: johnfewell__slop-toronto. Beste verkeer: mrdoob__slop-newyork (leesbaar, volledig) en BrendanH18__jev_fsd (voorrang van rechts, rotonde).

## 1. Wat moesten de forks steeds aanpassen?

Gemeten: % afwijkende regels van bestanden met dezelfde naam ten opzichte van slop-newyork. De kloon van New York is nieuwer dan de aftakpunten, dus percentages zijn te hoog; de volgorde is bruikbaar.

| Bijna altijd omgebouwd (hoort in de stadsmap) | Nauwelijks (hoort in de engine) |
|---|---|
| city-config 67-100%, landmarks 92-99%, geodata, buildings 79-93%, city-grid 84-95% (Ede, Toronto) | vehicle-physics 0-2% |
| lighting 55-65%, street-details 15-80%, kaart, camera-standpunten | touch- en gamepadbesturing, audio-acoustics |
| main 18-81%, traffic 18-60%, controllers 25-58% (deels stad, deels engine: **slecht gesneden**) | trees, vehicles, building-collision |

- mrdoob__slop-newyork/PORTING.md:1-30 zegt het zelf: drie groepen "zo herbruikbaar / leest stadsdata / door en door New York". Goede les: maak die lijst afdwingbaar (test), niet alleen een document.
- **Anti-voorbeeld** bertt__slop-utrecht/js/city-config.js (297 regels): houdt namen als `MANHATTAN_COASTLINE` en `CENTRAL_PARK_BOUNDS` met lege of onzinnige waarden in leven omdat de engine ze importeert. Precies wat bij ons gebeurt als `plaza.js` verplicht blijft voor `core.js`.
- **Anti-voorbeeld 2** rolandsmeenk__ede-in-3d: 321 bestanden `js/ede-*` en 100 scripts `tools/build-ede-*`. Mooi resultaat, maar niets daarvan is voor een andere stad bruikbaar zonder hernoemen.

**Les:** de engine mag nooit een naam uit een stad importeren. De stad geeft lijsten aan de engine (ruimtes, plekken, lampzones), de engine kent alleen het type.

## 2. Een stad beschrijven

### Beste vondst: Singapore, één bestand per stad (MIT, Mr.doob)
- `zz85__slop-singapore/tools/city/cities/singapore.mjs`: `id, name, origin{lat,lon}, bearing:'auto', detail[s,w,n,e], margin, sidewalk, driveSide:'left', districts[{at,r,style}], places[{id,name,sub,at}], trees{source,shapes}, vehicles{taxis,plate,bus}, landmarks[{id,hide:[osm-ids]}], island{box,tile}, labels`.
- `js/geodata.js`: kiest met `?city=<id>`, controleert op `/^[a-z0-9-]+$/`, valt terug op de standaardstad.
- `js/city-config.js:6`: kiest de uitvoering, en houdt één vaste interface.
- `tools/city/frame.mjs`: raakvlakprojectie op WGS84 + `gridBearing` (richting van het stratenplan uit een gewogen histogram van 0,25 graad).
- Pijplijn `fetch.mjs` (Overpass) -> `build.mjs` -> `preview.mjs` (kaartje ter controle) -> `tiles.mjs`.

**Waarom beter dan ons.** Wij hebben oorsprong en venster op zeven plaatsen los staan: `tools/common.py:6-7`, `tools/fetch_raster.py:3`, `tools/fetch_overture.py:4`, `tools/fetch_3dtiles.py:4`, `tools/gevelkleur.py:25`, `tools/straat_analyse.py:36`, `tools/straatkleur.py:26`, plus `game/js/staat.js` (GEB) en zelfs `switch/tools/export_map.py:18`. Eén ervan vergeten geeft stille verschuivingen.

### Rijrichting
- `zz85__slop-singapore/js/road-network.js:32`: `KEEP = CITY.driveSide === 'left' ? -1 : 1`; alle rijstrookverschuivingen worden met KEEP gespiegeld, `ACROSS` is de afslag die het tegemoetkomend verkeer kruist. `js/traffic.js:106-108` gebruikt die twee, `js/main.js:252` zet de camera aan de bestuurderskant.
- Bij ons is rechts hard: `actors.js:32` (`carOff` alleen positief) en `net.js` `Route.line`. Ingreep: `const ZIJ = STAD.rijdt === 'links' ? -1 : 1` op die twee plaatsen, plus bochtkeuze, haltes (`bussen.js`), stuur (`cabine.js`), kaartpijlen. Klein tot midden.
- Landentabel als terugval: `perezjoan__opengeoworld/apps/web/src/geo.js:140` `leftHand(lat, lon)` (MIT).

### Voorstel `steden/<id>/stad.json` (één bron voor pijplijn én spel)
```json
{ "id":"nieuwegein", "naam":"Nieuwegein", "taal":"nl", "tijdzone":"Europe/Amsterdam", "bron":"nl",
  "crs":"EPSG:28992", "oorsprong":[134253,448872], "hoek":0, "gemeentecode":"GM0356",
  "venster":[-2500,3500,-3750,4000], "tegel":250, "rijdt":"rechts", "start":[67.5,35.3,0],
  "wegen":{"snelheid":[17,14,13,9.5,8,4.5,5]}, "drukte":{"auto":1,"fiets":1,"voet":1},
  "voertuigen":{"kenteken":"nl","bus":[],"taxi":[]}, "straat":{"lantaarn":[],"paaltje":"nl"},
  "plekken":"plekken.json", "teksten":"teksten.nl.json", "bijzonder":"stad.js", "bronnen":[] }
```
De gemeentecode is uit mijn geheugen ingevuld: controleren. `stad.js` is optioneel en mag code bevatten (landmarks, binnenruimtes); een stad met alleen `stad.json` moet speelbaar zijn.

**Laden zonder bouwstap.** `GEB` wordt bij het importeren al in GLSL-teksten gebakken (`staat.js`, gebruikt door core, hemel, life, mat, sky, ui en world). Een latere `await` is dus te laat. Oplossing: `main.js` wordt een klein startbestand dat eerst `stad.json` haalt, op `globalThis.STAD` zet en daarna `await import('./spel.js')` doet. Geen top-level await in een grafiek met lussen nodig. De werker heeft er geen last van: `tegelwerk.js` importeert alleen cache, gevel en tegel. Klein.

## 3. Spelmodi aanmelden en opruimen

### Wat er nu is
- `modes.js:68-95` bouwt bij de start alle modi tegelijk; `modes.js:106-225` (`applyMode`) roept bij elke wissel dertien `stop*`- en `reset*`-functies aan en heeft daarna één `else if` per modus met vaste plekken (`nearest(-38,-174)`, stadhuis 67.5,35.3).
- Dezelfde ladder staat nog eens in `modeActionE` (239), `modeActionF` (247), `modeMarkers` (253), `updateModes` (292), `standNu` (322), `G.keuzes` (338) en `G.muziekStand` (227).
- `G.gameMode` wordt vergeleken in combat (200, 203, 304, 357), player (52, 59, 145, 146), splitscreen (265, 384), stadextra (37, 449, 623), fun (30), game (78), main, missies (151) en ui (9, 98).
- Er zijn 64 functiehaken op `G`; niemand weet wie een haak zet of weer leegmaakt.

### Beste vondsten
1. **Aanmeldrecord met haken**: `BrendanH18__jev_fsd/static/js/sim/features/hook-lists.js:11` (`hooks(naam, slot)`) en `features/index.js` (regels 1-60 beschrijving, `fillHooks`, `noSlot`), MIT, Brendan Hallas. Elke functie is één record in een eigen bestand plus één regel in een lijst; de kern loopt over haken en noemt nooit een functie bij naam. `hook-lists.js` importeert niets, dus het lost lussen op: een lijst mag gevraagd worden voordat de records geladen zijn. Een verkeerde haaknaam geeft direct een fout met een suggestie.
2. **Systemen met levensloop**: `BrandeisPatrick__web-engine` ENGINE.md, "Engine and systems", MIT, Patrick Li: `load, earlyUpdate, fixedUpdate, update, lateUpdate, dispose`, met `priority` en aan/uit per systeem. Lagen importeren nooit omhoog.
3. **Spelstand los van beeld**: `ajs0905__drive-thru-mnl/src/game/session.ts` (MIT): de sessie weet niets van three.js en is dus te testen. Goed voor missies, taxi en score.

### Voorstel: één contract
```js
// spellen/brandweer/index.js
export default {
  id: 'brandweer', naam: 'Brandweer', tekst: '...', leeftijd: 0,
  nodig: ['noodhulp'],                 // plekken die de stad moet hebben; ontbreekt het, dan staat het spel niet in de lijst
  sfeer: { uur: 15, weer: 'helder', seizoen: 'zomer', live: false },
  regels: { vrijeAutos: false, burgers: 1, politie: false, nitroVol: false }, // vervangt G.gameMode === '...'
  async bouw(r) {}, start(r, opties) {}, stap(r, dt) {}, stop(r) {},
  stand: () => ({}), keuzes: () => [], merktekens: () => [], muziek: () => 'dienst',
  toets: { E() {}, F() {} }
}
```
`r` is een **ruimte** die alles onthoudt en zelf opruimt:
```js
export function maakRuimte() { const weg = [];
  return { voeg(o, ouder) { ouder.add(o); weg.push(() => ouder.remove(o)); return o; },
    luister(lijst, f) { lijst.add(f); weg.push(() => lijst.delete(f)); },
    haak(naam, f) { const oud = G[naam]; G[naam] = f; weg.push(() => { if (G[naam] === f) G[naam] = oud; }); },
    bezit(x) { weg.push(() => x.dispose()); return x; },
    sluit() { while (weg.length) try { weg.pop()(); } catch (e) { console.error(e); } } }; }
```
Wisselen wordt: `actief.stop(r); r.sluit(); m = (await import(pad)).default; await m.bouw(r); m.start(r)`. Winst: starttijd en geheugen (nu bouwt alles mee), en een nieuw spel raakt geen enkel bestaand bestand. Gedeelde meshes (wapens, sloop) blijven buiten de ruimte, die ruimt de engine op.
**Let op het 60 fps-doel:** een spel dat pas bij de keuze laadt moet achter het wisselscherm ook zijn shaders voorbereiden (deel 5). Effort: groot in totaal, maar per spel los te doen (klein tot midden).

## 4. Streamen en werk verdelen

### Vergelijking
| Onderdeel | Ons | Beste elders | Besluit |
|---|---|---|---|
| Vooruitkijken | `world.js:194-200`, snelheid x 1,5 s | Toronto `js/streaming.js:37` 2 s, max 250 m | houden, maximum toevoegen |
| Straal/ontladen | 300-480 m, los bij R+150 | web-engine: keep 250 m + hoogtefactor 4 m per m | hoogte toevoegen (vliegen, drone) |
| Werkers | `world.js:138`, 2-6 stuks | Singapore 1 werker, `js/city-tiles-worker.js` | houden |
| Plaatsen per beeld | 1 of 2 tegels, ongeacht grootte | Toronto 1,5 MB, web-engine 6 MB per beeld | **verbeteren** |
| Wachtrij `taak`/`werk` | `core.js:92-93`, op volgorde van binnenkomst | Toronto: voorrang | **verbeteren** |
| Ver beeld | blokken 1250 m + maskertextuur | Toronto "far layer" (plan) | houden |

### Techniek: voorrang en budgetten (MIT, Mr.doob + John Fewell)
`johnfewell__slop-toronto/js/streaming.js`: `createScheduler` 52, `runJob` 115, `registerSite` 180, `openAt` 245, limieten `caps_` 265, budgetten regel 50.
- Volgorde: vastgezet eerst, dan detailniveau, dan afstand; afstand x 0,75 als het werk binnen 45 graden van de rijrichting ligt.
- Budget per beeld 4 / 3 / 2 ms (hoog/midden/laag) en 12 ms achter een laadscherm.
- `yield` = stukje klaar, `yield STREAM_FRAME` = geef dit beeld terug, `yield {wait: belofte}` = parkeer.
- `takeAttach` 1 per beeld, `takeUpload` 1,5 MB per beeld (eerste mag altijd).
- `openAt(punt)`: teleporteren wacht op precies de plekken rond het doel.

`js/late-build.js` vult aan: het onthoudt per stap hoe lang die de vorige keer duurde en begint hem niet als het restant te klein is; `lateDue()` laat een lus zelf stoppen.
`kexi__tokyo-od-game/src/game/frameWork.ts` (MIT, Kei Nakayama): alle werksoorten delen één budget per beeld. Zonder dat neemt elk 4 ms en valt het beeld alsnog.

**Voor ons** (`core.js:92-93`, circa 25 regels, zelfde aanroep blijft werken):
```js
// taak(gen, wie, { x, z, niveau = 1, vast = false })
const rang = t => (t.vast ? 0 : 1e9) + t.niveau * 1e6 + (t.x === undefined ? 0 : Math.hypot(t.x - fx, t.z - fz) * (vooruitKegel(t) ? .75 : 1));
// werk(ms): kies de laagste rang (lineair, de rij is kort); hersorteer alleen als de focus > 8 m schoof
```
In `stroom()`: de lus op regel 199 stopt na `bytes > 1.5e6` in plaats van na n tegels, en sorteert `klaar` op afstand. Kosten: verwaarloosbaar per beeld (schatting < 0,05 ms); winst is minder haperen bij hard rijden. **Klein tot midden. Code overnemen kan, zelf schrijven is korter.**

### Niveaus per tegel
Toronto docs/streaming-plan.md hoofdstuk 3 (**plan, daar nog niet volledig gebouwd**): niveaus D (data) 8 km, F (dozen) 6 km, M 2,5 km, N 1 km, met 250 m speling. Voor een stad groter dan Nieuwegein is dat nodig: onze `verreStad`-blokken worden dan zelf ook gestreamd. Nu nog niet. Midden tot groot.
Boomverdunning: `zz85__slop-singapore/js/city-tiles.js:113-127` (`treeLod`): dichtbij 90 driehoeken, midden 26, ver een kroon van 8, en van `thin` tot `range` nog 35-60% van de bomen. Omdat de bomen per vak in willekeurige volgorde staan, is dunner tekenen alleen een lagere `count`. Klein, handig voor grote steden.

### Botsen buiten de geladen tegels
Bij ons komen muren per tegel (`addSeg`/`wegSeg`, `core.js:97-98`), dat is goed. NPC-verkeer rijdt verder weg dan de tegels reiken; `bij()` vangt dat op. Houden.

## 5. Shaders voorbereiden

**Ons:** `main.js:15-18`: enkele beelden, één winkel in en uit, dan `onSubmittedWorkDone`. Elk materiaal dat dan niet in beeld is (vuur, zombies, kart, sneeuw, politieheli) wordt gebouwd op het moment dat het verschijnt: een hapering.

**Bron:** alle slop-forks doen het; belangrijkste zijn New York en Toronto, en ze **spreken elkaar tegen**:
- `mrdoob__slop-newyork/js/main.js:656-731`: 16 opdrachten door elkaar, elk in een eigen taak, eerst een leeg beeld zodat het renderdoel klopt (MSAA, diepte, MRT).
- `johnfewell__slop-toronto/js/main.js:2015-2095`: door elkaar gaf op r187 verkeerde texturen in shaders ("3 boots in 12", zegt repo), omdat three gedeelde materiaalknopen heeft. De oorzaak: twee knoopbouwen door elkaar delen dezelfde materiaalverwijzing (regels 2015-2025). Zij doen **één** `compileAsync(scene, camera, scene, onProgress)`, met eerst één voorwerp dat schaduw ontvangt, anders wordt een deel (circa 75) dubbel gebouwd.

Wij draaien r188 (`vendor/three.core.js:6`) en `compileAsync` heeft daar inderdaad vier parameters (`vendor/three.webgpu.js:25161`). Of de fout in r188 weg is, staat nergens. **Kies dus de volgorde van Toronto.**

Recept (eigen code, circa 40 regels in `beeld/opwarmen.js`):
1. Eén leeg beeld via de echte `render`-keten.
2. `frustumCulled = false` op alles zichtbaar; één vertegenwoordiger per (materiaal, instanced, schaduw ontvangen).
3. `setRenderTarget` en `setMRT` gelijk aan de scènepas; eerst één schaduwontvanger, dan de scène, met voortgang op het laadbord.
4. Geen lucht- of omgevingskaart verversen tijdens het wachten (Toronto regel 1057-1065: kleurdoelen lopen dan door elkaar).
5. Daarna één echt beeld met alles aan, voor de schaduwkaarten; dan `onSubmittedWorkDone`.
6. **Toestanden**: `BrandeisPatrick__web-engine/src/core/Engine.js:445` heeft `states`: functies die iets aanzetten (regen, sneeuw, nacht, vuur) en een ongedaan-functie teruggeven. Neem dat idee over; per spel in `bouw()`.

Kosten tijdens spelen: nul. Laadtijd: Toronto noemt 1,0-1,2 s met warme cache (zegt repo); bij ons meten. Een ontbrekende eigen `uniform`-variant wordt later alsnog gebouwd, dus het kan niet stuk. **Klein. Hoogste winst per moeite.**

## 6. Kwaliteit, geheugen en meten

- `johnfewell__slop-toronto/js/quality.js` (MIT): vangnet in vensters van 2 s. Op hoog een stap terug bij gemiddeld > 20 ms, omhoog na 5 vensters < 17,5 ms (regels 193-205, 279-298). **Onze trap (`main.js:62-65`) is slimmer**: hij verdubbelt de wachttijd bij heen en weer springen en merkt als minder beeld niet helpt. Houden. Eén gat: wij tellen een beeld pas als traag boven 1/42 s (23,8 ms), dus een vaste 45-55 fps wordt nooit bijgesteld. Voor de eis van 60 fps: op computers met een scherm van 60 Hz de grens naar circa 20 ms. Klein, meteen te doen.
- Zelfde bestand: `?q.<sleutel>=<waarde>` zet elke instelling los, zodat je de kosten per onderdeel meet. Bij ons alleen `?q=` (`main.js:9`). Klein, onmisbaar voor GTX 10.
- Op telefoons nooit de resolutie wisselen tijdens spelen maar de tekenafstand: het crashte een Pixel 8 (zegt repo, `quality.js:179-181`). Onze trap verlaagt vanaf stap 3 ook op telefoons de resolutie: op een echt toestel nagaan.
- `kexi__tokyo-od-game/src/render/retire.ts`: `retireObject` geeft bij weghalen op elk voorwerp `dispose()`, zodat instance-buffers vrijkomen. Onze `world.js:189` (`ruimOp`) doet alleen `geometry.dispose()`. Voor gewone meshes genoeg; bij `InstancedMesh` in spellen nodig. Opnemen in `maakRuimte()`. Klein.
- `BrandeisPatrick__web-engine/src/world/TrafficSim.js` draait naar keuze in een werker (`traffic.worker.js`) omdat het geen scène kent. Voor ons pas bij > 150 auto's zinvol, zie 7.

## 7. Verkeer

### Wat wij doen (`game/js/actors.js`)
`drive` (47-55): tast elke 0,1 s het eigen pad af tot 7 + 1,9v m, vindt obstakels via Hash van 12 m, remt met v = wortel(2 x 2,6 x gat), versnelling (vt - v) x 1,6. Gevolg: hij volgt een rijdende voorligger alsof die stilstaat, dus files trekken schokkerig op en afstanden kloppen niet. Verder `updateLights` in `net.js`: vraaggestuurd met voorrang voor tram en bus; **dat is beter dan bij alle repo's en blijft**.
`ride` (57) en `walk` (59) kijken nergens naar lichten; op een gelijkwaardig kruispunt wint wie het eerst tast.

### Stap A: IDM (klein)
Beste korte uitvoering: `ajs0905__drive-thru-mnl/src/traffic/idm.ts` (hele bestand circa 40 regels, MIT). Zelfde formule in `mrdoob__slop-newyork/js/traffic.js:862-867`.
```
a  = amax * (1 - (v/v0)^4 - (s*/gat)^2)
s* = s0 + max(0, v*T + v*(v - vl) / (2*wortel(amax*b)))
stoplijn: vl = 0, T = 0, s0 = 1     gat = bumper tot bumper
```
| | amax | b | T | s0 | bron |
|---|---|---|---|---|---|
| auto | 2,0 | 3,0 | 1,2 | 2,0 | New York traffic.js:49 |
| bus | 1,1 | 2,5 | 1,5 | 2,5 | idem, regel 50 |
| fiets | 1,0 | 2,0 | 1,0 | 1,5 | Utrecht traffic.js:431 |

Spreiding per bestuurder: `BrendanH18__jev_fsd/static/js/sim/npc.js`, `driverProfile` 181-194: 20% vlot (T 0,8-1,05), 15% voorzichtig (T 1,5-2,0). Dat haalt het robotachtige eruit.
Ingreep bij ons: regel 51 moet naast `c.gap` ook de **snelheid van de voorligger langs mijn richting** bewaren; regel 54-55 vervangen. Kosten: enkele rekenstappen per auto (schatting < 0,02 ms bij 110 auto's).

### Stap B: rijen per rijstrook (midden)
Nu zoekt elke auto met proefpunten. New York houdt per weg en rijstrook een gesorteerde lijst `occ[lane]`; de voorligger is dan het volgende element, ook over het kruispunt heen (`accelerate`, 1226). Voor ons: `e.rij[richting]`, bijgewerkt zodra een Route van edge wisselt. Dan vervalt het meeste tasten; tasten blijft voor speler, mensen en losse wrakken (eens per 0,1 s). Schatting: goedkoper dan nu, niet duurder.

### Stap C: kruispunten (midden tot groot)
Bron: `mrdoob__slop-newyork/js/traffic.js`, `mayEnter` 1105, `room` 1035, `yieldOncoming` 938, `yieldToCrossTraffic` 970, `canStop` 928, `pedestrianOn` 1007.
1. Kan ik nog comfortabel stoppen? Zo niet, dan ben ik gebonden en rijd ik door; anders elke stap opnieuw beslissen.
2. Rood, of oranje en nog te stoppen: wachten.
3. Zit kruisend verkeer op het vlak: wachten.
4. Is er plaats achter het kruispunt voor mijn hele lengte (iedereen bumper aan bumper gerekend)? Nee: wachten. **Dit voorkomt vastlopen**, en vervangt bij ons `c.ign`.
5. Voorrang (hieronder). 6. Voetganger op de oversteek tussen mijn aankomst en vertrek: wachten. Na 8 s ongeduld accepteert men een kleiner gat.

**Nederlandse voorrang**: `BrendanH18__jev_fsd/static/js/sim/priority.js` (`levelOf` 26, `outranks` 37; MIT): elke toeleidende weg heeft een niveau; hoger gaat voor, bij gelijk niveau gaat rechts voor (`rel > 0`, kruishoek 30-150 graden). Let op: hun y-as wijst anders dan onze z-as, dus het teken eerst testen. Aanpassen voor ons:
- niveau uit wegklasse, met uitzondering: 30 km/u- en woonstraten onderling altijd gelijk (rechts gaat voor);
- uitrit en woonerf (`k` 6) altijd laagste; tram en hulpdienst altijd hoogste;
- afslaan geeft voorrang aan rechtdoor op dezelfde weg, **ook aan fietsers naast je**: hiervoor is geen bron gevonden die het voor Nederland compleet heeft, dus zelf schrijven.

**Rotonde**: `.../sim/roundabout.js` (`ringBusy` 11, `ringBlocker` 18): wachten als een voertuig op de ring binnen 3,5 m van mijn oprit is of er binnen 3,5 s aankomt; booglengte = hoek x straal. Circa 25 regels. Wij kennen in `net.js` geen rotondes: de pijplijn moet ze merken (OSM `junction=roundabout`; een gesloten eenrichtingslus met straal < 40 m is een terugval). Klein zodra het merk er is.

### Stap D: vastlopen (klein)
`BrandeisPatrick__web-engine/src/world/TrafficSim.js`: `_connBlocked` 1563, `_recycle` 1826 (MIT). Staat een auto > 4 s vast, dan volgt hij "wie houdt mij tegen" maximaal 6 stappen; kom je bij jezelf uit, dan is het een kring en wordt de auto **buiten beeld** verplaatst (in beeld pas na 15 s). Tweede regel: twee wachters, wie langer wacht gaat, bij gelijk de laagste id.

### Fietsers (klein tot midden, groot effect: dit is Nederland)
- Utrecht `js/traffic.js:1038-1039`: fietsers wachten nergens op ("no lights, crossing traffic, pedestrians or room"); `bikeSidestep` 1143: naast een auto 1,35 m, bus 1,8 m, fiets 0,8 m opzij. Leuk, maar 100% door rood is onrealistisch en ongepast voor kinderen.
- Ede heeft fietsers op het fietsnet en stallingen: `js/traffic.js:466-522`.
- **Voorstel:** fietsers stoppen voor rood met dezelfde `signal()` als auto's; 3-5% rijdt door als er binnen 4 s niemand komt; opstellen naast elkaar op 0,8 m; rechtsaf langs de wachtende auto. Alle gegevens zijn er al.
- Fietsstroken: Toronto `js/cycling.js` houdt rijstroken 1,5 m vrij van de fietsstrook. Bij ons komen die uit de BGT-klassen `cycle` en `cyclebrick`.

### Voetgangers
- Raster voor buren: `mrdoob__slop-newyork/js/pedestrian-system.js:465-484`: cellen van 5 m, 150 x 150, `Int32Array` kop + volgende, elk beeld opnieuw gevuld zonder rommel. Vervangt onze lussen over alle mensen in `drive`, `ride` en `dodge` (O(n x m)). Klein, en het haalt de grootste onnodige rekenpost weg.
- Oversteken: `mayCross` (`traffic.js:992`): groen, geen voertuig bezig, niemand die niet meer kan stoppen. Midden.
- Drukte per plek: `crowdDensity` (`pedestrian-system.js:46`): lijnstukken met straal en gewicht. Die lijst hoort in `stad.json`.
- Hoeveel mensen voor een onbekende stad: `perezjoan__opengeoworld/README.md:112` (MIT): lopers = 1100 x min(1, d/14000)^1,6, auto's = 400 x min(1, d/14000)^1,25, met d inwoners per km2 uit GHS-POP. Gebruik de verhouding, niet de aantallen. Voor Nederland kan d uit CBS-buurten komen.

### Niet nodig
Tokyo `traffic-ai.ts` (4642 regels) en Valdrada `traffic.js` (3382) zijn rijk maar vergroeid met hun land en hun three-klassen. Alleen naslag.

## 8. Pijplijn voor elke gemeente en voor OSM-steden

### Huidige stand
`tools/*.py`, 3689 regels: BGT, 3D-basisvoorziening (LoD2.2-panden), AHN, luchtfoto, Overture, OV, NDW. Tegelformaat en opslag zijn goed: houden. Nieuwegein zit erin gebakken:

| Bestand | Regels | Wat | Naar |
|---|---|---|---|
| common.py | 6-7 | oorsprong, venster | `stad.json` |
| common.py | 10-11 | grens.json, rondje van 2,4 km | grens ophalen, `speelgebied` in stad.json |
| common.py | 27-40 | PLOF, HEFDEUR, WINDMOLEN, HOOGMAST, HOOG, EIGENPAND | `uitzonderingen.json`: `{laag, plek, actie}` |
| terrain.py | 23, 27, 49 | vaste vlakken | uitzonderingen |
| buildings.py | 97-98 | stadhuis, winkelstraal | uitzonderingen |
| objects.py | 182-188, 245 | tramspoor, haltes, deur | OV-gegevens / uitzonderingen |
| bouwsels.py 93, shops.py 21 en 29, ground.py 196 | | oude kern, winkels, plein | uitzonderingen |
| fetch_raster 3, fetch_overture 4, fetch_3dtiles 4, gevelkleur 25, straat_analyse 36, straatkleur 26 | | kopieën van het venster | importeren uit common |

Naast de pijplijn moeten drie reparaties uit het spel naar de data: `net.js:7-8` (wandelgebied onder dak: wegklasse 9), `tegel.js:105-112` (`zijgevel` van één pand) en `props.js:6-27` (lampzones).

### Opbouw in drie lagen
```
bronnen/nl.py        bronnen/osm.py            <- halen op, vertalen naar RD of lokale meters
        \            /
      tussenlagen (parquet/pkl, vaste kolommen):
      vlak{klasse,hoogte,laag} pand{id,jaar,delen,dak} weg{klasse,eenrichting,stroken,max,rotonde,naam}
      punt{soort,hoek,hoogte} hoogte{raster} oversteek/licht{plek,richting}
        |
bouw (terrain, ground, buildings, objects, tegels)   <- kent geen bron en geen stad
```
Een aanroep: `python3 tools/stad.py nieuwegein --stap alles`. Na elke stap een kaartje, zoals Singapore `tools/city/preview.mjs`: zo zie je fouten voor het bakken.

### Nederlandse bronnen die wij missen
| Bron | Waar gevonden | Waarde |
|---|---|---|
| Gemeentegrens, PDOK `brk-bestuurlijke-gebieden/ogc/v1`, `gemeentegebied`, in RD | Ede `tools/build-ede-municipality.py:20-23` (CC0 zegt repo) | elke gemeente automatisch |
| Maximumsnelheid per richting, WKD `Snelheden.gpkg` | Ede `tools/build-ede-posted-speeds.py:20-50` | echte 30/50/80 in plaats van `VMAX` per klasse (`net.js:5`) |
| Rijstroken, PDOK `rws/weggegevens`, `wegvak_rijstroken` | adres in Ede-tools; kwaliteit voor gemeentewegen niet nagegaan | rijksweg met stroken |
| Afslagverboden uit OSM | Ede `tools/extract-ede-turn-restrictions.py` | routes en navigatie kloppen |
| Verkeersborden, NDW API v5 | Ede `tools/build-ede-street-signs.py` | echte borden, voorrang en haaientanden |
| Bouwjaar opschonen (1005 en 1905 zijn plaatshouders) | alexbarakov `pipeline/s02_attributes.py`, MIT | gevelstijl klopt in oude steden |
| Alleen dakvlakken bewaren, muren uit open randen | alexbarakov `pipeline/s01c_roofs.py`, MIT; "een derde van de data" (zegt repo) | kleinere download, onze tegels nameten |
| Torens en spitsen uit AHN, kolommen van 0,5 m | alexbarakov `pipeline/s01d_spires.py` | kerken in elke stad |

Let op met Ede: `ede_gis.py` pint RDNAPTRANS2018 vast (pyproj + rasterbestand met controle). Voor spelgebruik is onze gewone EPSG-omzetting genoeg; de fout is klein en overal gelijk.
**3D BAG in opengeoworld:** op GitHub-lijstjes staat dat eraan gewerkt wordt; in deze kloon vond ik geen verwijzing naar 3D BAG of AHN, alleen PDOK-luchtfoto (`apps/web/src/data.js:665-668`). Niet op rekenen.

### Steden buiten Nederland
Twee routes, beide MIT:
- `mrdoob__slop-newyork/tools/build-osm.mjs`: `--bbox --origin --bearing --default-year --level-height`; hoogte uit `height`, anders verdiepingen x 3,2 m, anders op gebouwtype. Geen afhankelijkheden.
- `BrandeisPatrick__web-engine/tools/bake-map.mjs` + docs/MAP_GUIDE.md: beste **werkwijze**: middelpunt nooit verplaatsen als de kaart groeit, stad laten groeien met `parts` (kern, wijk, corridor langs een snelweg), poorten `map:check` die fouten met plek tonen, en werken uit een gedownload uittreksel (Geofabrik/BBBike) in plaats van Overpass. Overnemen als werkwijze.

Zonder BGT ontbreken stoep- en wegvlakken: maak die uit de hartlijn met breedte per klasse en trek gebouwen eraf (web-engine `fit-roads.mjs`). Onze `ground.py` verwacht vlakken, dus `bronnen/osm.py` levert die vlakken en de rest blijft gelijk.
Licentie: OSM is ODbL. Een database met OSM-delen moet genoemd en onder voorwaarden gedeeld worden; laat `bronnen[]` in stad.json automatisch op het infoscherm komen. De kleurkaarten uit straatfoto's (`gevelkleur`, `straatkleur`) horen **niet** in de algemene pijplijn (docs/OVERDRACHT.md:37: uit Google Street View afgeleid, en voor zover daar bekend staan de voorwaarden dat niet toe; de keuze ligt nog bij de gebruiker); luchtfoto is het alternatief.

Ideeën uit repo's zonder bruikbare licentie, in eigen woorden: isometric-weert legt gebied en tegelverdeling op één plaats vast en schrijft dat weg voor de kijker; luoyang-city heeft één gereedschapskist voor landmarks met een vaste voorkant en oorsprong op de grond, te controleren zonder browser. Beide principes gelden ook voor `stad.js`.

## 9. CONCRETE MAPINDELING

```
game/js/
  main.js                 start: leest ?stad=, haalt stad.json, dan import('./spel.js')
  spel.js                 (nieuw) de lus en opstartvolgorde uit de huidige main.js
  engine/ kern/ beeld/ wereld/ straat/ verkeer/ figuren/ voertuigen/ invoer/ geluid/ net/ hud/
  delen/                  gedeeld door meer spellen, geen stad
  spellen/<id>/index.js   het contract uit deel 3
  steden/nieuwegein/      stad.json, stad.js, plekken, routes, teksten, eigen gebouwen
```
Regel: `steden` en `spellen` mogen `engine` en `delen` importeren; `delen` alleen `engine`; `engine` niets erboven. Spellen lezen stadsdata via `STAD.plek('brandweer')`, nooit via een pad.

### Elk bestand (97)
**engine/kern** (schoon): `staat`*, `core`*, `geheugen`, `cache`, `vooruit`, `hud`
**engine/beeld** (schoon): `render`, `glsl`, `drie`, `mat`*, `licht`, `hemel`, `oog`, `spiegel`, `contact`, `view`, `fx`, `sky`, `detail`*
**engine/wereld:** `world`*, `tegel`*, `tegelwerk`, `gevel`*, `geo`, `nature`, `modellen`, `logo`
**engine/straat:** `props`*, `signs`*, `borden`, `live`*
**engine/verkeer:** `net`*, `actors`*, `bussen`*, `tram`*, `wagens`*
**engine/figuren:** `mensen`, `life`*, `player`*
**engine/voertuigen:** `motor`, `rijmodel`, `cabine`, `busbak`
**engine/invoer, geluid, net:** `input` | `audio`*, `klank`, `railklank`, `radio`* | `network`, `remote`
**engine/hud:** `ui`*, `start`, `poort`, `titel`*, `records`*
**delen:** `binnen`, `shops`*, `zaak`, `waren`, `stoep` (winkels en uitstalling); `combat`, `wapens`; `sloop`; `politie`* (zoekstand); `kartbaan`, `kartrijden`, `kartmodel`, `karthud`; `game`* (geld, klusjes)
**spellen:** `modes`* (wordt register), `race`*, `kart`, `splitscreen`*, `ovsim`*, `politiedienst`*, `hulpdiensten`*, `vliegtuig`*, `zombies`, `missies`*, `stadextra`*, `fun`*, `grappen`*
**steden/nieuwegein:** `plaza`, `inrichting`, `hal`, `gasten`, `garage`, `lift`, `omroep`, `markt`, `plein`, `bakens`, `buurt`, `molen`, `schepen`*, `kartbanen`
**top:** `main`

`*` = gemengd of met stadsinhoud: snijlijst hieronder. `schepen` is half model (engine/wereld), half ligplaatsen.

### Snijlijst: waar precies
| Bestand | Regels | Snede |
|---|---|---|
| core.js | 67, 70-89 (`CP`, `GEWELF`, `inKelder`, `inGarage`, `plafond`, `overdekt`), aanroepen in `ground` 69, `collide` 100, `rayWalls` 106 | naar `steden/nieuwegein/ruimtes.js`; core krijgt `ruimtes: []` met `{doos, plafond(x,z,y), ondergronds(x,z,y), droog}` en vraagt alleen dozen die het punt raken. Zonder ruimtes kost het niets |
| core.js | 6 (`total: 61.2e6`) | totaal van de laadbalk naar een getal uit `world.json` |
| staat.js | GEB, TEGEL, TX0..TNY | uit `STAD` |
| world.js | 21, 113 | gaten in de vloer (garage, kelder) als lijst `gaten: [x0,z0,x1,z1]`; GLSL-tekst genereren bij het bouwen |
| world.js | 68-85, 215, 382, 393 | regenboogpad, steensoort, stadhuisstijl -> stad.js en stijltabel |
| mat.js | 19-31 | licht onder het dak: `STAD.halLicht` als stuk GLSL, standaard `0.` |
| gevel.js 19-20, props.js 6-27 en 74, detail.js 39 | | zones uit stad.json (`zones:[{soort,veelhoek}]`), liefst als byte in de tegel |
| tegel.js | 105-112 | naar pijplijn |
| net.js | 7-8, 14 en 5 | `binnen` naar pijplijn; `VMAX` uit stad.json of per weg |
| signs.js 18, wagens.js 69-76, bussen.js 16, tram.js 5-6, 60, 134, live.js, radio.js 12, audio.js 119 | | bestemmingen, kleuren, lijnen, zenders, roltrapplekken -> data |
| actors.js | 28, 67 | `FEETB` via ruimtes; zinnen naar teksten |
| player.js | 45, 64-65 | randteksten |
| ui.js | 20, 42-69, 77, 144 | kaartlagen en wijknamen: wijken als vlakken uit CBS of stad.json |
| game.js | 6-45 | `PLACES` en depots -> plekken.json; geldlogica blijft |
| modes.js | 24, 40, 83, 88, 152 en 204 | teksten; startplekken `STAD.start` en `STAD.plek('split')` |
| race.js 46-67, missies.js 16-47, vliegtuig.js 38, titel.js 6-8 en 23, records.js 15 | | routes, ringen, camerastandpunten, sleutelnaam -> stad |
| hulpdiensten.js | 158, 255-261, 314 | splitsen in brandweer, ambulance en vrij rondlopen; ziekenhuis, kazerne en sterren -> plekken |
| politiedienst.js 16-20, 170; politie.js 34 | | bureau en vluchtroutes -> plekken; `sloopderby` wordt spel `sloop` |
| stadextra.js | hele bestand | taxi, vuurwerk, dino's en drift los als eigen onderdelen |
| fun.js, grappen.js | hele bestand | motor "easter eggs" in delen, inhoud in de stad |
| gasten.js | hele bestand | figuren op vaste plekken: algoritme naar engine/figuren, plekken in stad |

**Een onbekende stad** heeft geen race-routes. Laat race, taxi, brandweer en ambulance dan zelf plekken kiezen: rondje van 1,5-3 km over het wegennet (A* tussen vier knopen rond het midden), kazerne of ziekenhuis uit BAG-gebruiksdoel of OSM `amenity`. Dat maakt elke stad direct speelbaar.

### De importlus: 20 bestanden in één kluwen
`actors bussen fun fx game garage gasten grappen inrichting life lift missies player politie race records sloop stadextra tram ui`. Alle andere bestanden zijn lusvrij. Vijf ingrepen breken hem, in deze volgorde:

1. **`speler.js`** (blad): alleen het object `pl`. `player.js` voert het door met `export { pl } from './speler.js'`. Breekt fx-player, life-player, tram-player, en half game-player en ui-player.
2. **`melding.js`** (blad): `ui.toast`, `ui.card`, `big`, `dest` als dunne doorgever met wachtrij; `ui.js` vult hem. Dan hoeven fun, game, grappen, missies, politie, race, records, stadextra en tram `ui` niet meer te importeren.
3. **Lijsten in `actors.js`**: `export const stappers = new Set(), tekenaars = new Set()`. gasten, fun, life, tram en bussen melden zich aan in hun `bouw`. Nu importeert actors `drawGasten`, `drawFun`, `updateLife`, `drawLife`, `updateTrams`, `drawTrams`, `updateBussen` en `busTempo`; dat laatste wordt `c.R.tempo?.()`. Volgorde vastleggen met een getal, want de tekenvolgorde telt.
4. **`kleding.js`**: `outfit`, `dress`, `drawKit`, `carKit` uit actors en life naar een eigen bestand onder figuren. Breekt actors-life en gasten-life.
5. **Menu en kaart draaien om**: `ui.js` importeert nu EGGS, KLUS, MISSIES, raceritten, politieauto's, trams en taxi. Vervang door `kaartlaag(f)` en `menublad({id, kop, maak})`; elk onderdeel meldt zich aan.

Na 1-3 is het meeste los. **Wat daarna nog omhoog wijst** (geteld op deze indeling; dit moet weg voordat de lagen kloppen):
| Bestand | importeert van boven | oplossing |
|---|---|---|
| ui | fun, game, grappen, missies, politie, race, shops, sloop, stadextra | ingreep 5 |
| player | game, garage, inrichting, lift, shops, sloop | lijst `instap` (wat kan ik hier doen, met E) die elk onderdeel vult |
| life | game, gasten, markt, schepen, shops, waren | ingreep 3; kraamgegevens als data |
| actors | fun, gasten, shops | ingreep 3 |
| stoep | binnen, markt, waren | staat daarom in `delen/`; markt als data |
| kartrijden, kartmodel | kartbaan, sloop | staan daarom samen in `delen/` |
| fx, view | shops | "ben ik binnen" als vlag op `pl` |
| tram, records | game | `game` splitsen: opslag en geld naar engine/kern (`opslag.js`) |
| signs, binnen, combat, game, kartbaan | molen, markt, stadextra, grappen, kartbanen | aanmelden vanuit het bovenste bestand |

Controle: het telscript (`scratchpad/ana/graaf.py`, 1 bestand) als test in `tools/test/`: faalt bij een lus of bij een import omhoog. Tweede test: zoek in `engine/` en `delen/` naar plaatsnamen uit `teksten.nl.json` en naar vaste coördinaten.

### Volgorde zonder stilstand (steeds speelbaar)
1. Test voor lussen en lagen erbij, eerst alleen melden. (klein)
2. `speler.js`, `melding.js`, lijsten in actors. (midden)
3. `stad.json` + startbestand; venster en oorsprong op één plek, ook in tools. (midden)
4. `ruimtes`, `gaten`, `zones` uit core, world, mat. (midden) **Daarna werkt een kale tweede stad.**
5. Bestanden verplaatsen, met op de oude plek één regel: `export * from './engine/kern/core.js';`. Los laadbaar blijft alles; `default` en bijwerkingen apart nalopen. Paden met `import.meta.url` (werker in `world.js:144`) aanpassen; `data/` en `tex/` zijn relatief aan de pagina en blijven. De doorgeefbestanden weg zodra niemand ze nog gebruikt, want ze kosten elk een verzoek. (klein, veel regels)
6. Modi een voor een naar het contract; begin met vliegen of kart (minst verweven), eindig met vrij en gta. (groot)
7. Proefstad: een kleine gemeente via `bronnen/nl`, daarna één OSM-stad met links rijden. Pas dan is bewezen dat het klopt.

## 10. Per onderdeel: houden, verbeteren, overnemen
| Onderdeel | Besluit |
|---|---|
| Tegelformaat, werkers, cache, `verreStad`, masker | eigen code houden |
| `taak`/`werk`, `stroom` | eigen code, techniek Toronto (voorrang, bytes) |
| Opwarmen | nieuw, techniek Toronto + toestanden van web-engine |
| Kwaliteitstrap | eigen code houden, grens voor traag van 24 naar circa 20 ms |
| Verkeerslichten | eigen code houden |
| Volgmodel | IDM overnemen (drive-thru `idm.ts`, MIT) |
| Kruispunt, rotonde, voorrang | code uit New York en jev_fsd omzetten, MIT vermelden |
| Voetgangersraster | overnemen (New York) |
| Moduscontract, haken | zelf schrijven, idee jev_fsd |
| Stadsbestand, `?stad=` | opzet Singapore, eigen code |
| Pijplijn NL | eigen code; bronnen uit Ede en Amsterdam toevoegen |
| Pijplijn OSM | `build-osm.mjs` en `bake-map.mjs` als voorbeeld voor `bronnen/osm.py` |

## 11. Top 10 op effect per moeite
1. **Shaders vooraf** met één `compileAsync`, plus toestanden (klein): geen haperingen bij eerste keer.
2. **IDM + bestuurdersprofielen** in `actors.js:51-55` (klein): verkeer rijdt direct natuurlijk.
3. **`stad.json` + startbestand** (klein tot midden): één waarheid voor spel en pijplijn, opent de weg naar elke stad.
4. **Voorrang en bytebudget** in `taak`/`werk`/`stroom` (klein tot midden): vloeiend bij hoge snelheid.
5. **`speler.js`, `melding.js`, lijsten in actors** (midden): breekt het grootste deel van de lus van 20.
6. **Fietsers en voetgangers luisteren naar lichten**, buurraster van 5 m (klein tot midden): zichtbaar Nederlands én goedkoper.
7. **Ruimtes, gaten en zones als data** (midden): daarna werkt een kale tweede stad.
8. **Moduscontract met opruimende ruimte** (per spel klein tot midden): snellere start, spellen los toe te voegen.
9. **Kruispuntregels**: plaats erachter, rechts gaat voor, rotonde, kringdetectie (midden tot groot).
10. **Pijplijn in drie lagen** met gemeentegrens, WKD-snelheden en OSM-bron (groot): elke gemeente, daarna de wereld.

## 12. Niet doen
- **Geen fork van een slop-repo als basis.** Onze tegels, winkels en mensen zijn verder; de forks bouwen de hele stad bij de start (Toronto 23 s, zegt repo).
- **Geen 16 `compileAsync` door elkaar**, zolang niet bewezen is dat r188 het aankan.
- **Geen ECS, TypeScript of bundelaar.** Losse modules met `Set`-lijsten zijn genoeg; web-engine en opengeoworld tonen vooral hoeveel extra lagen dat geeft.
- **Verkeer nog niet in een werker.** Eerst rijen per strook en het raster; bij 110 auto's is de overdracht van spelerstand, wrakken en mensen meer werk dan het oplevert. Wel zo schrijven dat het later kan: geen three in de simulatie.
- **Geen stadsnamen als lege plaatsvervangers** in de engine (Utrecht-fout).
- **Niet alles tegelijk verplaatsen**; eerst lussen breken, dan pas mappen.
- **Geen 1 km-tegels** zoals Toronto: 250 m past bij onze werkers en geheugengebruik.
- **Kleurkaarten uit Google-straatfoto's** niet voor andere steden gebruiken.
- **Niet overnemen (alleen idee):** slop-cities en isometric-weert (geen licentie), Vista de Granada (AGPL), luoyang-city en isometric-berlin (volgens de opdracht).
- **Tokyo- en Valdrada-verkeer** niet omzetten: te groot en te eigen.

## 13. Niet nagegaan
Alle kosten in ms zijn schattingen; niets is gemeten. Niet volledig gelezen: Tokyo `traffic-ai.ts`, Valdrada `traffic.js`, `npc.js` van jev_fsd en de Ede-pijplijn (alleen de genoemde delen). Of WKD en `wegvak_rijstroken` voor gemeentewegen compleet zijn, moet een proef met Nieuwegein uitwijzen.
Regelnummers van ons spel horen bij de werkmap van 28-12-2026, met wijzigingen die nog niet vastgelegd zijn (onder meer core, main, modes, ui, view en het nieuwe `start.js`). Zoek bij twijfel op de functienaam.
