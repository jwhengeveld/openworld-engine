# Making a country

A country pack holds everything that is the same in every city of that country: road signs, number plates, traffic lights, street name signs, police and ambulance, and which side you drive on. Cities work without one too, with neutral signs and plates.

There are six countries so far: `nl`, `de`, `fr`, `gb`, `us` and `jp`. They live in `game/landen/`, each in a folder named after its two-letter country code (ISO 3166). Copy the one that looks most like yours.

## The files

| File | What it holds |
| --- | --- |
| `land.js` | the data, as `export default { id, rijdt, ... }` |
| `land.json` | name, version, maker and description of the pack |
| `bronnen.js` | optional: open data of that country for cities the game builds itself |

A country folder only imports files from its own folder, so it can be downloaded separately.

## The fields of `land.js`

Everything is optional. Whatever is missing comes from `game/engine/kern/land.js`. Colours are `#rrggbb`.

| Field | Meaning |
| --- | --- |
| `id` | the country code in lower case |
| `rijdt` | driving side: `'rechts'` (right) or `'links'` (left) |
| `kenteken.vlak`, `achter`, `letter` | number plate: background, rear background if it differs, letters |
| `kenteken.patronen` | list of patterns: `L` letter, `D` digit, `-` dash, `o` seal, space is empty |
| `kenteken.strook`, `strookRechts` | country letters on the blue strip on the left, and `true` for a strip on the right |
| `kenteken.maat`, `band` | `'kort'` for a plate of 30 by 15 cm, and the colour of a band along the top |
| `lichten.paal`, `kast`, `schild`, `rand`, `knop` | traffic light colours: pole, box, backboard, its border, push button |
| `lichten.arm` | hangs a second light this many metres out over the road |
| `naambord` | street names: `vlak` background, `letter`, `rand` border, `randDikte` border width, `kapitaal` all capitals, `groot` scale |
| `politie` | police: `lak` paint, `woord` word, `letter`, and one or more of `baan` (stripe), `deur` (doors), `onder` (dark lower half), `blok` (two colours, chequered) |
| `ambulance` | `lak`, `woord`, `letter`, `nummer`, and `band` or `blok` |
| `gevels` | `stenen` (6 linear RGB colours for brick/stucco) and `dak` (`antraciet`, `bruin`, `rood`) |
| `snelwegen` | `streep`, `middenstreep`, `vangrail`, `barrier`, `hectoVlak`, `hectoLetter`, `hectoPrefix`, `schildVlak`, `schildLetter`, `bordVlak` |
| `treinen` | `kleuren` (`geel`, `blauw`, `wit`, `zwart`, `dak`, `grijs`, `licht`, `groen` as linear RGB arrays) |
| `ov` | `busKleur`, `busAccent` |
| `modellen` | catalogue of reusable `.glb` files under `modellen/` (`treinen`, `bussen`, `voertuigen`, `infra`) |
| `automix` | how common each kind of car is |
| `borden.teken` | draws a road sign, see below |

### Modular layout (since engine 2.9.0)

Each country splits its data into focused files next to `land.js`: `borden.js`, `kenteken.js`, `politie.js`, `ambulance.js`, `gevels.js`, `snelwegen.js`, `treinen.js`, `automix.js`, and `modellen.js`. Reusable GLB 2.0 models (without Draco/Meshopt) live under `modellen/<category>/` and are loaded via `laadLandModel(category, name)` from `'openworld'`.

Need more? `ambulance.teken` may paint the whole vehicle, and `politie.vlak` with `politie.teken` the stripes. See `game/landen/nl/`.

## Road signs

`borden.teken(g, k, h)` receives a 256 by 256 canvas context, the sign code and helpers. Return `true` if you drew the sign. Return nothing if the sign looks the same as elsewhere.

The codes: `a30` and `a50` (speed), `zone30`, `z30e` (zone end), `b1` (priority road), `b6` (give way), `b7` (stop), `c1` (closed), `c2` (no entry), `c3` (one way), `d1` (roundabout), `e1` (no parking), `e4` (parking), `g7` (footpath), `g11` and `g12` (cycle path), `j8` (crossroads), `l2` (pedestrian crossing), `ob54` (except cyclists).

The helpers: `circ(radius, colour)`, `rr(x, y, w, h, corner, colour)`, `tri(size, up, colour)`, `tx(text, y, size, colour, weight, x)`, `vlak(colour, ...points)`, `pijlop(colour, x, y, height, width)`, `man(x, y, scale, colour)`, `bike(...)` and `brommer(...)`.

Draw signs yourself. Leave out coats of arms, logos and brand names.

## Trying and publishing

1. Add the country code to `game/landen/landen.json`.
2. Open the game with a city in that country, for example `?plek=52.5200,13.4050&naam=Berlin`.
3. Run `node --test tools/test/los/land.test.mjs` and `python3 -B tools/test/lagen.py`.
4. Build the pack: `node tools/compileer.mjs uitgeven land-de ../openworld-de`.
5. Put that folder in a public GitHub repository with the topic `openworld-land`. The game then finds it by itself, under "By others, on GitHub".
6. Want to be on the approved list? Send a pull request that adds a line to [`aanbod.json`](../../aanbod.json), see [the catalogue](CATALOGUE.md).
