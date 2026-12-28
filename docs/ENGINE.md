# De engine: één basis, elke stad, elk spel

Het spel bestaat uit drie lagen. Een laag mag alleen naar beneden kijken.

| Laag | Map | Weet van |
|---|---|---|
| Stad | `game/steden/<id>/` | alles: engine en spellen |
| Spellen | `game/spellen/` | de engine |
| Engine | `game/engine/` | alleen zichzelf |

`python3 tools/test/lagen.py` controleert dit. De test hoort bij elke commit, net als `imports.py` en `namen.sh`.

## Engine

| Map | Inhoud |
|---|---|
| `kern` | gedeelde staat, bestanden laden en bewaren (`cache.js`), ondergrond en botsingen, invoer, voortgang, meldingen, stadsgegevens, bijwerken (`updates.js`), losse spellen (`modi.js`), meten (`prestatie.js`, F3) |
| `beeld` | tekenmotor, materialen, licht, lucht, spiegeling, camera's, verrekijker (B te voet) |
| `bouw` | vormen, modellen, borden en logo's maken in code; `glb.js` en `bibliotheek.js` voor kant-en-klare modellen |
| `wereld` | tegels, gevels, groen, wegennet, straatmeubilair, winkels |
| `leven` | auto's, fietsers, voetgangers, dieren, schepen |
| `ov` | tram en bus, met cabine, dienstregeling en rijmodel |
| `speler` | lopen, rijden (`rijden.js`: vlot of realistisch, kiezen met F4), varen (`boot.js`), zwemmen, botsen |
| `geluid`, `effect`, `samen`, `scherm` | geluid, rook en ontploffingen, samen spelen, laadscherm en HUD |

## Een stad

Een stad is een map met:

| Bestand | Wat | Nodig |
|---|---|---|
| `stad.json` | gegevens: naam, oorsprong, venster, speelplekken, wijken, gaten in de kaart | ja |
| `data/` | kaartbestanden uit de pijplijn: tegels, water, wegennet, panden, winkels, dienstregeling | ja |
| `stad.js` | code: nagebouwde gebouwen, grappen, eigen opdrachten (`"code"` in stad.json) | nee |
| `dak.js` | een overdekte straat, met plafond en licht (`"hal"` in stad.json) | nee |
| `pijplijn.json` | uitzonderingen voor de scripts die de tegels maken: bruggen, sluizen, haltes, vrije doorgangen | nee |
| `pack.json` | lijst van alle bestanden met hun controlegetal, gemaakt met `node tools/compileer.mjs pack <id>` | alleen om de stad los aan te bieden |

Modellen, mensen, bewegingen en texturen zijn van alle steden en staan in `game/data` en `game/tex`. In `data/bibliotheek` en `tex/bibliotheek` staan vrije modellen en texturen (MIT of CC0) voor eigen steden. Het spel zelf gebruikt en laadt die niet; de code van een stad haalt ze op met `laadModel`, `laadGevel` of `laadNormal`.

`main.js` leest `?stad=<id>` (standaard `nieuwegein`), haalt `stad.json` op en start daarna pas het spel. Dat moet in die volgorde, want het venster van de kaart en het licht onder een dak worden in de shaders gebakken.

### Wat er in stad.json kan

Alleen de eerste regel is verplicht. Wat ontbreekt krijgt een gewone waarde of blijft weg.

