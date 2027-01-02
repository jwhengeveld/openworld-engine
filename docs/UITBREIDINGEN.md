# Uitbreidingen: iets veranderen in elk spel en elke stad

Een uitbreiding is een pakket in een eigen repository, zoals een spel, maar het voegt geen spel toe: het verandert hoe mensen eruitzien of welke wagens er rijden. In het spel staat ze bij "Steden, spellen en uitbreidingen beheren", op de tab Uitbreidingen, met een aan/uit-schakelaar. Engels: [en/EXTENSIONS.md](en/EXTENSIONS.md). Het formaat zelf staat in [STADSPAKKET.md](STADSPAKKET.md).

## In vijf stappen

1. `node tools/compileer.mjs nieuw-pakket ../mijn-uitbreiding --soort uitbreiding --maker jouw-naam`
2. Pas `uitbreiding.js` aan. Probeer: `node tools/compileer.mjs proef ../mijn-uitbreiding`.
3. `node tools/compileer.mjs uitgeven ../mijn-uitbreiding` en daarna `nakijken`. Na elke wijziging opnieuw, anders kloppen de controlegetallen niet.
4. Zet de map in een openbare repository en zet GitHub Pages aan (`main`, `/ (root)`).
5. Zet bij About het onderwerp `openworld-uitbreiding`. Spelers voegen haar toe met `jouw-naam/mijn-uitbreiding` of met `?pakket=jouw-naam/mijn-uitbreiding`.

## Het voorbeeld

[`voorbeelden/kabouters`](../voorbeelden/kabouters) maakt iedereen kleiner en zet een puntmuts op. [`voorbeelden/sportwagens`](../voorbeelden/sportwagens) laat alleen sportieve wagens rijden en staan.

```js
import * as T from 'three';
import { GB, mensen } from 'openworld';

const muts = new GB().mat(0.85).col([0.55, 0.025, 0.015]).at(0, 0.21, 0).add(new T.ConeGeometry(0.135, 0.42, 14)).build();

mensen(uiterlijk => {
  uiterlijk.maat *= 0.62;
  uiterlijk.op.push({ geo: muts, bot: 'hoofd', plek: [0.01, 0.12, 0] });
});
```

`pack.json` van een uitbreiding heeft `"soort": "uitbreiding"` en `"code": { "ingang": ["uitbreiding.js"] }`. Eigen spellen of een hal mogen er niet in.

## De haken

Meld je aan bovenin je module, dus tijdens het laden. Daarna wordt de stad gebouwd.

### `mensen(f)`

`f(uiterlijk, mens)` wordt één keer per figuur gevraagd, ook voor de speler. Pas `uiterlijk` aan.

| Veld | Wat |
|---|---|
| `uiterlijk.maat` | maal waarde, van 0.3 tot 1.6. Wie in een auto zit of fietst houdt zijn maat, anders past hij niet op de stoel |
| `uiterlijk.op` | wat hij draagt, hooguit vier dingen: `{ geo, bot, plek }`. `geo` is een vorm met hoekpuntkleuren (`GB`), `bot` is `'hoofd'`, `'rug'` of `'bekken'`, `plek` is `[voor, omhoog, opzij]` in meters vanaf dat bot. In een auto wordt niets gedragen |
| `mens` | `{ rol, kind, vrouw, speler }`; `rol` is bijvoorbeeld `'boa'`, `'chauffeur'` of leeg |

Maak elke vorm één keer, buiten de functie: per vorm is er één tekenopdracht voor alle mensen samen.

```js
mensen((u, m) => {
  if (m.kind) u.maat *= 0.8;
});
```

### `verkeer(f)`

`f(kans, wagen)` geeft de nieuwe kans waarmee een wagen rijdt en geparkeerd staat; `0` is nooit. Geef je niets terug, dan blijft de kans. `wagen` is `{ id, klasse, sport, groot }`; `klasse` is `'hatch'`, `'estate'`, `'suv'`, `'van'`, `'motor'` of `'big'`.

```js
verkeer((kans, wagen) => (wagen.klasse === 'suv' ? 0 : kans));
```

Laat je alles op 0, dan rijdt het gewone verkeer. Bussen en vrachtwagens in het verkeer en de hulpdiensten die vanzelf voorbijkomen verdwijnen als jouw functie ze `0` geeft. Wat een spel zelf neerzet (politie, rijles, race) en de lijnbussen en trams van de stad blijven.

## Meer tegelijk, fouten en aan of uit

- De volgorde is vast: eerst de code van de stad, dan de uitbreidingen op alfabet van hun id, dan de spellen. Elke haak krijgt wat de vorige ervan maakte.
- Een fout in een uitbreiding wordt afgevangen: de speler krijgt een melding met de naam van het pakket, op de tab staat de fout, en het spel en de andere pakketten doen door.
- Aan en uit werkt na "Opnieuw laden".

## Grenzen

Het spel is ook voor kinderen. De haken kunnen geen wapens, geweld of spellen toevoegen, en het kinderslot blijft zoals het is. Wel geldt wat voor elk pakket geldt: er is geen sandbox, eigen code kan alles wat het spel kan (zie [STADSPAKKET.md](STADSPAKKET.md)). Geen merknamen, logo's of modellen van anderen zonder vrije licentie.
