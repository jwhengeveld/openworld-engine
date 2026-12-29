# Voor agents

Deze repository is een uitbreiding voor de [Openworld Engine](https://github.com/jwhengeveld/openworld-engine): {{NAAM}}. Een uitbreiding verandert iets in elk spel en elke stad. Geen bouwstap. `ENGINE` hieronder is een kopie van die repository naast deze map.

```
pack.json        beschrijving en licentie; de lijst onderaan vult `uitgeven` in
uitbreiding.js   de code: meldt zich bij de haken `mensen` en `verkeer` uit 'openworld'
```

## Na elke wijziging

```
node ENGINE/tools/compileer.mjs proef .       # speel het op deze computer
node ENGINE/tools/compileer.mjs uitgeven .    # lijst en controlegetallen; zonder dit weigert het spel het pakket
node ENGINE/tools/compileer.mjs nakijken .    # moet "Goed" geven
```

Kijk in `proef` zelf of het klopt, en zet de uitbreiding ook een keer uit: het spel moet dan gewoon zijn.

## Grenzen

- Invoer alleen uit `openworld`, `three` en eigen bestanden. Geen `fetch`, geen adressen van buiten.
- Maak vormen één keer; niets nieuws per beeld.
- Een uitbreiding heeft geen eigen spellen. Het spel is voor kinderen: geen geweld, geen wapens.
- Geen beelden, logo's of merknamen van anderen zonder vrije licentie en een regel in `bronvermelding`.
- Niet pushen en geen repository of onderwerp aanmaken zonder dat de maker dat vraagt.

## Naslag

`docs/UITBREIDINGEN.md` en `docs/STADSPAKKET.md` (Engels: `docs/en/EXTENSIONS.md`).