| Sleutel | Betekenis |
|---|---|
| `naam`, `rd`, `venster`, `tegel` | naam, oorsprong in Rijksdriehoek, kaartvenster `{x, z, w, h}` in meters, tegelmaat 250 |
| `versie`, `engineMin` | versie van de stad en de oudste engine waarmee ze werkt |
| `rijdt`, `dichtheid` | `links` of `rechts` (zonder deze sleutel volgt het uit `plek`); inwoners per km², voor de drukte op straat |
| `inwoner`, `schepenNamen` | hoe een speler zonder naam heet; acht namen voor de boeg van binnenschepen |
| `plek`, `startWeg` | breedte en lengte voor zon en weer; waar je begint |
| `gaten` | `grond`, `pand`, `hek`, `eigen`, `ingericht`, `holte`, `binnengevel`, `hekopening`: waar de kaart plaatsmaakt voor een nagebouwd stuk |
| `wijken`, `rand`, `lampen`, `bakken` | vakken `[x0, z0, x1, z1, waarde]`; het eerste vak dat past telt |
| `raadgevels` | als hierboven, met daarachter de grenzen van de kijkrichting `nx0, nx1, nz0, nz1` |
| `start`, `spuiterij`, `dinos` | beginpunt te voet; plek van de spuiterijboog; dino's `[x, z, draaiing]` |
| `stallingen` | parkeergarages en fietsenstallingen op de kaart: `[x, z, 'P1' of 'F']` |
| `regenboog` | regenboogzebrapaden `[x, z, looprichting, halve breedte, halve lengte]` |
| `wijzers`, `bussen`, `tram`, `firmas`, `wijnen`, `drift` | namen op borden, bussen, vrachtwagens en etiketten |
| `races`, `kartbanen`, `ringen`, `fotoplekken`, `boeven`, `ov`, `ziekenhuis` | gegevens van een spel. Ontbreekt de lijst, dan staat het spel niet in het menu; wordt het toch gestart, dan valt het terug op vrij rondlopen |
| `lagen` | extra bestanden die de stad heeft: `borden`, `drukte`, `kleurkaarten`. Het spel haalt alleen op wat hier staat |
| `gevelstukken` | losse gevels die de kaart niet kent: `['flat' \| 'poort' \| 'gat', x0, z0, x1, z1, …]` |
| `automix` | eigen cijfers voor het verkeer: `{soorten: {hatch, estate, suv, van}, kleuren: [[r, g, b, aandeel]]}`; zonder gelden landelijke cijfers |
| `vleugelpak` | sprongen voor het vleugelpak: `[{id, naam, hoog, naar: [x, z], uit: [dx, dz], doelen?}]`. Zonder deze lijst kiest het spel zelf sprongen rond het beginpunt |
| `sterren`, `depots`, `missies`, `ziekenhuis`, `brandkranen`, `plekken`, `titelbeelden` | plekken om te vinden, opdrachten, beelden achter het menu |

### Haken

De engine vraagt de stad nooit iets bij naam. De stad (of een spel) meldt zich aan met `haak(naam, f)` uit `engine/kern/haken.js`.

| Haak | Wanneer | Krijgt |
|---|---|---|
| `bouwWinkels`, `bouw`, `bouwLaat` | tijdens het laden, na elkaar; mag wachten | scène, gegevens |
| `trek` | de speler is een eind verder: laden en opruimen | x, z |
| `stap`, `leven`, `pret` | elk beeld | dt, speler |
| `omgeving` | elk beeld, voor licht en geluid van de plek | dt |
| `mensen`, `teken` | bij het tekenen van de menigte | tekenhulpjes |
| `ding` | welk voorwerp ligt binnen handbereik (toets E)? eerste antwoord telt | speler |
| `binnenin`, `meerijden` | staat de speler in een ruimte of op iets dat beweegt? | speler |
| `code` | een ingetikte code; antwoord `true` als hij klopt | tekst |

### Een nieuwe stad maken

De hele werkwijze staat in [NIEUWE-STAD.md](NIEUWE-STAD.md): de directe route (één commando, alles uit open data) en de volledige route (laag voor laag met de hand, zoals Nieuwegein). Kort:

```
python3 tools/maak_stad.py direct <id> --naam "…" --plek <breedte>,<lengte> [--km 2]
node tools/serve.mjs          # http://localhost:8080/?stad=<id>; op de gebouwde site /spel/?stad=<id>
```

Dat haalt de brongegevens op, maakt de tegels, kiest speelplekken, zet de stad in `steden/steden.json` en maakt `pack.json`. `steden/ijsselstein/` is zo gemaakt. `steden/kaal/` is de kleinste stad die werkt; ze leent de kaart van Nieuwegein met `"data"`. Met `"proef": true` in `steden.json` blijft een stad uit de keuzelijst van spelers.

Goed om te weten over de tegels:

