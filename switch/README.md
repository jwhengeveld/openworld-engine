# Openworld Engine voor Switch (homebrew)

Een eigen, eenvoudiger versie van het spel in C, met libnx en OpenGL ES 2.0. De webversie (Three.js en WebGPU) draait niet op het toestel; deze versie heeft daarom eigen beelden, eigen spelregels en een eigen, klein stadsformaat (`NGW1`).

- **Startscherm**: kies een stad, een spel, het aantal spelers en een baan.
- **Steden ophalen**: het startscherm haalt steden en nieuwere versies op naar de SD-kaart.
- **1 tot 4 spelers** op één scherm, ook elk met een losse Joy-Con zijwaarts.
- **Spellen**: Kart GP (vijf banen), Vrij rondrijden en Politiejacht.

## Op het toestel zetten

**Als `.nro`** (geen `prod.keys` nodig): kopieer `nieuwegein.nro` naar `sdmc:/switch/nieuwegein/nieuwegein.nro` en start hem via het Homebrew Menu. Houd bij het openen van een spel `R` ingedrukt, dan krijgt het programma al het geheugen.

**Als tegel op het thuisscherm** (`.nsp`): pak `nieuwegein-switch-nsp-kit.zip` uit, zorg dat `hacbrewpack` in je `PATH` staat en draai `./build_nsp.sh /pad/naar/prod.keys` (Windows: `build_nsp.bat`). Een `.nsp` wordt versleuteld met de sleutels van je eigen toestel; die leveren wij niet mee.

## Knoppen

Onderin het scherm staat steeds wat elke knop doet.

| Startscherm | Knop |
|---|---|
| Keuze verplaatsen | stick of pijlen |
| Kiezen / terug | `A` / `B` |
| Ander tabblad | `L` en `R`, of links en rechts |
| Meteen beginnen | `+` |
| Stad bijwerken / verwijderen | `X` / `Y` |
| Controllers koppelen (tabblad Spelers) | `X` |

| Tijdens het spelen | Knop |
|---|---|
| Sturen | stick of pijlen |
| Gas / rem | `A` of `ZR` / `B` of `ZL` |
| Driften | `R` of `SR` |
| Spullen gebruiken | `X`, `Y`, `L` of `SL` |
| Pauze: verder, opnieuw, ander spel, andere stad, afsluiten | `+` of `-` |

Een losse Joy-Con houd je zijwaarts. De vier ronde knoppen heten dan naar hun plek (rechts is `A`, onder is `B`), en `SL` en `SR` wisselen van tabblad. In handheld kun je de knoppen en rijen ook aanraken.

## Steden ophalen

Bij het openen haalt het programma één bestand op, [`cities.json`](cities.json), van de map `switch/` in deze repository. Kies je een stad die nog niet op het toestel staat, dan komt `world.bin` op

```text
sdmc:/switch/opencity/cities/<id>/world.bin
```

Er wordt alleen over https gehaald en er wordt niets verstuurd. Het bestand komt eerst binnen als `world.bin.deel`; pas als de grootte, het controlegetal (sha256) en de inhoud kloppen, vervangt het de oude. Met `B` breek je af. Zonder internet werkt alles met de steden die er al staan. Een stad op de SD-kaart gaat voor de versie in het programma, behalve als die in het programma een hogere versie heeft.

Een `world.bin` zelf op die plek zetten mag ook; hij heet dan "eigen bestand".

### Een eigen bron

Zet in `sdmc:/switch/opencity/bron.txt` één regel met het https-adres van een map met een eigen `cities.json`. Die komt in plaats van de gewone lijst.

```json
{
  "formaat": 1,
  "steden": [
    {
      "id": "ijsselstein",
      "naam": "IJsselstein",
      "regio": "Utrecht, NL",
      "versie": "1.2.0",
      "grootte": 153624,
      "sha256": "33e6a2d7…",
      "pad": "romfs/cities/ijsselstein/world.bin"
    }
  ]
}
```

`id` heeft alleen letters, cijfers, `-` en `_` (hooguit 31 tekens). `pad` begint bij de map van `cities.json`. `sha256` heeft 64 tekens. Een regel die niet klopt slaat het programma over. Er passen 64 steden in de lijst.

### Een stad in de lijst zetten

```bash
python3 switch/tools/export_map.py --stad <id>   # maakt romfs/cities/<id>/world.bin en stad.json
python3 switch/tools/lijst.py                    # maakt cities.json opnieuw
```

Doe dit ook als een stad een nieuwe versie krijgt. Proefsteden komen niet in de lijst. `lijst.py --controle` kijkt of de lijst nog bij de bestanden past.

Het formaat: een kop van 24 bytes (`NGW1`, versie 1, en de aantallen wegen, gebouwen, watervlakken en bomen) en daarna de onderdelen, met 32, 32, 16 en 8 bytes per stuk. `export_map.py` neemt hooguit 2800 wegen, 1600 gebouwen, 500 watervlakken en 600 bomen, dus grote steden zijn vaak ongeveer even groot. `kaal` gebruikt de kaart van Nieuwegein en is daarom precies hetzelfde bestand.

## Bouwen

Nodig: devkitPro met `switch-dev` en `switch-portlibs` (daarin zitten `switch-mesa`, `switch-libdrm_nouveau` en `switch-curl`). In het docker-image zit alles:

```bash
docker run --rm -v "$PWD:/werk" -w /werk devkitpro/devkita64:latest make -C switch -j4
```

| Bestand in `source/` | Wat erin staat |
|---|---|
| `main.c`, `invoer.c`, `geluid.c` | alles wat het toestel zelf vraagt: scherm, knoppen, geluid |
| `app.c`, `menu.c` | wisselen tussen startscherm, spel en pauze; de schermen |
| `spel.c`, `banen.h` | spelregels en banen |
| `tekenen.c`, `letters.c` | de wereld, de platte vlakken en de letters |
| `wereld.c`, `steden.c` | het stadsformaat; welke steden er zijn en de bestanden op de SD-kaart |
| `net.c`, `json.c`, `sha256.c` | ophalen, de lijst lezen en het controlegetal |

Alleen de bovenste rij gebruikt libnx. De rest draait ook op een gewone computer, en dat doen de proeven:

```bash
python3 switch/test/proef.py                  # ophalen, kapotte bestanden, alle schermen
python3 switch/test/proef.py --beelden <map>  # bewaart ook beelden van de schermen
```

Gebruikte bibliotheken: [libnx](https://github.com/switchbrew/libnx) (ISC), [curl](https://curl.se) (curl-licentie), [zlib](https://zlib.net) (zlib) en [Mesa](https://mesa3d.org) (MIT), zoals devkitPro ze levert.
