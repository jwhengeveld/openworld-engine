# Nieuwegein 3D — Offline Nintendo Switch (`.nsp` Kit + `.nro`)

100% **offline** Nintendo Switch homebrew-versie met:
- **Echte Nieuwegein RomFS-wereld (`nieuwegein_world.bin`)**:
  - **2.800 echte straten** uit `net.bin` met **echte Street View-wegdek-kleuren** (`straatkleur.png`).
  - **1.600 echte gebouwen** uit de Nieuwegein `kaart`-grid (Cityplaza, Stadshuis, Batau, Vreeswijk, Galecop) met **echte Street View-gevelkleuren** (`gevelkleur.png`).
  - **500 echte watervlakken** (Merwedekanaal, Doorslag, Park Oudegein) en **600 echte bomen**.
- **Locked 60 FPS op Tegra X1 GPU**:
  - Spatial **`4×4` chunk VBO-grid (16 `GL_STATIC_DRAW` VBO's)** — elk scherm rendert alleen de dichtbijzijnde stadsblokken (`< 520 m`).
  - Dynamische batch-VBO voor **multi-part 3D-karts** (chassis, cabine, achterspoiler, 4 wielen, koplampen, remlichten, politiezwaailicht), `?`-itemblokken, boostpads, schilden, bananen, live **minimap** en **5×7 bitmap HUD**.
- **Ingebouwde offline synth-audio** (`libnx` `audout`, 48 kHz stereo PCM): motorgeluid op snelheid, turbo-boost, pickup-bel en botsing.
- **1–4 spelers lokale splitscreen** met Handheld, Pro Controller, dubbele Joy-Con of tot **4 losse zijwaartse Joy-Cons**.
- **Modi**: **Nieuwegein Kart GP** (5 banen, 6 power-ups, drift mini-turbo), **Vrij Rondrijden**, **Politie Jacht**.

---

## Optie 1 — Direct als `.nro` (zonder `prod.keys`)

1. Kopieer `nieuwegein.nro` (nu mét volledige ingebakken **RomFS**!) naar:
   ```text
   sdmc:/switch/nieuwegein/nieuwegein.nro
   ```
2. Start via **Homebrew Launcher (hbmenu)** (houd bij voorkeur `R` ingedrukt bij een bestaand spel voor **Title Takeover** met volledig geheugen).

## Optie 2 — Echt als game-tegel op je thuisscherm (`.nsp`)

Een `.nsp` moet versleuteld zijn met **jouw eigen `prod.keys`** (van je eigen Switch gedumpt met Lockpick_RCM). Die sleutels mogen wettelijk niet worden meegeleverd.

1. Download **`nieuwegein-switch-nsp-kit.zip`** van GitHub Release `switch-latest` en pak uit.
2. Zorg dat `hacbrewpack` in je `PATH` staat.
3. Draai:
   - **macOS / Linux**: `./build_nsp.sh /pad/naar/prod.keys`
   - **Windows**: `build_nsp.bat C:\pad\naar\prod.keys`
4. Installeer de aangemaakte `out_nsp/nieuwegein.nsp` via **DBI**, **Awoo** of **Goldleaf** — het spel verschijnt direct als losse game-tegel met icoon op je Switch-thuisscherm en werkt volledig offline!

## Losse stadspakketten (SD-kaart, zonder nieuwe `.nro`/`.nsp`)

De Switch-engine ondersteunt nu **meerdere steden** en losse stadsupdates:
1. Exporteer een stad naar het compacte `NGW1`-formaat:
   ```bash
   python3 switch/tools/export_map.py --stad <id>
   ```
   Dit schrijft `switch/romfs/cities/<id>/world.bin` (en voor `nieuwegein` ook het legacy `romfs:/nieuwegein_world.bin`).
2. Voor een losse stadsupdate op je SD-kaart kopieer je dat bestand naar:
   ```text
   sdmc:/switch/opencity/cities/<id>/world.bin
   ```
   Bestanden op de SD-kaart krijgen automatisch voorrang boven `romfs:/cities/<id>/world.bin`.
3. In het spel open je het `+`-menu en kies je bij **`STAD`** met Links/Rechts welke stad geladen wordt.

## Besturing

| Actie | Knop |
|---|---|
| Sturen | Linker stick / D-pad |
| Gas / Rem | `ZR` / `ZL` of `A` / `B` |
| Drift (mini-turbo) | `R` / `SR` |
| Power-up | `L` / `SL` / `X` / `Y` |
| Menu (modus, baan, 1P–4P) | `+` |
| Sluiten | `-` |
