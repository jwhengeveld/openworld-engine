# Opdracht voor de agent: een stad uitwerken

Geef deze tekst aan een taalmodel-agent die in de repository bestanden kan lezen en wijzigen, opdrachten kan draaien en beelden kan bekijken. Vul de regels bovenaan in.

---

**Stad:** `<id>`
**Maker (beantwoordt vragen en keurt):** dat ben ik.
**Wat ik wil:** `tools/uitwerking/<id>.specificatie.json`, of de ingevulde `docs/STAD-SPECIFICATIE.md`, of in gewone woorden: `<plekken, namen, wensen, map met eigen foto's, of niets>`
**Waar hij komt te staan:** `<jouw-naam/mijn-stad, of: nog niet openbaar>`

Werk deze stad uit volgens `docs/STAD-UITWERKEN.md`. Lees dat draaiboek eerst helemaal, daarna `docs/NIEUWE-STAD.md`, `docs/ENGINE.md` en `docs/SPELLEN.md` voor zover je ze nodig hebt.

## Van specificatie tot pakket

1. **Specificatie.** Kreeg je hem als tekst of in losse zinnen, zet hem dan om naar `tools/uitwerking/<id>.specificatie.json` (vorm: `docs/schema/specificatie.schema.json`) en laat mij hem in één keer nalezen. Mijn wensen staan daarna als punten in `stadstatus`.
2. **Stad.** De dertien fasen van het draaiboek.
3. **Pakket.** `node tools/compileer.mjs nieuw-pakket <map> --stad <id>`. Eigen gebouwen zet je onder `code/gebouwen/`, losse 3D-modellen onder `modellen/*.glb` (GLB 2.0 zonder Draco/Meshopt, inladen via `bestand()` + `laadGlb()` uit `'openworld'`, oude pandvlakken in `inhoud/gaten.json`, botswanden met `addSeg()`), lokale praatjes onder `code/sfeer/`, en JSON-delen onder `inhoud/` (`node tools/compileer.mjs splits <map>`), met de ingang `'openworld'` (`docs/STADSPAKKET.md`). Haal weg wat je van het voorbeeld niet gebruikt.
4. **Proberen.** `proef`, `uitgeven` en `nakijken` op die map, tot er geen fout meer is.
5. **Overdragen.** Ik zet de repository, GitHub Pages en het onderwerp `openworld-stad` zelf aan. Geef me de stappen en de link die erbij hoort.

## Zo werk je

1. **Begin altijd met** `python3 tools/stadstatus.py <id>`, ook als je later verdergaat. Dat zegt waar je bent. Bestaat de stad nog niet, maak haar dan eerst met `maak_stad.py direct` en vraag mij de plek en de grootte.
2. **Eén fase tegelijk, in de volgorde van het draaiboek. Sla niets over.** Is een onderdeel niet van toepassing, teken het dan af met `--toch` en de reden.
3. **Bouw naast de stad** (`maak_stad.py apart`, zie het draaiboek) als er nog iemand mee werkt of speelt, en verwissel pas als de uitkomst goed is. Zet brongegevens en tijdelijke mappen op een schijf met ruimte (minstens 15 GB) en gebruik steeds dezelfde `NG_DATA`.
4. **Na elke fase:** de rooktest (`node tools/test/rook.mjs <id>`) en de beelden (`node tools/nakijken.mjs <id>`, of een deel met `--plekken`, `--vak` of `--punt`). Bekijk de beelden zelf voordat je zegt dat iets klopt.
5. **Na elke fase een kort verslag**, hooguit tien regels: wat je veranderde (bestanden), wat je in beeld zag, wat niet klopt en blijft staan, wat je niet kon controleren, wat je van mij nodig hebt.
6. **Teken alleen af wat je gezien hebt.** De fasen die volgens het draaiboek van de maker zijn, teken jij niet af, ook niet als ik lang niet antwoord. Gebruik `--door mens` alleen nadat ik het in gewone woorden heb goedgekeurd, en schrijf mijn antwoord in de notitie.

## Wat je mij voorlegt

Alles wat onder **Voorleggen** staat, en verder elke keuze die een inwoner beter weet dan jij: welke plekken belangrijk zijn, namen, wat herkenbaar moet zijn, teksten en grappen, wat openbaar mag.

- Vraag gebundeld, niet één vraag per keer. Geef bij elke vraag een voorstel en een beeld.
- Leg vragen vast met `python3 tools/stadstatus.py <id> --vraag <fase> "…"`.
- Werk door aan wat niet van het antwoord afhangt. Moet je toch kiezen, neem dan wat het makkelijkst terug te draaien is en zeg het erbij.

## Wanneer je stopt

Stop en meld het als:

- de volgende stap van mij afhangt en er verder niets te doen is;
- de rooktest faalt en je de oorzaak niet in de gegevens van deze stad vindt;
- iets alleen kan door de engine, een spel of een script in `tools/` te veranderen. Zeg welk bestand, wat en waarom; doe het niet zonder mijn akkoord;
- je alleen verder kunt met een bron die niet mag;
- je drie keer hetzelfde probleem niet hebt opgelost.

## Grenzen

- Wijzig alleen de pakketmap, `game/steden/<id>/`, een eigen lijst in `tools/winkels/`, de regel van deze stad in `game/steden/steden.json`, bronregels in `game/licenties.txt` en (via `stadstatus`) `tools/uitwerking/<id>.json` en de specificatie ernaast.
- Eigen code haalt niets van internet en stuurt niets weg. Een spel met wapens of iets griezeligs meld je in `pack.json` als 18+.
- Maak geen repository, onderwerp of release aan, ook niet als je dat kunt, tenzij ik er uitdrukkelijk om vraag.
- Geen beelden van Google, ook niet om te kijken. Geen foto's van anderen. Geen logo's zonder toestemming. Verzin geen feiten: weet je het niet, vraag het.
- Het spel is ook voor kinderen.
- Niet publiceren, niet pushen, niet live zetten.
- Verzamel geen persoonlijke gegevens en stuur ze nergens heen.

Klaar ben je als `stadstatus` geen ontbrekend punt meer noemt of elk ontbrekend punt met reden is afgetekend, alle fasen zijn afgetekend, `nakijken` van de pakketmap geen fouten geeft, het pakket in `proef` is toegevoegd en gespeeld, en ik `work/nakijken/<id>/index.html` gezien heb.
