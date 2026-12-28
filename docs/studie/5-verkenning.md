# Verkenning van openbare projecten

Aanvulling op de studies 1 tot en met 4. Alleen wat daar nog niet in staat. Niets hiervan is in onze code uitgeprobeerd: effect en werk zijn schattingen uit het lezen.

Licentie: **code** betekent dat overnemen mag (MIT of Apache-2.0, met `naar <eigenaar>/<repo> (<licentie>)` in het commentaar), **idee** betekent zelf schrijven. Werk: klein (een paar uur), middel (een dag of twee), groot (meer).

## Eerst meten: waar we nu staan

Een meting in rondlopen op `middel`, op een snelle laptop, vanaf één standpunt:

- ongeveer 8 miljoen driehoeken volgens de teller van de tekenmotor;
- ongeveer 1500 zichtbare meshes en 1500 geometrieën, samen 330 MB hoekpunten en indexen;
- ongeveer 1,55 GB aan platen en tekendoelen. Alleen de platen die aan de scène hangen zijn al ongeveer 870 MB. De grootste: de luchtfoto (4096×5291, 110 MB), een getekend doek van 3584×3584 (65 MB), een gegevensplaat van 3000×3875 (59 MB).

Niet gemeten: telefoon, tablet, Chromebook, kwaliteit `laag`. Het geheugen is waarschijnlijk op zwakke apparaten het eerste probleem.

## De vijftien: meeste opbrengst voor het minste werk

| # | Vondst | Bron | Werk | Voor de speler |
|---|---|---|---|---|
| 1 | Schuine daken op elke plattegrond, niet alleen op rechthoeken | StrandedKitty/streets-gl | klein-middel | live gebouwde steden zien er niet meer uit als dozen |
| 2 | Na een crash of verloren beeld lichter opstarten | BrandeisPatrick/web-engine | klein | telefoon blijft niet steeds op dezelfde manier vastlopen |
| 3 | Kleinere platen op `laag` en op telefoons | eigen meting, web-engine | klein | minder herladen en zwart beeld |
| 4 | Dingen kleiner dan een paar beeldpunten niet tekenen | barev-yerevan-game, ede-in-3d | klein | meer beelden per seconde |
| 5 | Niet tekenen wat achter huizen staat | barev-yerevan-game, web-engine | middel | meer beelden per seconde in de binnenstad |
| 6 | Vragen over de stad uit open data (bouwjaar raden, waar staat dit) | alexbarakov/amsterdam-by-building | klein-middel | opdrachten die in elke stad werken |
| 7 | Drie sterren per opdracht en één opdrachtenbord | barev-yerevan-game | klein-middel | reden om het nog eens te doen |
| 8 | Geparkeerde auto's volgens tijd van de dag en soort buurt | ede-in-3d | klein | de stad leeft mee met de klok |
| 9 | Rijtijd tussen haltes: optrekken, rijden, remmen | nagix/mini-tokyo-3d | klein | tram en bus rijden op tijd en vloeiend |
| 10 | Meerijden met camerastanden (achter, voor, helikopter, vogel) | nagix/mini-tokyo-3d | klein | je kunt de stad bekijken zonder te sturen |
| 11 | Boombrand die met de wind meegaat | IgorBLQ/forest-fire-cellular-automaton | klein | brandweer wordt spannender |
| 12 | Nieuwe materialen uitgesmeerd klaarzetten na het startscherm | barev-yerevan-game | klein | geen hapering bij de eerste keer |
| 13 | Verre bomen: helft van de bladeren, iets groter | dgreenheck/ez-tree | klein | minder driehoeken, zelfde beeld |
| 14 | Kruispunt: toegezegde beurten die elkaar niet kruisen | a-b-street/abstreet | middel | verkeer loopt niet meer vast op drukke punten |
| 15 | Toetsen voor losse rekenmodules in Node | barev-yerevan-game, LittleJS | klein | minder fouten na een wijziging |

## 1. Sneller op trage apparaten

### Zicht achter huizen (`VazgenBadalyan/barev-yerevan-game`, MIT, code)
`src/perfSight.js`, `skylines().draw` en `hides`. Per afstandsring en per kompasrichting (2048) wordt bijgehouden hoe hoog de huizenmuren tot daar reiken; een doos die daaronder blijft is niet te zien. Alleen getallen, geen three.js. Past als `game/engine/beeld/zicht.js`, gevoed met de muren en hoogtes per tegel. Middel. De maker meldt dat in een straat vier van de vijf dingen voor je achter de eerste huizenrij staan; dat is zijn stad, niet de onze.