- De browser bewaart de tegels per stadsversie. `direct` hoogt de versie zelf op. Wijzig je met de hand iets aan tegels of `stad.json`, hoog dan `"versie"` op en draai `node tools/compileer.mjs pack <id>`; anders blijft de oude stad in beeld.
- `tools/dichtmuren.py` werkt de gebouwtegels na en is herhaalbaar: het zet een muur onder dakranden die anders open zijn, geeft blinde wanden aan de straat ramen, en geeft hoge gevels boven een winkelplint ramen.
- Elke muur in een tegel draagt vlaggen (vierde byte van `s`): de laagste twee bits zeggen aan welke kant hij staat (0 blind of gedeeld met de buren, 1 straatkant, 2 privékant), 8 = bovenbouw (de muur begint niet op de grond), 16 = kopgevel, 32 = de muur loopt boven de goot door, 64 = hoge bovenbouw die ramen krijgt vanaf de tweede verdieping. De shader in `engine/wereld/world.js` tekent de ramen; `engine/wereld/gevel.js` zet de driedimensionale details erop.
- Hekken, muurtjes en hagen komen uit `t.hek` en worden botslijnen (`addSeg` in `engine/kern/core.js`). Een haag is `zacht`: `collide(..., door = true)` laat een voertuig erdoorheen en zet `haag.t`, lopend houdt hij je tegen.
- Komt een tegel niet binnen, dan ligt daar een effen vloer op de hoogte van de buren tot hij er alsnog is; je valt er niet doorheen.
- Extra bestanden van een stad haalt het spel alleen op als ze in `stad.json` onder `lagen` staan: `borden` (`data/borden.json`, de echte verkeersborden), `drukte` (`data/drukte.png`, inwoners per hectare) en `kleurkaarten` (vier kaarten met kleur en materiaal per buurt).

Buiten Nederland ontbreken BGT, AHN en de 3D Basisvoorziening. Daar is een andere bron voor de tegels nodig; het tegelformaat blijft hetzelfde. In `tools/bronnen/` staan daar losse hulpstukken voor (OpenStreetMap, bouwjaren, bomen, snelheden, hoogte). Ze zijn nog niet aan de stappen gekoppeld, dus een stad buiten Nederland bouwen kan nog niet.

## Een spel

Elk spel staat in een eigen map onder `spellen/` en heeft een regel in `SPELLEN` in `modes.js`. Met `heeft: '<sleutel>'` zeg je welke lijst een stad moet hebben; zonder die lijst blijft het spel weg. `applyMode` stopt eerst alle andere spellen en start daarna het nieuwe.

### Een los spel zonder code

Een klein spel kan ook een json-bestand zijn, zoals `game/data/modi/nachtrun.json`. Spelers voegen het toe bij Instellingen; een stad kan ze meeleveren in de lijst `modi` in `stad.json`.

| Sleutel | Betekenis |
|---|---|
| `id`, `naam`, `desc` | verplicht |
| `type` | `checkpoint`, `verzamel`, `tijdrit` of `verken` |
| `aantal`, `tijdLimiet`, `beloning` | hoeveel punten, hoeveel seconden, hoeveel euro |
| `uur`, `weer`, `auto`, `icoon` | sfeer, voertuig en plaatje |
| `entry` | een eigen script met `start`, `update`, `stop` en dergelijke; alleen van dezelfde site |

## Bijwerken en los toevoegen

Engine en stad hebben elk een eigen versie (`engine/versie.json` en `stad.json`).

- Een stad die bij het spel hoort komt altijd van de server. Bijwerken betekent: haar cache leegmaken en opnieuw laden.
- Een stad van elders wordt via haar `pack.json` opgehaald en in de browser (of de computerversie) bewaard. Elk bestand wordt met zijn controlegetal vergeleken; ontbreekt er iets of klopt het niet, dan wordt er niets geïnstalleerd. Code uit zo'n stad draait nooit mee: alleen gegevens.
- Bestanden van een oude versie ruimt de cache een halve minuut na het starten op.

## Live gegevens, testen en meten

De map `api/` bevat kleine functies voor de stand Nu: `ov` (vertragingen van tram en bus), `weg` (matrixborden en metingen) en `weer`. Ze vragen geen sleutel; met `LIVE_AFZENDER` geef je op onder welke naam ze gegevens ophalen. Lokaal draai je ze met `node tools/test/api_dienst.mjs` (poort 8400). Zonder verbinding rijdt alles volgens de opgeslagen dienstregeling.

