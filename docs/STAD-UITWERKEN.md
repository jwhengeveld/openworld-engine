# Een stad volledig uitwerken: het draaiboek

Van een **scriptstad** (`python3 tools/maak_stad.py direct …`) naar een stad die klopt tot in de winkels, de tram en de plekken die iedereen kent. Een taalmodel-agent doet het werk, een mens die de stad kent kiest en keurt. De opdracht voor de agent staat in `docs/STAD-AGENT.md`; de sleutels en vormen staan in `docs/NIEUWE-STAD.md` (naslag).

Dertien fasen, in deze volgorde. Na elke fase is de stad speelbaar.

| Nr | Fase | Naam voor `stadstatus` | Wie tekent af |
|---|---|---|---|
| 0 | Nulmeting | `nulmeting` | agent |
| 1 | Grond, hoogte en rand van de kaart | `grond` | agent |
| 2 | Gebouwen en daken | `gebouwen` | agent |
| 3 | Herkenbare plekken | `plekken` | **mens** |
| 4 | Winkels en gevels | `winkels` | agent |
| 5 | Openbaar vervoer | `ov` | agent |
| 6 | Water, bruggen en tunnels | `water` | agent |
| 7 | Groen, straatmeubilair en verkeer | `groen` | agent |
| 8 | Wijken, namen en grenzen | `namen` | agent |
| 9 | Spelplekken per spel | `spelplekken` | agent |
| 10 | Geluid en sfeer | `sfeer` | agent |
| 11 | Nalopen in het spel | `nalopen` | **mens** |
| 12 | Openbaar maken | `openbaar` | **mens** |

---

## Voor je begint

### De specificatie

Begin met wat de opdrachtgever wil. [STAD-SPECIFICATIE.md](STAD-SPECIFICATIE.md) is de invulvorm; als `tools/uitwerking/<id>.specificatie.json` komen de wensen vanzelf als punten ("specificatie: …") bij de fasen hieronder. Zonder specificatie werkt het draaiboek ook: leg de vragen dan voor per fase.

### Drie hulpmiddelen

```
python3 tools/stadstatus.py <id>        # waar ben ik, wat ontbreekt, wat is de volgende stap (--json, --fase <naam>)
node tools/nakijken.mjs <id>            # beelden: het hele venster van boven en elke plek, naast de luchtfoto
node tools/test/rook.mjs <id>           # start elk spel echt in een browser
```

- `nakijken` schrijft naar `work/nakijken/<id>/`: `index.html` (voor de mens), de losse beelden en `verslag.json`. Met `--boven`, `--plekken`, `--vak x0,z0,x1,z1` of `--punt x,z,naam` kijk je naar een deel; dat komt in `work/nakijken/<id>-deel/`.
- Een agent opent de losse jpg-bestanden: `boven-B2.jpg` naast `lucht-B2.jpg`, en per plek `oog-3.jpg`, `schuin-3.jpg`, `lucht-p3.jpg`. De vakken heten A1 (noordwest), B1 is er oost van, A2 er zuid van.
- Zonder `plekken` in `stad.json` neemt `nakijken` het begin, het ziekenhuis, de depots en de beelden en monumenten uit `data/kunst.json`.
- Alle vakken duren op één Mac: 2 × 2 km (16 vakken en 6 plekken) ongeveer 3 minuten. Een grote stad heeft er honderden; doe die per wijk met `--vak`.
- `--punt` mag vaker in één opdracht: `--punt 143,175,poort --punt -71,490,podium`. Elk punt kost ongeveer 6 seconden en geeft ooghoogte, schuin en luchtfoto. Neem er minstens twintig, verspreid over het hele venster, en niet alleen de mooie plekken.
- Het standpunt op ooghoogte wordt gezocht en staat soms achter een muur of boom. Kijk dan naar het schuine beeld, of kies zelf een punt met `--punt`.
- De luchtfoto in het spel is verkleind tot 4096 punten breed. Bij een grote stad is dat ongeveer 1,5 m per punt. Voor details kijk je op PDOK (zie Bronnen).

### De vaste ronde per fase

