# Open City Engine v2 — Eén basis, elke stad, 5 platformen

Het spel bestaat uit drie strikte lagen. Een laag mag alleen naar beneden kijken.

| Laag | Map | Weet van |
|---|---|---|
| Stad | `game/steden/<id>/` | alles: engine en spellen |
| Spellen | `game/spellen/` | de engine |
| Engine | `game/engine/` | alleen zichzelf |

`python3 tools/test/lagen.py` controleert dit. De test hoort bij elke commit, net als `imports.py` en `namen.sh`.

## Engine (`game/engine/`)

| Map | Inhoud |
|---|---|
| `kern` | gedeelde staat, bestanden laden (met voorrangswachtrij & IndexedDB-overlay), ondergrond en botsingen, invoer, voortgang, meldingen, stadsgegevens (`stad.js`), onafhankelijke updates (`updates.js`) |
| `beeld` | tekenmotor (WebGPU/WebGL2), materialen, licht, lucht, spiegeling, camera's, verrekijker (`kijker.js`) |
| `bouw` | vormen, modellen, borden en logo's maken in code |
| `wereld` | tegels (met upload-budget en fallback-texturen), gevels, groen, wegennet (`ZIJ` rechts/linksrijdend), straatmeubilair, winkels |
| `leven` | auto's (rijdersprofielen, deadlock-breker, 5 m spatial ped grid), fietsers (inclusief bakfiets & Nederlands fietsgedrag), voetgangers, dieren, schepen |
| `ov` | tram en bus, met cabine, dienstregeling en rijmodel |
| `speler` | lopen, rijden, zwemmen, botsen, Hollandse sloep & zeilboot (`boot.js`) |
| `geluid`, `effect`, `samen`, `scherm` | geluid, rook en ontploffingen, samen spelen, laadscherm en HUD |

### Nieuwe engine-mogelijkheden (v2)
- **Onafhankelijke engine- en stadsupdates**: `game/engine/versie.json` (API v2) en per stad `stad.json` + `pack.json` worden apart gecontroleerd en bijgewerkt.
- **Linksrijdend & rechtsrijdend verkeer**: automatische detectie via `leftHand(lat, lon)` of `"rijdt": "links"|"rechts"` in `stad.json` (`ZIJ`).
- **Verrekijker (`B` te voet)**: 4×–12× zoom met muiswiel, kompas, raycast-afstand en herkenning van `STAD.plekken`.
- **Helikopter (`heli` in Vliegen)**: VTOL-fysica met echt stilhangen (hover), klimmen/dalen en overal landen.
- **Sloep & Zeilboot (`E` bij water)**: golf-drijfvermogen, rompsleep, roer, motorstand én zeilstand (`Spatie`) met schijnbare wind en helling.
- **Rijden Pro (`speler/rijden.js`)**: arcade `stapRijden` (begrensde grip, drift-modus, spin-begrenzer, `pivot` voor grote voertuigen), realistisch `stapRealistisch` (Fiala-bandenmodel, gewichtsverplaatsing, wrijvingscirkel), veer-demper ophanging (`veerCarrosserie`, `landKlop`) en slipstream.
- **Bandensporen & windstrepen (`effect/sporen.js`, `fx.js`)**: multi-voertuig ringbuffer met tijdvervaging (60 s), zachte randen, ondergrondkleur, sprongonderbreking en 72 instanced windstrepen bij hoge snelheid/nitro/slipstream.
- **Ruimtelijke audio & hoogtenevel (`geluid/akoestiek.js`, `audio.js`, `beeld/sky.js`)**: afstand/pan/delay/gebouw-occlusie (`rayWalls`), `VoicePool(12)`, 2-traps master compressor + limiter, helikopterrotor- en 4-laags jetsynthese, `sfx.knetter`, `sfx.optrekken`, hoogte-integraalnevel (`H = 340 m`) en lage grondmist.
- **Politie, lucht & opslag (`politie.js`, `vliegtuig.js`, `drone.js`, `kern/bewaar.js`)**: `hetePlek` (90 s / 55 m na ontsnapping), spijkermatten met 3,2 m ontsnappingsgat bij 5 sterren, `OPTREKKEN!`-waarschuwing, 4-foto collage export en versiebeheerde per-stad opslag.
- **Universele MIT/CC0 asset-bibliotheek (`bouw/glb.js`, `bouw/bibliotheek.js`)**: pure-JS GLB 2.0-lader zonder externe decoders, 14 CC0-gevels, 3 normals, 5 props, 3 auto's, roeiboot, 2 LUT's, `waternormals.jpg` en offline `detect-gpu` tabellen.
- **Volledige losse updates (`kern/updates.js`, `wereld/tegelwerk.js`, `kern/cache.js` v3)**: 1-klik **Nu bijwerken** voor zowel engine als stadspakketten (inclusief SHA-256 verificatie), offline IndexedDB `citypacks` in de tegel-worker en gelijkgetrokken versies (`desktop/package.json` `2.0.0`).
- **Dynamische spelmodus-pluginlader (`kern/modi.js`, `data/modi/nachtrun.json`)**: laad losse declaratieve JSON-modi (`checkpoint`, `verzamel`, `tijdrit`, `verken`) of JS-hook modi zonder de engine opnieuw te bouwen, opgeslagen in IndexedDB (`modepacks`) of Desktop `userData/modes/`.
- **Kleurgradatie, GPU-auto-tier & profiler (`beeld/lut.js`, `beeld/render.js`, `kern/prestatie.js`)**: offline `detect-gpu` v5 tiering, `.cube` 3D-LUT parser (`neutraal` / `warm` / `bleach`) en zero-allocation `PrestatieMeter` (`p95`/`p99`/`jank` in `F3`).
- **Stadskiezer & wijk-chips**: wissel op het startscherm of in Instellingen tussen steden (`?stad=<id>` of `?stadUrl=<pack.json>`), en spring via de kaart direct naar een wijk of landmark.

