# Meebouwen

Je mag deze engine gebruiken, kopiëren en aanpassen, ook voor een eigen stad of een eigen spel. Een fork is prima. Voor de eigen code gelden de voorwaarden uit `LICENSE`: laat de copyrightregel en de licentietekst staan, en gebruik het niet commercieel zonder toestemming van de maker. Daarnaast vragen we je te noemen waar het vandaan komt. Niet alles in de repository valt onder die licentie; zie "Licentie" in de README.

Stuur je een wijziging in, dan valt die onder dezelfde licentie, en mag de maker jouw bijdrage ook meegeven als hij iemand toestemming geeft voor commercieel gebruik.

## Een suggestie of een fout

Maak een issue aan. Vertel wat je zag, waar in de stad het was (een straatnaam of de plek op de kaart is genoeg), en op welk apparaat en in welke browser. Een schermafbeelding helpt.

Ideeën zijn ook welkom zonder code: een spel dat je mist, een plek die niet klopt, iets wat op jouw tablet hapert.

## Een wijziging insturen

1. Maak een fork en een eigen tak.
2. Houd je aan de lagen: een stad of spel mag de engine gebruiken, de engine nooit een stad of spel. Een spel staat in zijn eigen map onder `game/spellen/`.
3. Schrijf zoals de rest: Nederlandse namen en commentaar, kleine bestanden met één onderwerp, geen bouwstap. De opmaak doet een programma: `npx prettier --write "game/**/*.js" "tools/**/*.mjs"` (instellingen in `.prettierrc.json`).
4. Draai de controles:

   ```
   python3 tools/test/imports.py && python3 tools/test/lagen.py && bash tools/test/namen.sh
   node --test 'tools/test/los/*.test.mjs'
   node tools/compileer.mjs doctor
   ```

   De losse toetsen in `tools/test/los/` (rekenwerk, routes zoeken, botsen, stadsbouw) draaien zonder browser en zijn in een paar tellen klaar. Voeg er een toe als je rekenwerk in de engine verandert.

   Hiervoor heb je Node 22.15 of nieuwer, Python 3 en TypeScript (`npm install -g typescript`) nodig.

5. Stuur een pull request en zeg erbij wat je hebt geprobeerd en op welk apparaat.

## Materiaal van anderen

Code, modellen, geluiden en kaartgegevens van anderen neem je alleen over met een vrije licentie (MIT, Apache, CC0 of CC BY) en met bronvermelding in `game/licenties.txt`. Er zijn een paar bestaande uitzonderingen, die je niet als voorbeeld voor nieuw materiaal gebruikt: de logo's van winkels (merken van hun eigenaars, deels CC BY-SA of van de website van de winkel), de kaartgegevens van OpenStreetMap (ODbL) en de bestanden in `game/engine/ov/` die naar ratikka zijn bewerkt. Foto's van anderen en beelden uit Street View horen niet in deze repository.

## Het spel blijft vriendelijk

De spellen zijn ook voor kinderen. Mensen worden nooit aangereden, er is geen bloed, en wapens bestaan alleen in de afgeschermde modi.

## Een eigen stad of een eigen spel

Die hoeft niet in deze repository, en daar is ook geen goedkeuring voor nodig. Zet hem in een eigen repository met `node tools/compileer.mjs nieuw-pakket <map>` en geef die het onderwerp `openworld-stad` of `openworld-spel`; dan staat hij vanzelf in het spel en op de uitlegpagina bij "van anderen". Alles over het formaat staat in [docs/STADSPAKKET.md](docs/STADSPAKKET.md).

Wijzig je de ingang voor pakketten (`game/spellen/ingang.js`) of het formaat, denk dan aan wie er al op bouwt: iets erbij mag altijd, iets weghalen of anders laten werken alleen bij een nieuwe hoofdversie.

## Met een agent

Laat die beginnen bij [AGENTS.md](AGENTS.md). Jij blijft verantwoordelijk voor wat je instuurt: speel het zelf.
