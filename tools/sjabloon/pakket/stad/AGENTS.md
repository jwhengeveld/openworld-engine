# Voor agents

Deze repository is een stad: {{NAAM}}. Gemaakt voor de [Openworld Engine](https://github.com/jwhengeveld/openworld-engine), een open-wereldspel in de browser. Er is geen bouwstap. `ENGINE` hieronder is een kopie van die repository naast deze map:

```
git clone --filter=blob:none https://github.com/jwhengeveld/openworld-engine ../openworld-engine
```

## Wat waar staat

```
pack.json       beschrijving, spellen, licentie, bronnen; de lijst onderaan vult `uitgeven` in
stad.json       naam, plek, venster, herkenbare plekken, spelplekken
data/           de kaart uit de pijplijn van de engine: nooit met de hand wijzigen
code/stad.js    de ingang van de eigen code; koepel.js is het voorbeeld van een gebouw
spellen/        eigen spellen; vlaggen/ is het voorbeeld
beelden/ teksten/
docs/ scripts/  voor wie de stad wil nabouwen; het spel haalt ze niet op
```

## De kaart maken of verversen

Dat gebeurt in de engine, niet hier: `python3 tools/maak_stad.py direct {{ID}} …` en daarna het draaiboek `docs/STAD-UITWERKEN.md` (opdrachttekst: `docs/STAD-AGENT.md`, wensen van de maker: `docs/STAD-SPECIFICATIE.md`). Zet de uitkomst hierheen met `node tools/compileer.mjs uitgeven {{ID}} <deze map>`. Eigen code, spellen en velden blijven staan.

## Na elke wijziging

```
node ENGINE/tools/compileer.mjs proef .       # speel het pakket op deze computer
node ENGINE/tools/compileer.mjs uitgeven .    # lijst en controlegetallen; zonder dit weigert het spel het pakket
node ENGINE/tools/compileer.mjs nakijken .    # moet "Goed" geven
```

Bekijk in `proef` zelf of het klopt. Zet daar ook een keer de eigen code uit bij Instellingen: het spel moet dan gewoon doorgaan. Hoog bij een uitgave `versie` op in `pack.json` en in `stad.json`.

## Code

- Invoer alleen uit `openworld` (de vaste ingang), `three` en eigen bestanden met een relatief pad. `openworld/engine/…` mag, maar kan bij een nieuwe versie veranderen; zet dan `engineMax`.
- Eigen bestanden haal je met `bestand('…')`, `bytes('…')` of `lees('…')`. Geen `fetch`, geen `import.meta.url`, geen adressen van buiten.
- Bouw dingen één keer en zet ze aan en uit met `visible`; maak niets nieuws per beeld.
- Teksten staan in `teksten/<taal>.json` en komen via `tekst('sleutel')`.
- Vang je eigen fouten op. Een fout stopt alleen dit pakket, maar de speler ziet het wel.
- Coördinaten: x is oost, z is zuid, in meters. De hoogte van de grond is er pas als dat stuk kaart geladen is: gebruik `opPlek(x, z, f)`.
- De stad moet ook zonder deze code speelbaar zijn.

## Grenzen

- Niet pushen, geen repository, onderwerp of release aanmaken zonder dat de maker dat vraagt.
- Geen beelden van Google. Geen foto's, logo's, modellen of geluid van anderen zonder vrije licentie en een regel in `bronvermelding`.
- Verzin geen feiten: vraag het de maker.
- Geen persoonlijke gegevens verzamelen of versturen; geen paden of namen van je eigen computer in bestanden.
- Het spel is ook voor kinderen. Wapens of iets griezeligs? Zet `"volwassen": true` bij dat spel in `pack.json`.
- Teksten gewoon en kort.

## Naslag in de engine

`docs/STADSPAKKET.md` (dit formaat, de ingang, grenzen), `docs/SPELLEN.md` (een spel maken), `docs/ENGINE.md` (haken en `stad.json`), `docs/STAD-UITWERKEN.md` (draaiboek).
