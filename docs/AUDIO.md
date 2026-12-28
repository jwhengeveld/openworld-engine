# Geluid

**Regel:** alleen eigen klanken of opnames die vrij zijn (CC0) of met bronvermelding. Zet nieuwe bronnen hieronder en in de README.

| Wat | Waar | Herkomst |
|---|---|---|
| Muziek per modus: race, kart, ster, jacht, zombie, hulp, vlucht | `game/snd/<naam>-1..3.mp3` | zelf gemaakt met `tools/klank/muziek.py` |
| Korte geluiden: klappen, glas, stappen, water, deuren, voorwerpen, deuntjes | `game/snd/geluid.mp3` met `geluid.json` | opnames van Kenney (kenney.nl, CC0) met eigen lagen, `tools/klank/effecten.py` |
| Motoren, banden, wind, regen, schoten, sirenes, dieren | `engine/geluid/audio.js`, `motor.js` | ter plekke berekend, geen opnames |
| Verkeer dat langsrijdt | `engine/geluid/voorbij.js` | ter plekke berekend |
| Railgeluid | `engine/ov/railklank.js` | bewerkt naar ratikka van Emilia (emiliarepo) |
| Autoradio | `engine/geluid/radio.js` | ter plekke berekend |
| Omroep en gesproken tekst | `speak()` in `audio.js` | de Nederlandse stem van het apparaat zelf; uit te zetten |

**Muzieklagen.** Elk nummer heeft drie even lange lagen die samen lopen. Laag 1 is er altijd, 2 en 3 komen erbij als het spannender wordt. Lengte en tempo staan in `muziek.json`.

**Opnieuw maken.** `KENNEY="/pad/naar/Kenney/Audio" python3 tools/klank/effecten.py` en `python3 tools/klank/muziek.py`.

**Een geluid erbij.** Voeg in `effecten.py` een `leg('naam', …)` toe, maak het bestand opnieuw en roep `speel('naam', sterkte)` aan. Leg dezelfde naam meerdere keren vast voor afwisseling. Geef lussen (motor, nitro) altijd een sterkte 0 als ze stoppen.
