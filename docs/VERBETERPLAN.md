# Verbeterplan voor de engine

Wat er beter moet, waar we het vandaan halen, in welke volgorde, en hoe we zien dat het gelukt is. Opgesteld op 1 januari 2027, bij engine 2.9.1.

De keuzes hieronder komen uit onze eigen code, acht vaste beelden van Nieuwegein en de broncode van de genoemde projecten. Van de grotere projecten zijn alleen de onderdelen gelezen die hier genoemd worden.

## 1. Waar we staan

**Wat we al hebben en dus niet hoeven over te nemen**

| Onderdeel | Stand |
|---|---|
| Three.js | r188, de nieuwste. Tekent met WebGPU en valt terug op WebGL 2 |
| Licht | zon met schaduwvakken, hemellicht uit een hoogtekaart, schaduw in hoeken (GTAO), contactschaduw, oogaanpassing |
| Afwerking | eigen kleurcurve op AgX, lichte gloed, gladde randen over de tijd (TRAA) |
| Spiegeling | spiegelkubus voor ruiten, lak en nat wegdek; in het water ook het beeld zelf |
| Deeltjes | rook, stof, vonken, spatwater, blad, vuur en bandensporen |
| Geluid | richting, afstand, vertraging, demping door gebouwen, galm per straat, zakkende toon bij voorbijrijden |
| Race | slipstroom, nitro, schim, tegenstanders, rakelings inhalen |
| Meten | eigen teller voor de tijd per beeld |

**Wat er op de acht beelden niet goed is**

1. Gras is een egaal tapijt met donkere spikkels. Verderop is het één groene vlakte.
2. Bladeren van dichtbij zijn te groot en te los. In tegenlicht wordt een hele kroon geelwit.
3. Wolken zijn kleine losse vegen, overal even groot. De lucht is te blauw.
4. Water in een sloot of kanaal is donker en vlak, zonder ondiepe rand.
5. Langs een damwand in Vreeswijk ligt een uitgerekte, wazige strook. In Park Oudegein staat een losse betonnen plaat in het riet. Dat zijn fouten, geen smaak.
6. Achter de stad is het land leeg.
7. Bij regen wordt alles even grijs. Nat wegdek spiegelt te weinig.
8. Rieten sigaren zijn te dik en te glad.

Rekentijd per beeld op de processor: 4,4 tot 10,6 ms op de ontwikkelcomputer (1280×720). De tijd op de videokaart meten we nog niet. Dat komt in stap 1.

## 2. De bibliotheken

De engine heeft geen bouwstap en geen React. Dat houden we zo: daardoor werkt dezelfde code op web, Android, Mac en Windows, en kan iedereen een pakket maken met alleen een teksteditor.

| Nr | Project | Licentie | Besluit | Wat we ermee doen |
|---|---|---|---|---|
| 01 | Three.js | MIT | **meer uit halen** | Uit de eigen extra's van r188: scherptediepte, zonnestralen, bewegingsonscherpte, zachte deeltjes en veel lampen tegelijk. Elk onderdeel apart proberen en meten |
| 02 | postprocessing | Zlib | **niet** | Werkt alleen met de oude WebGL-tekenaar. Dezelfde effecten zitten in 01 |
| 03 | webgl-noise | MIT | **overnemen** | Simplexruis voor wolken, golven, gras en vlekken op de weg. Onze ruis ligt op een raster en dat zie je terug |
| 04 | three.quarks | MIT | **niet inbouwen** | Werkt wel met WebGPU, maar we hebben al deeltjes. Wel: zachte randen waar rook de grond raakt, boegwater bij schepen en vuurvliegjes in het park |
| 05 | lil-gui | MIT | **alleen voor makers** | Schuifjes voor zon, lucht, kleur, water en gras. Laadt pas met `?debug`, spelers halen het nooit op |
| 06 | React Three Fiber | MIT | **niet** | Vraagt React en een bouwstap. Herbruikbare onderdelen hebben we als uitbreidingen en landmodellen |
| 07 | Drei | MIT | **niet** | Hoort bij 06. Lucht, wolken en schaduw maken we zelf beter |
| 08 | camera-controls | MIT | **proberen** | Voor de fotostand en het bekijken van een plek. De rijcamera blijft van ons |
| 09 | tween.js | MIT | **zelf, klein** | Eén bestand met versnellen, vertragen en veren, zonder nieuwe dingen per beeld. Voor camera, deuren, slagbomen en menu's |
| 10 | Rapier | Apache 2.0 | **proef** | Voor losse spullen: bal, kratten, pionnen, fietsen die omvallen. Laadt pas als een spel erom vraagt. Auto's blijven op onze eigen rijregels |
| 11 | three-mesh-bvh | MIT | **proef** | Voor daken, bruggen en landmodellen: de camera en de spinnenmodus moeten daar niet doorheen. Onze muren houden hun snelle raster |
| 12 | howler.js | MIT | **niet** | Ons geluid kan al meer. Wel nieuw: vaste geluidsbronnen in de stad, zoals een molen, een sluis en een kerkklok |
| 13 | glTF Transform | MIT | **bij het maken** | Modellen opschonen voordat ze in een pakket gaan. Spelers merken alleen dat het kleiner is |
| 14 | stats.js | MIT | **niet** | We hebben een eigen teller. Die krijgt er de tijd op de videokaart en het aantal tekenopdrachten bij |

