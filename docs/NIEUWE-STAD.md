# Een nieuwe stad inladen

Er zijn drie manieren om aan een stad te komen.

| | **Live** | **Script** | **Volledig** |
|---|---|---|---|
| Wanneer | de stad bestaat nog niet en de speler wil er nu heen | de maker zet een stad in het spel | een stad die moet kloppen tot in detail |
| Wie doet wat | de browser van de speler bouwt de stad op | de maker draait één commando | een mens die de stad kent, samen met een taalmodel-agent |
| Wat je krijgt | een eenvoudige stad om meteen in rond te gaan | een speelbare stad uit open data, met de meeste spellen | herkenbare plekken, nagelopen winkels, openbaar vervoer, eigen spelplekken, namen en sfeer |
| Hoe lang | spelen na ongeveer een halve tot anderhalve minuut, de rest komt erbij (gemeten, zie Live) | enkele minuten voor 2 × 2 km (gemeten, zie Route 1) | dagen tot weken (schatting, niet gemeten) |
| Nodig | alleen de browser en internet | Python 3, Node, internet, een paar GB schijfruimte | wat bij Script staat, Chrome of Chromium, tijd van de maker, liefst eigen foto's |
| Voorbeeld | | `game/steden/ijsselstein/` | `game/steden/nieuwegein/` |

- **Live:** zie "Live: in de browser".
- **Script:** zie "Route 1. Direct: één commando".
- **Volledig:** begin met Script en volg daarna `docs/STAD-UITWERKEN.md`, met de opdracht uit `docs/STAD-AGENT.md`. "Naslag" hieronder zegt wat er allemaal in een stad kan.

Script en Volledig werken nu alleen voor Nederland, omdat ze bouwen op de BGT, het AHN en de 3D Basisvoorziening.

Lees voor de opbouw van de engine `docs/ENGINE.md` en voor de spellen `docs/SPELLEN.md`.

## Live: in de browser

Een stad die nog niet bestaat, maakt het spel zelf in de browser. Kies bij de stadskiezer "Een andere plek…" en typ een plaats of adres, of open `?plek=<breedte>,<lengte>`. Extra: `&km=1`, `1.5` of `2` voor alleen een vierkant van die maat, `&naam=…` voor de naam en `&opnieuw=1` om opnieuw te bouwen.

In Nederland komen de gegevens uit de BGT, de 3D Basisvoorziening, het AHN, de luchtfoto en OpenStreetMap. Daarbuiten uit OpenStreetMap en Terrain Tiles; hoogtes en daken zijn daar vaak geschat. Antwoordt een bron niet, dan gaat de bouw door met wat er wel is.

**Welk gebied.** Je krijgt altijd de hele plaats waar het beginpunt in ligt, op elk apparaat. In Nederland volgens de officiële straatlijst (BAG, via de Locatieserver van PDOK), daarbuiten volgens de plaatsgrens uit OpenStreetMap (Nominatim) en de straten met een naam daarbinnen. Ligt er veel buitengebied omheen, dan alleen de bebouwde kom en de kernen die erbij passen. Er zijn twee eerlijke grenzen: 300 km² (`MEEST` in `bouw.js`) en buiten Nederland 12 km vanaf het beginpunt (`VERSTE`). Is er geen plaatsgrens te vinden, dan wordt het een vierkant van 5 km.

**Eerst spelen, de rest laadt bij.** De stad bestaat uit vakken van 1250 m. Wat binnen 1300 m van het beginpunt ligt (op een tablet of telefoon 350 m) wordt meteen helemaal gemaakt; dan begint het spel. De andere vakken maakt `doorbouwen.js` terwijl er gespeeld wordt, wat dicht bij de speler ligt eerst. Het wegennet, de straatnamen, de haltes en de kaart zijn vanaf het begin van de hele plaats. Ga je naar een stuk dat er nog niet is, dan krijgt dat voorrang en staat er "Even laden". `game/engine/wereld/vakken.js` haalt vakken op die dichtbij komen en gooit ze uit het geheugen als je ver weg bent. Een spel dat ergens heen gaat wacht met `stroomKlaar(x, z)`; dat wacht ook op het vak.

Per vak staat er één opdracht (`bouw/a_b.bin`) en later één bestand (`data/vak_a_b.bin`) in de opslag. Sluit je het spel halverwege, dan gaat het bouwen de volgende keer verder zonder de kaart opnieuw op te halen.

**Wat er in komt.** Naast grond, panden en wegen: het gebruiksdoel van elk pand (BAG) voor het soort gevel, winkels en horeca met hun naam (OpenStreetMap, zonder logo), lijnen op sportvelden en tussen parkeervakken, bomen, hagen, hekken, lantaarns en banken. Een straat die nog niet op de grondkaart staat wordt uit het wegennet gebouwd (`aankleding.js`).

**Controle op straten.** Een weg zonder naam krijgt zijn naam uit de straatlijst, en een straat die OpenStreetMap mist komt erbij als er verharding ligt. Na het bouwen wordt elke straatnaam uit de bronnen in het wegennet opgezocht. De uitkomst staat in de console en bij `straten` in `stad.json`, met per ontbrekende straat de reden: nog niet aangelegd, of op de kaart onder een andere naam.

