# Voor agents

Openworld Engine: een open-wereldspel in de browser in een echte stad. Three.js (WebGPU, anders WebGL 2), ES-modules, geen bouwstap, geen server nodig. Alles is in het Nederlands: code, commentaar, docs en meldingen.

## Kies je ingang

| Opdracht | Lees eerst | Daarna |
|---|---|---|
| **Een stad maken** | [docs/STAD-AGENT.md](docs/STAD-AGENT.md), met de ingevulde [docs/STAD-SPECIFICATIE.md](docs/STAD-SPECIFICATIE.md) | [docs/STAD-UITWERKEN.md](docs/STAD-UITWERKEN.md) (draaiboek), [docs/NIEUWE-STAD.md](docs/NIEUWE-STAD.md) (naslag), [docs/STADSPAKKET.md](docs/STADSPAKKET.md) (uitgeven) |
| **Een spel maken en uitgeven** | [docs/SPELLEN.md](docs/SPELLEN.md) | [docs/STADSPAKKET.md](docs/STADSPAKKET.md): een spel als eigen repository, zonder deze te wijzigen |
| **Een uitbreiding maken** (iets in elk spel en elke stad) | [docs/UITBREIDINGEN.md](docs/UITBREIDINGEN.md) | `voorbeelden/`, [docs/en/](docs/en/AGENTS.md) (Engels) |
| **Aan de engine werken** | [docs/ENGINE.md](docs/ENGINE.md), [docs/G.md](docs/G.md) | [CONTRIBUTING.md](CONTRIBUTING.md) |

Een stad of spel van iemand anders hoort in een eigen repository, niet hier. Begin die met `node tools/compileer.mjs nieuw-pakket <map>`; er komt een eigen `AGENTS.md` in te staan.

## Waar wat staat

```
game/engine/          de engine: kent geen spel en geen stad
game/spellen/<id>/    een spel; mag de engine gebruiken, kent geen stad bij naam
game/steden/<id>/     een stad: stad.json, data/ (gemaakt, niet met de hand), soms stad.js
game/spellen/ingang.js   wat code uit een pakket mag verwachten ('openworld')
tools/                pijplijn voor steden, toetsen, uitgeven, bouwen
tools/sjabloon/       waar een nieuw pakket uit begint
site/                 de uitlegpagina en de starters
docs/                 draaiboeken, naslag en schema's
desktop/ switch/      het spel als programma
```

## Regels

- **Lagen.** De engine voert nooit iets in uit `spellen/` of `steden/`; een spel nooit uit `steden/`. Iets nieuws nodig van een stad: een sleutel in `stad.json` of een haak. `tools/test/lagen.py` let erop.
- **Kleine bestanden** met één onderwerp, Nederlandse namen, bovenaan één regel die zegt wat het bestand doet.
- **Geen nieuwe afhankelijkheden** zonder overleg.
- **Teksten** voor spelers: gewoon en kort, begrijpelijk voor een kind.
- **Snelheid.** Bouw dingen één keer en zet ze aan en uit; maak niets nieuws per beeld.
- **De ingang blijft werken.** Wat in `game/spellen/ingang.js` staat verander je niet binnen een hoofdversie; pakketten van anderen hangen eraan.
- Wijzig alleen wat bij je opdracht hoort. In deze map kan iemand anders tegelijk werken: draai niets terug wat je niet zelf schreef.

## Nooit

- publiceren, pushen, een release of een repository maken zonder dat de maker dat vraagt;
- beelden van Google gebruiken, ook niet om te kijken of te meten;
- logo's, foto's, modellen of geluid van anderen overnemen zonder vrije licentie en een regel in `game/licenties.txt`;
- feiten over een stad verzinnen: vraag het, of laat het weg;
- persoonlijke gegevens verzamelen of versturen, of paden en namen van je eigen computer in bestanden zetten;
- mensen aan laten rijden, bloed tonen, of wapens buiten de spellen achter het kinderslot;
- zeggen dat iets werkt terwijl je het niet gezien hebt.

## Zo test je

```
node tools/serve.mjs                          # http://localhost:8080/?stad=<id>
python3 tools/test/imports.py                 # klopt alle invoer
python3 tools/test/lagen.py                   # blijven de lagen gescheiden
bash tools/test/namen.sh                      # vergeten invoer en tikfouten (vraagt tsc)
node --test 'tools/test/los/*.test.mjs'       # rekenwerk en regels, zonder browser
node tools/compileer.mjs doctor               # staat alles klaar
node tools/test/rook.mjs [stad]               # start elk spel echt in een browser
npx prettier --write <jouw bestanden>
```

Kijk bij alles wat zichtbaar is zelf naar een beeld. `node tools/nakijken.mjs <stad>` maakt ze voor een stad.

## Verslag

Kort: welke bestanden je wijzigde, wat je in het spel gezien hebt, wat alleen door een toets gedekt is, wat niet klopt en blijft staan, en wat je van de maker nodig hebt.
