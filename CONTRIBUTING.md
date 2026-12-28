# Meebouwen

Je mag deze engine gebruiken, kopiëren en aanpassen, ook voor een eigen stad of een eigen spel. Een fork is prima. De enige voorwaarde staat in `LICENSE`: laat de bronvermelding staan en noem waar het vandaan komt.

## Een suggestie of een fout

Maak een issue aan. Vertel wat je zag, waar in de stad het was (een straatnaam of de plek op de kaart is genoeg), en op welk apparaat en in welke browser. Een schermafbeelding helpt.

Ideeën zijn ook welkom zonder code: een spel dat je mist, een plek die niet klopt, iets wat op jouw tablet hapert.

## Een wijziging insturen

1. Maak een fork en een eigen tak.
2. Houd je aan de lagen: een stad of spel mag de engine gebruiken, de engine nooit een stad of spel. Een spel staat in zijn eigen map onder `game/spellen/`.
3. Schrijf zoals de rest: Nederlandse namen en commentaar, compacte code, geen bouwstap.
4. Draai de controles:

   ```
   python3 tools/test/imports.py && python3 tools/test/lagen.py && bash tools/test/namen.sh
   node tools/compileer.mjs doctor
   ```

5. Stuur een pull request en zeg erbij wat je hebt geprobeerd en op welk apparaat.

## Materiaal van anderen

Code, modellen, geluiden en kaartgegevens van anderen neem je alleen over met een vrije licentie (MIT, Apache, CC0 of CC BY) en met bronvermelding in `game/licenties.txt`. Foto's van anderen en beelden uit Street View horen niet in deze repository.

## Het spel blijft vriendelijk

De spellen zijn ook voor kinderen. Mensen worden nooit aangereden, er is geen bloed, en wapens bestaan alleen in de afgeschermde modi.

## Een eigen stad

Zie `docs/ENGINE.md` en het deel "Een eigen stad" in de README. Heb je een stad gemaakt, laat het weten in een issue: dan komt er een verwijzing in de README.
