# Pakketten: een stad, spel of uitbreiding in een eigen repository

Een stad, een spel, een uitbreiding ([UITBREIDINGEN.md](UITBREIDINGEN.md)) of een bundel daarvan kan in een eigen repository staan. Een speler voegt hem toe met alleen `eigenaar/naam`. Het spel haalt de bestanden rechtstreeks daar op, kijkt ze na en bewaart ze op het apparaat. Er zit geen server tussen en er is geen goedkeuring nodig.

Dit is de naslag van het formaat. Wil je beginnen, lees dan alleen "In het kort". Steden en spellen die de maker van het spel heeft goedgekeurd staan in het aanbod, en dat laat het spel zelf zien: zie [AANBOD.md](AANBOD.md).

- [In het kort](#in-het-kort) · [Wat een speler invult](#wat-een-speler-invult) · [Wat erin zit](#wat-erin-zit) · [pack.json](#packjson)
- [De ingang voor code](#de-ingang) · [Een spel in een pakket](#een-spel-in-een-pakket) · [Hoe code draait](#hoe-code-draait-en-wat-dat-betekent)
- [Wat mag en de grenzen](#wat-mag-en-wat-niet) · [Gevonden worden](#gevonden-worden) · [Een nieuwe versie](#een-nieuwe-versie) · [Formaat 1](#formaat-1)

## In het kort

```
node tools/compileer.mjs nieuw-pakket ../mijn-stad --stad ijsselstein --als mijn-stad   # een stad uit game/steden, met voorbeeldcode
node tools/compileer.mjs nieuw-pakket ../mijn-spel --soort spel                         # een spel dat in elke stad werkt
node tools/compileer.mjs nieuw-pakket ../mijn-uitbreiding --soort uitbreiding          # verandert iets in elk spel en elke stad
node tools/compileer.mjs nieuw-pakket ../mijn-bundel --soort bundel                     # meer pakketten in één repository

node tools/compileer.mjs proef ../mijn-spel       # speel het op je eigen computer
node tools/compileer.mjs splits ../mijn-stad      # verdeel een grote stad.json over inhoud/*.json
node tools/compileer.mjs uitgeven ../mijn-spel    # lijst, controlegetallen, leesmij en bladzijde bijwerken
node tools/compileer.mjs nakijken ../mijn-spel    # alles wat het spel ook nakijkt, en wat je nog vergeet
```

Met `--maker jouw-naam` staat je GitHub-naam meteen op de goede plekken. Daarna:

1. Zet de inhoud van de map in een nieuwe openbare repository.
2. Zet GitHub Pages aan: Settings, Pages, Deploy from a branch, `main`, `/ (root)`.
3. Zet bij About het onderwerp `openworld-stad`, `openworld-spel` of `openworld-uitbreiding`. Dan staat het in de lijst van anderen.
4. Deel de link uit je leesmij: `https://jwhengeveld.github.io/openworld-engine/spel/?pakket=jouw-naam/mijn-stad`.

Een pakket voor een deel van een bundel maak je met hetzelfde commando in een map binnen die bundel; het komt dan vanzelf in haar lijst.

## Wat een speler invult

Instellingen, "Steden, spellen en uitbreidingen beheren" (of de stadsnaam op het startscherm), "Zelf toevoegen via GitHub".

| Invoer | Waar het spel kijkt |
|---|---|
| `eigenaar/naam` | `https://eigenaar.github.io/naam/`, en lukt dat niet: raw.githubusercontent.com |
| `eigenaar/naam@v1.0.0` | precies dat label via jsDelivr, en lukt dat niet: raw.githubusercontent.com |
| `https://…/pack.json` of een map | die map; de host moet https gebruiken en `access-control-allow-origin: *` meesturen |

De speler ziet eerst naam, maker, adres, versie, grootte, licentie en leeftijd, en in één regel of er eigen code in zit. Pas na "Toevoegen" wordt er iets opgehaald. De link `?pakket=eigenaar/naam` opent hetzelfde scherm ingevuld; hij installeert niets vanzelf.

In het beheerscherm staat elk pakket op zijn tab, met een schakelaar voor de eigen code (bij een uitbreiding: aan of uit) en knoppen voor bijwerken en verwijderen.

## Wat erin zit

```
pack.json          de beschrijving en de lijst: verplicht
stad.json          alleen bij een stad: kernvelden (id, naam, rd, plek, venster, tegel) en optioneel `inhoud`
inhoud/            modulaire JSON-delen (plekken, wijken, spellen, ov, gaten, sfeer) — voorkomt samenvoegconflicten!
data/              alleen bij een stad: de kaartbestanden uit de pijplijn
code/              eigen code van een stad: `stad.js`, `gebouwen/*.js`, `sfeer/*.js`
spellen/<id>/      eigen spellen, elk met spel.js en wat erbij hoort
beelden/ modellen/ geluid/
teksten/nl.json    teksten per taal
scripts/ docs/     voor wie het wil nabouwen; het spel haalt deze mappen nooit op
AGENTS.md          korte gids voor AI-agents (spelers halen haar niet op)
CONTRIBUTING.md    handleiding voor pull requests (spelers halen haar niet op)
```

Een bestaande monolithische `stad.json` blijft 100% werken. Wil je hem opsplitsen voor makkelijke pull requests, draai dan `node tools/compileer.mjs splits <pakketmap>`: `stad.json` houdt alleen de kernvelden en verwijst via `"inhoud": ["inhoud/plekken.json", …]` naar de losse bestanden (elk gevalideerd tegen `docs/schema/inhoud.schema.json`).

Alleen `pack.json`, `stad.json`, `inhoud/`, `data/`, `scripts/` en `docs/` hebben een vaste naam. De rest mag je indelen zoals je wilt, want `pack.json` wijst alles aan.

## pack.json

Schema's voor je editor en voor `nakijken`: [`schema/pack-2.schema.json`](schema/pack-2.schema.json) en [`schema/stad.schema.json`](schema/stad.schema.json). Het sjabloon zet het adres al in `$schema`.

| Veld | Wat |
|---|---|
| `formaat` | `2`. Verplicht |
| `soort` | `stad` (als het ontbreekt), `spel`, `uitbreiding` of `bundel` |
| `id` | kleine letters, cijfers en streepjes, hooguit 31. Verplicht. Verander hem nooit meer: voortgang en updates hangen eraan. Niet de id van een stad die bij het spel hoort |
| `naam`, `regio`, `beschrijving` | gewone tekst. `naam` is verplicht |
| `beschrijvingen` | dezelfde beschrijving in andere talen: `{ "en": "…" }`. Ontbreekt de taal van de speler, dan zien ze `beschrijving` |
| `versie` | bijvoorbeeld `1.2.0`. Verplicht; hoog hem op bij elke wijziging |
| `engineMin` | de laagste versie van de engine waar het mee werkt. Een ouder spel weigert het pakket |
| `engineMax` | de hoogste versie waarmee jij het geprobeerd hebt. Een nieuwere hoofdversie van het spel (3.x bij 2.x) geeft een melding; ophalen kan dan nog wel |
| `maker` | je naam, of `{ "naam": "…", "adres": "…" }` |
| `contact`, `repository` | waar iemand een fout meldt, en waar het pakket staat |
| `licentie` | één tekst, of per onderdeel: `gegevens`, `code`, `beelden`, `modellen`, `geluid`, `teksten` |
| `bronvermelding` | één regel per bron die genoemd moet worden |
| `talen` | bijvoorbeeld `["nl", "en"]` |
| `leeftijd` | `{ "min": 12, "uitleg": "…" }`. Vanaf 18 zit het hele pakket achter het kinderslot: zolang het slot erop zit is het nergens te zien en laadt de code niet |
| `afhankelijk` | `[{ "id": "buurstad", "bron": "eigenaar/naam", "waarvoor": "…", "nodig": false }]`. De speler krijgt het te zien en kiest zelf |
| `code` | `{ "ingang": ["code/stad.js"], "hal": "code/hal.js" }`: modules die geladen worden voordat de stad gebouwd wordt |
| `spellen` | de eigen spellen, zie hieronder |
| `beelden` | `titel` (1600 bij 900) voor het toevoeg- en laadscherm, `tegel` (320 bij 180) |
| `teksten` | `{ "nl": "teksten/nl.json", "en": "teksten/en.json" }`. De eerste taal vult gaten in de andere |
| `delen` | alleen bij een bundel: `[{ "map": "mijn-spel", "soort": "spel", "naam": "…" }]`. Elke map heeft een eigen `pack.json` |
| `extra` | vrije ruimte. Zet je velden onder je eigen naam: `{ "jouw-naam": { … } }` |
| `bestanden` | per bestand `pad`, `grootte` en `hash` (SHA-256). Vult `uitgeven` in |

Sleutels die het spel niet kent worden genegeerd en bewaard. In je code lees je ze terug met `PAKKET.extra`. Een ander programma mag dit formaat ook lezen; er is niets geheims aan.

Openbaar vervoer staat bij een stad in `data/ov.json` en `stad.json` (`"ov": true`), net als bij een stad van het spel zelf.

## De ingang

Code in een pakket mag invoeren:

- `three` en wat daarbij hoort (`three/tsl`, `three/addons/…`), zoals de engine dat zelf doet;
- eigen bestanden in het pakket, met een relatief pad (`./koepel.js`), ook met `import('./en.js')` zolang het pad een vaste tekst is. `import.meta.url` is hier geen bruikbaar adres: gebruik voor een map `taal/` laders, zie [TAAL.md](TAAL.md);
- `openworld`: de vaste ingang. Wat daar staat blijft binnen een hoofdversie werken. De lijst staat in `game/spellen/ingang.js`;
- `openworld/engine/…` en `openworld/spellen/…`: de rest van de engine. Dat mag, maar het kan bij elke versie veranderen. `nakijken` meldt het; zet dan `engineMax`.

Een voorbeeld van een nagebouwd gebouw:

```js
import * as T from 'three';
import { haak, GB, propMat, ground, addSeg, opPlek } from 'openworld';

haak('bouwLaat', scene => {
  const b = new GB();
  b.col([0.6, 0.3, 0.2]).at(0, 5, 0).cyl(2, 2, 10, 24);
  const toren = new T.Mesh(b.build(), propMat());
  toren.visible = false;
  scene.add(toren);
  opPlek(120, -40, t => {
    const y = ground(120, -40).h; // de grond is er pas als dit stuk kaart geladen is
    toren.position.set(120, y, -40);
    toren.visible = true;
    addSeg([118, -40, 122, -40, y, y + 10], t.k); // een muur waar je tegenaan loopt
  });
});
```

Voor een spel staan er ook bouwstenen in: een eigen voertuig (`eigenVoertuig`, `legeStad`, `omver`, zie [SPELLEN.md](SPELLEN.md#een-eigen-voertuig)), de weg waar je begint (`startWeg`, `beginPlek`), invoer (`input`), rook en vonken (`puff`, `sparks`), een knal (`ontplof`, alleen als `slotOpen()`), hoe ver en van welke kant je iets hoort (`hoor`), en veel dezelfde dingen in één keer tekenen (`Veel`).

De haken staan in [ENGINE.md](ENGINE.md). Voor je eigen pakket krijg je erbij:

| Naam | Doet |
|---|---|
| `PAKKET` | je `pack.json` zonder de bestandenlijst |
| `bestand('beelden/bord.webp')` | een adres (belofte) voor een plaatje, model of geluid uit je pakket |
| `bytes('data/x.bin')`, `lees('data/x.json')` | de inhoud |
| `tekst('sleutel', { n: 3 })` | een tekst in de taal van de speler; `{n}` wordt ingevuld |
| `bewaar('stand', …)`, `haal('stand')` | kleine opslag, per stad en per pakket |
| `spelId('vlaggen')` | de volledige naam van je spel, voor `G.switchMode(…)` |

Gebruik geen `import.meta.url` en geen `fetch`: code uit een pakket heeft geen eigen adres. Gebruik `bestand`, `bytes` of `lees`. In een css-bestand mag `url(…)` wel naar een bestand in je pakket wijzen, relatief aan dat css-bestand.

### Eigen `.glb`-modellen

Zet losse 3D-modellen onder `modellen/` (bijv. `modellen/stadhuis.glb`; tot 50 MB per bestand, praktisch liever 0,5–5 MB) en laad ze met `bestand()` en `laadGlb()` uit `'openworld'`:

```js
import { opPlek, ground, addSeg, bestand, laadGlb } from 'openworld';

export function bouwStadhuisModel(scene) {
  const x = 120, z = -40;
  bestand('modellen/stadhuis.glb').then(url => url && laadGlb(url)).then(model => {
    if (!model) return;
    model.visible = false;
    scene.add(model);
    opPlek(x, z, t => {
      const y = ground(x, z).h;
      model.position.set(x, y, z);
      model.visible = true;
      addSeg([x - 10, z - 8, x + 10, z - 8, y, y + 12], t.k); // botswand
    });
  });
}
```

- Exporteer als **GLB 2.0 zonder Draco- of Meshopt-compressie** (de lichte ingebouwde lader in `game/engine/bouw/glb.js` heeft geen externe decoder; ingebedde PNG/JPEG/WebP-textures, PBR-materialen en vertexkleuren werken standaard).
- Vervang je een bestaand pand? Zet het oude pandvlak dan in `inhoud/gaten.json`, anders steekt het standaard 3D BAG-pand erdoorheen.
- Een `.glb` is alleen visueel: voeg eigen `addSeg(...)`-botswanden toe in `opPlek(...)`.
- Alles wat in `haak('bouwLaat', …)` via `laadGlb()` in de scene wordt gezet, gaat bij `opnemen.mjs` automatisch mee in de Switch-bundel.

## Een spel in een pakket

Een spel heeft dezelfde vorm als een map in `game/spellen/`: zie [SPELLEN.md](SPELLEN.md). Een regel in `spellen`:

```json
{
  "id": "vlaggen",
  "naam": "Vlaggen halen",
  "desc": "Haal alle vlaggen voordat de tijd om is.",
  "ingang": "spellen/vlaggen/spel.js",
  "css": "spellen/vlaggen/spel.css",
  "beeld": "spellen/vlaggen/tegel-klein.webp",
  "beeldGroot": "spellen/vlaggen/tegel.webp",
  "volwassen": false,
  "nodig": { "water": true }
}
```

- **In een stad** hoort het spel bij die stad. **In een spelpakket** staat het in elke stad: in die van het spel zelf, in die van een ander en in een plaats die net in de browser gemaakt is.
- **Naam.** Intern heet het spel `<pakket>/<id>`. Voortgang en instellingen staan daaronder. Een pakket kan dus geen spel van een ander vervangen, en ook geen spel van het spel zelf overschrijven.
- **Een nieuwe versie van een ingebouwd spel?** Zet `"vervangt": "daklijn"` erbij, met het id van dat spel. Het oude staat dan niet in het menu zolang jouw pakket aan is. Zet de speler het pakket uit, dan komt het terug.
- **`nodig`** zegt wat de stad moet hebben: `water` (vaarwater), `spoor`, `trein`, `ov`, `oppervlak` (km²), `lagen` (namen uit `lagen` in `stad.json`) en `stad` (velden van `stad.json` die gevuld moeten zijn, zoals `"ziekenhuis"`). Ontbreekt er iets, dan is er geen tegel en staat de reden bij Instellingen.
- **18+.** Komen er wapens in voor of is het griezelig, zet dan `"volwassen": true` (of `"geheim": true`, hetzelfde). Het spel valt dan onder het kinderslot.

## Hoe code draait, en wat dat betekent

1. Het spel haalt alle bestanden op en vergelijkt grootte, controlegetal en eerste bytes met `pack.json`. Klopt er één niet, dan wordt er niets geïnstalleerd.
2. Bij het starten leest het de code uit de opslag van het apparaat, rekent de controlegetallen opnieuw uit en maakt er modules van. Er wordt nooit code rechtstreeks van internet uitgevoerd.
3. Een fout in een pakket stopt dat pakket, niet het spel. De speler krijgt een melding en speelt verder zonder. Blijft het spel door een pakket drie keer hangen bij het laden, dan gaat het de keer daarna zonder die code open.

**Er is geen sandbox.** Code uit een pakket draait in dezelfde pagina als het spel en kan alles wat het spel kan: voortgang lezen en wijzigen, gegevens versturen, het scherm overnemen. De controles vangen vergissingen en een geknoeid bestand op, geen kwade bedoelingen. Voeg alleen pakketten toe van iemand die je vertrouwt, of zet de eigen code bij Instellingen uit. De kaart van een stad werkt ook zonder.

**Het kinderslot hangt van de maker af.** Het spel gelooft wat er in `pack.json` over leeftijd staat. Meldt een maker een spel met wapens niet als 18+, dan ziet het spel dat niet. Beheer je een apparaat voor kinderen, kijk dan zelf of gebruik een starter met een strengere stand.

**Een starter kan het dichtzetten.** In `site/bronnen/<naam>.json`:

| Veld | Waarde | Gevolg |
|---|---|---|
| `pakketcode` | `"vrij"` (standaard) | code van een toegevoegd pakket draait meteen |
| | `"vragen"` | code staat uit tot iemand haar aanzet bij Instellingen, achter dezelfde vraag als het kinderslot |
| | `"uit"` | code van buiten draait nooit; van een stad blijven kaart en gegevens over |
| `pakketlijst` | `"uit"` | geen lijst met steden en spellen van anderen |
| `vertrouwd` | `["<id>"]` | deze stad wordt met haar code in de starter meegebouwd (`node tools/site.mjs --licht <naam> --stad-map <map>`) en staat los van `pakketcode` |

## Wat mag en wat niet

De regels staan in `game/engine/kern/bron/nakijken.js`; het spel en `nakijken` gebruiken dezelfde.

| Grens | Waarde | Waarom |
|---|---|---|
| per bestand | 50 MB | GitHub waarschuwt vanaf 50 MB en weigert boven 100 MB |
| hele pakket | 600 MB | past binnen 1 GB van GitHub Pages, met ruimte voor scripts en docs, en binnen wat een browser meestal mag bewaren |
| aantal bestanden | 10.000 | een grote stad heeft een paar duizend tegels |
| `pack.json` | 4 MB | ruim genoeg voor 10.000 regels |
| code | 2 MB per bestand, 10 MB samen | genoeg voor een eigen bibliotheek, klein genoeg om bij elke start na te rekenen |
| mappen | 8 diep, pad tot 180 tekens | |

`scripts/` en `docs/` tellen niet mee in het totaal.

- **Soorten:** `json bin gz csv geojson txt md vtt`, `png jpg jpeg webp avif gif svg ktx2`, `glb gltf`, `mp3 ogg m4a wav`, `woff2`, `glsl wgsl`, en als code `js mjs css`. Geen html, wasm of programma's.
- **Paden** blijven binnen de map: geen `..`, geen adres, geen schijfletter, geen verborgen bestanden.
- **Code** voert alleen in uit het pakket zelf, `three` en `openworld`. Een adres van buiten in de code keurt `nakijken` af.
- **Verwijzingen in `stad.json`** naar code of andere adressen haalt het spel weg; bij formaat 2 staat code in `pack.json`.
- **Licentie en bronvermelding** moeten er staan. Wie een pakket uitgeeft zorgt zelf dat het gedeeld mag worden. OpenStreetMap valt onder de ODbL en vraagt om naamsvermelding; BGT, BAG en AHN zijn vrij te gebruiken. Geen logo's zonder toestemming, geen beelden van Google.

## Gevonden worden

Het spel en de [uitlegpagina](https://jwhengeveld.github.io/openworld-engine/) tonen "Steden van anderen" en "Spellen van anderen"; het spel ook "Uitbreidingen van anderen". Die lijsten komen uit de zoekfunctie van GitHub: alle openbare repositories met het onderwerp `openworld-stad`, `openworld-spel` of `openworld-uitbreiding` en een geldige `pack.json`. Een bundel krijgt beide als er beide in zitten. Er is geen keuring. GitHub heeft soms een paar minuten nodig voordat een nieuw onderwerp te vinden is, en het spel bewaart het antwoord twaalf uur.

## Een nieuwe versie

Hoog `versie` op (bij een stad ook in `stad.json`), draai `uitgeven` en push. Staat je pakket in het aanbod, of heeft het geen eigen code, dan haalt het spel de nieuwe versie vanzelf op en doet ze mee vanaf de volgende start ([AANBOD.md](AANBOD.md#bijwerken-gaat-vanzelf)). Anders ziet de speler dat er iets nieuws is en kiest hij zelf. Alleen wat veranderd is wordt opgehaald. Of de eigen code aan of uit stond blijft zoals het was.

Komt je stad uit `game/steden/<id>/`, draai dan `node tools/compileer.mjs uitgeven <id> ../mijn-stad`. De kaart wordt vervangen; code, spellen en velden die je zelf in het pakket zette blijven staan.

`README.md` en `index.html` worden elke keer ververst zolang de regel "gemaakt met uitgeven" erin staat. Haal je die weg, dan zijn ze van jou.

GitHub Pages geeft na een push nog hooguit tien minuten oude bestanden. Wie juist dan bijwerkt krijgt te zien dat een bestand niet klopt; de oude versie blijft werken en later lukt het wel. Bied je een vast label aan (`@v1.1.0`), maak dan een tag en verander die daarna niet meer.

## Waar je het neerzet

| Plek | Grenzen | Geschikt voor |
|---|---|---|
| GitHub Pages | site tot 1 GB; richtlijn 100 GB verkeer per maand | de eerste keus |
| jsDelivr | weigert in de praktijk een repository boven 50 MB (gemeten december 2026) | alleen een klein pakket, zoals een los spel |
| raw.githubusercontent.com | bedoeld voor losse bestanden, vraagt bij drukte om rust | laatste uitwijk |

Bronnen: [grenzen van GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), [jsDelivr op GitHub](https://github.com/jsdelivr/jsdelivr#restrictions) (nagekeken in december 2026).

## In de programma's

De versie voor Mac en Windows bewaart pakketten als bestanden in haar eigen gegevensmap en kijkt ze op dezelfde manier na. De Android-app is het spel in een webvenster en gebruikt dezelfde weg als de browser; in de lichte Android-app (zonder steden erin) is elke stad zo'n pakket. De [Switch-versie](../switch/README.md) speelt dezelfde pakketten. Haar startscherm leest de versie in `switch/lijst.json`, dat `uitgeven` erbij zet; dat bestand hoort niet in `pack.json`.

Met `tools/bouwer/` maak je een eigen uitgave met een stad van een ander erin. Daar gaan alleen gegevens mee, geen code: zie [BOUWEN.md](BOUWEN.md).

## Formaat 1

Oudere pakketten (`"formaat": 1`) blijven werken: alleen een stad, alleen gegevens, 25 MB per bestand, 300 MB en 6000 bestanden. Code die ernaast staat blijft achter. Draai `uitgeven <stad> <map>` op dezelfde map en ze wordt formaat 2.
