# Openworld Engine voor Switch (homebrew)

Eén startscherm (in C, met libnx en OpenGL ES 2.0) met twee soorten spel erachter:

- **Het echte spel** (experimenteel): de webversie uit `game/`, met dezelfde steden, landen en uitbreidingen als op de computer en de telefoon. Het draait in [Brewser](https://github.com/natureglass/Brewser). Zie [Het echte spel](#het-echte-spel).
- **Lichte spellen**: eigen beelden, eigen spelregels en een eigen, klein stadsformaat (`NGW1`), voor 1 tot 4 spelers.

- **Startscherm**: kies een stad, een spel, het aantal spelers en een baan.
- **Geen steden in het programma**: je kiest er een uit de goedgekeurde lijst en hij wordt opgehaald naar de SD-kaart. De modellen en geluiden maakt het programma zelf.
- **Eén keer installeren**: het programma haalt daarna zelf updates op, van zichzelf, van de spellen en banen en van je steden.
- **1 tot 4 spelers** op één scherm, ook elk met een losse Joy-Con zijwaarts.
- **Spellen**: Kart GP, Tijdrit, Vrij rondrijden en Politiejacht. De banen lopen over de echte straten.

## Op het toestel zetten

**Alles in één**: pak `openworld-switch-compleet.zip` uit en zet de map `switch` op de SD-kaart. Nieuwegein, Nederland, het echte spel en Brewser zitten erin.

**Klein, als `.nro`** (geen `prod.keys` nodig): kopieer `nieuwegein.nro` naar `sdmc:/switch/nieuwegein/nieuwegein.nro` en start hem via het Homebrew Menu. Houd bij het openen van een spel `R` ingedrukt, dan krijgt het programma al het geheugen. Open je het via het album, dan is er minder geheugen; het programma zegt dat.

**Als tegel op het thuisscherm** (`.nsp`): pak `nieuwegein-switch-nsp-kit.zip` uit, zorg dat `hacbrewpack` in je `PATH` staat en draai `./build_nsp.sh /pad/naar/prod.keys` (Windows: `build_nsp.bat`). Een `.nsp` wordt versleuteld met de sleutels van je eigen toestel; die leveren wij niet mee. Een tegel haalt wel steden, spellen en banen op, maar vervangt het programma zelf niet: dat laat het systeem niet toe.

## Knoppen

Onderin het scherm staat steeds wat elke knop doet.

| Startscherm | Knop |
|---|---|
| Keuze verplaatsen | stick of pijlen (vasthouden herhaalt) |
| Kiezen / terug | `A` / `B` |
| Ander tabblad | `L` en `R` |
| Meteen beginnen | `+` |
| Stad bijwerken / verwijderen | `X` / `Y`, of pijl links voor "Meer" |
| Controllers koppelen (tabblad Spelers) | `X` |

| Tijdens het spelen | Knop |
|---|---|
| Sturen | stick of pijlen |
| Gas / rem | `A` of `ZR` / `B` of `ZL` |
| Driften | `R` of `SR` |
| Spullen gebruiken | `X`, `Y`, `L` of `SL` |
| Rondkijken | rechterstick |
| Grote kaart | `-` |
| Pauze: verder, terug op de weg, opnieuw, ander spel, andere stad, afsluiten | `+` |
| Meetscherm | beide sticks indrukken, of `L`, `R` en `-` samen |

De knoppen `ZL` en `ZR` op een Joy-Con of Pro Controller zijn aan of uit; het gas loopt daarom in een kort moment op. Een GameCube-controller voelt wel hoe ver je drukt. Raakt een controller los of gaat het toestel slapen, dan staat het spel op pauze.

Een losse Joy-Con houd je zijwaarts. De vier ronde knoppen heten dan naar hun plek (rechts is `A`, onder is `B`), en `SL` en `SR` wisselen van tabblad. In handheld kun je de knoppen en rijen ook aanraken.

## Steden

Het programma bevat spel, modellen en geluid, geen steden. Het tabblad Stad toont de steden uit [`aanbod.json`](../docs/AANBOD.md), met hun grootte. Kiezen haalt de stad op, met voortgang (`B` breekt af). Daarna staat ze op de SD-kaart, speelt ze ook zonder internet en wordt ze bijgewerkt als het pakket een nieuwere versie heeft. Verwijderen kan met `Y`.

Per stad leest het programma `switch/lijst.json` en `switch/world.bin` uit de repository van het pakket. `node tools/compileer.mjs uitgeven <stad> <map>` zet die erin (vraagt Python met `numpy` en `Pillow`); commit en push de map daarna zelf.

```json
{ "formaat": 1, "id": "ijsselstein", "versie": "1.3.0", "grootte": 246840, "sha256": "ffc4c423…" }
```

Regels: alleen `eigenaar/naam` (met `@label`) of een https-adres op `raw.githubusercontent.com` of `github.io`; geen doorverwijzingen; `lijst.json` hooguit 4 kB en `aanbod.json` 64 kB; het bestand heet altijd `world.bin`. Staat er geen `switch/` bij, dan toont het menu "Niet voor de Switch". Landen en uitbreidingen staan op het tabblad Extra's (zie hieronder); spellen slaat de Switch over.

### Landen en uitbreidingen

De webversie draait de code van een pakket. Dit programma niet: het leest alleen `switch/lijst.json` van het pakket, hooguit 1 kB. Zonder dat bestand staat er "Niet voor de Switch". Op de SD-kaart komt het in `extras/<id>.json`.

```json
{ "formaat": 1, "id": "land-jp", "versie": "1.0.1", "doet": { "rijdt": "links", "kenteken": [241, 241, 238], "politie": [244, 245, 246], "streep": [18, 19, 22] } }
{ "formaat": 1, "id": "kabouters", "versie": "1.0.1", "doet": { "muts": [196, 30, 24] } }
```

| Soort | In `doet` | Wat je ziet |
|---|---|---|
| land | `rijdt`: `links` of `rechts` | aan welke kant de anderen rijden als er verkeer tegemoet komt |
| land | `kenteken`, `politie`, `streep`: `[r, g, b]` van 0 tot 255 | kleur van kentekens, politiewagens en hun streep |
| uitbreiding | `muts`: `[r, g, b]` | een kabouter met puntmuts achter het stuur |
| uitbreiding | `wagen`: `"sport"` | lage sportwagens in plaats van karts |

Een land komt vanzelf mee met een stad uit dat land. Voor een land uit `game/landen` maakt `uitgeven land-<code> <map>` het bestand uit `"switch"` in `land.json`; bij een uitbreiding zet je het er zelf bij, met dezelfde versie als `pack.json`.

Staat dezelfde stad ook in `overzicht.json` (de steden in deze map), dan telt de hoogste versie, en bij gelijke versie het pakket. Zonder `switch/` in het pakket blijft de stad uit `overzicht.json` op te halen. Wil je alleen nog pakketten, maak dan `steden` in `cities.json` leeg.

Kom je van een versie vóór 2.1, dan blijven de steden uit je geïnstalleerde `.nro` speelbaar zolang je dat bestand niet vervangt.

## Bijwerken

Het bestand dat je installeert blijft altijd staan. Het is ook de **starter**: staat er een nieuwere versie op de SD-kaart, dan opent het die meteen.

Bij het openen, en met "Nu zoeken" op het tabblad Toestel, leest het programma één klein bestand, `overzicht.json`. Is iets nieuwer, dan komt het binnen terwijl je kiest:

| Wat | Gaat in |
|---|---|
| spellen en banen (`spel.json`) | meteen |
| het aanbod met de lijstjes per stad | meteen |
| steden die je al hebt | meteen |
| het programma | bij de volgende start, of met "Nu opnieuw starten" |

Is het samen meer dan 10 MB, dan vraagt het programma eerst. Tijdens het rijden wordt er niets gehaald. Zonder internet speel je met wat er staat. "Vanzelf bijwerken" kun je uitzetten; dan zie je wel wat er is.

Alles gaat over https en er wordt niets verstuurd. Een bestand komt binnen onder een andere naam (`.deel`). Pas als de grootte, het controlegetal (sha256) en de inhoud kloppen, komt het op zijn plek. Valt de stroom uit, dan blijft de oude versie staan. Start een nieuwe versie van het programma twee keer niet goed, dan komt de vorige terug en wordt die nieuwe niet meer opgehaald.

```text
sdmc:/switch/opencity/programma/      spel.nro (in gebruik), vorige.nro (reserve), nieuw.nro (klaar voor de volgende start)
sdmc:/switch/opencity/spel/spel.json
sdmc:/switch/opencity/cities/<id>/world.bin
sdmc:/switch/opencity/extras/<id>.json     landen en uitbreidingen
sdmc:/switch/opencity/keuze.json      je laatste keuzes
```

Een `world.bin` zelf neerzetten mag ook; hij heet dan "eigen bestand". Wil je terug naar het geïnstalleerde programma, verwijder dan de map `programma`.

### Uitbrengen

1. Verhoog de versie van wat er veranderd is. Zonder hogere versie haalt geen toestel het op.
   - het programma (iets in `source/`): `switch/VERSIE`
   - spellen, banen of hoe de karts rijden: `versie` in `switch/romfs/spel.json`
   - een stad: haar versie in `game/`, daarna `export_map.py --stad <id>`, `lijst.py` en `spel.py`
2. Kijk alles na: `python3 switch/test/proef.py`, en `lijst.py`, `spel.py` en `overzicht.py` met `--controle`.
3. Push naar `main`. De actie "Switch homebrew" bouwt, maakt `overzicht.json` en zet alles bij de release `switch-latest`. Is er iets veranderd zonder hogere versie, dan stopt de actie en zegt ze wat.

Met de hand kan ook. Zet de `.nro` en het overzicht samen bij de release, en pas nadat de commit gepusht is, want de toestellen halen steden en spelgegevens uit precies die commit:

```bash
python3 switch/tools/overzicht.py switch/nieuwegein.nro --vast "$(git rev-parse HEAD)" --uit switch/overzicht.json
```

Heeft een stad of `spel.json` een nieuwer programma nodig, zet er dan `"vraagt": "2.1.0"` bij. Oudere programma's slaan hem over.

### Een eigen bron

Zet in `sdmc:/switch/opencity/bron.txt` één regel met het https-adres van een map met een eigen `overzicht.json` (of alleen een `cities.json`), eventueel met een eigen `aanbod.json`. Die komt in plaats van de gewone bron. Typen kan ook, op het tabblad Toestel. Van een bron komen ook nieuwe versies van het programma, dus kies er alleen een die je vertrouwt.

```json
{
  "formaat": 1,
  "programma": { "versie": "2.0.0", "grootte": 6507423, "sha256": "33e6a2d7…", "pad": "nieuwegein.nro" },
  "vast": "commit van 40 tekens; telt alleen bij de gewone bron",
  "spel": { "versie": "1.0.0", "grootte": 5052, "sha256": "33e6a2d7…", "pad": "romfs/spel.json" },
  "steden": [
    {
      "id": "ijsselstein",
      "naam": "IJsselstein",
      "regio": "Utrecht, NL",
      "versie": "1.2.0",
      "grootte": 246920,
      "sha256": "33e6a2d7…",
      "pad": "romfs/cities/ijsselstein/world.bin"
    }
  ]
}
```

`programma`, `vast` en `spel` mogen weg. `id` heeft alleen letters, cijfers, `-` en `_` (hooguit 31 tekens). `pad` begint bij de map van het overzicht en kan daar niet buiten. `sha256` heeft 64 tekens. Een regel die niet klopt slaat het programma over. Er passen 64 steden in de lijst.

### Een stad in de lijst zetten

```bash
python3 switch/tools/export_map.py --stad <id>   # maakt romfs/cities/<id>/world.bin en stad.json
python3 switch/tools/lijst.py                    # maakt cities.json opnieuw
```

Deze steden staan bij de release en niet in het programma (behalve met `EIGEN=1`). Doe dit ook als een stad een nieuwe versie krijgt. Proefsteden komen niet in de lijst. `lijst.py --controle` kijkt of de lijst nog bij de bestanden past.

Het formaat: een kop van 24 bytes (`NGW1`, versie 1, en de aantallen wegen, gebouwen, watervlakken en bomen) en daarna de onderdelen, met 32, 32, 16 en 8 bytes per stuk. `export_map.py` maakt van de straten één aaneengesloten net en neemt hooguit 7800 wegen, 3900 gebouwen, 1500 watervlakken en 1900 bomen. `kaal` gebruikt de kaart van Nieuwegein en is daarom precies hetzelfde bestand.

## Bouwen

Nodig: devkitPro met `switch-dev` en `switch-portlibs` (daarin zitten `switch-mesa`, `switch-libdrm_nouveau` en `switch-curl`). In het docker-image zit alles:

```bash
docker run --rm -v "$PWD:/werk" -w /werk devkitpro/devkita64:latest make -C switch -j4
```

| Bestand in `source/` | Wat erin staat |
|---|---|
| `main.c`, `invoer.c`, `geluid.c` | alles wat het toestel zelf vraagt: scherm, knoppen, trillen, geluid |
| `app.c`, `menu.c`, `keuze.c` | wisselen tussen startscherm, spel en pauze; de schermen; je laatste keuzes |
| `starter.c`, `bijwerken.c`, `overzicht.c` | welke versie er start, en wat er nieuw is |
| `aanbod.c` | het aanbod en de lijstjes per stad nakijken |
| `web.c` | het echte spel: ophalen, bijhouden en openen |
| `net.c`, `bestand.c`, `json.c`, `sha256.c` | ophalen, veilig wegschrijven, lezen en het controlegetal |
| `spel.c`, `spelgegevens.c`, `verkeersnet.c` | spelregels, spellen en banen, het net van straten met de routes |
| `tekenen.c`, `hud.c`, `letters.c`, `kwaliteit.c` | de wereld, wat je tijdens het rijden ziet, de letters, meten en bijstellen |
| `wereld.c`, `steden.c`, `stadkaart.c` | het stadsformaat, welke steden er zijn, het kaartje in het menu |

Alleen de bovenste rij gebruikt libnx. De rest draait ook op een gewone computer, en dat doen de proeven:

```bash
python3 switch/test/proef.py                  # aanbod, bijwerken, kapotte bestanden, alle schermen, alle banen
python3 switch/test/proef.py --beelden <map>  # bewaart ook beelden van de schermen
python3 switch/test/proef.py --meten          # wat een beeld kost op deze computer
```

## Snelheid

Doel: 60 beelden per seconde, en nooit minder dan 40 (25 ms per beeld).

- Een stad staat in één keer op de videokaart. Per beeld gaan er alleen karts en spullen heen, in hooguit ongeveer honderd tekenopdrachten met vier spelers.
- De wereld rekent met een vaste stap van 1/60 seconde en vraagt tijdens het rijden geen geheugen aan.
- Duurt een beeld langer dan ongeveer 19 ms, dan gaat `kwaliteit.c` een trap omlaag: eerst minder ver zicht, dan minder scherp. Is er weer ruimte, dan gaat hij langzaam terug.
- Het **meetscherm** laat per onderdeel zien wat het kost. De **meetrit** (tabblad Toestel) rijdt anderhalve minuut vanzelf, met één en met vier spelers, en zet de uitslag in `sdmc:/switch/opencity/meting.txt`.

Gebruikte bibliotheken: [libnx](https://github.com/switchbrew/libnx) (ISC), [curl](https://curl.se) (curl-licentie), [zlib](https://zlib.net) (zlib) en [Mesa](https://mesa3d.org) (MIT), zoals devkitPro ze levert.

## Het echte spel

Op het tabblad Spel staat bovenaan "Het echte spel". Stad en extra's kies je zoals bij de lichte spellen; welk spel je doet kies je in het spel zelf. De eerste keer haalt het startscherm op wat er nog niet is (samen ongeveer 250 MB), daarna alleen wat er anders is. Start het Homebrew Menu met `R` ingedrukt op een gewoon spel: dan is er genoeg geheugen. Een tegel (`.nsp`) kan geen ander programma openen en heeft dit spel dus niet.

**Getest in een browser waarin de ontbrekende onderdelen uitstaan, nog niet op een echte Switch.**

```text
sdmc:/switch/brewser.nro                              Brewser, ongewijzigd; staat er al een, dan blijft die staan
sdmc:/switch/brewser/apps/com.jwh.openworld/          het spel, met web-lijst.json
    steden/<id>/                                      een stad, land of uitbreiding, met pack.json
    start.json                                        wat er moet openen; gemaakt bij Start
    wens.json                                         wat het spel hierna wil openen
```

- **Ophalen.** `overzicht.json` noemt `web-lijst.json`, met van elk bestand de grootte en het controlegetal. Gewone bestanden komen uit de repository, uit precies die commit; wat voor de Switch gemaakt is (`los`) staat bij de release. Pakketten komen uit hun eigen repository, met hun `pack.json`. Alles komt eerst in `nieuw~` en gaat pas op zijn plek als het compleet is. Breekt het af, dan gaat het de volgende keer verder waar het was.
- **Openen.** Het startscherm opent Brewser met `--fwd=1 --app=com.jwh.openworld`; je ziet dan geen menu van Brewser.
- **Terug.** Instellingen, "Naar het startscherm". Moet het spel opnieuw starten, bijvoorbeeld voor een andere stad, dan schrijft het `wens.json` en opent het startscherm, dat het spel meteen weer opent. Lukt dat niet, dan verschijnt een vol scherm waarop je één keer tikt.
- **Beeld.** De stand is `zuinig`, zonder neerslag (`?droog`) en met `?plat`: dan vertaalt `game/engine/beeld/platgl.js` de uniform-blokken, omdat de videodriver van de Switch daar moeite mee heeft.
- **Fouten** komen als rode balk in beeld en in `sdmc:/switch/nxjs-debug.log`.

```bash
node tools/switch/webversie.mjs --uit <nieuwe map> --met nieuwegein,land-nl   # klaar voor de SD-kaart
node tools/switch/webversie.mjs --uit <nieuwe map> --lijst                    # wat er bij de release komt
python3 switch/tools/sdkaart.py --web <map> --nro switch/nieuwegein.nro --brewser <brewser.nro> --uit <zip>
```

Een verandering in `game/` bereikt de Switch als `switch/VERSIE` omhooggaat en de actie "Switch homebrew" gedraaid heeft.

### Brewser

Brewser is gemaakt door [natureglass](https://github.com/natureglass/Brewser) en valt onder de [Mozilla Public License 2.0](brewser/LICENSE). Wij leveren het ongewijzigd mee; de versie en het controlegetal staan in [`brewser/versie.json`](brewser/versie.json), de broncode staat bij [v0.1.1.31](https://github.com/natureglass/Brewser/tree/v0.1.1.31). Er zit geen code van Brewser in dit project, en dit project hoort niet bij de makers ervan.