Die dienstregeling en de borden ververs je zo:

```
python3 tools/ov.py <gtfs-nl.zip van gtfs.ovapi.nl>                                  # game/steden/<id>/data/ov.json
python3 tools/weg.py <ndw_msi_shapefiles_latest.zip> <…meetlocaties.xml.gz>          # opendata.ndw.nu; game/steden/<id>/data/weg.json en api/_weg.mjs
```

Handige parameters in de URL:

| Parameter | Doet |
|---|---|
| `?stad=<id>`, `?gl`, `?q=laag` (of `middel`, `hoog`) | stad, WebGL afdwingen, beeldkwaliteit |
| `?sz=nu` | seizoen Nu: echte klok, weer en dienstregeling |
| `?nu=2027-01-05T08:15` | doen alsof het dat moment is |
| `?offline` | geen live gegevens ophalen |
| `?api=http://localhost:8400/api/` | andere plek voor de live-functies |
| `?debug` | geen eigen beeldlus: een test stuurt zelf de stappen via `window.NG` |

`node tools/compileer.mjs test [stad]` draait de statische controles en daarna de rooktest. De rooktest (`node tools/test/rook.mjs [stad]`) start het spel echt in een browser zonder venster, probeert elk spel uit het menu van de stad, geeft een paar seconden gas en meldt per spel of het startte, de beelden per seconde en de fouten. De exitcode is 0 als alles zonder fouten startte. Nodig: Node 22 of nieuwer en Chrome of Chromium (staat hij niet op een gewone plek, zet dan `CHROME` op het programma). Er zijn geen pakketten nodig.

Opties: `--gl` (WebGL), `--tablet` (aanraakscherm), `--alle` (ook spellen die niet in het menu van de stad staan), `--beeld <map>` (schermbeeld per spel), `--json`. Het zombiespel en de geheime modus worden overgeslagen, tenzij je `--geboren d-m-jjjj` (de leeftijdspoort beslist gewoon) of `--code <woord>` meegeeft. Zonder videokaart zegt het aantal beelden per seconde niets. Getest op macOS; op Linux en Windows is het script nog niet gedraaid.

`node tools/test/meet.mjs` speelt vaste scènes op de videokaart en meet beeldtijden en tekenopdrachten. Het vraagt `puppeteer-core` en Chrome for Testing (zet `CHROME` op het programma als het niet op de standaardplek staat).

## Goed om te weten

- Assen: x = oost, y = hoogte, z = zuid (dus −noord), in meters. `rotation.y = h`: vooruit is `(cos h, 0, −sin h)`.
- WebGPU staat per stap hooguit 8 vertexbuffers, 16 attributen en 16 texturen toe. Shaderstukken die je met `patch()` (`engine/beeld/mat.js`) aanhaakt worden door `engine/beeld/glsl.js` vertaald; gebruik daarin geen const-arrays, uniform-arrays, structs of `#if`.
- Wat bij het laden in de scène hangt wordt door `warmOp` (`engine/beeld/opwarmen.js`) alvast één keer getekend. Maak je later iets met een nieuw materiaal, roep dan zelf `warmOp` aan op een moment dat een korte pauze niet opvalt; anders hapert het spel.

## Platforms

`node tools/compileer.mjs <browser|mac|win|android|switch>` maakt een versie (de site bouw je met `node tools/site.mjs`; `SITE_STAD=<id>` kiest de stad die vooraf geladen wordt, standaard `nieuwegein`); `status` laat zien wat er op deze computer kan en `doctor` controleert versies, lagen, steden, modellen en spellen. Mac en Windows gebruiken Electron (`desktop/`), Android is een schil om de site (`android/`). De Switch-versie (`switch/`) is een eigen, veel eenvoudiger programma voor zelfgemaakte software, met alleen `world.bin`.

## Waar het vandaan komt

Wat we van andere projecten hebben geleerd staat in `docs/studie/`. Overgenomen code staat met licentie in `game/licenties.txt`.
