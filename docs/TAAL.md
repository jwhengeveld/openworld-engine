# Talen: Nederlands, Engels, Duits en Frans

De teksten van het spel staan in catalogi, niet in de code. Nederlands is de bron en de terugval. De kern staat in `game/engine/kern/taal/taal.js` (geen afhankelijkheden, geen bouwstap).

## Waar de teksten staan

| Map | Wat |
|---|---|
| `game/engine/taal/` | de engine: meters, handelingen, wat mensen op straat zeggen |
| `game/spellen/taal/` | wat de spellen delen: het scherm tijdens het spelen (`ui.js`) |
| `game/spellen/<id>/taal/` | één spel |
| `game/steden/<id>/taal/` | wat een stad zelf aan spelteksten toevoegt |

Elke map heeft `nl.js`, `en.js`, `de.js`, `fr.js` en een `index.js` van drie regels:

```js
import { maakTaal } from '../../../engine/kern/taal/taal.js';
import nl from './nl.js';
export const t = maakTaal('race', nl, import.meta.url);
```

`nl.js` zit altijd in het spel; van de andere talen haalt de browser alleen de gekozen op. De lichte starter bewaart een andere taal pas als iemand zo speelt (`TALEN` in `tools/licht/sw.js`).

## Een tekst toevoegen

1. Zet de sleutel in `nl.js` en meteen ook in `en.js`, `de.js` en `fr.js`. Gebruik de vaste woorden uit `game/engine/taal/woordenlijst.md`.
2. Vraag hem op met `t('sleutel')` of `t('nog', { n: 3 })`.
3. Draai `node tools/taal/controleer.mjs`.

| Vorm in de catalogus | Gebruik |
|---|---|
| `'Ronde {nr} van {tot}'` | `t('rondeVan', { nr: 1, tot: 3 })` |
| `'{e:geld} verdiend'` | ook `getal`, `getal1` (één cijfer achter de komma), `afstand` en `snelheid` |
| `{ one: '{n} reiziger', other: '{n} reizigers' }` | meervoud, kiest op `n`; elke taal kiest zelf |
| `['…', '…']` | `t.lijst('bank')`: voor grappen. Per taal een eigen lijst, ook van een andere lengte |
| `knop: { stop: 'Stop', … }` | `t.groep('knop').stop`: onthouden, voor wat elk beeld nodig is |

Voor getallen buiten een zin: `getal`, `afstand`, `geld`, `snelheid`, `datum`, `rang` (3e, 3rd, 3.) en `opsomming` uit `taal.js`.

**Regels**

- Roep `t()` niet bovenin een module aan: de taal is dan nog niet binnen. Gebruik een functie of een getter: `get naam() { return t('naam'); }`.
- Plak geen zinnen aan elkaar. Maak liever twee hele zinnen: de volgorde verschilt per taal.
- Vergelijk niet met tekst die in beeld staat (`/^Nog /`); geef de gegevens door.
- Teken je tekst op een canvas of bewaar je hem, vernieuw hem dan in `haak('taal', …)`.
- Vaste html: `data-tekst="sleutel"`, `data-tekst-html="…"` (met opmaak) of `data-tekst-attr="aria-label:sleutel"`. Een ander onderdeel dan de engine: `data-tekst="race:kies"`. De Nederlandse tekst blijft in de html staan. (`data-t` is al van de tabbladen in het menu.)

## Welke taal een speler ziet

`?taal=nl|en|de|fr`, anders de keuze die hij bewaarde, anders Nederlands. Pas als alle schermen omgezet zijn gaat `VOLG_BROWSER` in `taal.js` aan: dan volgt daarna eerst de taal van de browser en dan die van de stad (`taal` in `stad.json`). Tot die tijd staat er ook geen taalkeuze in beeld.

`zetTaal('de')` wisselt zonder opnieuw te laden: de catalogi komen binnen, de pagina wordt gevuld en `haak('taal', code)` gaat af.

## Wat in de taal van de stad blijft

Straatnamen, plaatsnamen, haltes, winkels, verkeersborden en andere opschriften in de wereld, en gesproken omroep. Een Nederlandse stad houdt Nederlandse borden, ook als je in het Frans speelt. De tekst in beeld bij een omroep hoort wel in de taal van de speler. De eenheden blijven km en euro; `km/u` heet in de andere talen `km/h`.

## Een pakket van een ander

Een stad of spel uit een pakket levert `teksten/<taal>.json` mee en gebruikt `tekst('sleutel', { … })` uit `'openworld'` ([STADSPAKKET.md](STADSPAKKET.md)). Die volgt de taal van de speler, wisselt mee en kent dezelfde invulvormen en meervouden. `taal`, `getal`, `afstand`, `geld`, `snelheid`, `datum` en `opsomming` komen ook uit `'openworld'`.

## Een taal erbij

Zet de code en de naam in `TALEN` in `taal.js` en leg in elke map `taal/` een catalogus neer. Schrijft de taal rangnummers of geld anders, vul dan `rang` en `geld` aan. De controle wijst aan wat er nog mist.

## Gereedschap

- `node tools/taal/zoek.mjs [deel van een pad] [--lijst]`: zichtbare tekst die nog vast in de code staat. Een schatting: een enkele keer staat er een sleutel tussen.
- `node tools/taal/controleer.mjs [--vast]`: sleutels, invulvelden, lege en ongebruikte teksten zijn een fout; gelijk aan het Nederlands of erg lang is een waarschuwing. `--vast` telt per bestand wat nog moet.
- `node --test tools/test/los/taal.test.mjs` en `node tools/test/rook.mjs --taal de`.