1. `python3 tools/stadstatus.py <id> --fase <naam>`.
2. Lees wat bij de fase onder **Lees** staat.
3. Doe één soort wijziging tegelijk.
4. Bouw opnieuw als dat nodig is (tabel hieronder).
5. Controleer zoals onder **Controleer** staat en bekijk de beelden zelf.
6. `node tools/test/rook.mjs <id>`.
7. Teken af: `python3 tools/stadstatus.py <id> --af <naam> --door agent --notitie "wat je zag, wat je veranderde, wat je niet kon zien"`.

Aftekenen lukt niet als er iets ontbreekt. Hoort het ontbreken bij deze stad (geen water, geen tram), geef dan `--toch` met de reden. Wat afgetekend is staat in `tools/uitwerking/<id>.json`, buiten het spel. Verandert de stad daarna, dan zegt `stadstatus` "oudere versie": kijk of je wijziging die fase raakt, en zo ja: `--open <naam>` en opnieuw.

Een vraag aan de maker leg je vast met `--vraag <fase> "…"`, het antwoord met `--antwoord <nummer> "…"`.

### Na een wijziging

| Je veranderde | Doe dit |
|---|---|
| `stad.json`, alleen namen, plekken of spelplekken | hoog `versie` op in `stad.json` **en** `game/steden/steden.json`, dan `node tools/compileer.mjs pack <id>` |
| `pijplijn.json` of `grens.json` | `python3 tools/maak_stad.py direct <id>` (rekent zelf alles opnieuw vanaf `terrein`) |
| een lijst in `tools/winkels/` | `python3 tools/maak_stad.py direct <id> --opnieuw winkels` |
| `stad.js` of een eigen module | niets bouwen; wel `node --check <bestand>`, versie en `pack` |

**Bouw naast de stad, niet erin.** Een bouw duurt een kwartier en in die tijd start de stad voor niemand. Zo blijft ze speelbaar:

```
python3 tools/maak_stad.py apart <id> --map <tijdelijke map> --opnieuw <stap> --kijk    # bouwt in een kopie
python3 tools/maak_stad.py apart <id> --map <tijdelijke map> --wissel-alleen            # zet het in één keer op zijn plek
```

- De eerste opdracht raakt de stad zelf niet aan. Lees daarna `<brongegevens>/logboek/`. De tweede neemt alleen de gegevens over; wat je intussen in `stad.json` schreef blijft staan, en ze pakt opnieuw in.
- Op een trage schijf duurt het verwisselen een paar minuten. Laat het op de achtergrond lopen en breek het niet af. De vorige gegevens blijven in `data-oud` in de tijdelijke map staan.
- Stappen, op volgorde: `terrein`, `panden`, `winkels`, `grond`, `openen`, `dingen` (bomen, meubilair en het wegennet), `spoor`, `regeling`, `tegels`, `muren`, `hemel`, `plekken`. Na een andere `pijplijn.json` begint hij zelf bij `terrein`.
- Spaar wijzigingen in `pijplijn.json` op en bouw ze samen.

### Wat er mis was, en welke sleutel het oplost

Dit kwam boven bij het uitwerken van IJsselstein. Een nieuwe stad heeft bijna zeker dezelfde punten. Alle sleutels staan in `pijplijn.json`; ontbreken ze, dan verandert er niets.

| Je ziet | Sleutel | Voorbeeld |
|---|---|---|
| geruit of bont maaiveld op een bedrijventerrein, school of boerderij; een park van stoeptegels | `erfVerhard` | `true`: kiest gras of verharding naar de luchtfoto |
| een plat dak in bonte vlakken of een kleur die niet klopt | `dakNaarFoto` | `true` |
| verkeer rijdt om bij een tramovergang, of een race maakt een grote omweg | `hoogteVrij` | `true`: "niet hoger dan 4,8 m" sluit een weg niet meer voor auto's |
| betonnen muren en damwand in een oude binnenstad | `baksteenmuur` | `[x0, y0, x1, y1]` |
| een kerktoren of kasteel als flat met ramen | `eigenpand`, `eigendeel` | het pand of het deel weglaten en zelf bouwen (fase 3) |
| een pand krijgt het verkeerde soort gevel | `soort` | zie `tools/buildings.py`, bovenaan |
| reuzenbomen naast een toren (de hoogte van de toren telt als boom) | `hoogExtra` | `[[x, y, straal], …]`, y = noord |
| een boomgaard is een leeg grasveld | `fruitrijen` | `[rijafstand, plantafstand]`, bijvoorbeeld `[6, 3.5]` |
| een poort of kerk staat als steen op een sokkel | niets nodig | `kunst_wikidata.py` slaat gebouwen nu over |
| een beeld ontbreekt | `kunstBij` | let op: x, z zoals in het spel |

