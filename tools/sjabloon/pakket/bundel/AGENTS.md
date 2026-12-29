# Voor agents

Deze repository is een bundel van steden en spellen: {{NAAM}}. Gemaakt voor de [Openworld Engine](https://github.com/jwhengeveld/openworld-engine), een open-wereldspel in de browser. Er is geen bouwstap. `ENGINE` hieronder is een kopie van die repository naast deze map:

```
git clone --filter=blob:none https://github.com/jwhengeveld/openworld-engine ../openworld-engine
```

## Wat waar staat

Elke map met een eigen `pack.json` is een los pakket, met een eigen `AGENTS.md`. De `pack.json` in de hoofdmap noemt ze bij `delen`. Een deel erbij, vanuit deze map:

```
node ENGINE/tools/compileer.mjs nieuw-pakket ./mijn-spel --soort spel
node ENGINE/tools/compileer.mjs nieuw-pakket ./mijn-stad --stad <id>
```

De speler kiest per deel wat hij toevoegt. Een bundel in een bundel kan niet.

## Na elke wijziging

```
node ENGINE/tools/compileer.mjs proef .       # speel het pakket op deze computer
node ENGINE/tools/compileer.mjs uitgeven .    # lijst en controlegetallen; zonder dit weigert het spel het pakket
node ENGINE/tools/compileer.mjs nakijken .    # moet "Goed" geven
```

Bekijk in `proef` zelf of het klopt. Zet daar ook een keer de eigen code uit bij Instellingen: het spel moet dan gewoon doorgaan. Hoog bij een uitgave `versie` op in `pack.json` van het deel en van de bundel.

## Grenzen

- Niet pushen, geen repository, onderwerp of release aanmaken zonder dat de maker dat vraagt.
- Geen beelden van Google. Geen foto's, logo's, modellen of geluid van anderen zonder vrije licentie en een regel in `bronvermelding`.
- Verzin geen feiten: vraag het de maker.
- Geen persoonlijke gegevens verzamelen of versturen; geen paden of namen van je eigen computer in bestanden.
- Het spel is ook voor kinderen. Wapens of iets griezeligs? Zet `"volwassen": true` bij dat spel in `pack.json`.
- Teksten gewoon en kort.

## Naslag in de engine

`docs/STADSPAKKET.md` (dit formaat, de ingang, grenzen), `docs/SPELLEN.md` (een spel maken), `docs/ENGINE.md` (haken en `stad.json`).
