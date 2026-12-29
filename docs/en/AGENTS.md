# For agents

Openworld Engine: an open-world game in the browser, set in a real city. Three.js (WebGPU, else WebGL 2), ES modules, no build step, no server required. Code, comments, documentation and messages are in Dutch. The main agent instructions are in [`/AGENTS.md`](../../AGENTS.md); this is a short English guide.

| Task | Read |
|---|---|
| Make an extension | [EXTENSIONS.md](EXTENSIONS.md) |
| Publish a city, game or extension | [PACKAGES.md](PACKAGES.md) |
| Approve packages | [CATALOGUE.md](CATALOGUE.md) |
| Make a game | [../SPELLEN.md](../SPELLEN.md) (Dutch) |
| Make a city | [../STAD-AGENT.md](../STAD-AGENT.md) (Dutch) |
| Work on the engine | [../ENGINE.md](../ENGINE.md) (Dutch) |

Folders: `game/engine/` (knows no game and no city), `game/spellen/<id>/` (games), `game/steden/<id>/` (cities), `game/spellen/ingang.js` (the stable entry point `openworld`), `voorbeelden/` (example packages), `tools/`, `docs/`.

Words you will meet: `stad` city, `spel` game, `uitbreiding` extension, `pakket` package, `aanbod` catalogue, `haak` hook, `ingang` entry point, `scherm` screen, `taal` language, `toets` test.

Rules: the engine never imports from `spellen/` or `steden/`; small files with Dutch names; no new dependencies without asking; build things once, nothing new per frame; player texts plain and short. Never publish, push or release without the maker asking; no Google imagery; nothing from others without a free licence; no weapons outside the games behind the child lock; never say something works that you have not seen.

Test: `node tools/serve.mjs`, `python3 tools/test/imports.py`, `python3 tools/test/lagen.py`, `bash tools/test/namen.sh`, `node --test 'tools/test/los/*.test.mjs'`, `node tools/taal/controleer.mjs`, `node tools/test/rook.mjs`.