- Een stad met een eigen bouwwijze (Nieuwegein) bouw je met `python3 tools/maak_stad.py build <id> --draai`; `direct` weigert die.
- Gebruik bij elke bouw dezelfde `NG_DATA` als de eerste keer. Zijn de brongegevens weg, dan haalt het script ze opnieuw op; Overture kan intussen andere zaken geven.
- Bewaar vóór een grote wijziging een kopie van `stad.json` en `pijplijn.json` (of laat de maker vastleggen in git).

### Coördinaten

In het spel en in `stad.json`: x = oost, z = **zuid**, in meters vanaf `rd`. In `pijplijn.json` en `grens.json`: y = **noord** (y = −z). `index.html` van `nakijken` noemt x en z bij elk beeld. Van een adres naar x en z:

```
python3 - <id> "Kerkstraat 1 Plaatsnaam" <<'PY'
import sys, json, requests
J = json.load(open(f'game/steden/{sys.argv[1]}/stad.json'))
r = requests.get('https://api.pdok.nl/bzk/locatieserver/search/v3_1/free', params={'q': sys.argv[2], 'rows': 3, 'fl': 'weergavenaam,centroide_rd'}, headers={'User-Agent': 'openworld-engine'}, timeout=30).json()
for d in r['response']['docs']:
    x, y = map(float, d['centroide_rd'][6:-1].split())
    print(d['weergavenaam'], '-> x', round(x - J['rd'][0]), ' z', round(J['rd'][1] - y))
PY
```

### Feiten opzoeken

- Zoek elk feit in twee bronnen: de encyclopedie, de gemeente of de vereniging die het gebouw beheert, de BAG (bouwjaar), het monumentenregister, OpenStreetMap. Spreken ze elkaar tegen, laat het getal dan weg.
- Voor vorm en kleur van een gebouw mag je de vrije foto's op Wikimedia Commons **bekijken** (zoek de categorie van het gebouw). Ze komen niet in het spel. Meet de plattegrond in de BGT en de hoogte in AHN of 3D Basisvoorziening; schat alleen wat daarin niet staat.
- Haal beelden en pagina's rustig op: één verzoek per 5 seconden, een neutrale `User-Agent` (`openworld-engine`), en na een weigering een halve minuut wachten.

### Als de maker niet antwoordt

Leg de vraag vast met `--vraag`, kies het voorstel dat het makkelijkst terug te draaien is en ga door met wat er niet van afhangt. Teken de fase niet af. Zet geen gok als feit in een tekst: "naast de haven" mag, een jaartal dat je niet zeker weet niet.

### Bronnen: wat mag en wat niet

**Mag**

- Open data met bronvermelding: BGT, BAG, 3D Basisvoorziening, AHN, Overture en OpenStreetMap (ODbL), Wikidata (CC0), CBS, NDW, RDW, GTFS van OVapi.
- Luchtfoto's van PDOK (Beeldmateriaal Nederland, CC BY 4.0): `data/ortho.jpg`, of scherper via de kaartviewer van PDOK.
- Eigen foto's van de maker, met zijn toestemming. Vraag er gericht om: voorkant van elk van de tien plekken, de winkelstraten, een tram of bus. Geen herkenbare mensen of kentekens in wat in het spel komt.
- Feiten van openbare websites (een bouwjaar, een hoogte), in eigen woorden. Geen overgenomen teksten.

**Mag niet**

- Street View, Google Maps, Google Earth of andere beelden van Google. Ook niet om alleen naar te kijken of kleuren uit te meten.
- Foto's van anderen in het spel, ook niet van nieuwssites of sociale media.
- Logo's en huisstijlen zonder toestemming. Gebruik letters uit een vrij lettertype; haal een naam weg als de eigenaar dat vraagt.
- Modellen of code zonder vrije licentie.
- Echte personen in grappen of teksten.

Elke nieuwe bron krijgt een regel in `game/licenties.txt`.

### Wat alleen een mens kan beoordelen

Een agent ziet beelden, maar kent de stad niet. Dit beslist of bevestigt de maker:

