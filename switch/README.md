# Openworld voor Switch (homebrew, experimenteel)

Dezelfde steden als op de computer en de telefoon. Er zijn drie delen:

- **Het startscherm** (`source/`, in C met libnx en OpenGL ES 3.0). Je kiest er een stad en extra's; het haalt alles op, houdt het bij en opent het spel.
- **Het eigen programma** (ook in `source/`). Het tekent een stad die vooraf op een computer is opgenomen, met dezelfde huizen, bomen, auto's en mensen. Er zit geen browser of JavaScript tussen, dus het is veel lichter. Je kunt er vrij rijden en lopen, een race rijden, een bus-, tram- of treinrit doen, karten en dienst draaien op de ambulance of bij de politie; de andere spellen komen er één voor één bij.
- **Het hele spel** uit `game/`, in [Brewser](https://github.com/natureglass/Brewser), een programma dat webapps op de Switch draait. Daarmee spelen steden die nog niet zijn opgenomen, en wie op het tabblad Toestel bij "Spelen met" voor Brewser kiest.

Laden en lopen in het eigen programma zijn bevestigd op een echte Switch. De rest is nagespeeld op een computer; laat het weten als er iets vastloopt.

## Op het toestel zetten

- **Alles in één**: pak `openworld-switch-compleet.zip` uit en zet de map `switch` op de SD-kaart. Nieuwegein, Nederland, het spel en Brewser zitten erin.
- **Klein**: kopieer `openworld.nro` naar `sdmc:/switch/openworld/openworld.nro`. De rest haalt het startscherm op (de eerste keer ongeveer 250 MB).

Open het Homebrew Menu met `R` ingedrukt op een gewoon spel. Dan krijgt het programma al het geheugen. Vanuit het album is er te weinig; het startscherm zegt dat en opent het spel dan niet.

**Als tegel op het beginscherm.** Kies op het tabblad Toestel "Als game op je beginscherm". Het startscherm haalt dan [Sphaira](https://github.com/NaGaa95/sphaira) op, een los programma dat zo'n tegel kan maken, en zegt wat je daar moet doen: ga op Openworld staan, druk op `X` en kies "Install Forwarder". Een tegel krijgt al het geheugen, dus `R` is dan niet meer nodig.

## Knoppen van het startscherm

| Wat | Knop |
|---|---|
| Keuze verplaatsen | stick of pijlen (vasthouden herhaalt) |
| Kiezen / terug | `A` / `B` |
| Ander tabblad | `L` en `R` (losse Joy-Con: `SL` en `SR`) |
| Meteen beginnen | `+` |
| Bijwerken / verwijderen | `X` / `Y`, of pijl links voor "Meer" |

Aanraken kan ook. De knoppen in het spel zijn die van een gewone controller; het spel laat ze zelf zien.

De tabbladen: **Stad** (kiezen en ophalen), **Start**, **Extra's** (spellen en uitbreidingen aan of uit; een land komt vanzelf mee met een stad) en **Toestel** (zoeken, bijwerken, de tegel, een eigen bron).

## Rijden en lopen

| Wat | In de auto | Te voet |
|---|---|---|
| Sturen / lopen | linker stick | linker stick |
| Rondkijken | rechter stick | rechter stick |
| Gas, rem en achteruit | `ZR`, `ZL` | |
| Handrem / rennen | `B` | `B` |
| Springen | | `A` |
| Uit- en instappen, ook in de auto van een ander | `Y` | `Y` |
| Achteruitkijken | `L` | |
| Over de motorkap / door eigen ogen | rechter stick indrukken | rechter stick indrukken |
| Kaart en straten | `-` | `-` |
| Menu: spellen, terug op de weg, andere auto, stoppen | `+` | `+` |

**De kaart.** Schuif met de stick, `ZL` en `ZR` zoomen. `A` brengt je meteen naar het kruisje, `Y` zet er een route heen. `X` opent de lijst met straten en plekken: `L` en `R` bladeren per pagina, links en rechts per letter, en nog een keer `X` opent het toetsenbord om te zoeken.

**De spellen** staan in het menu. In de bus open en sluit je de deuren met `A`; bij de ambulance en de politie zet `X` de sirene aan en uit; in de race zet `X` je terug op de baan.

- **Tram**: je zit in de cabine; de rechter stick indrukken laat de tram van buiten zien. `ZR` is rijden, `ZL` remmen, `B` de noodrem en `A` de deuren. Stop zo dat de voorkant aan het eind van het perron staat. Ook als je iets anders doet rijden de trams gewoon hun lijn, en wacht het verkeer bij de overwegen.
- **Trein** (alleen waar het spoor door de stad loopt, zoals Utrecht en Ede): dezelfde knoppen als de tram. Een trein heeft een lange remweg, dus begin op tijd, en stop zo dat de hele trein langs het perron staat. Ook hier rijdt de dienst gewoon door als je iets anders doet; bij een overweg gaan dan de bomen dicht.
- **Karten**: `ZR` gas en `ZL` remmen. Houd `B` vast terwijl je stuurt om te driften; laat je los, dan krijg je een zet. Uit de blauwe kisten komt een turbo voor `A`. `X` zet je terug op de baan.

Wordt het beeld te zwaar, dan tekent het programma vanzelf iets minder scherp en laat het klein spul ver weg eerder weg. In het menu staat onderin hoe snel het gaat. Loopt het vast, stuur dan `sdmc:/switch/opencity/verslag.txt` mee: daarin staat waar het bleef en hoe snel het was.

## Bijwerken

Het bestand dat je installeert blijft altijd staan. Het is ook de **starter**: staat er een nieuwere versie op de SD-kaart, dan opent het die meteen.

Bij het openen leest het startscherm `overzicht.json` bij de release `switch-latest`, het [aanbod](../docs/AANBOD.md) en van elk pakket `switch/lijst.json` met de versie. Is iets nieuwer, dan komt het binnen voordat het spel opent; het startscherm zelf gaat in bij de volgende start. "Vanzelf bijwerken" kun je uitzetten. Zonder internet speel je met wat er staat.

Alles gaat over https en er wordt niets verstuurd. Een bestand komt pas op zijn plek als de grootte en het controlegetal (sha256) kloppen. Van het spel en de pakketten komt alleen binnen wat anders is; breekt het af, dan gaat het de volgende keer verder waar het was. Start een nieuwe versie van het startscherm twee keer niet goed, dan komt de vorige terug.

```text
sdmc:/switch/openworld/openworld.nro                  wat je installeert
sdmc:/switch/opencity/programma/                      nieuwere versies van het startscherm
sdmc:/switch/opencity/keuze.json, extras/, bron.txt   je keuzes
sdmc:/switch/opencity/eigen/<id>/                     een stad voor het eigen programma
sdmc:/switch/opencity/verslag.txt                     wat het eigen programma de laatste keer deed
sdmc:/switch/brewser.nro                              Brewser, ongewijzigd; staat er al een, dan blijft die staan
sdmc:/switch/brewser/apps/com.jwh.openworld/          het spel, met web-lijst.json
    steden/<id>/                                      een stad, land, uitbreiding of spel, met pack.json
    start.json                                        wat er moet openen; gemaakt bij Start
    wens.json                                         wat het spel hierna wil openen
sdmc:/switch/sphaira/sphaira.nro                      alleen als je een tegel maakt
```

### Uitbrengen

1. Verhoog `switch/VERSIE`, ook na een verandering in `game/`: die bereikt de Switch pas met een hogere versie.
2. Kijk alles na: `python3 switch/test/proef.py` en `python3 switch/tools/overzicht.py --controle`.
3. Push naar `main`. De actie "Switch homebrew" bouwt, maakt `overzicht.json` en zet alles bij de release `switch-latest`.

Een pakket brengt zijn maker uit in zijn eigen repository. `node tools/compileer.mjs uitgeven <map>` zet `switch/lijst.json` er vanzelf bij.

### Een stad opnemen

Zo speelt een stad zonder Brewser. Het werkt met elke stad uit `game/steden/` en vraagt geen extra werk aan de stad zelf; het duurt wel even en heeft een computer met Chrome nodig.

```bash
node tools/switch/opname/opnemen.mjs <stad> --uit <opname>               # rijdt door de stad en bewaart wat er getekend wordt
node tools/switch/opname/opnemen.mjs <stad> --uit <los> --los ja         # lucht, voertuigen en mensen
node tools/switch/opname/opnemen.mjs <stad> --uit <opname> --rij ja      # trams, treinen, sporen, karts en kartbanen, bij de opname van de stad
node tools/switch/opname/pakken.mjs <opname> --uit <ingepakt> --naam <Naam> --stad <stad> --los <los>
node tools/switch/opname/bergen.mjs <ingepakt> --uit <bundel> --stad <stad> --pakket <pakketmap>
```

Zet daarna alles uit `<bundel>` als bijlagen bij een release `switch-<versie>` in de repository van de stad, en push `switch/lijst.json` van het pakket. Daarin staat dan `"eigen": { "versie": "1.3.2", "grootte": 281000000 }`. De versie is die van de stad op het moment van opnemen.

Verandert er later iets, geef `bergen.mjs` dan met `--vorige` de map van de vorige bundel mee. Wat gelijk bleef houdt zijn plek, en wie de stad al heeft haalt alleen het nieuwe op. Gebruik bij `pakken.mjs` dan wel dezelfde opties als de vorige keer, ook `--dag <opname>` als je het licht van een andere opname nam; anders lijkt alles nieuw.

Bij het inpakken komen de rijstroken midden op de verharding te liggen. Hoeveel dat scheelt meet je met `node tools/switch/opname/rijbaan.mjs <ingepakt> <opname>/net.json`.

### Een eigen bron

Zet in `sdmc:/switch/opencity/bron.txt` één regel met het https-adres van een map met een eigen `overzicht.json` en `aanbod.json`, of typ het op het tabblad Toestel. Van een bron komen ook nieuwe versies van het programma, dus kies er alleen een die je vertrouwt.

```json
{
  "formaat": 1,
  "programma": { "versie": "2.7.0", "grootte": 6507423, "sha256": "33e6a2d7…", "pad": "openworld.nro" },
  "web": { "versie": "2.7.0", "grootte": 150872, "sha256": "33e6a2d7…", "pad": "web-lijst.json" },
  "brewser": { "versie": "0.1.1.31", "grootte": 43216, "sha256": "33e6a2d7…", "pad": "brewser.nro" }
}
```

Alleen `formaat` moet; wat er niet in staat, wordt niet bijgewerkt. Een `pad` begint bij de map van het overzicht en kan daar niet buiten.

## Bouwen

Nodig: devkitPro met `switch-dev` en `switch-portlibs`. In het docker-image zit alles:

```bash
docker run --rm -v "$PWD:/werk" -w /werk devkitpro/devkita64:latest make -C switch -j4
```

| Bestand in `source/` | Wat erin staat |
|---|---|
| `main.c`, `invoer.c` | alles wat het toestel zelf vraagt: scherm, knoppen, toetsenbord, een ander programma openen |
| `app.c`, `keuze.c` | één beeld van het startscherm, en je laatste keuzes |
| `menu.c`, `menuteken.c` | wat je kunt kiezen, en hoe dat eruitziet |
| `tekenen.c`, `letters.c` | vlakken, letters en de foto |
| `stadspel.c`, `speler.c` | het eigen programma: laden, menu, en jij in de auto of te voet |
| `verkeer.c`, `wegen.c`, `leven.c` | auto's, fietsers en mensen: waar ze gaan, en hoe ze eruitzien |
| `schilder.c`, `stukken.c`, `vorm.c`, `platen.c` | de stad tekenen met de opgenomen shaders, modellen en platen |
| `vakken.c`, `grond.c`, `pak.c`, `draad.c` | de stad rond de speler laden op een eigen kern, en waar de grond en de muren zijn |
| `trams.c`, `rijtuig.c`, `treinen.c`, `treinstel.c`, `serie.c` | trams en treinen: waar ze rijden, en hoe ze eruitzien |
| `taak.c`, `taak_*.c` | de spellen, elk in een eigen bestand |
| `geluid.c` | motor, banden, rails, bel, voetstappen en vogels, zelf uitgerekend |
| `starter.c`, `bijwerken.c`, `overzicht.c` | welke versie er start, en wat er nieuw is |
| `aanbod.c`, `steden.c`, `extras.c` | wat er te kiezen is |
| `web.c` | het spel en de pakketten: wat er staat, wat er nog moet komen, en wat er opent |
| `tegel.c`, `uitpak.c` | Sphaira ophalen en uitpakken |
| `net.c`, `bestand.c`, `json.c`, `sha256.c` | ophalen, veilig wegschrijven, lezen en het controlegetal |

Alleen de bovenste rij, `draad.c` en `geluid.c` gebruiken libnx. De rest draait ook op een gewone computer, en dat doen de proeven:

```bash
python3 switch/test/proef.py                  # ophalen, bijwerken, stroomuitval, kapotte bestanden, alle schermen
python3 switch/test/proef.py --beelden <map>  # bewaart ook beelden van de schermen
```

De foto op het startscherm maakt `python3 switch/tools/foto.py`.

## Het spel in Brewser

`tools/switch/webversie.mjs` maakt van `game/` een map die Brewser kan draaien. Brewser heeft een eigen motor voor HTML en css, die niet alles kent. Daarom vertaalt `tools/switch/css.js` de opmaak, vult `tools/switch/pagina.js` aan wat er in de pagina ontbreekt en staan er letters bij die Brewser kan lezen.

- **Openen.** Het startscherm opent Brewser met `--fwd=1 --app=com.jwh.openworld`; je ziet dan geen menu van Brewser.
- **Terug.** Menu, Instellingen, "Naar het startscherm". Wil het spel een andere stad openen, dan schrijft het `wens.json`; het startscherm opent die dan meteen.
- **Beeld.** De stand is `zuinig`, zonder neerslag (`?droog`) en met `?plat`: dan vertaalt `game/engine/beeld/platgl.js` wat de videodriver van de Switch niet aankan.
- **Fouten** staan in `sdmc:/switch/nxjs-debug.log`. Start het spel niet, dan staat de reden ook in een rode balk op het scherm.
- **Waar het laden stopte.** Bij elk onderdeel schrijft `tools/switch/standboek.js` in `stap.txt` waar het is en hoeveel geheugen er in gebruik is, en ruimt het op. Stopt het spel halverwege, dan leest het startscherm dat de volgende keer voor.
- **Groepen.** Brewser tekent elk ding uit een groep (bomen, ramen, auto's) apart, omdat één emulator het anders fout doet. `tools/switch/groepen.js` tekent een proefje; klopt dat, dan gaan groepen in één keer. Dat scheelt het meeste rekenwerk per beeld.
- **Geen taaltabellen.** De V8 in Brewser kent geen `\p{L}` in zoekpatronen en maar een deel van `Intl`. `tools/switch/tekens.js` schrijft die patronen uit bij het inpakken (en bij code uit een pakket), `tools/switch/taal.js` vult `Intl`, `normalize` en `localeCompare` aan.

```bash
node tools/switch/webversie.mjs --uit <nieuwe map> --met nieuwegein,land-nl   # klaar voor de SD-kaart
node tools/switch/webversie.mjs --uit <nieuwe map> --lijst                    # wat er bij de release komt
python3 switch/tools/sdkaart.py --web <map> --nro switch/openworld.nro --brewser <brewser.nro> --uit <zip>
```

## Van anderen

- **[Brewser](https://github.com/natureglass/Brewser)** van natureglass, [Mozilla Public License 2.0](brewser/LICENSE). Gaat ongewijzigd mee; versie en controlegetal staan in [`brewser/versie.json`](brewser/versie.json), de broncode bij [v0.1.1.31](https://github.com/natureglass/Brewser/tree/v0.1.1.31).
- **[Sphaira](https://github.com/NaGaa95/sphaira)**, GPL-3.0. Zit niet in de download; het startscherm haalt het op bij de makers als je erom vraagt. Versie en controlegetal staan in [`sphaira/versie.json`](sphaira/versie.json).
- [libnx](https://github.com/switchbrew/libnx) (ISC), [curl](https://curl.se) (curl-licentie), [zlib](https://zlib.net) (zlib) en [Mesa](https://mesa3d.org) (MIT), zoals devkitPro ze levert.

Er zit geen code van Brewser of Sphaira in dit project. Dit project hoort niet bij hun makers en niet bij Nintendo.