## 3. De projecten

| Project | Licentie | Wat we eruit halen |
|---|---|---|
| **RheineWelt** | code MIT | Grond zonder zichtbare herhaling, stoepranden van losse stenen met een goot, naden tussen stoep en gras, diepte en slijtage in gevels, bomen die zonder sprong eenvoudiger worden, gras dat de kleur van de grond heeft |
| **Coast Run** | MIT | Het wegdek (steentjes, banen, naden, teer), autolak in lagen, bewegingsonscherpte waarbij de eigen auto scherp blijft, licht in de lucht |
| **ocean-drive** | MIT | Eén hemelmodel voor lucht, spiegeling en licht, en wolken met een lichte en een donkere kant. De bandensporen gebruiken we al |
| **Tampere 2027** | code MIT, beelden en geluid per stuk | Zelfde opzet als de onze: een echte stad in three.js. Zonnevlekken onder bomen, plassen op de laagste plek van de weg, stoepranden die met de grond meebuigen, land tot aan de horizon, en spelers die zelf een detail toevoegen met één klein bestand. Hun gevelfoto's (CC BY-SA), muziek en stemmen niet |
| **Mostly Flat** | geen vrije licentie op het spel (MIT geldt daar voor three.js) | Alleen naar kijken: lucht, autolak en duingras. Hun bronnen zijn wel vrij en halen we zo nodig zelf op: Poly Haven, ambientCG, AHN4 |
| **Base Reality** | code MIT, kaarten ODbL, figuren apart | Gebouwen die echt breken: een gat met een grillige rand door muur, kozijn en vloer, met de kamer erachter. Het spel zelf is voor 18 jaar en ouder; wij nemen alleen het breken over |
| **CarWala-Delhi** | MIT | Racegevoel: borden bij een verkeerde straat, vertraagde finish, soorten wedstrijden. Verder brokstukken en vonken die op de videokaart leven, en een achteruitkijkspiegel |
| **racing-game** | MIT, modellen CC0 | Weinig nieuw: stof, sporen en nitro hebben we. Hun tijdwaarneming per punt nemen we als voorbeeld |
| **NL4D** | modellen CC BY 4.0 | Nederlandse treinen, bus, auto's, bovenleiding, seinen, vangrail en lantaarns. Staan al in het landpakket, maar het spel gebruikt ze nog niet |
| **Pixel City Atlas** | MIT | Een pixelstijl als extra keuze voor het beeld van schuin boven, mensen met een herkenbare bezigheid, en hun manier van nakijken. Hun tekeningen niet: een deel heeft andere voorwaarden |
| **SuperTuxKart** | GPL 3, spullen per stuk | Later: karts, geluid, besturing en spel voor karten op de Switch. Zie stap 8 |

### Projecten voor andere engines

De meeste hiervan zijn gemaakt voor Godot. De code draait dus niet bij ons. De rekenwijze mogen we wel nabouwen en de losse modellen en geluiden van Kenney zijn vrij (CC0).

