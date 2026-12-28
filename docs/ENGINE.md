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
| `kern` | gedeelde staat, bestanden laden, ondergrond en botsingen, invoer, voortgang, meldingen, stadsgegevens |
| `beeld` | tekenmotor, materialen, licht, lucht, spiegeling, camera's |
| `bouw` | vormen, modellen, borden en logo's maken in code |
| `wereld` | tegels, gevels, groen, wegennet, straatmeubilair, winkels |
| `leven` | auto's, fietsers, voetgangers, dieren, schepen |
| `ov` | tram en bus, met cabine, dienstregeling en rijmodel |
| `speler` | lopen, rijden, zwemmen, botsen |
| `geluid`, `effect`, `samen`, `scherm` | geluid, rook en ontploffingen, samen spelen, laadscherm en HUD |

## Een stad

Een stad is een map met twee bestanden:

- `stad.json`: gegevens. Naam, oorsprong, venster, startplek, gaten in de kaart, plekken, kartbanen.
- `stad.js`: code, mag ontbreken. Gebouwen die met de hand zijn gemaakt, grappen, eigen opdrachten.

`main.js` leest `?stad=<id>` (standaard `nieuwegein`), haalt `stad.json` op en start daarna pas het spel. Dat moet in die volgorde, want het venster van de kaart wordt in de shaders gebakken.

De engine vraagt de stad nooit iets bij naam. De stad meldt zich aan met haken:

```js
export default {
  bouw: { wereld, winkels, eind },  // op drie momenten tijdens het laden
  stap(dt, pl) {},                  // elk beeld
  trek(x, z) {},                    // als de speler verder komt: laden en opruimen
}
```

### Een nieuwe stad maken

1. Kopieer `steden/nieuwegein/stad.json` naar `steden/<id>/` en vul oorsprong (Rijksdriehoek) en venster in, op hele tegels van 250 m.
2. Draai de pijplijn in `tools/` (volgorde staat in de README). Die leest dezelfde `stad.json`.
3. Open `/spel/?stad=<id>`. Zonder `stad.js` is de stad meteen speelbaar: rijden, lopen, vliegen, verkeer en de meeste spellen.
4. Voeg daarna `stad.js` toe voor wat de kaart niet weet: onderdoorgangen, binnenruimtes, herkenbare gebouwen.

Buiten Nederland ontbreken BGT, BAG en de 3D Basisvoorziening. Daar is een andere bron voor de tegels nodig; het tegelformaat blijft hetzelfde.

## Een spel

Elk spel staat in een eigen map onder `spellen/` en staat in de lijst in `modes.js`.

## Waar het vandaan komt

Wat we van andere projecten hebben geleerd staat in `docs/studie/`. Overgenomen code staat met licentie in `game/licenties.txt`.