Let op bij ons: per tegel zijn gebouwen en grond elk één mesh, die verdwijnen nooit. De winst zit in losse dingen (meubels, mensen, auto's, interieurs, borden). En wat je onzichtbaar maakt, werpt ook geen schaduw meer: gebruik een laag die alleen de schaduwcamera ziet, en probeer dat eerst.

### Nauwkeuriger alternatief (`BrandeisPatrick/web-engine`, MIT, code)
`src/render/Culling.js`, klasse `OcclusionCuller` (`add`, `hides`, `hidesSphere`, `asks`). Tekent de muren op de processor in een grof raster van 160 kolommen en vraagt per doos of elke cel dichterbij bedekt is. De haak in de tekenmotor is voor WebGL; voor ons alleen `hides` zelf aanroepen. Middel. Test erbij: `test/occlusion.mjs`.

### Te klein om te zien (barev `src/perfDraw.js`; `rolandsmeenk/ede-in-3d`, MIT, code)
`perfDraw.js` slaat buiten 20 m voorwerpen over die kleiner zijn dan een beeldpunt; `js/scene-culling.js` (ede) geeft per soort ding een afstand: grootte × 1100 m, minimaal 300. Past in de plekken waar tegels en meubels worden geplaatst (`engine/wereld/world.js`, `props.js`), op `laag` met een strengere factor. Klein. Het tweede deel van dat bestand (lichte schaduwstandins per vak van 500 m, op een eigen laag) is middel en alleen de moeite als schaduwen in de meting duur blijken.

### Platen (web-engine `src/core/Quality.js`, groep `textures`; `src/render/TextureCompress.js`)
Elke kwaliteit heeft een grootste plaatmaat. Wij doen dat al voor de luchtfoto (2048 op telefoon); doe hetzelfde voor de getekende doeken en gegevensplaten, ook op `laag`, niet alleen op telefoon. Klein. Samengeperste videokaartformaten uit dat tweede bestand: groot, en geschreven voor WebGL: idee.

### Lichter na een crash (web-engine `src/core/Quality.js`, `bootCheck`, MIT, code)
Bij het laden wordt een merkteken gezet en pas na 15 seconden beeld weer weggehaald. Staat het er bij de volgende start nog, dan is de pagina gesneuveld en start het spel een trede lager; verloren beeld telt mee. Wij melden een verloren videokaart al (`G.beeldWeg`), maar onthouden niets. Past in `spel.js` bij de keuze van de kwaliteit. Klein. Nooit een eigen keuze van de speler overschrijven.

### Uitgesmeerd klaarzetten (barev `src/perfFirst.js`, `Welcome`)
Hooguit acht nieuwe materialen per beeld, eerst wat in zicht is. Wij warmen vooraf op; dit is voor wat later verschijnt (spel starten, nieuwe tegelsoort). Klein.

### Schaduwen onthouden (web-engine `src/render/ShadowCache.js`; barev `src/perfShadow.js`)
Stilstaande schaduwwerpers één keer tekenen, per beeld alleen de bewegende erbovenop. Beide zijn aan de WebGL-schaduwtekenaar gehangen. Voor onze cascades: idee, groot. Kleine versie: verre cascades alleen opnieuw als de camera of de zon echt verschoven is (we slaan ze nu al om de beurt over). Klein.

### Bomen en verre dingen
- `dgreenheck/ez-tree` (MIT, code), `src/lib/tree.js`, `defaultLODLevels` en `generateLODs`: op 100 m elk tweede blad weg en de rest 1,25 keer zo groot; op 250 m één plat vlak per blad. Voor `engine/wereld/nature.js`. Klein.
- `bkhan23544/threejs-impostor-trees` (MIT), `drawcall-ai/lod` (MIT, map `packages/lod/src/impostor`, werkt op WebGPU): verre modellen als vlak met vooraf gerenderde aanzichten. Alleen de beschrijving gelezen. Groot; pas doen als bomen in de meting bovenaan staan.
- `agargaro/batched-mesh-extensions` (MIT): per exemplaar wegsnijden en afstandsmodellen voor `BatchedMesh`, ook voor WebGPU. Alleen de beschrijving gelezen. Middel.

## 2. Een stad uit open data

### Daken (`StrandedKitty/streets-gl`, MIT, code)
`src/lib/tile-processing/tile3d/builders/roofs/OrientedRoofBuilder.ts` met `splitPolygon.ts`. Een dakvorm is een rijtje punten (plek over de breedte, hoogte); de plattegrond wordt langs zijn kleinste omhullende rechthoek in stroken geknipt, dus het werkt op elke vorm. Zadeldak = `(0,0) (.5,1) (1,0)`; `Oriented{Gabled,Gambrel,Saltbox}RoofBuilder` zijn elk een paar regels, `SkillionRoofBuilder` is de lessenaar. Past in `game/engine/maak/panden.js`, functie `blok`, die nu bij alles wat geen nette rechthoek is terugvalt op een plat dak. Klein-middel.

### Kruispuntvlak en belijning (streets-gl `src/lib/road-graph/IntersectionPolygonBuilder.ts`; `a-b-street/osm2streets`, Apache-2.0, `osm2streets/src/geometry/general_case.rs`, `trim_to_corners`)
Uit hartlijnen en breedtes: sorteer de wegarmen op hoek, snijd de randen van buren, kort elke arm tot daar in. Alleen nodig waar geen BGT-vlakken zijn of om strepen netjes te laten stoppen (`engine/maak/vlakken.js`). Middel.

### Bouwjaar en vragen per pand: zie 5.

## 3. Verkeer en voetgangers

### Kruispunten (`a-b-street/abstreet`, Apache-2.0, code; in Rust, dus overschrijven)
`sim/src/mechanics/intersection.rs`, `maybe_start_turn`: een lijst van toegezegde beurten; niemand begint een beurt die een toegezegde kruist. `stop_sign_policy`: na wachten krijgen voetgangers hun beurt. `traffic_signal_policy`: niet beginnen als je het niet haalt voor het einde van groen. `map_model/src/make/traffic_signals/mod.rs` bedenkt zelf faseplannen voor kruispunten zonder. Past in `engine/leven/actors.js` (`drive`) en `engine/wereld/net.js`. Middel. Het kruisingsvlak vrijhouden en voorrang van rechts hebben we al; het oplossen van kringen staat in studie 4.

### Parkeren volgens de klok (`rolandsmeenk/ede-in-3d`, MIT, code)
`js/ede-parking-demand.js`, `PROFILE`: bezetting per uur voor wonen, winkels, station en overig, met weekendcorrectie. Voor `engine/leven/drukte.js` of waar geparkeerde auto's worden gezet. Klein.

## 4. Openbaar vervoer en hulpdiensten

- `nagix/mini-tokyo-3d` (MIT, code), `src/map.js` rond regel 1690: uit afstand en beschikbare tijd een rit met gelijkmatig optrekken en remmen, met terugval als de halte te dichtbij is om topsnelheid te halen. Voor computertrams en -bussen in `engine/ov/`. Klein.
- Zelfde project, `src/map.js` rond regel 1490 en `src/panels/tracking-mode-panel.js`: camerastanden bij een gevolgd voertuig: positie, achter, schuin achter, voor, schuin voor, helikopter, drone, vogel. Voor `engine/beeld/view.js`. Klein.
- `ownerofglory/transport-simulator` (MIT), `src/route-diagram.ts`: lijnschema als SVG met halte, overstap en positie van de wagen. Past in de tram- en buscabine of het keuzescherm voor lijn en richting. Klein.
- `DavidSAkbulut/darmstadt-tram` (geen licentie, alleen idee), `js/sim/signals.js` en `js/session.js`: het eerstvolgende sein staat in beeld met afstand, en de deuren zijn pas vrij als de wagen echt stilstaat. Klein.
- `IgorBLQ/forest-fire-cellular-automaton` (MIT), `forest_fire/model.py`, `step`: kans dat een buur vlam vat is basiskans, verhoogd met de wind mee. Voor brandweer in een park: cellen van 2 m, rook die met de wind meegaat. Klein.

## 5. Spelsystemen

### Vragen over de stad (`alexbarakov/amsterdam-by-building`, MIT, code en opzet)
`pipeline/quests.py`: vier soorten stappen: `find` (raadsel, met hints die eerst een cirkel en dan de straat geven), `year` (raad het bouwjaar, de kleur is verstopt), `choice` (drie antwoorden) en `where` (tik op de kaart, punten naar afstand). Wij hebben bouwjaren uit de BAG en plekken uit de kaartgegevens, dus `year` en `where` zijn in elke stad vanzelf te maken. Voor `spellen/vrij/` of `spellen/opdrachten/`. Klein-middel. Neem geen foto's of teksten van dat project over.

### Sterren en bord (barev `src/missionBook.js`, `src/missionBoard.js`, MIT, code)
Elke opdracht is één rij gegevens met plek, verhaaltje en een voorwaarde voor de derde ster; het bord toont alles met sterren, betaalt de eerste keer uit en brengt je erheen. Kijk eerst wat `spellen/groei/` al bijhoudt en vul alleen dat aan. Klein-middel.

### Activiteit volgens de agenda (ede `js/ede-event-calendar.js`, `js/ede-activity.js`)
Eén functie bepaalt uit uur, weekdag, vakantie en weer hoe druk het waar is; een kalender zet op Koningsdag of bij een kerstmarkt iets extra's neer. Voor `engine/leven/drukte.js` met de lijst per stad. Klein-middel.

### Gesprekken
`y-lohse/inkjs` (MIT) is een afspeler voor vertakte dialogen. Een nieuwe afhankelijkheid mag niet en onze `spellen/praat/` doet het werk al. Niet doen.

## 6. Rijden, vliegen, varen

- `markeasting/engine-audio` (MIT), `src/Engine.ts`: toerenbegrenzer die het gas 100 ms afknijpt en het weer terugvoert. Ons motorgeluid is goed (studie 1); alleen dit detail is het overwegen waard. Klein.
- `swift502/Sketchbook` (MIT): voertuigen met zitplaatsen en deuren, scenario's met instappunten als gegevens. Voor ons niets nieuws boven de studies 1 en 3.

## 7. Beeld en geluid

Niets gevonden dat beter past dan wat er al ligt of al in studie 3 staat. Losse wolken- en waterprojecten waren zonder licentie of te zwaar voor `middel`.

## 8. Opbouw van een engine

- `KilledByAPixel/LittleJS` (MIT): `examples/empty`, `examples/starter` en `examples/shorts` met één idee per bestand, elk met uitleg erbij; toetsen met `node --test` in `test/`.
- `BrandeisPatrick/web-engine` (MIT): per onderdeel een toetsbestand in `test/` dat zonder browser draait; `src/{core,render,world,...}` met boven elk bestand hoe je het gebruikt.
- `piercegov/kiln` (MIT): vaste tijdstap, opnames die je later opnieuw afspeelt, scenario's als toets. Voor ons hooguit: een vaste reeks invoer afspelen in `tools/test/rook.mjs`.

## slop-utrecht en ede-in-3d

`bertt/slop-utrecht` is al behandeld in de studies 3 en 4 (vliegen, verkeer, en als waarschuwing voor stadsnamen in de motor). `ede-in-3d` levert het meest op: wegsnijden per vak, afstand naar grootte, schaduwstandins, een meter per tekenronde (`js/ede-perf.js`, `createEdeProfiler`, handig bij `tools/test/meet.mjs`), parkeren en activiteit volgens de klok. De opbouw ervan niet overnemen: honderden bestanden die alleen voor Ede werken.

## Wat tegenviel

Niet nog eens proberen:

- Zoeken op GitHub naar tram-, bus- of treinsimulators in three.js, meldkamer- en brandweerspellen, opdrachten- en dialoogsystemen en stadsverkeer levert bijna niets bruikbaars. Zoeken met meer dan twee of drie woorden geeft meestal nul treffers; zoeken in code gaf niets.
- `StrandedKitty/straight-skeleton` staat als MIT, maar is een verpakking van CGAL, en dat onderdeel valt onder de GPL. Niet gebruiken, ook niet voor schilddaken. Gebruik de stroken uit punt 1.
- `tordanik/OSM2World`: veel dakvormen, maar Java en zwaar verweven; streets-gl is korter.
- `volkhin/RoadTrafficSimulator`: oud, in CoffeeScript, minder dan wat wij al hebben.
- `agargaro/instanced-mesh` en `octahedral-impostor`: gericht op de WebGL-tekenaar; onze eigen klasse voor veel exemplaren volstaat.
- De 3D BAG-kijker van de 3DBAG zelf is GPL.
- `vasile/transit-map`: kaartlaag met stippen uit een dienstregeling, voor ons te weinig.
- Niet opnieuw voorstellen, want aanwezig: volgmodel voor auto's, voorrang van rechts, kruisingsvlak vrijhouden, overwegen, tegels in werkers met geheugenbudget, opwarmen, automatische kwaliteitstrap, verre cascades om de beurt, eigen instancing.

## Wat niet gelezen is

Goed gelezen: barev (zicht, tekenen, schaduw, beeldbudget, inladen, opdrachten), streets-gl (daken), web-engine (wegsnijden, schaduwgeheugen, kwaliteit), abstreet (kruispunt), ede (wegsnijden, parkeren, activiteit, agenda). Van de rest alleen een deel van een bestand, de indeling of de beschrijving.