| Project | Licentie | Besluit |
|---|---|---|
| **Road Generator** | MIT | **Nabouwen** in stap 3: hoe banen netjes samenkomen en splitsen. Precies wat onze afritten missen |
| **Terrain3D** | MIT | **Later**: terrein in ringen die verderop grover worden, voor het land achter de stad en voor landen met bergen |
| **Scatter** | MIT | **Nabouwen** in stap 4: regels voor verspreiden, zoals afstand houden, rand van het bos en langs een pad |
| **Material Maker** | MIT | **Bij het maken**: roest, beton en baksteen als eigen platen. Van voorbeeldmaterialen eerst de licentie per stuk nakijken |
| **Phantom Camera** | MIT | **Nabouwen** in stap 5: voorrang tussen camera's, zacht overnemen en het doel in beeld houden |
| **LimboAI** | MIT | **Nabouwen** als dat nodig blijkt: één kleine gedragsboom voor politie, zombies en tegenstanders, nu heeft elk spel zijn eigen regels |
| **Starter Kit FPS** | MIT, spullen CC0 | **Weinig**: schieten hebben we. Losse geluiden kunnen van pas komen |
| **Starter Kit City Builder** | MIT, spullen CC0 | **Idee voor een eigen spel**: zelf huizen en straten neerzetten op een leeg stuk van de stad. Niet voor de lancering |
| **JSBSim** | LGPL 2.1 | **Niet**: heel precies, maar zwaar en los te leveren. Onze vliegtuigen verbeteren we zelf |
| **Veloren** | GPL 3 | **Niet**: andere taal en een licentie die niet samengaat met de onze |

**Let op bij RheineWelt:** de map `src/vendor/ruhrside` komt van een andere maker, die alleen aan hen toestemming gaf. Daar nemen we niets uit. Hun eigen teksten en beelden zijn CC BY 4.0 en hun kaartgegevens ODbL.

**Niet gebruiken**

- **Drift & Drive** (Car-Game-ThreeJS) heeft geen licentie. De camera die met de vaart meebeweegt en de tussenpunten hebben we al.
- **Rokehan** verbiedt in zijn voorwaarden om het hulpmiddel, de uitvoer of de uitleg te gebruiken of te onderzoeken voor iets wat erop lijkt, ook als voorbeeld. Er zit dus niets van in dit plan.

Alles wat we overnemen krijgt een regel in `game/licenties.txt` en een bronregel boven in het bestand.

## 4. De stappen

### Stap 0: eerst herstellen

- Race: teksten in alle talen, rustiger beeld, hulplijn als keuze, een goede start zonder sprong.
- Zand: strandzand alleen bij een strand, gewoon zand in zandbakken en langs paden.
- Het verlaagde plein in Nieuwegein op beeld nakijken.
- De strook langs de damwand en de losse plaat in het riet.
- Slordigheden in code en hulpscripts van 2.9.

### Stap 1: kunnen vergelijken

- Eén opdracht die altijd dezelfde plekken maakt: straat, plein, park, sloot, kanaal, snelweg, spoor, regen en nacht.
- Per plek de tijd op processor en videokaart en het aantal tekenopdrachten.
- De eerste start met `?gl` duurt op een Mac bijna een minuut (eind 2.9: 53 s, daarna 11 s): shaders korter maken en het zware deel later laden. Dit moet vóór de lancering beter.
- Schuifjes (lil-gui) voor wie aan het beeld werkt.

### Stap 2: lucht, licht en water

- **Klaar:** ruimtelijke wolken (stralentocht in een kaart van de hemel, per beeld een klein stukje), rustiger blauw, kanaalwater in grijsgroen.
- Eén hemelkleur voor lucht, spiegeling en schaduwlicht.
- Water met een ondiepe rand, fijnere rimpels en bredere banen wind.
- Nat wegdek dat de straat echt spiegelt.
- Scherptediepte en zonnestralen alleen in de fotostand en op het openingsbeeld. Tijdens het spelen blijft alles scherp.

### Stap 3: trein, bus en snelweg

- De NL4D-modellen in het spel: eerst opschonen, dan dichtbij het model en verderop onze eenvoudige vorm. Een auto heeft er nu ongeveer 22.000 driehoeken. Een mast heeft er 150, met 15 platen.
- Bovenleiding, seinen, portalen en vangrails op de echte plek.
- Snelweg: gaten in het dek, auto's door het gras, blauwe borden, geluidsschermen en matrixborden in het donker.

### Stap 4: straat, gevel en groen

