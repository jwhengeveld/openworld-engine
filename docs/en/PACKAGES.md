# Packages: a city, game or extension in its own repository

A city, a game, an extension or a bundle of these can live in its own repository. A player adds it with just `owner/name`. The game downloads the files straight from there, checks them and stores them on the device. No server in between, no approval needed. Full Dutch reference: [../STADSPAKKET.md](../STADSPAKKET.md). Approved packages: [CATALOGUE.md](CATALOGUE.md).

## Quick start

```
node tools/compileer.mjs nieuw-pakket ../my-city --stad ijsselstein --als my-city   # a city from game/steden with example code
node tools/compileer.mjs nieuw-pakket ../my-game --soort spel                       # a game that works in every city
node tools/compileer.mjs nieuw-pakket ../my-extension --soort uitbreiding           # an extension
node tools/compileer.mjs nieuw-pakket ../my-bundle --soort bundel                   # several packages in one repository

node tools/compileer.mjs proef ../my-game       # play it locally
node tools/compileer.mjs splits ../my-city      # split a large stad.json into modular inhoud/*.json parts
node tools/compileer.mjs uitgeven ../my-game    # refresh file list, checksums, readme
node tools/compileer.mjs nakijken ../my-game    # everything the game checks, plus reminders
```

Then push to a public repository, switch on GitHub Pages (`main`, `/ (root)`) and add the topic `openworld-land`, `openworld-stad`, `openworld-spel` or `openworld-uitbreiding`.

## pack.json & modular `inhoud/`

Schema: [`../schema/pack-2.schema.json`](../schema/pack-2.schema.json), [`../schema/stad.schema.json`](../schema/stad.schema.json), and [`../schema/inhoud.schema.json`](../schema/inhoud.schema.json). Field names are Dutch.

City packs keep core metadata (`id`, `naam`, `rd`, `plek`, `venster`, `tegel`) in `stad.json` and can split content into small PR-friendly files under `inhoud/` (`plekken.json`, `wijken.json`, `spellen.json`, `ov.json`, `gaten.json`, `sfeer.json`) listed in `stad.inhoud`. Existing single-file `stad.json` packs remain fully compatible. Run `node tools/compileer.mjs splits <dir>` to split an existing city pack. Put custom 3D code under `code/gebouwen/` and `code/sfeer/`. `uitgeven` also ensures `AGENTS.md`, `CONTRIBUTING.md`, and `.github/workflows/nakijken.yml` exist for contributors (players never download them).

| Field | Meaning |
|---|---|
| `formaat` | format, `2`. Required |
| `soort` | kind: `stad` (city, default), `spel` (game), `uitbreiding` (extension), `bundel` (bundle) |
| `id` | lower case letters, digits, dashes, max 31. Never change it: progress and updates depend on it |
| `naam`, `regio`, `beschrijving`, `beschrijvingen` | name, region, description, description per language `{ "en": "…" }` |
| `versie` | version such as `1.2.0`; raise it on every change |
| `engineMin`, `engineMax` | oldest engine version it works with; newest one you tested; only a newer major version shows a warning |
| `maker`, `contact`, `repository`, `licentie`, `bronvermelding` | author, where to report bugs, repository, licence, source credits |
| `talen`, `leeftijd` | languages; age `{ "min": 12, "uitleg": "…" }`. From 18 the whole package goes behind the child lock: hidden, and its code does not load |
| `code` | `{ "ingang": ["code/city.js"], "hal": "code/hall.js" }`: modules loaded before the city is built |
| `spellen` | games in the package: `id`, `naam`, `ingang`, `css`, `beeld` (tile), `volwassen` (18+), `nodig` (what the city must have), `vervangt` (id of a built-in game this is a new version of; that game is hidden from the menu while the package is on) |
| `delen` | bundle only: `[{ "map": "folder", "soort": "spel", "naam": "…" }]` |
| `bestanden` | per file `pad` (path), `grootte` (size), `hash` (SHA-256). Filled in by `uitgeven` |

## The entry point for code

Package code may import `three`, its own files by relative path, and `openworld`: the stable entry point, listed in `game/spellen/ingang.js`, which keeps working within a major version. `openworld/engine/…` is allowed but may change with any version. No `fetch`, no `import.meta.url`, no outside addresses; use `bestand()`, `bytes()` or `lees()` for your own files and `tekst()` for translated strings from `teksten/<lang>.json`.

For games the entry point also has building blocks: your own vehicle (`eigenVoertuig` takes care of getting in, engine sound, map, touch buttons and getting out; you write `stap(dt)` for driving and `camera(dt, cam, zetFov)`), an empty city (`legeStad`), knocking over poles and trees and shoving parked cars (`omver`), the road where the player starts (`startWeg`, `beginPlek`), input (`input`), smoke and sparks (`puff`, `sparks`), an explosion (`ontplof`, only when `slotOpen()`), where a sound comes from (`hoor`) and drawing many copies at once (`Veel`). Set `kijkVast: true` on a game with a single camera of its own, and pass `meta: { ervaring: 25 }` to `toonUitslag` for experience points. Worked example: [openworld-tanks](https://github.com/jwhengeveld/openworld-tanks).

A game in a package has the same shape as a folder in `game/spellen/` (see [../SPELLEN.md](../SPELLEN.md), Dutch). Extensions: [EXTENSIONS.md](EXTENSIONS.md).

## How code runs

Every file is compared with size and checksum before anything is installed, and checked again at each start. An error in a package stops that package, not the game. **There is no sandbox:** package code runs in the same page as the game and can do everything the game can. Only add packages from people you trust.

## Limits

50 MB per file, 600 MB per package, 10,000 files, 2 MB per code file and 10 MB of code in total. Allowed file types: data, images, audio, fonts, `glb`/`gltf`, shaders and `js`/`mjs`/`css`; no html, wasm or programs. Licence and source credits are required. No logos without permission, no Google imagery.
