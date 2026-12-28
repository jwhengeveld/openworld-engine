# Spellen: elk spel een eigen map

De engine (`game/engine/`) is gedeeld. Elk spel staat in `game/spellen/<id>/` en heeft daar één ingang: `spel.js`. De verdeler `game/spellen/modes.js` kent alle spellen, start en stopt ze, en geeft toetsen, kaartpunten, de stand linksboven en de muziek door aan het spel dat loopt.

| Map | Spel | Eigen bestanden |
|---|---|---|
| `vrij/` | Rondlopen | `sterren.js` |
| `race/` | Straatrace | `race.js`, `racelijn.js`, `rakelings.js` |
| `kart/` | Karten | `kart.js`, `kartbaan.js`, `kartrijden.js`, `kartmodel.js`, `karthud.js` |
| `split/` | Samen op één scherm | `splitscreen.js` |
| `ov/` | Tram en bus | `ovsim.js` (voertuigen en cabines: `engine/ov/`) |
| `politie/` | Politie | `politiedienst.js` |
| `brandweer/` | Brandweer | `brandweer.js` |
| `ambulance/` | Ambulance | `ambulance.js` |
| `vliegen/` | Vliegen | `vliegtuig.js`, `toestel.js`, `cockpit.js` |
| `drone/` | Fotodrone | `drone.js` |
| `vleugelpak/` | Vleugelpak | `vlucht.js`, `hoogte.js`, `model.js` |
| `sloop/` | Slopen | `derby.js` |
| `zombie/` | Zombies | `zombies.js` |
| `gta/` | Geheime modus | wapens en gezocht-systeem in `actie/` |

Gedeeld tussen spellen: `deel.js` (tijd en afstand opschrijven, muzieklagen, politiekeuze), `actie/` (wapens, gevecht, politie die je zoekt), `uitslag.js`, `ui.js`, `game.js`, `klus.js`, `missies.js`, `stadextra.js`.

## Wat `spel.js` teruggeeft

```js
export default {
  id: 'race', naam: 'Straatrace', desc: 'Tekst in het menu.',
  heeft: 'races',        // optioneel: lijst in stad.json die de stad moet hebben
  bouw(scene) {},        // één keer bij het laden
  start(opt) {},         // het spel begint (wereld is al opgeruimd)
  stop() {},             // opruimen; wordt ook aangeroepen als het spel niet liep
  stap(dt, cam, vuur) {},// elk beeld
  stand() {},            // wat linksboven staat: { groot, eenheid, t, s, balk, rij, toets, rechts }
  keuzes() {},           // de la (toets I): [{ kop, opties: [{ t, aan, blijf, f }] }]
  markers() {},          // punten op de kaart
  muziek(ster) {},       // { naam, lagen: [basis, spanning, climax], tempo }
  hulp(m) {},            // toetsenhulp rechts: [['Nitro', 'Shift'], ...] of null voor de gewone
  actieE() {}, actieF() {}, toetsX() {}, // true als het spel de toets gebruikt
  toetsH() {},           // de claxontoets (ook de aanraakknop); true als het spel hem zelf afhandelt, zoals de sirene van de brandweer
  sirene() {},           // true als de wagen waar de speler in zit een sirene van het spel heeft: de aanraakknop heet dan Sirene
  prompt() {},           // tekst onderin als er iets te doen is
  neer(reden) {},        // de speler is uitgeschakeld
  fase() {},             // vrije tekst voor wie wil weten in welk deel je zit
  // vlaggen: geheim, politie (gezocht worden aan), hp (gezondheidsbalk), vuurknop,
  // geenBranden, eigenBord (spel zet zelf het straatnaambord), css (laadt spel.css uit de map)
};
```

Alles behalve `id`, `naam`, `desc` en `start` is optioneel. Een spel wisselt naar zichzelf of een ander spel met `G.switchMode(id)`; doorschakelen zonder de wereld opnieuw klaar te zetten gaat met `G.naarSpel(id, opt)`.

## Eigen geluid en beelden

Zet bestanden in de map van het spel en verwijs er relatief naar:

```js
import { laadEigen, speel } from '../../engine/geluid/klank.js';
laadEigen({ fluit: new URL('./snd/fluit.mp3', import.meta.url) });
speel('fluit', .8);
```

Beelden net zo: `new URL('./tex/bord.webp', import.meta.url).href`. Eigen opmaak: `spel.css` in de map en `css: true` in `spel.js`. De muziek zelf (`game/snd/muziek.json`) is gedeeld.

## Een nieuw spel

Maak `game/spellen/<id>/spel.js`, en voeg het in `modes.js` toe aan de invoer en aan `SPELLEN`. Meer is niet nodig.