- welke tien plekken iedereen kent, en hoe men ze noemt;
- of een gebouw **herkenbaar** is;
- of een winkel er nog zit;
- wijknamen, bijnamen, wat een inwoner heet, plaatselijke gewoonten;
- welke teksten en grappen kunnen, zeker bij gevoelige plekken (begraafplaats, herdenkingsmonument, gebedshuis, school);
- of rijden en lopen prettig voelt, ook op een tablet;
- of de stad openbaar mag.

---

## Fase 0. Nulmeting (`nulmeting`)

- **Doel:** weten wat er is voordat je iets verandert.
- **Lees:** `game/steden/<id>/stad.json`, `pijplijn.json` als die er is, `docs/NIEUWE-STAD.md`, `docs/ENGINE.md`.
- **Doe:**
  ```
  python3 tools/stadstatus.py <id>
  node tools/test/rook.mjs <id>
  node tools/nakijken.mjs <id>
  ```
- **Maak:** een kort verslag met de maat van de stad, het aantal tegels en zaken, wat de rooktest zegt, en een **lijst van wat je vreemd vindt** met vak en x, z. Zet bij elk punt in welke fase het hoort. Die lijst werk je daar af.
- **Controleer:** open alle `boven-*.jpg` naast `lucht-*.jpg`. Zoek op: een dak of terrein in een bonte of geruite kleur, een gebouw dat op de luchtfoto staat en in het spel niet (of anders), een zwarte vlek op een spoor of weg, een opvallende vorm die je niet thuis kunt brengen.
- **Af als:** de rooktest slaagt en elk vak een keer bekeken is.
- **Lukt de rooktest niet**, kijk dan eerst of iemand anders in de map werkt en probeer het een paar minuten later nog eens.
- **Voorleggen:** is dit het goede gebied (midden en grootte)? Een ander gebied nu kiezen kost niets, later al het handwerk dat aan coördinaten hangt.

## Fase 1. Grond, hoogte en rand van de kaart (`grond`)

- **Doel:** het maaiveld, de straten en het water kloppen, en de stad houdt op een logische plek op.
- **Lees:** de punten uit fase 0; `speelCirkel` en `grens.json` in de naslag.
- **Doe:** `node tools/nakijken.mjs <id> --boven`. Kies of het speelgebied het hele vierkant is of de gemeente (`grens.json`). De grens haal je met `maak_stad.py init <naam-voor-een-proef> --naam "…" --plek <breedte>,<lengte> --grens`; kopieer alleen `grens.json` en gooi de proefmap en haar regel in `steden.json` weg. `grens.json` telt vanaf `rd`: gebruik dus dezelfde plek. (`init` op de stad zelf overschrijft `stad.json`.)
- **Vul in:** `grens.json`, `pijplijn.json` → `speelCirkel`, `stad.json` → `rand`, `gaten.grond`.
- **Controleer:** geen gaten of zwarte vlakken, straten lopen door, water ligt waar de luchtfoto water laat zien.
- **Af als:** elk vak van boven klopt, of het verschil staat in de notitie.
- **Voorleggen:** waar de rand moet liggen; of er een wijk bij moet.

## Fase 2. Gebouwen en daken (`gebouwen`)

- **Doel:** geen ontbrekende, zwevende of dubbele gebouwen; daken en hoogtes geloofwaardig.
- **Lees:** `tools/buildings.py` (bovenaan), `eigenpand`, `stadhuis` en `winkelstraal` in de naslag.
- **Doe:** vergelijk per vak de vormen en kleuren van de daken met de luchtfoto. Let op grote gebouwen (school, sporthal, winkelcentrum, kerk) en nieuwbouw die in de bron ontbreekt.
- **Vul in:** `dakNaarFoto`, `erfVerhard`, `baksteenmuur`, `soort`, `raadgevels`, `eigenpand`, `eigendeel`, `gaten.pand`, `gaten.hek` (zie de tabel bovenaan). Kleurkaarten (`data/gevelkleur.png` en verder) alleen uit eigen of vrij beeldmateriaal; neem die van een andere stad niet over.
- **Controleer:** `schuin-*.jpg` en `oog-*.jpg`.
- **Af als:** alles wat vanaf de straat opvalt klopt of genoteerd is.
- **Voorleggen:** gebouwen die ontbreken of verkeerd zijn en die niet uit open data te herstellen zijn. Niet elk verschil is met de gegevens van de stad op te lossen; zit het in een script of in de engine, meld het dan.

