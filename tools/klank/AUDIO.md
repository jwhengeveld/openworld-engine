# Geluid en muziek

- `game/snd/*-1/2/3.mp3` + `muziek.json`: eigen muziek, gemaakt met `tools/klank/muziek.py`. Drie lagen per nummer (rustig, spannend, vol gas) die gelijk lopen. `game/engine/geluid/klank.js` speelt ze; `G.muziekStand` in `modes.js` bepaalt per modus welke lagen klinken.
- `game/snd/geluid.mp3` + `geluid.json`: alle korte geluiden in één bestand, gemaakt met `tools/klank/effecten.py`. De opnames komen van Kenney (www.kenney.nl), licentie CC0: Impact Sounds, Foley Sounds, RPG Audio, Interface Sounds, Digital Audio en Sci-Fi Sounds. De deuntjes en lagen eronder zijn van onszelf.
- Motoren, sirenes, schoten, autoradio en sfeer worden live berekend (`motor.js`, `audio.js`, `radio.js`).
