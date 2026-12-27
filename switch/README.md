# Nieuwegein 3D — Offline Nintendo Switch Homebrew (`.nro`)

Volledig zelfstandig, **100% offline** Nintendo Switch homebrew-spel met:
- **Echte Nieuwegein 3D-stad** (Cityplaza, Noordstedeweg, Vreeswijk, Merwedekanaal, gebouwen en water — direct ingebakken in de `.nro`, geen internet of losse bestanden nodig!).
- **Locked 60 FPS** via hardware-versnelde **`EGL` + `GLESv2`** op de Tegra X1 GPU (`GL_STATIC_DRAW` voor de stad, dynamische batch-VBO voor karts/items/HUD, minimale draw calls).
- **1–4 spelers lokale splitscreen** met Handheld, Pro Controller, dubbele Joy-Con of tot **4 losse zijwaartse Joy-Cons**.
- **Nieuwegein Kart GP** (5 circuits: Cityplaza, Vreeswijk Sluis, Park Oudegein, Galecop Neon, Lekdijk Rainbow), `?`-itemblokken, boostpads, drift mini-turbo & 6 power-ups (**Paddo, Banaan, Groen Schild, Rood Schild, Superster, Bliksem**).
- **Vrij Rondrijden** en **Politie Achtervolging**.

## Installeren op een offline Nintendo Switch (SD-kaart)

1. Kopieer `nieuwegein.nro` naar je SD-kaart in:
   ```text
   sdmc:/switch/nieuwegein/nieuwegein.nro
   ```
2. Stop de SD-kaart in je Nintendo Switch en start de **Homebrew Launcher (hbmenu)**.
3. Kies **Nieuwegein 3D** — draait ook in **Vliegtuigmodus / emuMMC / 90DNS**.

## Besturing (Joy-Con / Pro Controller / Handheld)

| Actie | Knop |
|---|---|
| Sturen | Linker stick of D-pad |
| Gas / Rem | `ZR` / `ZL` of `A` / `B` |
| Drift (mini-turbo) | `R` / `SR` |
| Power-up gebruiken | `L` / `SL` / `X` / `Y` |
| Menu (modus, baan, 1P–4P) | `+` |
| Terug naar hbmenu | `-` |

## Zelf bouwen met Docker (`devkitpro/devkita64`)

```bash
python3 tools/export_map.py
docker run --rm --platform linux/amd64 -v "$PWD:/src" -w /src devkitpro/devkita64 make
```
