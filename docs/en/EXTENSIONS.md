# Extensions: change something in every game and city

An extension (`uitbreiding`) is a package in its own repository, like a game, but it adds no game: it changes how people look or which cars drive around. Players manage it under "Manage cities, games and extensions", tab Extensions, with an on/off switch. Dutch: [../UITBREIDINGEN.md](../UITBREIDINGEN.md). Package format: [PACKAGES.md](PACKAGES.md).

The engine and its tools are written in Dutch. The names you need:

| Dutch | English |
|---|---|
| `uitbreiding`, `stad`, `spel`, `bundel` | extension, city, game, bundle (values of `soort`, the package kind) |
| `naam`, `versie`, `maker`, `licentie`, `beschrijving` | name, version, author, licence, description |
| `ingang` | entry module(s) |
| `mensen`, `verkeer` | people, traffic (the two hooks) |
| `maat`, `op`, `plek`, `bot` | scale, what is worn, offset, bone |
| `kans`, `wagen`, `klasse`, `groot` | weight, vehicle, class, large |
| `uitgeven`, `nakijken`, `proef`, `nieuw-pakket` | publish (refresh file list), check, try locally, new package |

## In five steps

1. `node tools/compileer.mjs nieuw-pakket ../my-extension --soort uitbreiding --maker your-name`
2. Edit `uitbreiding.js`. Try it: `node tools/compileer.mjs proef ../my-extension`.
3. `node tools/compileer.mjs uitgeven ../my-extension`, then `nakijken`. Repeat after every change, or the checksums are wrong.
4. Push the folder to a public repository and switch on GitHub Pages (`main`, `/ (root)`).
5. Add the topic `openworld-uitbreiding`. Players add it with `your-name/my-extension` or `?pakket=your-name/my-extension`.

## The example

[`voorbeelden/kabouters`](../../voorbeelden/kabouters) turns everyone into a gnome. [`voorbeelden/sportwagens`](../../voorbeelden/sportwagens) leaves only sporty cars on the road and parked.

```js
import * as T from 'three';
import { GB, mensen } from 'openworld';

const hat = new GB().mat(0.85).col([0.55, 0.025, 0.015]).at(0, 0.21, 0).add(new T.ConeGeometry(0.135, 0.42, 14)).build();

mensen(look => {
  look.maat *= 0.62;
  look.op.push({ geo: hat, bot: 'hoofd', plek: [0.01, 0.12, 0] });
});
```

`pack.json` has `"soort": "uitbreiding"` and `"code": { "ingang": ["uitbreiding.js"] }`. It may not contain games or a `hal`.

## The hooks

Register at the top level of your module, so during loading. The city is built afterwards.

### `mensen(f)` (people)

`f(uiterlijk, mens)` is called once per figure, including the player. Change `uiterlijk` (the look).

| Field | Meaning |
|---|---|
| `uiterlijk.maat` | scale factor, 0.3 to 1.6. People in a car or on a bike keep their size so they still fit the seat |
| `uiterlijk.op` | up to four worn things: `{ geo, bot, plek }`. `geo` is a geometry with vertex colours (built with `GB`), `bot` is `'hoofd'` (head), `'rug'` (back) or `'bekken'` (hips), `plek` is `[forward, up, sideways]` in metres from that bone. Nothing is worn inside a car |
| `mens` | `{ rol, kind, vrouw, speler }`: role, child, female, is the player |

Create each geometry once, outside the function: each shape is one draw call for all people.

```js
mensen((u, m) => {
  if (m.kind) u.maat *= 0.8;
});
```

### `verkeer(f)` (traffic)

`f(kans, wagen)` returns the new weight with which a vehicle drives and is parked; `0` means never. Returning nothing keeps the weight. `wagen` is `{ id, klasse, sport, groot }`; `klasse` is `'hatch'`, `'estate'`, `'suv'`, `'van'`, `'motor'` or `'big'`.

```js
verkeer((weight, car) => (car.klasse === 'suv' ? 0 : weight));
```

If everything gets 0, normal traffic is used. Buses, lorries and emergency vehicles that pass by on their own disappear if your function gives them `0`. Vehicles placed by a game (police, driving lessons, races) and the city's scheduled buses and trams stay.

## Several at once, errors, on and off

- The order is fixed: city code, then extensions sorted by id, then games. Each hook receives what the previous one produced.
- An error in an extension is caught: the player sees a message naming the package, the tab shows the error, and the game and other packages continue.
- Switching on or off takes effect after "Reload".

## Limits

The game is also for children. The hooks cannot add weapons, violence or games, and the child lock stays as it is. An extension for adults sets `"leeftijd": { "min": 18 }`; it is hidden and does not load while the lock is on. As with every package there is no sandbox: package code can do everything the game can. No brand names, logos or models of others without a free licence.
