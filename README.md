# Nieuwegein, open wereld

Een open-worldspel in de browser over heel Nieuwegein op ware grootte, van de Galecopperbrug tot de Lek en van de A2 tot de A27. Alle wijken, de bedrijventerreinen, de kanalen en het buitengebied binnen de gemeentegrens zitten erin. Je kunt er lopen, fietsen, autorijden, met de tram mee en de tram zelf besturen.

## Spelen

```
node tools/serve.mjs 8080
```

Open daarna `http://localhost:8080`. Er is geen bouwstap nodig. Het spel tekent met WebGPU. Kan de browser dat niet, dan schakelt het vanzelf over op WebGL 2; met `?gl` in het adres dwing je dat af. Bij Instellingen kies je de beeldkwaliteit: laag, middel of hoog.

Het spel bestaat uit gewone bestanden. Je zet het online door de map `game` op een webserver te plaatsen (https is nodig voor WebGPU).

## Wat erin zit

- Drie beeldstijlen met vloeiende overgang (toets 1, 2, 3): op straat, schuin van bovenaf en als miniatuur.
- Seizoenen, weer, dag en nacht.
- Verkeer, bussen, vrachtwagens, hulpdiensten, fietsers, voorbijgangers, dieren en boten.
- Tramlijn 20 en 21 met alle haltes, als passagier of als bestuurder. Op het eindpunt Nieuwegein-Zuid maakt de tram kop.
- De stad wordt onderweg geladen in vakken van 250 meter; in de verte staat een vereenvoudigde versie. Voorbij de gemeentegrens keert het spel je om.
- Bakens op hun echte plek: de Galecopperbrug, de boogbruggen over het Amsterdam-Rijnkanaal, de windmolens van Het Klooster, de hoogspanningslijn, de Oudegeinse molen en de Gerbrandytoren in IJsselstein.
- Het spel past zich aan de computer aan: gaat het te traag, dan worden verre schaduwen, spiegelingen en de beeldschaal stap voor stap zuiniger.
- Winkels om in te lopen, een markt, opdrachten en veel grappen om zelf te vinden.
- Spiegelende ruiten, autolak, plassen en water: de omgeving wordt tijdens het spelen in een kubus getekend.

## Hoe het in elkaar zit

| Map | Inhoud |
| --- | --- |
| `game/engine` | de engine: tekenen, rijden, lopen, verkeer, geluid. Kent geen spel en geen stad |
| `game/spellen` | de spellen: race, kart, tram en bus, politie, vliegen en meer |
| `game/steden/nieuwegein` | alles wat alleen Nieuwegein is: kaart, plekken, nagebouwde gebouwen |
| `game/data`, `game/tex` | gedeelde voertuigen, mensen, bewegingen en texturen |
| `game/vendor` | three.js en andere bibliotheken |
| `tools` | scripts waarmee de data is omgezet, en een kleine server |

Gewone modules, geen bundelaar. Hoe je er een andere stad of een nieuw spel mee maakt staat in [docs/ENGINE.md](docs/ENGINE.md).

## Wat echt is en wat niet

Uit echte data: wegen, stoepen, water, groen, vorm, hoogte en bouwjaar van gebouwen, hoogteverschillen, straatnamen, spoor, welke winkel waar zit (stand december 2026) en de plek van bomen, lantaarns, paaltjes, borden, bankjes en fietsenrekken.

Nagebouwd aan de hand van foto's: Cityplaza vanbinnen, en de puien en inrichting van winkels, met hun eigen naam, logo en kleuren. Details wijken af; prijzen, posters en personeel zijn verzonnen.

Naar beste inzicht ingevuld: gevels en ramen, wat er op borden staat, auto's, mensen, verkeer, de afstelling van verkeerslichten, tuinen, dakinstallaties, de markt, boten, dieren en de kleuren van tram en bus. In de stand Nu zijn klok, zon, weer, trams, bussen, vertrekborden, snelwegdrukte en matrixborden echt; de stand van verkeerslichten is dat niet, want die is niet openbaar. Winkelgegevens kunnen verouderd zijn. Enkele panden zonder 3D-model ontbreken.

## Bronnen en licenties

- Kadaster en PDOK: BGT, BAG, 3D Basisvoorziening, gemeentegrens (Bestuurlijke gebieden). Het Waterschapshuis: AHN.
- Luchtfoto: Beeldmateriaal Nederland via PDOK, CC BY 4.0.
- © OpenStreetMap-bijdragers, ODbL, via Overture Maps Foundation.
- Live: dienstregeling en actuele reisinformatie via OVapi en Stichting OpenGeo (open data; dit spel spreekt niet namens de vervoerders), matrixborden en metingen van het Nationaal Dataportaal Wegverkeer (NDW, CC0) en weergegevens van [Buienradar.nl](https://www.buienradar.nl).
- Voertuigen en bomen: bewerkt naar modellen van CARLA, CC BY 4.0, CARLA-team.
- Mensen en bewegingen: Microsoft Rocketbox, MIT, © 2020 Microsoft.
- Waren op de markt en in winkels: eigen modellen en scans uit de YCB Object and Model Set (CC BY 4.0) en Google Scanned Objects (Google Research, CC BY 4.0, via mujoco_scanned_objects).
- Winkels en hun plek: winkellijst en plattegrond van [Cityplaza](https://www.cityplaza.nl/nl/winkels), [openingstijden.nl](https://www.openingstijden.nl/Nieuwegein/) en Overture Maps.
- Logo's: Wikimedia Commons (publiek domein, behalve Jumbo, Sports Direct en Xenos: CC BY-SA 4.0, Bruna en Pearle: CC BY-SA 3.0, Bram Ladage: CC BY 4.0), Simple Icons (CC0) en de websites van de winkels.
- Trambediening, rijgedrag en railgeluid: bewerkt naar [ratikka](https://github.com/emiliarepo/ratikka) van Emilia (emiliarepo).
- Vliegen, botsingen en ontploffingen: naar tailfin, OpenSkyFlight, slop-singapore, Leonida, Midnight Grid en slop-newyork (MIT), zie `game/licenties.txt`.
- three.js, meshoptimizer (MIT), lettertypen Overpass, Caveat Brush en Sofia Sans Extra Condensed (SIL OFL); letters op puien uit lettertypen van Google Fonts (SIL OFL en Apache 2.0).
- Methode: de skill [Pocket City](https://april-zhu.com/pocketcity) van April Zhu (PolyForm Noncommercial). Er zit geen code uit de skill in het spel.

Namen en logo's van winkels zijn merken van hun eigenaars en staan er alleen om de stad herkenbaar te maken. De winkels, Cityplaza en de gemeente Nieuwegein zijn niet bij dit spel betrokken.
