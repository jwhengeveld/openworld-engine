# Voor agents

Deze repository is een landpakket voor de [Openworld Engine](https://github.com/jwhengeveld/openworld-engine): {{NAAM}}. Een landpakket hoort bij elke stad in dat land: verkeersborden, kentekens, verkeerslichten, naamborden, politie, ambulance en open gegevens. Geen bouwstap. `ENGINE` hieronder is een kopie van die repository naast deze map.

```
pack.json    beschrijving en licentie; de lijst onderaan vult `uitgeven` in
land.js      de gegevens van het land, met de tekeningen erbij (standaarduitvoer)
```

## Na elke wijziging

```
node ENGINE/tools/compileer.mjs uitgeven .    # lijst en controlegetallen; zonder dit weigert het spel het pakket
node ENGINE/tools/compileer.mjs nakijken .    # moet "Goed" geven
```

## Grenzen

- Voer niets in behalve eigen bestanden. `land.js` wordt geladen voordat het spel er is.
- Borden teken je zelf, naar de officiële vorm. Geen foto's en geen logo's van anderen, ook geen politiewapen.
- Zet elke bron met licentie in `bronvermelding`.
- Niet pushen en geen repository of onderwerp aanmaken zonder dat de maker dat vraagt.

## Naslag

`docs/LANDEN.md` en `docs/STADSPAKKET.md` (Engels: `docs/en/COUNTRIES.md`).