## Een stad (`game/steden/<id>/`)

Een stad is een map met:

| Bestand | Wat | Nodig |
|---|---|---|
| `stad.json` | gegevens: naam, versie, `engineMin`, bron (`nl`/`osm`), rijrichting, dichtheid, oorsprong, venster, speelplekken, wijken, gaten | ja |
| `data/` | kaartbestanden uit de pijplijn: tegels, water, wegennet, panden, winkels, dienstregeling | ja |
| `pack.json` | gegenereerd update-manifest met bestandsgroottes en SHA-256 hashes | voor losse updates |
| `pijplijn.json` | stadsspecifieke pijplijn-uitzonderingen (bruggen, sluizen, vrije doorgangen, haltes) | nee |
| `stad.js` | code: nagebouwde gebouwen, grappen, eigen opdrachten (`"code"` in stad.json) | nee |
| `dak.js` | een overdekte straat, met plafond en licht (`"hal"` in stad.json) | nee |

`game/steden/steden.json` bevat de index van gebundelde steden. `main.js` leest `?stad=<id>` (standaard `nieuwegein`) of `?stadUrl=<url>`.

## Universele stadspijplijn (`tools/maak_stad.py`)

```bash
python3 tools/maak_stad.py init utrecht --naam "Utrecht" --plek 52.0907,5.1214 --bron nl --grens
python3 tools/maak_stad.py build utrecht
python3 tools/maak_stad.py pack utrecht
python3 tools/maak_stad.py check utrecht
```

Modulaire bronadapters staan in `tools/bronnen/`:
- `gemeente.py` — PDOK Bestuurlijke Gebieden (WFS) gemeentegrenzen
- `bag_jaar.py` — bouwjaar- en gevelkleurpaletten
- `spitsen.py` — toren- en spitsdetectie
- `bomen.py` — gemeentelijke bomenkaarten (GeoJSON)
- `snelheid.py` — snelheidslimiet-normalisatie, WKD-snelheden & OSM-afslagverboden
- `osm.py` — wereldwijde Overpass OSM-adapter + `osm_wegvlakken` polygoonbuffers
- `borden_ndw.py` — NDW Verkeersborden API v5 client + RVV-mapping
- `omgeving.py` — AWS Terrarium hoogtetegel-URL's & RGB-decoder

## 5 platformen & losse stadsupdates (`tools/compileer.mjs`)

| Platform | Commando | Hoe stadsupdates werken |
|---|---|---|
| Browser | `node tools/compileer.mjs browser` | IndexedDB (`opencity-cache`, store `citypacks`) |
| macOS | `node tools/compileer.mjs mac` | Overlay `userData/cities/<id>/` boven gebundelde `game/steden/` |
| Windows | `node tools/compileer.mjs win` | Overlay `userData/cities/<id>/` boven gebundelde `game/steden/` |
| Android | `node tools/compileer.mjs android` | Capacitor-wrapper (`android/`) + IndexedDB `citypacks` |
| Nintendo Switch | `node tools/compileer.mjs switch` | SD-kaart `sdmc:/switch/opencity/cities/<id>/world.bin` boven `romfs:/cities/` |

Gebruik `node tools/compileer.mjs status` om de engine-versie, beschikbare steden en geïnstalleerde toolchains te controleren, `node tools/compileer.mjs doctor` voor een integriteitscontrole van versies, lagen, asset-manifest, steden en spelmodi, en `node tools/compileer.mjs pack <stad>` om zowel `pack.json` als Switch `world.bin` te genereren.

## Waar het vandaan komt

Wat we van andere projecten hebben geleerd staat in `docs/studie/`. Overgenomen en aangepaste MIT-code staat met licentie in `game/licenties.txt`.
