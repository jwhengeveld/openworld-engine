# Een land maken

Een landpakket brengt mee wat in elke stad van dat land hetzelfde is: de verkeersborden, de kentekens, de verkeerslichten, de straatnaamborden, de politie en de ambulance, en welke kant je rijdt. Zonder landpakket werkt elke stad ook, met neutrale borden en platen.

Er zijn nu zes landen: `nl`, `de`, `fr`, `gb`, `us` en `jp`. Ze staan in `game/landen/`, elk in een eigen map met de landcode van twee letters (ISO 3166). Kopieer het land dat er het meest op lijkt.

## De bestanden

| Bestand | Wat erin staat |
| --- | --- |
| `land.js` | de gegevens, als `export default { id, rijdt, ... }` |
| `land.json` | naam, versie, maker en beschrijving van het pakket |
| `bronnen.js` | mag ontbreken: open gegevens van dat land voor zelfgebouwde steden |

Een landmap voert alleen bestanden uit de eigen map in. Zo is het land los op te halen.

## De velden van `land.js`

Alles mag ontbreken. Wat er niet staat, komt uit `game/engine/kern/land.js`. Kleuren zijn `#rrggbb`.

| Veld | Uitleg |
| --- | --- |
| `id` | de landcode in kleine letters |
| `rijdt` | `'rechts'` of `'links'` |
| `kenteken.vlak`, `achter`, `letter` | kleur van de plaat, van de plaat achterop als die anders is, en van de letters |
| `kenteken.patronen` | lijst met patronen: `L` letter, `D` cijfer, `-` streepje, `o` zegel, spatie is leeg |
| `kenteken.strook`, `strookRechts` | landletters op de blauwe strook links, en `true` voor een strook rechts |
| `kenteken.maat`, `band` | `'kort'` voor een plaat van 30 bij 15 cm, en de kleur van een band bovenaan |
| `lichten.paal`, `kast`, `schild`, `rand`, `knop` | kleuren van het verkeerslicht |
| `lichten.arm` | zoveel meter hangt er een tweede licht boven de weg |
| `naambord` | `vlak`, `letter`, `rand`, `randDikte`, `kapitaal` (alles in hoofdletters), `groot` (schaal) |
| `politie` | `lak`, `woord`, `letter`, en één of meer van `baan` (band), `deur` (witte deuren), `onder` (donker onderstel), `blok` (twee kleuren als dambord) |
| `ambulance` | `lak`, `woord`, `letter`, `nummer`, en `band` of `blok` |
| `gevels` | `stenen` (6 lineaire RGB-kleuren voor baksteen/stuc) en `dak` (`antraciet`, `bruin`, `rood`) |
| `snelwegen` | `streep`, `middenstreep`, `vangrail`, `barrier`, `hectoVlak`, `hectoLetter`, `hectoPrefix`, `schildVlak`, `schildLetter`, `bordVlak` |
| `treinen` | `kleuren` (`geel`, `blauw`, `wit`, `zwart`, `dak`, `grijs`, `licht`, `groen` als lineaire RGB-arrays) |
| `ov` | `busKleur`, `busAccent` |
| `modellen` | catalogus van herbruikbare `.glb`-bestanden onder `modellen/` (`treinen`, `bussen`, `voertuigen`, `infra`) |
| `automix` | hoe vaak elk soort auto voorkomt |
| `borden.teken` | tekent een verkeersbord, zie hieronder |

### Modulaire opbouw (sinds engine 2.9.0)

Elk land deelt zijn gegevens op in kleine bestanden naast `land.js`: `borden.js`, `kenteken.js`, `politie.js`, `ambulance.js`, `gevels.js`, `snelwegen.js`, `treinen.js`, `automix.js` en `modellen.js`. Zo kunnen bijdragers en agents per onderdeel een pull request maken zonder conflicten.

### Herbruikbare `.glb`-modellen in een landpakket

Zet landelijke modellen (treinen, bussen, auto's, bovenleiding, seinen, vangrails, straatverlichting) in `modellen/<categorie>/<naam>.glb` (**GLB 2.0 zonder Draco/Meshopt**), registreer ze in `modellen.js` en laad ze vanuit de stad of een spel met `laadLandModel(categorie, naam)` uit `'openworld'`. Vermeld licentie en maker in `modellen/LICENTIE-*.txt` en `pack.json`.

Wil je meer dan dit, dan mag `ambulance.teken` de hele wagen beschilderen en `politie.vlak` met `politie.teken` de strepen. `game/landen/nl/` doet dat.

## Verkeersborden

`borden.teken(g, k, h)` krijgt een tekenvlak van 256 bij 256, de code van het bord en hulpjes. Geef `true` terug als je het bord getekend hebt. Geef niets terug als het bord hetzelfde is als in de rest van de wereld.

De codes: `a30` en `a50` (snelheid), `zone30`, `z30e`, `b1` (voorrangsweg), `b6` (voorrang geven), `b7` (stop), `c1` (gesloten), `c2` (niet inrijden), `c3` (eenrichting), `d1` (rotonde), `e1` (niet parkeren), `e4` (parkeren), `g7` (voetpad), `g11` en `g12` (fietspad), `j8` (kruising), `l2` (zebrapad), `ob54` (uitgezonderd fietsers).

De hulpjes: `circ(straal, kleur)`, `rr(x, y, b, h, ronding, kleur)`, `tri(maat, omhoog, kleur)`, `tx(tekst, y, grootte, kleur, dikte, x)`, `vlak(kleur, ...punten)`, `pijlop(kleur, x, y, hoogte, breedte)`, `man(x, y, schaal, kleur)`, `bike(...)` en `brommer(...)`.

Teken borden zelf na. Zet er geen wapens, logo's of merknamen op.

## Proberen en uitgeven

1. Zet de landcode in `game/landen/landen.json`.
2. Open het spel met een stad in dat land, bijvoorbeeld `?plek=52.5200,13.4050&naam=Berlijn`.
3. Draai `node --test tools/test/los/land.test.mjs` en `python3 -B tools/test/lagen.py`.
4. Maak het pakket: `node tools/compileer.mjs uitgeven land-de ../openworld-de`.
5. Zet die map in een openbare repository op GitHub met het onderwerp `openworld-land`. Het spel vindt haar dan vanzelf onder "Van anderen, via GitHub".
6. Wil je in de vaste lijst? Stuur een voorstel met een regel in [`aanbod.json`](../aanbod.json), zie [AANBOD.md](AANBOD.md).
