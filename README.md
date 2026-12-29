# Openworld Engine

Een engine voor open-wereldspellen in de browser die zich afspelen in een echte stad op ware grootte. De engine kent geen stad en geen spel: een stad is een map met gegevens, een spel is een map met code. Nieuwegein is de eerste stad en het voorbeeld; je speelt het op [nieuwegein.jwh.app](https://nieuwegein.jwh.app).

Bouw erop door: zet je eigen stad erin, maak een spel dat in elke stad werkt, of verbeter de engine zelf.

## In English

Openworld Engine is an engine for open-world browser games set in a real city at full scale. Cities, games and extensions can live in your own repository and are added by players with `owner/name`. The code and most documentation are in Dutch. Start with [docs/en/AGENTS.md](docs/en/AGENTS.md), [docs/en/PACKAGES.md](docs/en/PACKAGES.md), [docs/en/EXTENSIONS.md](docs/en/EXTENSIONS.md) and [docs/en/CATALOGUE.md](docs/en/CATALOGUE.md).

## Wat je krijgt

- Een hele stad uit open data: wegen, stoepen, water, groen, gebouwen met hun echte vorm, hoogte en bouwjaar, bomen, lantaarns, borden en straatnamen. De stad wordt onderweg geladen in vakken van 250 meter; in de verte staat een vereenvoudigde versie.
- Lopen, fietsen, autorijden, varen, zwemmen en vliegen, met verkeer, bussen, trams, voetgangers, dieren en boten.
- Seizoenen, weer, dag en nacht, en een stand waarin klok, weer en openbaar vervoer de werkelijkheid volgen.
- Ruim tien spellen die in elke stad werken: straatrace, karten, samen op één scherm, tram en bus besturen, politie, brandweer, ambulance, vliegen, drone, slopen en meer.
- three.js met WebGPU, en WebGL 2 als de browser dat niet kan. Geen bouwstap: gewone modules.
- Versies voor de browser, Mac, Windows en Android uit dezelfde bestanden, en een eenvoudiger versie voor de Switch.

## Nodig

- Node.js 22 of nieuwer, voor de kleine server, de site en de versies voor Mac en Windows. Er is geen bouwstap en niets te installeren om te spelen.
- Een browser met WebGPU of WebGL 2.
- Om te spelen of aan een spel te bouwen heb je geen Python nodig. Python 3 gebruik je voor de controles vóór een pull request (zonder extra pakketten) en voor de pijplijn die een stad maakt.
- Voor de controle `namen.sh`: TypeScript (`npm install -g typescript`).
- Voor de pijplijn: `python3 -m pip install -r tools/requirements.txt`. Het script haalt zelf `meshoptimizer` op voor de 3D-gebouwen. Modellen en geluiden opnieuw maken vraagt daarnaast Blender als Python-module (`bpy`) en `ffmpeg`.

## Proberen

```
node tools/serve.mjs 8080
```

Open daarna `http://localhost:8080`. Met `?stad=<id>` kies je een stad, met `?gl` dwing je WebGL af. Online zetten is de map `game` op een webserver plaatsen (https is nodig voor WebGPU).

## Hoe het in elkaar zit

Drie lagen. Een laag kijkt alleen naar beneden.

| Laag | Map | Inhoud |
| --- | --- | --- |
| Stad | `game/steden/<id>/` | alles wat alleen die stad is: kaart, plekken, nagebouwde gebouwen |
| Spellen | `game/spellen/<id>/` | elk spel in een eigen map, met eigen geluid en beeld |
| Engine | `game/engine/` | tekenen, rijden, lopen, verkeer, geluid. Kent geen spel en geen stad |

Daarnaast: `game/data` en `game/tex` (gedeelde voertuigen, mensen, bewegingen en texturen), `game/vendor` (three.js en andere bibliotheken) en `tools` (de scripts die open data omzetten naar een stad, en een kleine server).

| Wil je | Lees |
| --- | --- |
| de engine begrijpen | [docs/ENGINE.md](docs/ENGINE.md) |
| een stad toevoegen | [docs/NIEUWE-STAD.md](docs/NIEUWE-STAD.md) |
| een spel maken of verbeteren | [docs/SPELLEN.md](docs/SPELLEN.md) |
| geluid en muziek | [docs/AUDIO.md](docs/AUDIO.md) |
| weten wat we van andere projecten leerden | [docs/studie](docs/studie) |

## Een eigen stad

Een stad is een map `game/steden/<id>/` met een `stad.json` (naam, plek, venster, speelplekken) en de kaartbestanden uit de pijplijn. Er zijn drie routes; ze staan stap voor stap in [docs/NIEUWE-STAD.md](docs/NIEUWE-STAD.md).

**Live.** Bestaat een stad nog niet, dan maakt het spel hem zelf in de browser: kies in de stadskiezer "Een andere plek…" en typ een plaats of adres, of open `?plek=<breedte>,<lengte>`. Binnen een minuut loop je er rond, ook buiten Nederland, en de stad blijft op het apparaat bewaard. Zo'n stad heeft straten, gebouwen met daken, water, bomen en bijna alle spellen, maar geen openbaar vervoer of winkels.

**Met het script.** Eén commando maakt uit open data een stad waarin je meteen kunt spelen:

```
python3 -m pip install -r tools/requirements.txt
python3 tools/maak_stad.py direct ijsselstein --naam "IJsselstein" --plek 52.0200,5.0428 --km 2
node tools/serve.mjs          # daarna http://localhost:8080/?stad=ijsselstein
```

Voor twee bij twee kilometer duurde dat hier krap vier minuten. `game/steden/ijsselstein/` is zo gemaakt, zonder handwerk. Je krijgt straten, water, gebouwen, bomen, winkels aan de gevels, de echte verkeersborden en tien spellen. Rijdend openbaar vervoer en binnenruimtes krijg je niet.

**Volledig.** Daarna vul je laag voor laag aan wat de kaart niet weet: wijken, winkels die kloppen, een winkelcentrum vanbinnen, herkenbare gebouwen in `stad.js`, eigen plekken en opdrachten. Daar is een vast draaiboek voor in dertien fasen, geschreven om door een mens of een agent gevolgd te worden: [docs/STAD-UITWERKEN.md](docs/STAD-UITWERKEN.md) en [docs/STAD-AGENT.md](docs/STAD-AGENT.md). Zo is Nieuwegein gemaakt: zie `game/steden/nieuwegein/`.

De pijplijn gebruikt Nederlandse open data (BGT, BAG, AHN, 3D Basisvoorziening, luchtfoto's, NDW, CBS) en OpenStreetMap via Overture. Buiten Nederland ontbreken de BGT en de 3D Basisvoorziening; in `tools/bronnen/` staan losse hulpstukken voor andere bronnen, maar een stad buiten Nederland bouwen kan nog niet. `game/steden/kaal/` is de kleinste stad die werkt; ze leent de kaart van Nieuwegein.

**Van een ander.** Een stad kan in een eigen repository staan. Vul bij Instellingen, "Steden, spellen en uitbreidingen beheren", "Zelf toevoegen via GitHub" het adres in (`eigenaar/naam`), of kies er een uit de lijst. Zo'n stad mag eigen code, beelden en spellen hebben. Zelf een stad uitgeven kan iedereen, zonder goedkeuring: [docs/STADSPAKKET.md](docs/STADSPAKKET.md). Steden en spellen die wij hebben nagekeken staan in [`aanbod.json`](aanbod.json); het spel laat ze zelf zien: [docs/AANBOD.md](docs/AANBOD.md). Een stad laten maken door een ander of een agent: vul [docs/STAD-SPECIFICATIE.md](docs/STAD-SPECIFICATIE.md) in.

## Een eigen spel

Een spel is een map `game/spellen/<id>/` met een `spel.js` die `start`, `stop`, `stap`, `stand` en `keuzes` uitvoert, plus één regel in `game/spellen/lijst.js`. Een spel vraagt de stad om wat het nodig heeft (een circuit, haltes, een ziekenhuis) en werkt daardoor in elke stad die dat heeft. Een klein spel kan ook één json-bestand zijn, zonder code. Uitleg en voorbeelden: [docs/SPELLEN.md](docs/SPELLEN.md).

Je spel hoeft niet in deze repository. Als los pakket staat het in elke stad, ook in die van een ander: `node tools/compileer.mjs nieuw-pakket <map> --soort spel`. Zie [docs/STADSPAKKET.md](docs/STADSPAKKET.md). Werk je met een agent, laat die dan beginnen bij [AGENTS.md](AGENTS.md).

## Een eigen uitbreiding

Een uitbreiding verandert iets in elk spel en elke stad, zoals kabouters in plaats van mensen. Zie [docs/UITBREIDINGEN.md](docs/UITBREIDINGEN.md) en de voorbeelden in `voorbeelden/`.

## Meebouwen

Forks, suggesties en wijzigingen zijn welkom. Een idee of een fout meld je als issue, een wijziging stuur je als pull request. Hoe dat gaat staat in [CONTRIBUTING.md](CONTRIBUTING.md).

Ideeën waar hulp welkom is:

- een tweede stad, in Nederland of daarbuiten;
- de pijplijn aansluiten op OpenStreetMap, zodat elke stad ter wereld kan;
- nieuwe spellen, of bestaande spellen beter maken;
- snelheid op tablets en telefoons;
- gevels, daken en groen die meer op de echte stad lijken.

Afspraken: Nederlandse namen en commentaar, kleine bestanden met één onderwerp, geen bouwstap; de opmaak doet `prettier`. Een stad of spel mag de engine gebruiken, de engine nooit een stad of spel. Draai vóór elke commit:

```
python3 tools/test/imports.py && python3 tools/test/lagen.py && bash tools/test/namen.sh
node tools/compileer.mjs doctor
```

Code of modellen van anderen neem je alleen over met een vrije licentie (MIT, Apache, CC0 of CC BY) en met bronvermelding in `game/licenties.txt`.

## Versies bouwen

`node tools/compileer.mjs <browser|mac|win|android|switch>` maakt een versie; `status` laat zien wat er op deze computer kan.

Een eigen release met alleen de steden en spellen die jij kiest maak je met `node tools/bouwer/start.mjs`; zie [docs/BOUWEN.md](docs/BOUWEN.md).

## Goedkoop online zetten

`node tools/site.mjs --licht <naam>` bouwt een lichte starter: jouw host levert alleen de code, de rest haalt elke speler zelf bij openbare bronnen zoals GitHub Pages. Zie [docs/ENGINE.md](docs/ENGINE.md), "De lichte starter".

## Nieuwegein: wat echt is en wat niet

Uit echte data: wegen, stoepen, water, groen, vorm, hoogte en bouwjaar van gebouwen, hoogteverschillen, straatnamen, spoor, welke winkel waar zit (stand december 2026) en de plek van bomen, lantaarns, paaltjes, borden, bankjes en fietsenrekken.

Nagebouwd aan de hand van foto's: Cityplaza vanbinnen, en de puien en inrichting van winkels, met hun eigen naam, logo en kleuren. Details wijken af; prijzen, posters en personeel zijn verzonnen.

Naar beste inzicht ingevuld: gevels en ramen, wat er op borden staat, auto's, mensen, verkeer, de afstelling van verkeerslichten, tuinen, dakinstallaties, de markt, boten, dieren en de kleuren van tram en bus. In de stand Nu zijn klok, zon, weer, trams, bussen, vertrekborden, snelwegdrukte en matrixborden echt; de stand van verkeerslichten is dat niet, want die is niet openbaar. Winkelgegevens kunnen verouderd zijn. Enkele panden zonder 3D-model ontbreken.

## Licentie

De eigen code van de engine, de spellen en de hulpmiddelen is open onder de [licentie](LICENSE) van dit project: de voorwaarden van MIT, maar **niet voor commercieel gebruik**. Je mag de code gratis gebruiken, aanpassen en verspreiden, voor jezelf, voor school, onderzoek of een hobbyproject, zolang je de copyrightregel en de licentietekst erbij laat staan. Er geld mee verdienen (verkopen, toegang tegen betaling, advertenties) mag alleen met schriftelijke toestemming van de maker. Eerdere versies die onder MIT zijn uitgebracht, blijven onder MIT beschikbaar. Daarnaast een verzoek: maak je er iets mee, noem dan de Openworld Engine en zet er een link naar deze repository bij.

**Niet onder deze licentie** vallen:

- kaartgegevens, modellen, geluiden en lettertypen van anderen: die houden de licentie van hun bron;
- namen en logo's van winkels: merken van hun eigenaars, alleen gebruikt om de stad herkenbaar te maken. Op verzoek worden ze verwijderd;
- `game/engine/ov/cabine.js`, `cabinebouw.js`, `tramtafel.js`, `meters.js`, `railklank.js` en `rijmodel.js`: bewerkt naar [ratikka](https://github.com/emiliarepo/ratikka) van Emilia, gebruikt met instemming van de maker. De rechten blijven bij haar;
- meegeleverde bibliotheken in `game/vendor/`: elk onder zijn eigen licentie.

Dezelfde uitzonderingen staan in het Engels in [NOTICE](NOTICE). Wat waar vandaan komt staat hieronder en, met de licentieteksten, in [game/licenties.txt](game/licenties.txt). Neem je de stad Nieuwegein over, dan neem je ook die bronvermeldingen over.

## Bronnen en licenties

- Kadaster en PDOK: BGT, BAG, 3D Basisvoorziening, gemeentegrens (Bestuurlijke gebieden). Het Waterschapshuis: AHN.
- Verkeersborden: Nationaal Dataportaal Wegverkeer (NDW), CC0. Inwoners per hectare: © CBS, vierkantstatistieken via PDOK, CC BY 4.0. Soorten en kleuren auto's: RDW Open Data, CC0. Kunstwerken: Wikidata, CC0. Zaken in automatisch gemaakte steden: Overture Maps Places, CDLA Permissive 2.0.
- Luchtfoto: Beeldmateriaal Nederland via PDOK, CC BY 4.0.
- Kleur en materiaal per buurt in Nieuwegein: vier kleine kaarten met gemiddelden per straat, afgeleid uit straatbeelden van Google Street View. De beelden zelf zitten niet in de repository. Neem deze kaarten niet over voor een andere stad en maak ze niet zo na; gebruik eigen foto's of een vrije bron.
- © OpenStreetMap-bijdragers, ODbL, via Overture Maps Foundation.
- Live: dienstregeling en actuele reisinformatie via OVapi en Stichting OpenGeo (open data; dit spel spreekt niet namens de vervoerders), matrixborden en metingen van het Nationaal Dataportaal Wegverkeer (NDW, CC0) en weergegevens van [Buienradar.nl](https://www.buienradar.nl).
- Voertuigen en bomen: bewerkt naar modellen van CARLA, CC BY 4.0, CARLA-team.
- Mensen en bewegingen: Microsoft Rocketbox, MIT, © 2020 Microsoft.
- Waren op de markt en in winkels: eigen modellen en scans uit de YCB Object and Model Set (CC BY 4.0) en Google Scanned Objects (Google Research, CC BY 4.0, via mujoco_scanned_objects).
- Winkels en hun plek: winkellijst en plattegrond van [Cityplaza](https://www.cityplaza.nl/nl/winkels), [openingstijden.nl](https://www.openingstijden.nl/Nieuwegein/) en Overture Maps.
- Logo's: Wikimedia Commons (publiek domein, behalve Jumbo, Sports Direct en Xenos: CC BY-SA 4.0, Bruna en Pearle: CC BY-SA 3.0, Bram Ladage: CC BY 4.0), Simple Icons (CC0) en de websites van de winkels.
- Trambediening, rijgedrag en railgeluid: bewerkt naar [ratikka](https://github.com/emiliarepo/ratikka) van Emilia (emiliarepo).
- Vliegen, botsingen en ontploffingen: naar tailfin, OpenSkyFlight, slop-singapore, Leonida, Midnight Grid en slop-newyork (MIT), zie `game/licenties.txt`.
- three.js, meshoptimizer (MIT), lettertypen Overpass, Caveat Brush en Sofia Sans Extra Condensed (SIL OFL); letters op puien uit lettertypen van Google Fonts (SIL OFL en Apache 2.0).
- Korte geluiden: opnames van [Kenney](https://kenney.nl) (CC0) met eigen lagen; de muziek is zelf gemaakt.
- Losse modellen en texturen voor eigen steden (`game/data/bibliotheek`, `game/tex/bibliotheek`): MIT of CC0, per bestand in `manifest.json`.
- Samen spelen: Trystero (MIT), met daarin onder meer MQTT.js (MIT) en ieee754 (BSD-3-Clause).
- Lettertypen van de site: Archivo en Newsreader (SIL OFL, teksten in `site/letters/`).
- Methode: [Pocket City](https://april-zhu.com/pocketcity) van April Zhu (PolyForm Noncommercial). Er zit geen code van in het spel.

Namen en logo's van winkels zijn merken van hun eigenaars en staan er alleen om de stad herkenbaar te maken. De winkels, Cityplaza en de gemeente Nieuwegein zijn niet bij dit spel betrokken.
