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
| `races`, `kartbanen`, `ringen`, `fotoplekken`, `boeven`, `ov` | gegevens van een spel. Ontbreekt de lijst, dan staat het spel niet in het menu |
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

1. Maak `steden/<id>/stad.json` met `naam`, `rd` en `venster`, op hele tegels van 250 m, of laat `tools/maak_stad.py init <id> --naam "…" --plek <breedte>,<lengte>` dat doen. Die zet de stad ook in `steden/steden.json`; met `"proef": true` blijft ze uit de keuzelijst van spelers. `steden/kaal/` is het kleinste voorbeeld dat werkt; het leent de kaart van Nieuwegein met `"data"`.
2. Haal de brondata op en maak de tegels. Alle scripts lezen dezelfde `stad.json`:
   ```
   export STAD=<id>
   python3 tools/fetch_raster.py; python3 tools/fetch_bgt.py; python3 tools/fetch_overture.py; python3 tools/fetch_3dtiles.py; node tools/decode_3dtiles.mjs
   python3 tools/terrain.py; python3 tools/ground.py; python3 tools/buildings.py; python3 tools/objects.py; python3 tools/tegels.py; python3 tools/dichtmuren.py; python3 tools/hemel.py
   ```
   De brondata komt in `work/data` (of in `NG_DATA`). `decode_3dtiles.mjs` heeft `npm i meshoptimizer` nodig, de Python-pakketten staan in `tools/requirements.txt`.
   `tools/maak_stad.py build <id>` toont deze stappen en voert ze met `--draai` na elkaar uit.
   `tools/dichtmuren.py` werkt de gebouwtegels na en is herhaalbaar: het zet een muur onder dakranden die anders open zijn, geeft blinde wanden aan de straat ramen, en geeft hoge gevels boven een winkelplint ramen (zie de vlaggen hieronder).
   De browser bewaart de tegels per stadsversie: hoog na elke wijziging aan tegels of `stad.json` het veld `"versie"` op en draai `node tools/compileer.mjs pack <id>`, anders blijft de oude stad in beeld.

   Elke muur in een tegel draagt vlaggen (vierde byte van `s`): de laagste twee bits zeggen aan welke kant hij staat (0 blind of gedeeld met de buren, 1 straatkant, 2 privékant), 8 = bovenbouw (de muur begint niet op de grond), 16 = kopgevel, 32 = de muur loopt boven de goot door, 64 = hoge bovenbouw die ramen krijgt vanaf de tweede verdieping. De shader in `engine/wereld/world.js` tekent de ramen; `engine/wereld/gevel.js` zet de driedimensionale details erop.

   Hekken, muurtjes en hagen komen uit `t.hek` en worden botslijnen (`addSeg` in `engine/kern/core.js`). Een haag is `zacht`: `collide(..., door = true)` laat een voertuig erdoorheen en zet `haag.t`, lopend houdt hij je tegen.
3. `python3 tools/spelplekken.py` kiest circuits, kartbanen, vliegringen, sterren en een ziekenhuis op het wegennet. Wat je zelf al hebt ingevuld blijft staan.
4. Optioneel: `tools/ov.py` (dienstregeling), `tools/weg.py` (matrixborden), `tools/shops.py` (winkels).
5. Start `node tools/serve.mjs` en open `http://localhost:8080/?stad=<id>` (op de gebouwde site is het `/spel/?stad=<id>`). De stad is meteen speelbaar.
6. Voeg daarna `stad.js` toe voor wat de kaart niet weet: onderdoorgangen, binnenruimtes, herkenbare gebouwen.

De stappen 2 en 4 zijn voor Nieuwegein gedraaid met de oude vaste maten; met `stad.json` zijn ze nog niet voor een tweede stad uitgevoerd. Stap 3 en 5 zijn getest met `kaal`.

Buiten Nederland ontbreken BGT, BAG en de 3D Basisvoorziening. Daar is een andere bron voor de tegels nodig; het tegelformaat blijft hetzelfde. In `tools/bronnen/` staan daar losse hulpstukken voor (OpenStreetMap, bouwjaren, bomen, snelheden, verkeersborden, hoogte). Ze zijn nog niet aan de stappen hierboven gekoppeld, dus een stad buiten Nederland bouwen kan nog niet.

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

`node tools/test/meet.mjs` speelt vaste scènes op de videokaart en meet beeldtijden en tekenopdrachten. Het vraagt `puppeteer-core` en Chrome for Testing (zet `CHROME` op het programma als het niet op de standaardplek staat).

## Goed om te weten

- Assen: x = oost, y = hoogte, z = zuid (dus −noord), in meters. `rotation.y = h`: vooruit is `(cos h, 0, −sin h)`.
- WebGPU staat per stap hooguit 8 vertexbuffers, 16 attributen en 16 texturen toe. Shaderstukken die je met `patch()` (`engine/beeld/mat.js`) aanhaakt worden door `engine/beeld/glsl.js` vertaald; gebruik daarin geen const-arrays, uniform-arrays, structs of `#if`.
- Wat bij het laden in de scène hangt wordt door `warmOp` (`engine/beeld/opwarmen.js`) alvast één keer getekend. Maak je later iets met een nieuw materiaal, roep dan zelf `warmOp` aan op een moment dat een korte pauze niet opvalt; anders hapert het spel.

## Platforms

`node tools/compileer.mjs <browser|mac|win|android|switch>` maakt een versie; `status` laat zien wat er op deze computer kan en `doctor` controleert versies, lagen, steden, modellen en spellen. Mac en Windows gebruiken Electron (`desktop/`), Android is een schil om de site (`android/`). De Switch-versie (`switch/`) is een eigen, veel eenvoudiger programma voor zelfgemaakte software, met alleen `world.bin`.

## Waar het vandaan komt

Wat we van andere projecten hebben geleerd staat in `docs/studie/`. Overgenomen code staat met licentie in `game/licenties.txt`.