Het werk gebeurt in een hulpdraad (`game/engine/maak/werker.js`), die de vakken over andere hulpdraden verdeelt. De stad blijft in de browser bewaard: de tweede keer start hij meteen. Alle live gemaakte plekken samen krijgen hooguit de helft van de ruimte die de browser geeft, met een maximum van 8 GB (tablet en telefoon 1,5 GB); reken op 7 tot 14 MB per km². Is het vol, dan verdwijnt eerst de oudste andere plek en daarna de vakken van deze plaats die het verst weg liggen; die worden opnieuw gemaakt als je ernaartoe gaat. Verander je de bouw, verhoog dan `VERSIE` in `game/engine/maak/live.js`; bewaarde plekken worden dan opnieuw gemaakt.

Een live stad heeft geen eigen, nagemaakte plekken. Wil je die wel, gebruik dan het script. Treinen zijn er wel: ligt er spoor, dan rijden er treinen met overwegen, en in Nederland komt er een station op de echte plek, met perrons en vertrekborden, en vertrekken de treinen op de tijd van het bord.

**Bus en tram** komen er vanzelf bij als er minstens één lijn met twee haltes op de kaart ligt (in een dorp is één halte en de rit tot de rand genoeg); dan staat Tram en bus in het menu. Zo gaat het (`game/engine/maak/ov.js`):

