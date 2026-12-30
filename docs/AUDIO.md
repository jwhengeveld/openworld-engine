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

**Op telefoon en tablet** staat de muziek standaard uit (`loadSet` in `spellen/scherm/menu.js`); wie de schuif opentrekt hoort hem. Het geluid vraagt daar om een ruime voorraad (`latencyHint`, 85 ms), zodat een haperend beeld het niet laat stotteren.

**Opnieuw maken.** `KENNEY="/pad/naar/Kenney/Audio" python3 tools/klank/effecten.py` en `python3 tools/klank/muziek.py`.

**Een geluid erbij.** Voeg in `effecten.py` een `leg('naam', …)` toe, maak het bestand opnieuw en roep `speel('naam', sterkte)` aan. Leg dezelfde naam meerdere keren vast voor afwisseling. Geef lussen (motor, nitro) altijd een sterkte 0 als ze stoppen.

## De plek klinkt mee

Alles wat in de stad klinkt krijgt vanzelf de echo en galm van de plek waar de speler staat: droog in het open veld, kort en strak in een straat of steeg, lang onder een viaduct of in een garage, zacht in een winkel of huis.

- **Meten** (`engine/geluid/omgevingsklank.js`): hooguit vier keer per seconde 24 stralen van 60 m met `rayWalls`, twee per beeld. Op een telefoon 8 stralen van 40 m. Wie stilstaat wordt eens per twee seconden gemeten.
- **Rekenen** (`engine/geluid/ruimte.js`): vier echo's (noord, oost, zuid, west) en een voor het dak, met vertraging = 2 x afstand / 343. De galm is een mengsel van drie bakken: kort (straat), lang (onder een dak) en kamer. De som van alle sterktes heeft een vaste bovengrens. Op een telefoon is er één korte galmbak; vanaf `G.zuinig` 2 blijft daar alleen de echo over.
- **Rustig**: sterktes glijden; een echo die ver moet verspringen wordt eerst stil.
- **Binnen** (`inside.on`): de straat gaat door een filter, dus dof en zachter, en de galm wordt die van een kamer.

**De bussen.** `wereld`: alles in de stad, met echo en galm. `fx`: geluid dat blijft doorklinken op straat, gaat langs de muur naar `wereld`. `lucht`: regen, wind en stadsruis, wel door de muur, zonder echo. `dak`: wat al binnen is (de hal). `out`: muziek, radio en bediening, altijd droog.

**Een nieuw geluid** hoeft niets te doen: `speel()`, `tone()` en `burst()` gaan vanzelf naar `wereld`. Is het een seintje van het spel zelf, zet de naam dan in `SEIN` (`klank.js`) of in de lijst onderaan `effecten.js`. Los geluid van buiten speel je met `opStraat(() => ...)`, dan klinkt het binnen dof.

**Uitzetten of uitlezen.** `omgeving.aan = false` (`omgevingsklank.js`) zet alles droog en stopt het meten; `omgeving.ruimte` en `omgeving.klank` tonen wat er gemeten en ingesteld is.