## Fase 3. Herkenbare plekken (`plekken`)

Dit is de fase die een stad haar gezicht geeft.

- **Doel:** minstens tien plekken die iedereen uit de stad kent, met naam, plek en een tekst; de belangrijkste zijn zichtbaar herkenbaar.
- **Lees:** `data/kunst.json`, de beelden van fase 0, `plekken` en `fotoplekken` in `game/steden/nieuwegein/stad.json` als voorbeeld, voor nabouwen `game/steden/nieuwegein/molen.js` en de haken in `docs/ENGINE.md`.
- **Doe eerst niets in de bestanden.** Stel de maker een lijst van vijftien tot twintig kandidaten voor, elk met x, z, een beeld uit het spel en één regel waarom. Zoek in: raadhuis, kerken, station of haltes, markt en plein, molen, sluis, brug, sporthal, zwembad, theater, winkelcentrum, park, standbeeld, opvallende toren of flat.
- **Vul in:** `stad.json` → `plekken`: `[id, naam, x, z, straal, tekst]`; `fotoplekken` (id's uit `plekken`); voor nagebouwde dingen `stad.json` → `"code": "stad.js"`, `gaten.eigen`, `pijplijn.json` → `eigenpand`.
- **Zelf bouwen:** `game/steden/ijsselstein/oud.js` (kerktorens, kasteeltoren, molen, poorten) en `zender.js` (mast) zijn korte voorbeelden. Zo gaat het: (1) meet de plattegrond en de hoogte; (2) laat het pand of alleen de toren weg met `eigenpand` of `eigendeel` en bouw apart; (3) maak de vormen in `haak('bouwLaat', …)` met de bestaande materialen, zodat er midden in het spel niets nieuws bij hoeft; (4) zet botsmuren met `addSeg`; (5) bewegen of 's nachts branden gaat in `haak('omgeving', …)`; (6) bekijk het van dichtbij, van 200 m en 's nachts.
- **Volgorde bij weinig tijd:** eerst wat boven de daken uitsteekt (torens, mast, molen), dan wat aan het beginpunt staat, dan de rest.
- **Controleer:** `node tools/nakijken.mjs <id> --plekken`. Op ooghoogte moet je zien waar je bent. Staat er in een tekst iets wat je niet zeker weet, haal het eruit.
- **Af als:** de maker de lijst, de namen en de teksten heeft goedgekeurd.
- **Voorleggen:** de lijst zelf; per plek of de gewone kaart genoeg is of dat hij nagebouwd moet worden (een klein object een halve tot een hele dag, een gebouw vanbinnen weken); foto's.

## Fase 4. Winkels en gevels (`winkels`)

- **Doel:** in de winkelstraten zitten de goede zaken op de goede gevel, en niets wat niet in een spel voor kinderen hoort.
- **Lees:** `data/winkels.json` (lijst `puien`: nummer, naam, soort, x0, z0, x1, z1, …), `tools/shops.py` (bovenaan), `tools/winkels/overig.txt` als voorbeeld.
- **Doe:** `STAD=<id> python3 tools/bronnen/winkels_osm.py` maakt een eerste `tools/winkels/<id>.txt` uit OpenStreetMap, met straat en nummer. Loop **elke naam** na: dubbele eruit, lange namen korter, niets wat niet in een spel voor kinderen hoort. Maak daarna van `puien` een leesbare lijst en doe hetzelfde. Met de hand maak voor de winkelstraten `tools/winkels/<id>.txt` met per regel `merk|naam|soort|straat nummer|breedte` (straat in kleine letters, merk `-` als het geen merk uit `tools/winkels/merken.txt` is).
- **Vul in:** `pijplijn.json` → `winkellijst`; `lijstStraal` (binnen zoveel meter van een nagelopen zaak telt alleen de lijst, `70` werkt goed); `winkelWeg` (patroon van namen die nooit een pui krijgen, zoals `tandarts|huisarts`); eventueel `winkelcentrum`, `winkelcentrumVak` (zie de naslag).
- **Let op:** het filter voor kinderen in `tools/shops.py` geldt altijd, maar kent niet elk woord. Met een `winkellijst` komen ook tandarts en huisarts weer mee. Loop dus de hele uitkomst na, ook de automatische zaken. Een automatische zaak haal je weg met `winkelWeg`.
- **Controleer:** de regels `adres onbekend` in `<brongegevens>/logboek/winkels.txt`; ooghoogte in de winkelstraat met `--punt`.
- **Af als:** elke naam is nagelopen.
- **Voorleggen:** zaken waarvan je niet weet of ze nog bestaan; namen die gevoelig kunnen liggen.

## Fase 5. Openbaar vervoer (`ov`)

- **Doel:** de trams, bussen en treinen die er echt rijden, met echte haltes.
- **Lees:** `tools/ov.py`, `tools/bronnen/ov_ophalen.py` en `tools/bronnen/ov_spoor.py` (bovenaan), in de naslag laag 10, `docs/SPELLEN.md`.
- **Doe:** `maak_stad.py direct` doet dit zelf in de stappen `ov`, `spoor` en `regeling`. Ontbreekt `data/ov.json`, draai dan `python3 tools/maak_stad.py direct <id> --opnieuw ov --praat` en lees wat de drie stappen melden (ook in `<brongegevens>/logboek/`).
- **Vul in:** `bussen`, `tram` (namen), `drukkeHaltes`, `gaten.perron`, `pijplijn.json` → `tramHaltes`. `"ov": true` zet de pijplijn zelf.
- **Kijk ook naar het wegennet:** waar een tram gelijkvloers kruist ontbreekt de weg soms (`hoogteVrij`). Je merkt het aan een route op de kaart die ver omrijdt.
- **Controleer:** het verslag van de stap `regeling` zegt per lijn hoeveel op de rijbaan of het spoor ligt en hoe ver de haltes van de route zijn. `data/ov.json` noemt de lijnen die de maker kent. Daarna in het spel Tram en bus elke lijn van begin tot eind.
- **Af als:** elke lijn die je aanzet rijdt en stopt op haar haltes, of de notitie zegt waarom er geen openbaar vervoer is.
- **Voorleggen:** ontbrekende of opgeheven lijnen; welke lijn het spel moet tonen.

## Fase 6. Water, bruggen en tunnels (`water`)

- **Doel:** overal kun je overheen en onderdoor zoals in het echt.
- **Lees:** in de naslag `hefdeur`, `waterHoogte`, `hefdeurBalken`, `metselkade`, `plof`, `vrijeDeur`, `vaarwegen`.
- **Doe:** zoek op de bovenaanzichten elke brug, tunnel, sluis, kade en onderdoorgang (ook waar een spoor onder een gebouw door gaat); bekijk ze met `--punt`.
- **Vul in:** `pijplijn.json` (let op: y = −z), `gaten.holte`, `gaten.grond`, `schepen`.
- **Controleer:** in het spel te voet, met de auto en met de boot. Een beeld van boven laat niet zien of je erdoorheen kunt.
- **Af als:** elke overgang geprobeerd is.
- **Voorleggen:** een brug of sluis die bij de stad hoort en er anders uit moet zien.

## Fase 7. Groen, straatmeubilair en verkeer (`groen`)

- **Doel:** parken, bomen en meubilair ongeveer waar ze horen; het is druk waar het druk is.
- **Lees:** `tools/aanvullen.py` (bovenaan), in de naslag laag 11.
- **Doe:** vergelijk bomen en parken op de bovenaanzichten met de luchtfoto.
- **Vul in:** `pijplijn.json` → `aanvullen`, `windmolen`, `hoogmast`; `stad.json` → `dichtheid`, `rijdt`, `automix`.
- **Controleer:** geen bomen op de rijbaan, geen hekken dwars over een pad. Geschat meubilair (lantaarns, banken, fietsenrekken) is geen echte plek; zeg dat in de notitie.
- **Af als:** niets meer in de weg staat.
- **Voorleggen:** een laan, park of boom die iedereen kent en ontbreekt.

## Fase 8. Wijken, namen en grenzen (`namen`)

- **Doel:** het scherm noemt de stad zoals een inwoner het doet.
- **Lees:** `wijken`, `rand`, `lampen`, `bakken`, `firmas`, `schepenNamen` in `game/steden/nieuwegein/stad.json`.
- **Doe:** `STAD=<id> python3 tools/bronnen/wijken_cbs.py` geeft de regel `wijken` met de buurtnamen van het CBS; met `--naam "Oud=Nieuw"` maak je er de naam van die bewoners gebruiken.
- **Vul in:** `wijken` (kleine vakken vóór grote), `rand`, `inwoner`, `wijzers`, `firmas` en `schepenNamen` (verzonnen namen, geen echte bedrijven), `lampen`, `bakken`, `drift`.
- **Controleer:** op een paar plekken in elke wijk staat de goede naam.
- **Af als:** elk deel van het venster een wijknaam of bewust geen heeft.
- **Voorleggen:** de wijknamen met hun vakken, het woord voor een inwoner, de zinnen aan de rand.

## Fase 9. Spelplekken per spel (`spelplekken`)

- **Doel:** elk spel speelt op plekken die logisch zijn voor deze stad.
- **Lees:** `tools/spelplekken.py` (bovenaan), in de naslag laag 12.
- **Doe:** `STAD=<id> python3 tools/spelplekken.py --toon`, daarna zonder `--toon`. Wat je zelf invulde blijft staan.
- **Vul in, per spel:**

  | Spel | Sleutels | Denk aan |
  |---|---|---|
  | Straatrace, samen op één scherm | `races` | ronde over echte hoofdwegen, niet door een woonerf of voetgangersgebied; om de 200 tot 300 m een wegpunt, op de rijbaan die de goede kant op gaat |
  | Karten | `kartbanen` | een plein, ring of parkeerterrein dat men kent; geen bocht met een straal onder 8 m, want daar vallen de computerkarts stil |
  | Politie | `boeven` | verzonnen namen |
  | Brandweer | `brandkranen` | op de stoep, verspreid |
  | Ambulance | `ziekenhuis` `{x, z, dx, dz, naam, adres}` | het echte ziekenhuis of de huisartsenpost; `dx, dz` is waar de wagen stopt |
  | Vliegen | `ringen`, `vliegstart` | langs de herkenbare plekken |
  | Vleugelpak | `vleugelpak` | vanaf hoge gebouwen |
  | Fotodrone | `fotoplekken` | de plekken uit fase 3 |
  | Slopen | `derbyvaten` | een open plein |
  | Rondlopen | `sterren`, `depots`, `missies`, `fietsrondes`, `vaten` | bereikbaar, niet in water of achter een hek |

- **`startWeg`** (waar je met een auto, ambulance, politie- of brandweerwagen begint) moet op een doorgaande weg liggen. In een oude binnenstad is de dichtstbijzijnde straat een steeg, en daar komt een bus of ambulance niet uit. Rijd minstens één melding van de ambulance en één van de brandweer helemaal uit.
- **`titelbeelden`** zijn het eerste wat iemand ziet: maak van elk beeld begin en eind een foto (`nakijken --punt`) en kijk of er geen boom of dak voor het onderwerp staat. Van hoog (20 tot 30 m) en met water of straat op de voorgrond werkt bijna altijd beter dan van ooghoogte.
- **Eigen bouwsels** (`stad.js`) staan op de hoogte van het spel, niet op die van de kaart: vraag de grond op met `ground(x, z)` en maak een foto van dichtbij. Een beeld dat een meter te laag staat zie je op de overzichtsbeelden niet.
- **`ziekenhuis`**: `x`,`z` is waar de ambulance stopt (op de rijbaan of het parkeerterrein), `dx`,`dz` is de deur. Ligt `x`,`z` in het gebouw, dan kan niemand afleveren.
- **Staan je plekken vrij?** `STAD=<id> python3 tools/spelplekken.py --vrij --toon` noemt elke ster, brandkraan, stalling, opdracht en elk vat dat in een gebouw, water of struik staat, met de dichtstbijzijnde vrije plek. Zonder `--toon` schuift hij ze. Coördinaten van een adres liggen midden in het pand, dus er zit bijna altijd iets fout.
- **Lengte is de snelste controle van een race:** is de route in het spel veel langer dan jouw lijn op de kaart, dan ligt een wegpunt op de verkeerde rijbaan of mist er een stuk weg.
- **Dichte bebouwing:** leg een kartbaan liever over een ring of terrein dan door straten waar een kart net past. Een rechte lijn met twee ruime bochten rijdt beter dan een route met veel knikken.
- **Controleer:** de rooktest (elk spel start), dan `--punt` op de startplekken. Of een ronde goed rijdt zie je alleen door te rijden.
- **Af als:** elk spel in het menu start en zijn plekken bereikbaar zijn.
- **Voorleggen:** het ziekenhuis, de start van elke race, plekken die beter niet in een achtervolging horen (school, begraafplaats).

## Fase 10. Geluid en sfeer (`sfeer`)

- **Doel:** de stad voelt als thuis.
- **Lees:** `docs/AUDIO.md`, `game/steden/nieuwegein/omroep.js`, in de naslag de lagen 14 tot en met 17.
- **Vul in:** `titelbeelden` `{d, u, f, a, b, k, l}` (duur, uur, beeldhoek, camera van a naar b, kijkpunt van k naar l, punten `[x, y, z]`), `markt`, `stallingen`, `fontein`, `vuurwerk`, `regenboog`, `dinos`, eigen omroep.
- **Eigen praatjes:** `game/steden/ijsselstein/praatjes.js` laat zien hoe je voorbijgangers iets plaatselijks laat zeggen. Droog en vriendelijk; geen echte personen, merken, politiek of geloof.
- **Controleer:** titelbeelden kijken niet in een muur (start het spel en wacht op het beginscherm). Bekijk ook nacht, regen en winter.
- **Af als:** er titelbeelden zijn en de maker de sfeer goedvindt. Alleen eigen of vrije klanken.
- **Voorleggen:** grappen en teksten, vóór je ze inbouwt.

## Fase 11. Nalopen in het spel (`nalopen`)

- **Doel:** een mens heeft gespeeld.
- **Doe:**
  ```
  node tools/compileer.mjs test <id>
  node tools/test/rook.mjs <id> --gl
  node tools/test/rook.mjs <id> --tablet
  node tools/nakijken.mjs <id>
  node tools/serve.mjs 8080        # http://localhost:8080/?stad=<id>
  ```
- **Controleer:** de controlelijst onderaan `docs/NIEUWE-STAD.md`. De agent doet wat hij kan en geeft de maker een korte lijst van wat alleen spelen laat zien, met plek en spel.
- **Af als:** de maker elk spel gespeeld heeft en zijn opmerkingen verwerkt of bewust laten staan zijn.
- **Voorleggen:** `work/nakijken/<id>/index.html`, de lijst en alle open vragen.

## Fase 12. Openbaar maken (`openbaar`)

- **Doel:** anderen kunnen de stad kiezen.
- **Doe:** vul in `game/steden/steden.json` een eigen `beschrijving` in, haal `"proef"` weg als de stad in de keuzelijst mag, controleer `game/licenties.txt`, en draai `node tools/compileer.mjs pack <id>`.
- **Als eigen pakket** (de gewone weg voor een stad van iemand anders; naslag in [STADSPAKKET.md](STADSPAKKET.md)):
  1. `node tools/compileer.mjs nieuw-pakket ../<id> --stad <id> --maker jouw-naam`. Hoort de id al bij het spel zelf, geef dan `--als <andere-id>`.
  2. Vul in `pack.json` alles in waar "VUL IN" staat: beschrijving, bronvermelding, licentie per onderdeel, leeftijd. Kies een `LICENSE`.
  3. Maak eigen gebouwen in `code/`, eigen spellen in `spellen/`, of haal de voorbeelden weg.
  4. `node tools/compileer.mjs proef ../<id>`: voeg de stad toe zoals een speler dat doet, speel haar, zet de eigen code uit en kijk of ze dan nog werkt, en verwijder haar weer.
  5. `node tools/compileer.mjs uitgeven ../<id>` en `nakijken ../<id>`.
  6. De maker maakt de openbare repository, zet Pages aan en geeft haar het onderwerp `openworld-stad`.

  Verandert de kaart later, draai dan `node tools/compileer.mjs uitgeven <id> ../<id>`: de kaart wordt vervangen, eigen code en spellen blijven.
- **Controleer:** `python3 tools/maak_stad.py check <id>`; `stadstatus` zonder `MIST`; `nakijken` zonder fouten; de link `?pakket=jouw-naam/<id>` opent het toevoegscherm met de goede naam, maker en grootte.
- **Af als:** de maker ja zegt. Online zetten doet de maker, niet de agent.
- **Voorleggen:** de beschrijving, de bronnen, namen van zaken die bij bezwaar weg moeten.
