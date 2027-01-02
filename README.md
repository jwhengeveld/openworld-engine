# Openworld Engine

An engine for open-world games in the browser, set in a real city at full scale. The engine knows no city and no game: a city is a folder of data, a game is a folder of code. Drop in another city and every game works there too.

![A terrace on the market square of Nieuwegein on a rainy evening, mirrored in the wet paving](site/beeld/regen-1920.webp)

**[Play it and read more on the project page](https://jwhengeveld.github.io/openworld-engine/)**

You can walk, cycle, drive, sail, swim and fly through a city built from open map data, with traffic, buses, trams, trains, pedestrians, animals and boats. Any place that does not exist yet can be built in your own browser in a few minutes.

## Cities

| City | What is in it | Original maker |
| --- | --- | --- |
| [Nieuwegein](https://jwhengeveld.github.io/openworld-engine/spel/?stad=nieuwegein) | the whole town, Cityplaza inside and out, trams 20 and 21, live data | Openworld Engine |
| [IJsselstein](https://jwhengeveld.github.io/openworld-engine/spel/?stad=ijsselstein) | the old centre, two churches, a windmill, tram 21 | Openworld Engine |
| [Utrecht](https://jwhengeveld.github.io/openworld-engine/spel/?stad=utrecht) | the old city with the Dom Tower and the Oudegracht | [bertt](https://github.com/bertt), with [slop-utrecht](https://github.com/bertt/slop-utrecht) |
| [Ede](https://jwhengeveld.github.io/openworld-engine/spel/?stad=ede) | 144 modelled buildings and monuments, two windmills | [Roland Smeenk](https://github.com/rolandsmeenk), with [Ede in 3D](https://github.com/rolandsmeenk/ede-in-3d) |
| Anywhere else | type a place name on the [project page](https://jwhengeveld.github.io/openworld-engine/) | your browser |

More cities, games and extensions are listed inside the game and in [`aanbod.json`](aanbod.json).

## What you get

- **A whole city from open data**: roads, pavements, water, greenery, trees, street lamps, signs, street names, and buildings with their real shape, height and year of construction.
- **More than ten games that work in every city**: street race, karting, split screen, driving the tram, bus and train, police, fire brigade, ambulance, deliveries, flying, drone, demolition and more.
- **Streets that look lived in**: wet roads that mirror what stands beside them, sunlight through leaves, volumetric clouds, thunderstorms, worn asphalt, and countryside up to the horizon.
- **Photo mode** and an interface that changes with each game.
- **Seasons, weather, day and night**, and a mode in which the clock, the weather and public transport follow the real world.
- **three.js on WebGPU**, falling back to WebGL 2. No build step: plain ES modules.
- **One set of files for every platform**: browser, Mac, Windows, Android, and an experimental homebrew version for the Switch.

## Quick start

You need [Node.js](https://nodejs.org) 22 or newer and a browser with WebGPU or WebGL 2. There is nothing to install.

```
git clone https://github.com/jwhengeveld/openworld-engine.git
cd openworld-engine
node tools/serve.mjs 8080
```

Open `http://localhost:8080`. Add `?stad=<id>` to pick a city or `?gl` to force WebGL. To put it online, copy the `game` folder to any web server (WebGPU needs https).

## How it works

### Three layers

A layer only ever looks down. The engine never imports a game or a city.

| Layer | Folder | What it holds |
| --- | --- | --- |
| City | `game/steden/<id>/` | everything that belongs to one city: map, places, hand-made buildings |
| Games | `game/spellen/<id>/` | one folder per game, with its own sound and graphics |
| Engine | `game/engine/` | drawing, driving, walking, traffic, public transport, sound |

Next to these, `game/landen/<code>/` holds what differs per country (road signs, number plates, traffic lights, police cars). `game/data` and `game/tex` hold shared vehicles, people, animations and textures, and `game/vendor` holds three.js and other libraries.

### From the address to a running city

1. `game/main.js` reads which city is asked for and loads its `stad.json`: name, position, borders and places.
2. The country pack is loaded, because signs, plates and road markings end up in the shaders.
3. The city's own code and games are registered, and the engine starts.
4. The city streams in tiles of 250 metres around the player. Background workers unpack and build them, so driving stays smooth. Far away, a simplified version stands in.
5. Each frame the engine moves the player, the traffic and the people, and then gives the active game its turn.

### Games

A game is a folder with a `spel.js` that exports a few functions: `start`, `stop`, `stap` (every frame), `stand` (what to show on screen) and `keuzes` (its options). A game asks the city for what it needs, such as a circuit, tram stops or a hospital, and so runs in every city that has it. A small game can also be a single JSON file without code.

### Packages

Countries, cities, games and extensions can live in their own GitHub repository. A player adds one with `owner/name`; the maker needs no approval.

- `pack.json` lists every file with its size and SHA-256 checksum. The game downloads the list first, then only the files it does not have yet, and checks each one.
- Files are stored on the player's device, so a package also works offline.
- A higher `versie` in `pack.json` is all it takes to update every player. Only changed files are downloaded again.
- Packages may contain code. Players see that before they add one, and can switch package code off.

```
node tools/compileer.mjs nieuw-pakket <folder> --soort spel   # start a package
node tools/compileer.mjs proef <folder>                       # try it in the game
node tools/compileer.mjs uitgeven <folder>                    # write the checksums
node tools/compileer.mjs nakijken <folder>                    # check it
```

### Building a city

There are three ways, from quick to thorough:

1. **In the browser.** Type a place name, or open `?plek=<latitude>,<longitude>`. You get streets, buildings with roofs, water, trees and almost all games, but no public transport or shops.
2. **With the script.** One command builds a Dutch city from open data, including shops and the real road signs:

   ```
   python3 -m pip install -r tools/requirements.txt
   python3 tools/maak_stad.py direct culemborg --naam "Culemborg" --plek 51.9550,5.2270 --km 2
   ```

3. **By hand on top of that.** Add what the map does not know: neighbourhoods, interiors, landmarks, jobs to do. [docs/STAD-UITWERKEN.md](docs/STAD-UITWERKEN.md) describes it in thirteen phases, for a person or a coding agent.

The script uses Dutch open data (BGT, BAG, AHN, 3D Basisvoorziening, aerial photos, NDW, CBS) and OpenStreetMap via Overture, so it only works in the Netherlands. The browser route works anywhere.

## Documentation

Names and comments in the code are in Dutch, and so is most of the documentation.

| I want to | In English | In Dutch |
| --- | --- | --- |
| get started, or point a coding agent at it | [docs/en/AGENTS.md](docs/en/AGENTS.md) | [AGENTS.md](AGENTS.md) |
| understand the engine | | [docs/ENGINE.md](docs/ENGINE.md) |
| publish a city or a game | [docs/en/PACKAGES.md](docs/en/PACKAGES.md) | [docs/STADSPAKKET.md](docs/STADSPAKKET.md) |
| make a game | | [docs/SPELLEN.md](docs/SPELLEN.md) |
| add a city | | [docs/NIEUWE-STAD.md](docs/NIEUWE-STAD.md) |
| add a country | [docs/en/COUNTRIES.md](docs/en/COUNTRIES.md) | [docs/LANDEN.md](docs/LANDEN.md) |
| make an extension | [docs/en/EXTENSIONS.md](docs/en/EXTENSIONS.md) | [docs/UITBREIDINGEN.md](docs/UITBREIDINGEN.md) |
| get into the list of reviewed packages | [docs/en/CATALOGUE.md](docs/en/CATALOGUE.md) | [docs/AANBOD.md](docs/AANBOD.md) |
| build apps or a release of my own | | [docs/BOUWEN.md](docs/BOUWEN.md) |
| work with sound and music | | [docs/AUDIO.md](docs/AUDIO.md) |

`node tools/compileer.mjs <browser|mac|win|android|switch>` builds a version; `node tools/compileer.mjs status` shows what your computer can build.

## Contributing

Forks, ideas and pull requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md). Good places to help: new cities and countries, new games, speed on tablets and phones, and facades, roofs and greenery that look more like the real place.

Keep files small and about one subject, use Dutch names and comments, and let `prettier` do the formatting. Run these before every commit (they need Python 3 and TypeScript, `npm install -g typescript`):

```
python3 tools/test/imports.py && python3 tools/test/lagen.py && bash tools/test/namen.sh
node tools/compileer.mjs doctor
```

Only use code or models by others under a free licence (MIT, Apache, CC0 or CC BY), and credit them in `game/licenties.txt`.

## What is real and what is not

In Nieuwegein, the first city, these come from real data: roads, water, greenery, the shape, height and year of buildings, differences in height, street names, railways, which shop is where (December 2026), and the position of trees, lamps, bollards, signs, benches and bicycle racks.

Cityplaza and the shop fronts were modelled from photos; details differ, and prices, posters and staff are made up. Facades, windows, gardens, traffic, people and the colours of trams and buses are a best guess. In the live mode the clock, sun, weather, trams, buses, departure boards and motorway signs are real. Traffic lights are not, because their state is not public.

## Licence

The engine, games and tools are open under the [licence](LICENSE) of this project: the terms of MIT, but **not for commercial use**. You may use, change and share the code for free, for yourself, for school, research or a hobby project, as long as you keep the copyright line and the licence text. Making money with it (selling, paid access, advertising) needs written permission from the maker. Earlier versions released under MIT stay available under MIT. If you make something with it, please mention the Openworld Engine and link to this repository.

**Not covered by this licence:**

- map data, models, sounds and fonts by others, which keep the licence of their source;
- names and logos of shops, which are trademarks of their owners, shown only to make the city recognisable, and removed on request;
- `game/engine/ov/cabine.js`, `cabinebouw.js`, `tramtafel.js`, `meters.js`, `railklank.js` and `rijmodel.js`, adapted from [ratikka](https://github.com/emiliarepo/ratikka) by Emilia and used with the maker's consent; the rights remain with Emilia;
- the libraries in `game/vendor/`, each under its own licence.

The same exceptions are in [NOTICE](NOTICE). If you reuse the city of Nieuwegein, keep its credits too.

## Sources and credits

The full list with licence texts is in [game/licenties.txt](game/licenties.txt).

- **Maps and buildings**: Kadaster and PDOK (BGT, BAG, 3D Basisvoorziening, municipal borders), Het Waterschapshuis (AHN). © OpenStreetMap contributors, ODbL, via Overture Maps Foundation. Places in automatically built cities: Overture Maps Places, CDLA Permissive 2.0.
- **Aerial photo**: Beeldmateriaal Nederland via PDOK, CC BY 4.0.
- **Road signs, matrix signs and traffic**: Nationaal Dataportaal Wegverkeer (NDW), CC0. **Population**: © CBS via PDOK, CC BY 4.0. **Car types and colours**: RDW Open Data, CC0. **Public art**: Wikidata, CC0.
- **Live public transport**: OVapi and Stichting OpenGeo (open data; this game does not speak for the operators). **Weather**: [Buienradar.nl](https://www.buienradar.nl).
- **Colour and material per neighbourhood in Nieuwegein**: four small maps with averages per street, derived from Google Street View. The images themselves are not in this repository. Do not copy these maps for another city or make new ones this way; use your own photos or a free source.
- **Vehicles and trees**: adapted from CARLA, CC BY 4.0, CARLA team. **People and animations**: Microsoft Rocketbox, MIT, © 2020 Microsoft.
- **Goods in markets and shops**: own models, and scans from the YCB Object and Model Set (CC BY 4.0) and Google Scanned Objects (Google Research, CC BY 4.0, via mujoco_scanned_objects).
- **Shops and where they are**: [Cityplaza](https://www.cityplaza.nl/nl/winkels), [openingstijden.nl](https://www.openingstijden.nl/Nieuwegein/) and Overture Maps.
- **Logos**: Wikimedia Commons (public domain, except Jumbo, Sports Direct and Xenos: CC BY-SA 4.0, Bruna and Pearle: CC BY-SA 3.0, Bram Ladage: CC BY 4.0), Simple Icons (CC0) and the websites of the shops.
- **Tram controls, handling and rail sound**: adapted from [ratikka](https://github.com/emiliarepo/ratikka) by Emilia (emiliarepo).
- **Flying, collisions and explosions**: after tailfin, OpenSkyFlight, slop-singapore, Leonida, Midnight Grid and slop-newyork (MIT).
- **Libraries**: three.js and meshoptimizer (MIT), Trystero (MIT) with MQTT.js (MIT) and ieee754 (BSD-3-Clause).
- **Fonts**: Overpass, Caveat Brush, Sofia Sans Extra Condensed, Archivo and Newsreader (SIL OFL); lettering on shop fronts from Google Fonts (SIL OFL and Apache 2.0).
- **Sound**: recordings by [Kenney](https://kenney.nl) (CC0) with our own layers; the music is our own.
- **Spare models and textures for your own cities** (`game/data/bibliotheek`, `game/tex/bibliotheek`): MIT or CC0, listed per file in `manifest.json`.
- **Method**: [Pocket City](https://april-zhu.com/pocketcity) by April Zhu (PolyForm Noncommercial). None of its code is in this game.

The shops, Cityplaza and the municipality of Nieuwegein are not involved in this game.
