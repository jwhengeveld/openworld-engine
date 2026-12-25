# Nieuwegein in één kilometer

Een open-worldspel in de browser over het centrum van Nieuwegein, in een straal van één kilometer rond het stadhuis. Je kunt er lopen, fietsen, autorijden, met de tram mee en de tram zelf besturen.

## Spelen

```
node tools/serve.mjs 8080
```

Open daarna `http://localhost:8080`. Er is geen bouwstap nodig. Het spel vraagt een browser met WebGL 2. Bij Instellingen kies je de beeldkwaliteit: laag, middel of hoog.

## Wat erin zit

- Drie beeldstijlen met vloeiende overgang (toets 1, 2, 3): op straat, schuin van bovenaf en als miniatuur.
- Seizoenen, weer, dag en nacht.
- Verkeer, bussen, vrachtwagens, hulpdiensten, fietsers, voorbijgangers, dieren en boten.
- Lijn 20 als passagier of als bestuurder.
- Winkels om in te lopen, een markt, opdrachten en veel grappen om zelf te vinden.
- Spiegelende ruiten, autolak, plassen en water: de omgeving wordt tijdens het spelen in een kubus getekend.

## Hoe het in elkaar zit

| Map | Inhoud |
| --- | --- |
| `game/js` | het spel, als gewone modules zonder bundelaar |
| `game/data` | kaartdata, gebouwen, voertuigen, mensen en bewegingen |
| `game/tex` | texturen |
| `game/vendor` | three.js en andere bibliotheken |
| `tools` | scripts waarmee de data is omgezet, en een kleine server |

## Wat echt is en wat niet

Uit echte data: wegen, stoepen, water, groen, vorm, hoogte en bouwjaar van gebouwen, hoogteverschillen, straatnamen, spoor, winkelnamen en de plek van bomen, lantaarns, paaltjes, borden, bankjes en fietsenrekken.

Naar beste inzicht ingevuld: gevels en ramen, puien, logo's en inrichting van winkels, wat er op borden staat, auto's, mensen, verkeer, de afstelling van verkeerslichten, tuinen, dakinstallaties, de markt, boten, dieren en de kleuren en dienstregeling van de tram. Winkelgegevens kunnen verouderd zijn. Enkele panden zonder 3D-model ontbreken.

## Bronnen en licenties

- Kadaster en PDOK: BGT, BAG, 3D Basisvoorziening. Het Waterschapshuis: AHN.
- Luchtfoto: Beeldmateriaal Nederland via PDOK, CC BY 4.0.
- © OpenStreetMap-bijdragers, ODbL, via Overture Maps Foundation.
- Voertuigen: bewerkt naar modellen van CARLA, CC BY 4.0, CARLA-team.
- Mensen en bewegingen: Microsoft Rocketbox, MIT, © 2020 Microsoft.
- three.js, ez-tree, meshoptimizer (MIT), N8AO (CC0), lettertype Overpass (SIL OFL).
- Methode: de skill [Pocket City](https://april-zhu.com/pocketcity) van April Zhu (PolyForm Noncommercial). Er zit geen code uit de skill in het spel.

Dit is geen uitgave van de gemeente Nieuwegein.