- **Klaar:** gras en asfalt zonder herhaling, blaadjes op ware grootte, groen minder geel.
- Losse stoepranden met goot, nette naden.
- Asfalt met banen, naden en steentjes.
- Kozijnen die dieper liggen, sporen van regen, kleine verschillen per huis.
- Gras in de kleur van de grond, bomen die geleidelijk eenvoudiger worden, fijner riet, land achter de stad.

### Stap 5: rijden en racen

- Autolak in lagen, bewegingsonscherpte bij hoge snelheid (uit te zetten), zachte deeltjes.
- Soorten wedstrijden: sprint, ronde, tijdrit, tussenpunten en duel.
- Vertraagde finish en een achteruitkijkspiegel in de cabine.
- Vaste geluiden in de stad.

### Stap 6: proeven met fysica

- Rapier voor losse spullen en three-mesh-bvh voor daken en bruggen.
- Alleen houden als het op een telefoon soepel blijft en iets toevoegt dat je merkt.

### Stap 6b: een stad die kapot kan

Naar `fracture.js`, `break-ring.js` en `slab-breaks.js` van Base Reality.

- Een klap slaat een gat met een grillige rand in de gevel. Dezelfde plek geeft altijd hetzelfde gat.
- Achter het gat een echte kamer, een rand van baksteen of beton, en brokstukken op straat.
- Gewoon huisraam: alleen het glas breekt. Grote klap: glas, kozijn en muur samen.
- Alleen in spellen waar het bij hoort: Slopen, tanks en de spellen achter het kinderslot. Er is nooit iemand binnen.
- Hoogstens 24 gaten tegelijk; het oudste gat wordt weer heel als je niet kijkt.

### Stap 7: extra stijl

- Pixelstijl voor het beeld van schuin boven. Eerst een voorbeeld, dan kiezen.

### Stap 8: daarna, karten op de Switch

SuperTuxKart heeft zelf een Switch-versie, met karts, geluiden, besturing, tegenstanders en samen spelen. We mogen alles gebruiken, maar alleen de maker noemen is niet genoeg: de code is GPL 3. Een programma waar die code in zit, moet helemaal onder de GPL vallen. Dat past niet bij onze eigen licentie, die commercieel gebruik verbiedt.

Besloten op 1 januari 2027: dat deel mag GPL zijn. Zo doen we het:

- **Openworld Kart** wordt een eigen Switch-programma in een eigen repository, helemaal GPL 3, met SuperTuxKart en de makers duidelijk in beeld.
- Onze eigen code voor steden, menu en pakketten die erin gaat, geven we voor dit programma ook onder de GPL vrij. Dat kan alleen met wat we zelf schreven. Code van anderen kijken we eerst per stuk na.
- De gewone Openworld op de Switch start Openworld Kart vanuit het menu en geeft de gekozen stad mee. Voor de speler voelt het als één geheel.
- Een hulpscript maakt van elk stadspakket een circuit: wegdek, gevels, racelijn en tussenpunten.
- Karts, geluiden en muziek van SuperTuxKart hebben per stuk een licentie (vaak CC BY-SA). Die nemen we mee zoals ze zijn, met de maker erbij.
- Andersom komt er geen code van SuperTuxKart in de engine of in het web-, Android-, Mac- of Windows-spel.

Dit begint pas als de stappen 0 tot en met 4 klaar zijn.

## 5. Wat eerst uitkomt

Voor de lancering: **stap 0, 1, 2 en het spoordeel van stap 3**. Daarna volgt één release met nieuwe installatiebestanden voor Android, Mac en Windows. De rest komt als gewone update binnen, en landen en steden via hun eigen pakket.

## 6. Wanneer is iets klaar

- Een beeld van dezelfde plek, hetzelfde uur en hetzelfde weer, voor en na. Het nieuwe beeld moet duidelijk beter zijn, anders gaat het eruit.
- In de standen laag en licht wordt geen beeld trager. In middel en hoog mag een stap samen hoogstens 1 ms op de videokaart kosten.
- Het werkt met WebGPU én met `?gl`.
- Alle losse toetsen en de rooktest slagen.
- Ook bekeken in een tweede stad en bij een automatisch gemaakte stad.
- Geen nieuwe meldingen of knoppen in beeld zonder reden.
- Bron en licentie staan erbij.