- **Lijnen en haltes** komen uit OpenStreetMap, met één vraag voor de rechthoek van de stad. De wegen van een lijn worden achter elkaar gelegd, een gat gaat over het wegennet, en op de rand wordt de lijn geknipt. Een bus die doorrijdt krijgt daar de halte "Richting" met zijn eindbestemming.
- **Tijden** komen uit Transitous, met vier vragen per stad (overdag, ochtendspits, avond en zondag, steeds één uur). Dat uur wordt herhaald in zijn dagdeel. Tijdens het spelen wordt er niets meer gevraagd. Vraag deze dienst niet vaker dan nodig: hij is van vrijwilligers en alleen voor open, niet-commerciële projecten (voorwaarden: https://transitous.org/api/).
- **Geschat** zijn de tijden als Transitous niet antwoordt of een lijn niet kent, zoals nachtbussen: uit afstand, toegestane snelheid en halteertijd. In `stad.json` staat dan `ovTijden: 'geschat'` of `'deels'`, anders `'echt'`.
- **Wat afvalt** staat met de reden in de uitvoer van de bouw (`ov.weg`): te weinig haltes op de kaart, geen lijnnummer, niet op het wegennet. Metro en veerpont doen nog niet mee.
- Antwoordt OpenStreetMap niet, dan komt de stad er zonder bus en tram, en wordt hij later nog eens geprobeerd.

De kaartgegevens van OpenStreetMap komen van gedeelde, gratis servers (Overpass en Nominatim). Voor een site met veel spelers is een eigen server of tussenopslag nodig; de adressen staan bovenin `game/engine/maak/bronnen.js`.
### Gemeten

Op één Mac met een snelle verbinding, 29 december 2026, steeds de hele plaats. "Spelen" en "alles klaar" tellen vanaf het openen van de pagina. Geheugen is het werkgeheugen van de pagina als alles klaar is.

| Plek | Maat | Straten met naam (in de stad / in de bronnen) | Spelen | Alles klaar | Geheugen |
|---|---|---|---|---|---|
| Veenendaal | 22 km² | 820 / 822 | 48 s | 49 s | 1,1 GB |
| Utrecht | 78 km² | 3280 / 3368 | 97 s | 162 s | 1,1 GB |
| Heerde, op telefoonmaat | 17 km² | 213 / 215 | 22 s | tussen 36 en 82 s | 0,6 GB |
| Gent (België) | 51 km² | 1709 / 1729 | ongeveer 165 s | 314 s | niet goed gemeten |

Gent is gemeten terwijl de computer ook ander zwaar werk deed. Buiten Nederland hangt het laatste deel af van de gratis kaartservers van OpenStreetMap: na veel vragen op één dag laten die je wachten, en dan duurt het veel langer. De telefoonmaat is een klein scherm met de lichte stand op dezelfde Mac; op een echte telefoon is niet gemeten.

**Budget.** `BUDGET` in `doorbouwen.js` (150 seconden) zegt hoe lang een hele plaats mag duren. Tot dan werkt de bouwer met meer hulpdraden, daarna gaat hij rustiger door tot alles er is. Er vervalt niets.

---

## Route 1. Direct: één commando

```
python3 -m pip install -r tools/requirements.txt        # één keer
python3 tools/maak_stad.py direct ijsselstein --naam "IJsselstein" --plek 52.0200,5.0428 --km 2
node tools/serve.mjs
```

Open daarna `http://localhost:8080/?stad=ijsselstein`.

- `--plek` is het midden: breedte en lengte, of een plaatsnaam of adres (`--plek "Neude Utrecht"`). Bij een naam zoekt het script een plein of kerkstraat in die plaats. Kijk naar de regel `Gevonden: …` en geef coördinaten als dat niet de plek is die je bedoelt.
- `--venster x,z,breedte,hoogte` kiest een eigen rechthoek in plaats van een vierkant (meters vanaf de oorsprong, z = zuid, stappen van 250).
- `--km` is de zijde van het vierkant. Het script maakt er hele tegels van 250 m van. Standaard 2; getest tot 2.
- Het id is de naam van de map en van het adres: kleine letters, cijfers en streepjes.

### Wat het commando doet

Tweeëntwintig stappen, in deze volgorde. Wat klaar is wordt de volgende keer overgeslagen.

| Stap | Doet | Bron |
|---|---|---|
| raster | luchtfoto en hoogtekaart | Beeldmateriaal Nederland, AHN |
| bgt | grond, water, panden, straatmeubilair | BGT |
| borden * | echte verkeersborden met plek en richting | NDW |
| snelweg * | ingemeten strepen, pijlen, vangrails, portalen, matrixborden, lichtmasten, hectometerborden en rijstroken van de rijkswegen; ligt er geen rijksweg, dan slaat het script dit over | Rijkswaterstaat |
| drukte * | inwoners per hectare | CBS |
| automix * | soorten en kleuren auto's (landelijk) | RDW |
| kunst * | beelden en monumenten | Wikidata |
| ov * | spoorlijnen, perrons, overwegen, haltes en de dienstregeling | OpenStreetMap, OVapi |
| overture | wegen, adressen, zaken | Overture Maps (OpenStreetMap, BAG) |
| gebouwen, uitpakken | gebouwmodellen | 3D Basisvoorziening |
| terrein | maaiveld, waterpeil, bruggen, tunnels | |
| panden | gevels en daken | |
| winkels | zaken aan de gevels | |
| grond | straten, stoepen, groen, belijning | |
| openen | winkels openknippen | |
| dingen | bomen, meubilair, hekken, wegennet, vaarroutes | |
| spoor * | trams en treinen op hun spoor, perrons en overwegen | |
| regeling * | dienstregeling, en de buslijnen over de weg | OVapi |
| tegels | alles in tegels van 250 m | |
| muren | open gevels dichtzetten | |
| hemel | licht en schaduw | |
| plekken | begin, races, kartbanen, vliegringen, sterren, depot | |

\* Mag mislukken. Het script meldt dan "overgeslagen, de stad werkt ook zonder" en gaat door.

Aan het eind hoogt het de versie van de stad op, zet het de stad in `game/steden/steden.json`, maakt het `pack.json` en controleert het de uitkomst.

### Handig om te weten

- `python3 tools/maak_stad.py direct <id>` nog eens draaien gaat verder waar het bleef. Met alles klaar duurt dat minder dan een seconde.
- `--opnieuw <stap>` doet die stap en alles erna opnieuw. `--praat` toont alles wat de stappen melden.
- Wijzig je een script in `tools/`, dan rekent het commando vanaf die stap opnieuw.
- Een andere plek of maat bij dezelfde stad haalt de brongegevens opnieuw op.
- De brongegevens komen in `work/data-<id>` (buiten git). Met `NG_DATA=<map>` kies je een andere plek; neem een snelle schijf. Na afloop mag die map weg als je niets meer wijzigt.
- Weer verwijderen: de map `game/steden/<id>/` en de regel in `game/steden/steden.json`.

### Duur en grootte

Gemeten op één Mac met een snelle verbinding, op 28 december 2026.

| Stad | Maat | Duur | Stad | Brongegevens |
|---|---|---|---|---|
| IJsselstein | 2 × 2 km | 3 min 41 s | 23 MB, 82 bestanden | 1,0 GB |
| Schiermonnikoog (proef, weer verwijderd) | 1 × 1 km | 1 min 19 s | 5 MB | 0,3 GB |

De ophaaltijden hangen af van de bronservers en van je schijf. Op een trage externe schijf duurde alleen de stap `raster` al ruim zes minuten. Het script rekent vooraf met 1 GB plus 0,3 GB per km² en stopt als dat niet past.

### Nodig

- Python 3 met de pakketten uit `tools/requirements.txt`. Getest met Python 3.14.
- Node met npm. Het script haalt zelf `meshoptimizer` op in `work/npm`. Getest met Node 26.
- Internet. Geen sleutels of accounts.
- macOS of Linux. Alleen macOS is getest. Windows werkt niet: de rekenstappen gebruiken `fork`.

### Wat je krijgt

Gezien in IJsselstein:

- Woonwijken, een winkelstraat met etalages en inrichting, een fabriek, een kerk, grachten met kades, bruggen, parken, tuinen en verlichte ramen in de avond.
- Rondlopen, straatrace, karten, samen op één scherm, politie, brandweer, ambulance, vliegen, vleugelpak en slopen. De rooktest slaagt: alle tien starten zonder fouten.
- 168 zaken aan de gevels en de echte verkeersborden op hun plek.
- Meer mensen en auto's in dichte wijken dan aan de rand.
- Waar de BGT geen straatmeubilair heeft, vult het script aan langs de echte straten: lantaarns, naamborden, banken, paaltjes, brievenbussen, fietsenrekken, speeltoestellen. Dat is een schatting, niet de echte plek. Zet `"aanvullen": false` in `pijplijn.json` als de BGT van je gemeente volledig is.

### Wat je niet krijgt

- Zeker openbaar vervoer. Of Tram en bus in het menu staat, hangt af van de stappen `ov`, `spoor` en `regeling`; die mogen mislukken. De dienstregeling is een bestand van ongeveer 230 MB voor heel Nederland.
- De fotodrone, telefoonmissies, markt, schepen, stallingen, wijknamen en titelbeelden.
- Een nagelopen winkellijst. Namen en plekken komen uit Overture en kunnen verouderd zijn. Een filter op naam laat weg wat niet in een spel voor kinderen hoort; dat filter is niet waterdicht. **Loop `data/winkels.json` na voordat je de stad openbaar maakt.**
- Winkelcentra vanbinnen, kleur en materiaal per buurt, een gemeentegrens.
- Het ziekenhuis voor het ambulancespel is een gekozen gebouw, geen echt ziekenhuis.

### Beperkingen

- Buiten het vierkant ligt vlak grasland tot de horizon, ook waar in het echt stad of water is. Wegen houden op aan de rand.
- Het venster moet gebouwen en genoeg wegen hebben. Zonder gebouwen stopt het bij `terrein` met een duidelijke melding.
- Races en kartbanen gaan over gewone straten en zijn niet stuk voor stuk nagereden.

### Als het misgaat

- Een bron antwoordt niet: na ongeveer een halve minuut stopt het met `GESTOPT: …`, met adres en reden. Wat binnen is blijft staan; hetzelfde commando gaat verder.
- Een andere fout: je ziet de laatste regels en het pad van het logboek (`<brongegevens>/logboek/<stap>.txt`).

### Controleren

```
node tools/compileer.mjs test <id>          # statische controles en de rooktest in een browser
node tools/test/rook.mjs <id> --beeld <map> # ook een schermbeeld per spel
```

Loop daarna de controlelijst onderaan dit document langs.

---

## Naslag: wat er in een volledige stad kan

De volgorde en de controles staan in het draaiboek, `docs/STAD-UITWERKEN.md`; `python3 tools/stadstatus.py <id>` zegt waar een stad staat. Hieronder staat per onderdeel (laag) wat het doet, welke bestanden en sleutels erbij horen en wat het ongeveer kost. Zo is Nieuwegein gemaakt.

De tijden zijn **schattingen** voor iemand die kan programmeren maar de engine nog niet kent. Ze zijn niet gemeten.

### Vooraf

**Drie bestanden sturen een stad.**

| Bestand | Voor wie | Inhoud |
|---|---|---|
| `game/steden/<id>/stad.json` | het spel en de scripts | naam, plek, venster, speelplekken, wijken, gaten |
| `game/steden/<id>/pijplijn.json` | alleen de scripts in `tools/` | uitzonderingen bij het maken van de tegels |
| `game/steden/<id>/stad.js` | alleen het spel | nagebouwde gebouwen en eigen gedrag |

**Twee assenstelsels.** Dit gaat snel mis.

- In het spel en in `stad.json`: x = oost, z = **zuid**, y = hoogte, in meters vanaf de oorsprong `rd`.
- In `pijplijn.json` en `grens.json`: x = oost, y = **noord**. Dus y = −z.
- Vakken in `wijken`, `rand`, `lampen`, `bakken`, `raadgevels`: `[x0, z0, x1, z1, …]`.
- Vakken in `gaten.grond`, `pand`, `hek`, `eigen`, `ingericht`, `holte`: `[x0, x1, z0, z1, …]`.
- `gaten.dingen`: straatmeubilair uit de kaart dat weg moet waar je zelf iets bouwt, per soort: `{ "bank": [[x0, x1, z0, z1]], "lamp": [] }`.
- `gaten.perron`: `[x0, z0, x1, z1, vloer, begin, eind]`.

**Opnieuw bouwen.** Na een wijziging in `pijplijn.json` of een script draai je de stappen opnieuw:

```
python3 tools/maak_stad.py direct <id> --opnieuw <stap>     # een stad van route 1
python3 tools/maak_stad.py build <id> --draai               # een stad met eigen init, zoals Nieuwegein
```

`direct` weigert Nieuwegein, omdat het de met de hand gemaakte gegevens zou overschrijven. Losse scripts draai je met `STAD=<id> python3 tools/<script>`. **Zonder `STAD` werkt elk script op Nieuwegein.**

De brongegevens van Nieuwegein zitten niet in de repository. De pijplijn is na de laatste aanpassingen niet opnieuw voor Nieuwegein gedraaid; de uitkomst hoort gelijk te zijn, maar dat is alleen in de code nagelezen.

### Laag 1. Basis uit open data

Route 1. Wil je de gemeentegrens als rand van het speelgebied, begin dan met `python3 tools/maak_stad.py init <id> --naam "…" --plek <breedte>,<lengte> --grens` en daarna `build <id> --draai`.

### Laag 2. Grens en speelgebied

- **In het spel:** waar de stad ophoudt, met een eigen zin per kant.
- **Bestanden:** `grens.json` (veelhoek van de gemeente), `pijplijn.json` → `speelCirkel`, `stad.json` → `venster`, `rand`.
- Het speelgebied is de gemeente plus 100 m. Met `speelCirkel` komt daar een cirkel rond de oorsprong bij. Zonder `grens.json` is het hele venster speelgebied.
- `rand`: `[x0, z0, x1, z1, "tekst"]`. De tekst verschijnt als je daar tegen de grens komt.
- **Tijd:** een uur.

### Laag 3. Uitzonderingen in de pijplijn

- **In het spel:** bruggen, sluizen, masten en doorgangen kloppen.
- **Werkwijze:** bouw eerst zonder. Loop of vlieg de stad door en noteer wat raar is. Vul een sleutel in `pijplijn.json` in en bouw vanaf die stap opnieuw.
- **Voorbeelden uit Nieuwegein:** onder de hefdeuren van de sluis moet water liggen; windmolens en hoogspanningsmasten worden anders bomen; in een sluiskolk meet de hoogtekaart schepen, dus daar geldt een vast waterpeil.
- Alle sleutels staan in de tabel verderop.
- **Tijd:** een dag, meer bij veel kunstwerken.

### Laag 4. Wijken, lampen, bakken, gevels

Sleutels in `stad.json`. Bij elk vak telt het eerste dat past; zet kleine vakken dus vóór grote.

- `wijken`: `[x0, z0, x1, z1, "Galecop"]`, de wijknaam op het scherm.
- `lampen`: `"sier"`, `"erf"` of `"grijs"`; anders de rode mast.
- `bakken`: `"rood"`.
- `raadgevels`: `[x0, z0, x1, z1, "glas"|"steen"|"zand", nx0, nx1, nz0, nz1]`, de soort gevel rond een plein.
- **Tijd:** een paar uur.

### Laag 5. Kleur en materiaal per buurt

- **In het spel:** gevels en bestrating krijgen de kleur en het materiaal van de buurt.
- **Bestanden in `data/`:** `gevelkleur.png`, `gevelmat.png`, `straatkleur.png`, `straatmat.png`, en `"kleurkaarten"` in de lijst `lagen` van `stad.json`. Zonder deze kaarten volgen de kleuren uit bouwjaar en soort pand.
- **Scripts:** `tools/straat_analyse.py` maakt alle vier uit een map met straatfoto's en een `manifest.json` (`{"streets": [{"name", "slug", "road_classes", "shots": [{"status": "OK", "file", "pano_local": [x, z], "heading", "index"}]}]}`).
- **Let op.** Voor Nieuwegein zijn deze kaarten afgeleid uit straatbeelden van Google Street View; dat staat in `game/licenties.txt`. **Doe dat niet na en neem de vier kaarten niet over voor een andere stad.** Gebruik eigen foto's of een bron met een vrije licentie. Met andere foto's is het script niet uitgeprobeerd.
- **Tijd:** eigen foto's maken kost dagen. Zonder kaarten kost het niets.

### Laag 6. Gaten in de kaart

De automatische kaart maakt plaats voor wat je zelf bouwt. Sleutel: `stad.json` → `gaten`.

| Onderdeel | Vorm | Wat het doet |
|---|---|---|
| `grond` | `[x0, x1, z0, z1, …]` | gat in de grond (inrit, onderdoorgang) |
| `pand` | `[x0, x1, z0, z1, hoogte]` | gat in gevels en daken |
| `kaaldak` | vak | geen zonnepanelen en kasten op het dak, bijvoorbeeld op een viaduct dat in de bron een pand is |
| `hek` | vak | hekken en muurtjes uit de bron vervallen |
| `eigen` | vak | hier komt een eigen gebouw in plaats van het pand |
| `ingericht` | vak | geen automatische losse spullen |
| `holte` | `[x0, x1, z0, z1, vloer, plafond]` | ruimte onder de grond of onder een plein |
| `binnengevel` | `{vak, rond, kelder}` | gevels onder een dak krijgen geen buitenkant |
| `hekopening` | `[x0, x1, z0, z1, hoogte]` | opening in een schutting |
| `perron` | zie hierboven | perronrand; muurtjes erboven vervallen |

`pijplijn.json` → `eigenpand` haalt een pand al bij het bouwen van de tegels weg. `stad.json` → `gevelstukken` zet losse gevels neer die de kaart niet kent: `['flat' | 'poort' | 'gat', x0, z0, x1, z1, …]`.

**Tijd:** een paar uur per plek, samen met laag 7.

### Laag 7. Nagebouwde gebouwen en binnenruimtes

- **In het spel:** wat de kaart niet weet. In Nieuwegein: Cityplaza vanbinnen, de parkeergarage, de lift, de molen, het fort, bruggen en windmolens in de verte.
- **Bestand:** `stad.json` → `"code": "stad.js"`.
- **Let op:** code van een stad die van elders komt draait nooit. Nagebouwde plekken werken alleen in een stad die bij het spel zit.
- De stad mag alles van de engine gebruiken. De engine kent de stad nooit bij naam (`tools/test/lagen.py` controleert dat).

`stad.js` voert bouwfuncties in en meldt ze aan bij haken (`game/engine/kern/haken.js`; de tabel staat in `docs/ENGINE.md`). Een klein voorbeeld is de molen (`game/steden/nieuwegein/molen.js`, 91 regels):

```js
// stad.js
import { buildMolen, spinMolen } from './molen.js';
haak('bouwLaat', sc => { buildMolen(sc); });
haak('omgeving', dt => { spinMolen(dt); });
```

Wat je daarvan overneemt:

1. Plek en maat komen uit de BAG en de hoogtemeting.
2. Het bestaande pand haal je weg met `eigenpand` in `pijplijn.json` (let op: y = −z).
3. Bouw met `GB` en `propMat` (`game/engine/bouw/geo.js`).
4. Muren waar je tegenaan loopt maak je met `addSeg`, pas als de tegel er is (`opTegel`).
5. Maak je later een nieuw materiaal, roep dan `warmOp` aan; anders hapert het spel.
6. Schrijf je in een `Veel` (veel dezelfde voorwerpen), roep daarna `klaar()` aan; anders gaat de wijziging niet naar de videokaart.

**Gegevens:** eigen foto's, plattegronden die je mag gebruiken, hoogte uit het AHN.
**Tijd:** een klein object een halve tot een hele dag. Een winkelcentrum vanbinnen: weken.

### Laag 8. Overdekte straten

- **Bestand:** `stad.json` → `"hal": "dak.js"`. Dit wordt vóór het spel geladen, omdat het licht in de shaders wordt gebakken.
- **Een `dak.js` geeft terug:** `bereik(x, z)`, `voet([x, , z])`, `plafond(x, z, y)` en `glsl` met `float hal(vec3)` en `vec3 halLicht(vec3, vec3)`.
- In die shadercode geen const-arrays, uniform-arrays, structs of `#if`.
- Ook nodig: `gaten.binnengevel` en `gaten.holte`, en in `pijplijn.json` de sleutels `winkelcentrum`, `koepel`, `voorhal` en `trap`.
- **Tijd:** een tot enkele dagen.

### Laag 9. Winkels, logo's, etalages

- **Automatisch (route 1):** zaken uit Overture aan de gevel van hun pand, met een verzonnen huisstijl per naam.
- **Nagelopen:** een eigen lijst in `tools/winkels/`, genoemd in `pijplijn.json` → `winkellijst`. Vorm per regel: `merk|naam|soort|straat nummer|breedte`, straat in kleine letters.
- **Een winkelcentrum:** een bestand zoals `tools/winkels/cityplaza.json` met vloer, puien en gangen, genoemd in `winkelcentrum`. `winkelcentrumVak` houdt de automatische zaken daar weg.
- **Huisstijl per merk:** `tools/winkels/merken.txt` en `letters.txt`. Etalagebeelden (`tools/etalage/`) en waren (`tools/waren/`) zijn van alle steden.
- **Logo's.** `tools/logos.py` maakt één vel voor alle steden en draait alleen voor Nieuwegein. Namen en logo's van winkels zijn van hun eigenaars en vallen niet onder de licentie van dit project (`NOTICE`). Gebruik voor een eigen stad letters uit een vrij lettertype en haal een naam weg als de eigenaar dat vraagt.
- **Gegevens:** liever Overture en OpenStreetMap en wat je zelf ter plekke noteert dan websites zonder licentie.
- **Tijd:** automatisch een minuut. Nalopen een dag per winkelstraat. Een winkelcentrum met plattegrond: weken.

### Laag 10. Openbaar vervoer

- **Vanzelf:** de stappen `ov`, `spoor` en `regeling` halen op wat er in het venster rijdt, leggen trams en treinen op hun spoor, maken `data/ov.json` en zetten `"ov": true`. Los: `STAD=<id> python3 tools/ov.py [gtfs-nl.zip]`. De live-functies in `api/` horen bij de standaardstad.
- **Nakijken:** lukt een stap niet, dan werkt de stad ook zonder. De eerste keer wordt de landelijke dienstregeling gedownload; daarna delen alle steden die. Kijk in `logboek/spoor.txt` en `logboek/regeling.txt` of haltes dicht bij de route liggen en busroutes voor meer dan 95% op de rijbaan. Moet een hele tramlijn op de kaart, kies dan zelf het gebied met `--venster x,z,breedte,hoogte`.
- **Namen:** `tram.eindpunt`, `tram.kort`, `tram.einde`, `bussen`, `drukkeHaltes`.
- **Eigen tramroutes:** een stad met `tram` in `pijplijn.json` (Nieuwegein) houdt die; `tools/bronnen/ov_spoor.py` legt ze anders zelf.
- Haltenamen: `pijplijn.json` → `tramHaltes`. Perronranden: `stad.json` → `gaten.perron`.
- De trambediening is bewerkt naar ratikka; die bestanden vallen niet onder de licentie van dit project (`NOTICE`).
- **Tijd:** alleen bussen uit GTFS een dag. Trams op eigen spoor meerdere dagen.

### Laag 11. Verkeer en matrixborden

- `rijdt` (`links` of `rechts`) en `dichtheid` (inwoners per km²) in `stad.json`.
- `data/drukte.png` maakt het per buurt drukker of rustiger; `data/borden.json` zet de echte verkeersborden neer. Beide komen uit route 1 en staan in `lagen`.
- Eigen cijfers voor soorten en kleuren auto's: `stad.json` → `automix: {soorten: {hatch, estate, suv, van}, kleuren: [[r, g, b, aandeel]]}`. Zonder gelden de landelijke cijfers van de RDW.
- Strepen en vangrails: `data/snelweg.json` (laag `snelweg`) komt ook uit route 1. Zonder dat bestand meet het spel ze zelf op het asfalt.
- Matrixborden: `STAD=<id> python3 tools/weg.py <msi_shapefiles.zip> <meetlocaties.xml.gz>` (opendata.ndw.nu). `pijplijn.json` → `wegvak` zegt welke snelwegen erbij horen.
- **Tijd:** een uur.

### Laag 12. Speelplekken

`STAD=<id> python3 tools/spelplekken.py` kiest plekken op het wegennet. Wat er al staat blijft staan; `--toon` laat eerst het voorstel zien. Daarna maak je het met de hand mooier. Een spel verschijnt alleen als de stad zijn lijst heeft.

| Sleutel in `stad.json` | Vorm | Spel of onderdeel | Automatisch |
|---|---|---|---|
| `races` | `{id, naam, rondes, prijs[4], wp[[x,z]]}` | Straatrace | ja |
| `kartbanen` | `{id, naam, tekst, ronden, uur, weer, sz, p}`; `p` = `"x,z,breedte"` in decimeters | Karten | ja |
| `ringen`, `vliegstart` | `[x, hoogte, z]` | Vliegen | ja |
| `boeven` | `{title, suspect, car, col}` | Politie | ja |
| `ziekenhuis` | `{x, z, dx, dz, naam, adres}` | Ambulance | ja |
| `sterren` | `[x, z]` | sterren zoeken | ja |
| `depots` | `[naam, x, z]` | pakketten | één |
| `start`, `startWeg` | `[x, z]` | beginpunt | ja |
| `vleugelpak` | `[{id, naam, hoog, naar: [x, z], uit: [dx, dz]}]` | Vleugelpak | nee (het spel kiest zelf sprongen) |
| `fotoplekken` | id's uit `plekken` | Fotodrone (zonder deze lijst zoekt het spel zelf plekken) | nee |
| `ov` | `true` | Tram en bus | nee |
| `plekken` | `[id, naam, x, z, straal, tekst]` | ontdekken, verrekijker, missies | nee |
| `missies` | `{id, naam, beller, lijn, pickup, deliver, opties[]}` | telefoonmissies | nee |
| `fietsrondes` | `[id, naam, [[x,z]], tekst]` | fietsrit op tijd | nee |
| `brandkranen`, `vaten`, `derbyvaten` | `[x, z]` | brandkranen en vaten | nee |

`data/kunst.json` (naam, plek en maker van beelden en monumenten) is een goed begin voor `plekken`. Staat `'kunst'` in `lagen`, dan tekent de engine ze ook: een sokkel met een eenvoudige vorm en een naamplaatje. Het vrije spel maakt er in een stad zonder eigen `plekken` zelf plekken om te ontdekken van.

**Tijd:** automatisch seconden. Nalopen en mooi maken: een tot twee dagen, vooral de teksten bij de plekken.

### Laag 13. Namen

In `stad.json`, met de hand: `naam`, `inwoner`, `schepenNamen`, `firmas` (`{bloemen, opslag[2], koel, bouw, verhuis, bakker, drank, pakket, teken, net[2]}`, op vrachtwagens en busjes; `teken` is de korte tekst in het rondje, `net` naam en leus van het glasvezelbusje), `bussen`, `wijzers` (`[naam, x, z]`, wegwijzers; route 1 vult die al), `wijnen`, `drift`. Ontbreekt iets, dan is er een gewone waarde of blijft het weg. **Tijd:** een uur.

### Laag 14. Kleine dingen op de kaart

`markt` (`{x, z, n, stap, half}`), `schepen` (`[x, z, y of null, richting]`), `stallingen` (`[x, z, "P1" of "F"]`), `regenboog`, `fontein`, `vuurwerk`, `spuiterij`, `dinos`. **Tijd:** een paar uur.

### Laag 15. Geluid en omroep

Muziek en geluiden zijn voor alle steden (`docs/AUDIO.md`). Per stad maak je een omroep zoals `omroep.js`, aangeroepen vanuit de eigen code. **Tijd:** een paar uur.

### Laag 16. Grappen en verborgen dingen

`fun.js` en `grappen.js`, aangemeld bij de haken `pret`, `teken` en `code`. Het spel is ook voor kinderen: geen bloed, mensen worden niet aangereden, geen grappen over echte personen. Doe dit als laatste. **Tijd:** dagen.

### Laag 17. Titelbeelden

`titelbeelden`: `{d` duur, `u` uur, `f` beeldhoek, `a`→`b` weg van de camera, `k`→`l` weg van het kijkpunt`}`; punten zijn `[x, y, z]`. Zonder lijst draait de camera rond de oorsprong. **Tijd:** een paar uur.

### Alle sleutels van pijplijn.json

Coördinaten: x = oost, y = noord.

| Sleutel | Vorm | Wat het doet |
|---|---|---|
| `aanvullen` | `false` | geen geschat straatmeubilair (de BGT is volledig) |
| `speelCirkel` | straal in meters | speelgebied is ook alles binnen deze cirkel rond de oorsprong |
| `hefdeur` | `[[x, y], …]` | sluisvlak binnen 2 m van zo'n punt wordt water |
| `waterHoogte` | `[[x, y, NAP], …]` | vast waterpeil voor het watervlak om dit punt |
| `windmolen`, `hoogmast` | `[[x, y], …]` | geen begroeiing binnen 9 of 15 m |
| `hoogExtra` | `[[x, y, straal], …]` | idem, eigen straal |
| `hefdeurBalken` | `[[x, y, ux, uy, straal], …]` | idem, langs een lijn |
| `plof` | `[x, y, getal]` | haalt grote overbruggingsdelen bij dit punt weg |
| `eigenpand` | `[[x, y], …]` | het pand om dit punt wordt niet gebouwd; dat doet het spel zelf |
| `vrijeDeur` | `[x0, x1, y0, y1]` | geen bomen in dit vak |
| `metselkade` | `[x0, y0, x1, y1]` | in dit vak zijn kades van metselwerk in plaats van damwand |
| `stadhuis` | `[x, y]` | het pand op dit punt krijgt de stijl van een stadhuis |
| `winkelstraal` | meters | alleen binnen deze afstand van de oorsprong wordt een pand met drie of meer zaken een winkelpand |
| `winkellijst` | bestandsnaam in `tools/winkels/` | nagelopen zaken |
| `winkelWeg` | reguliere expressie op de naam | zaken uit Overture die je in deze stad niet wilt zien; het filter voor wat niet in een spel voor kinderen hoort geldt altijd |
| `merkenVan` | x | ten oosten hiervan komen bekende merken alleen uit de nagelopen lijst |
| `winkelcentrum` | bestandsnaam in `tools/winkels/` | vloer, puien en gangen van een winkelcentrum |
| `winkelcentrumVak` | `[x0, y0, x1, y1]` | daarbinnen geen automatische zaken |
| `koepel` | `[x, y, straal]` | glazen koepelhal |
| `voorhal`, `trap` | veelhoek | voorhal en trap van het winkelcentrum |
| `spoor` | lijst van soorten | welke sporen rails krijgen; standaard `light_rail`, `tram` en `standard_gauge` |
| `tram` | benoemde punten | de punten waartussen de tramroutes van Nieuwegein gelegd zijn |
| `tramHaltes` | `[[naam, x, y], …]` | naam van elk perron: de dichtstbijzijnde halte |
| `vaarwegen` | lijst van namen | alleen deze wateren krijgen vaarroutes; zonder lijst elk benoemd kanaal en elke rivier |
| `wegvak` | `[west, zuid, oost, noord]` in graden | waar de snelwegen met matrixborden liggen |

`pijplijn.json` gaat niet mee in `pack.json`.

---

## Controlelijst: is mijn stad af?

```
python3 tools/maak_stad.py check <id>
node tools/compileer.mjs test <id>
node tools/compileer.mjs pack <id>
node tools/serve.mjs 8080                 # daarna http://localhost:8080/?stad=<id>
```

Beelden om na te kijken, naast de luchtfoto: `node tools/nakijken.mjs <id>`.

Handig in het adres: `?gl` (WebGL), `?q=laag|middel|hoog`, `?sz=nu`, `?offline`. F3 toont de prestaties.

Algemeen:

- [ ] Geen fouten in de console.
- [ ] Je begint op de rijbaan of stoep, niet in een muur.
- [ ] Loop en rijd door elke wijk: gaten, zwevende daken, bomen op de weg, muren dwars over een straat.
- [ ] Elke brug, tunnel en sluis een keer over en onderdoor.
- [ ] Water: varen en zwemmen.
- [ ] De rand aan alle kanten.
- [ ] Nacht, regen, winter.
- [ ] Winkels: juiste gevel, leesbare naam, deur werkt, geen namen die er niet horen.
- [ ] Elke nagebouwde plek: naar binnen, naar buiten, trappen, lift, botsen.

Per spel:

- [ ] Rondlopen: sterren bereikbaar, plekken worden ontdekt.
- [ ] Straatrace en samen op één scherm: elke ronde helemaal uitrijden.
- [ ] Karten: elke baan, geen muren in de ideale lijn.
- [ ] Tram en bus: elke lijn van begin tot eind.
- [ ] Politie, brandweer, ambulance: een paar meldingen; aankomen bij de ingang van het ziekenhuis.
- [ ] Vliegen: alle ringen, opstijgen en landen.
- [ ] Fotodrone: elke fotoplek in beeld te krijgen.
- [ ] Menu: alleen spellen die echt werken; titelbeelden kijken niet in een muur.

Op een tablet:

- [ ] Aanraakknoppen, niets valt buiten beeld.
- [ ] Vloeiend op de drukste plek; probeer `?q=laag`.
- [ ] WebGPU vraagt https. Op een tablet via je netwerkadres heb je https nodig, of `?gl`.

## Openbaar maken

- Zet de stad in `game/steden/steden.json`. Met `"proef": true` blijft ze uit de keuzelijst van spelers en is ze alleen via `?stad=<id>` te bereiken.
- Elke bron krijgt een regel in `game/licenties.txt`. OpenStreetMap (ODbL) en CC BY vragen naamsvermelding. De bronnen van route 1 staan er al.
- Een stad los van deze repository verspreiden kan als pakket, met eigen code, beelden en spellen: [STADSPAKKET.md](STADSPAKKET.md).

## Valkuilen

- **Oude stad blijft in beeld.** De browser bewaart tegels per stadsversie. Route 1 hoogt de versie zelf op. Wijzig je met de hand iets aan tegels of `stad.json`, hoog dan `versie` op in `stad.json` en `steden.json` en draai `node tools/compileer.mjs pack <id>`.
- **z of y.** `stad.json` rekent naar het zuiden, `pijplijn.json` naar het noorden.
- **Vergeten STAD.** Zonder `STAD=<id>` werkt een los script op Nieuwegein.
- **Gedeelde uitvoer.** `logos.py` en `winkels_bij.py` schrijven in `game/data` en `game/tex`, die van alle steden zijn.
- **Overture verandert.** Een nieuwe uitgave kan andere zaken en wegen geven. Zet `OVERTURE` om een uitgave vast te kiezen.
- **Lagen.** De engine mag je stad niet bij naam kennen. Heb je iets nieuws nodig, maak dan een sleutel in `stad.json` of een haak.
- **Extra bestanden.** Het spel haalt `borden.json`, `drukte.png` en de kleurkaarten alleen op als ze in `lagen` staan. Zet je er zelf een bij, vul dan ook `lagen` aan. Met `spelfotos` staat op het beginscherm de grote foto van het spel (`game/tex/spel/`); zonder zie je daar je eigen stad. De tegels hebben in elke stad het spelbeeld.
- **Geen beelden van Google.** Ook niet om kleuren uit te meten.
