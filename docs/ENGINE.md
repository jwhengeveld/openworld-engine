# De engine: één basis, elke stad, elk spel

Het spel bestaat uit drie lagen. Een laag mag alleen naar beneden kijken.

| Laag | Map | Weet van |
|---|---|---|
| Stad | `game/steden/<id>/` | alles: engine en spellen |
| Spellen | `game/spellen/` | de engine |
| Engine | `game/engine/` | alleen zichzelf |

`python3 tools/test/lagen.py` controleert dit. De test hoort bij elke commit, net als `imports.py`, `namen.sh` en de losse toetsen (`node --test 'tools/test/los/*.test.mjs'`).

## Kaart van de engine

Alles begint bij twee bestanden naast de engine: `game/main.js` kiest de stad en haalt `stad.json` op, `game/spel.js` bouwt de wereld en draait de lus. De engine zelf staat in `game/engine/`, met per bestand één onderwerp. De eerste regel van elk bestand zegt waar het over gaat en boven elke functie die het uitvoert staat wat ze doet.

Is een onderwerp groter dan één bestand, dan heeft het een **voordeur**: het bestand met de algemene naam (`kern/core.js`, `leven/actors.js`, `speler/player.js`, `ov/tram.js`, `wereld/world.js`). Een stad of spel haalt zijn invoer daar; de bestanden erachter mogen verschuiven.

### Zoeken op onderwerp

| Je wilt | Begin bij |
|---|---|
| hoe een auto rijdt | `speler/autorijden.js`, het rekenwerk in `speler/rijden.js`, de instellingen in `speler/rijgedrag.js` |
| hoe het verkeer zich gedraagt | `leven/verkeer.js`; bijsturen vanuit een spel met `leven/bijsturen.js` |
| de camera | `speler/camera.js` (achter de speler), `beeld/view.js` (van boven, miniatuur) |
| de grond en botsen | `ground()` en `cls()` in `kern/ondergrond.js`, `collide()` in `kern/botsing.js` |
| een route over de weg | `navigate()`, `nearest()` en `Route` in `wereld/net.js` |
| een model maken | `GB` in `bouw/geo.js` |
| een winkel van binnen | `wereld/kamer/bouwen.js` en de inrichtingen ernaast |
| kleuren, knoppen en vensters | `scherm/opmaak/`, uitleg bij [Schermen en opmaak](#schermen-en-opmaak) |
| wat er onthouden wordt | `kern/voortgang.js` (speler), `kern/bewaren.js` (schrijven), `kern/cache.js` (bestanden) |

### De lus

`loop` in `game/spel.js` draait elk beeld eerst `step(dt)` en dan `frame(dt)`. `dt` is de tijd sinds het vorige beeld in seconden, hooguit 0,05. Is het menu open, dan staat de wereld stil.

1. **`step`** laat de tijd lopen: invoer lezen, haak `omgeving`, klok en weer, de speler en zijn camera (`updatePlayer`), haak `stap`, de kijkstand (`updateView`), verkeer en mensen (`updateActors`), de spellen (`updateModes` roept `stap` van het lopende spel aan), het scherm (`updateUI`), haak `pret`, effecten en geluid.
2. **`frame`** tekent: tegels en details rond de camera bijhouden (`trek`), lucht en licht, alles wat beweegt in de tekenlijsten zetten (`drawActors`), spiegelingen, en dan het beeld (`teken`).

Een fout in de lus stopt het spel niet: hij komt één keer in de console en het tekenen gaat door. Pas als het negentig beelden achter elkaar misgaat, stopt het spel met een melding. Zwaar werk zet je met `taak()` (`kern/taken.js`) in de wachtrij; daar gaat elk beeld een klein stukje van af.

### Hoe een stad geladen wordt

1. `main.js` kiest de stad (`?stad=`, het adres van de site, anders de standaardstad), zet `stad.json` klaar als `STAD` en laadt dan pas `spel.js`.
2. `buildRenderer` maakt de tekenmotor met de gekozen kwaliteit.
3. De grove kaart en het netbestand komen binnen (`json('world')`, `laadNet`); daaruit volgen grond, water, verre stad, bomen, winkels en wegennet.
4. Tussendoor lopen de haken `bouwWinkels`, `bouw` en `bouwLaat` voor de eigen gebouwen van de stad.
5. `stroomKlaar` wacht op de tegels rond het beginpunt. Tegels van 250 bij 250 meter worden in hulpdraden opgehaald en uitgepakt (`wereld/tegelwerk.js`); tijdens het spelen gaat dat door (`wereld/stroom.js`).
6. De spellen bouwen wat ze nodig hebben (`bouw(scene)`), en `warmOp` tekent alles één keer achter het laadscherm.

### Kwaliteitsstanden

Er zijn vijf standen: `zuinig`, `laag`, `middel` (gewoon), `hoog` en `ultra`. De waarden staan in `QUALITY` in `beeld/render.js`: beeldscherpte, grootte en aantal schaduwkaarten, hoe ver je schaduw en details ziet, gras en nabewerking. Tijdens het spelen staan ze in `G.q`, de naam in `G.qn`. Met `?q.<naam>=<waarde>` zet je er één tijdelijk anders.

**Vanzelf de goede stand.** Zolang de speler niets kiest (`G.set.q` is `auto`) kiest `kern/apparaat.js` voor de start: uit de naam van de videokaart, het geheugen, het aantal rekenkernen en of het een telefoon is. Zonder videokaart, met 2 GB of een heel oude kaart wordt het `zuinig`; op een telefoon, een videokaart in de processor (Intel HD en UHD) of met 4 GB de lichte stand; anders `middel`. De keuze en de reden staan in `G.stand` en onder de knoppen bij Beeldkwaliteit. Nieuwe kaarten zet je in de reguliere uitdrukkingen bovenin dat bestand, met een regel in `tools/test/los/apparaat.test.mjs`.

De **lichte stand** is `laag` met `G.q.simpel`: geen schaduwkaarten maar schaduw uit de hoogtekaart, geen draaiende spiegelwereld, één losse lamp, korte shaders en kleinere plaatjes. `beeld/afstand.js` laat daar weg wat naast, achter of heel klein in beeld is. Op een gewone computer probeer je hem met `?q=laag&q.simpel=1`. Voeg je iets zwaars toe, geef het dan een lichte vorm als `G.q.simpel` aan staat. **Zuinig** is de lichte stand met `G.q.kaal` erbij: licht per hoekpunt, geen losse lamp, minder beeldpunten. Voor de rest van het spel heet hij gewoon `laag`.

**Geheugen.** In de lichte stand verkleint `beeld/krimp.js` elke plaat vlak voor hij naar de videokaart gaat: hooguit 2048 punten breed en twee miljoen punten in totaal, in zuinig 1024 en een half miljoen. Een nieuw bord of vel hoeft daar niets voor te doen. Werk je een plaat in stukjes bij (`beeld/lap.js`), zet dan `userData.heel` zodat hij zijn maat houdt. Gegevensplaten (`DataTexture`) krimpen niet vanzelf: kies daar zelf een kleinere maat als `G.licht` aan staat.

Haalt een apparaat het tijdens het spelen niet, dan stapt `zetTrap` in `spel.js` vanzelf omlaag: eerst minder verre schaduw en spiegeling (`G.zuinig`, 0 tot 3), daarna een lagere beeldscherpte. Blijft het ook op de laagste trap haperen, dan begint het spel de volgende keer een stand lichter, en dat krijgt de speler te lezen. Valt het beeld helemaal weg omdat de videokaart ermee stopt, dan laadt het spel opnieuw op dezelfde plek, bij een herhaling binnen tien minuten in een lichtere stand. Zo'n les geldt een maand, voor die ene videokaart.

**Meten.** `node tools/test/zwak.mjs --profiel chromebook --plek stil,rijden` doet een zwak apparaat na (tragere processor, naam van een zwakke videokaart, minder geheugen) en meet beelden per seconde, het traagste beeld, tekenopdrachten, driehoeken en geheugen. Met `--map <andere kopie>` vergelijk je voor en na, `--functies` wijst de duurste functies aan en `--grootst` de grootste dingen op de videokaart. De videokaart zelf blijft die van jouw computer: zeg er dus bij dat het nagebootst is.

### Afspraken tussen engine, spel en stad

- De engine kent geen spel en geen stad bij naam. `lagen.py` keurt een spelnaam in de engine af.
- Een spel zegt met `regels` hoe de engine zich moet gedragen (`kern/spelregels.js`) en doet verder mee met haken. Zie [SPELLEN.md](SPELLEN.md).
- Een stad geeft gegevens in `stad.json` en doet met code mee via haken (hieronder).
- Wat gedeeld moet worden en geen eigen functie waard is, staat in `G`. Alle namen staan in [G.md](G.md). Heeft iets maar één gebruiker, voer het dan gewoon uit met `export`.
- Maten zijn meters, seconden en radialen.

### Alle bestanden

#### `kern/`: de basis: staat, laden, ondergrond, botsen, invoer, haken

| Bestand | Wat |
|---|---|
| `apparaat.js` | Schat in wat dit apparaat aankan en kiest de beeldkwaliteit; onthoudt wat te zwaar bleek. |
| `beginstad.js` | Een spel zonder steden erin: onthoudt waar de speler het laatst was. |
| `bewaren.js` | Veilig schrijven en lezen in de opslag van de browser (vol of geweigerd geeft één melding). |
| `botsing.js` | Botsen met muren, hagen en losse dingen, en kijken of er een muur tussen twee punten staat. |
| `cache.js` | Bestanden bewaren in de browser, per engine en per stad. |
| `core.js` | Voordeur van de kern: geeft door wat bijna elk bestand nodig heeft. |
| `geheugen.js` | Geeft werkgeheugen terug nadat modellen op de videokaart staan. |
| `haken.js` | Haken: zo doen steden en spellen mee zonder dat de engine ze kent. |
| `uitbreiding.js` | Wat een uitbreiding kan veranderen: mensen en verkeer (docs/UITBREIDINGEN.md). |
| `input.js` | Toetsenbord, muis, controller en aanraking. |
| `laden.js` | Bestanden binnenhalen: van internet, uit de opslag van de browser of uit een stadspakket, met de voortgang voor het laadscherm. |
| `live.js` | De stand Nu: echte klok, zon, weer, dienstregeling en drukte. |
| `melding.js` | Korte meldingen en het geldbedrag. |
| `modi.js` | Losse spelpakketten (JSON) installeren en nakijken. |
| `netbestand.js` | Het netbestand van een stad: het wegennet en de plekken van straatmeubilair en naamborden. |
| `ondergrond.js` | Hoogte en soort van de grond, de rand van het gebied, bruggen, vloeren en plafonds. |
| `plaatwerk.js` | Hulpdraad die plaatjes opent en verkleint. |
| `platen.js` | Plaatjes openen en er texturen van maken; het zware werk gebeurt in hulpdraden (plaatwerk.js). |
| `praatrij.js` | Een wachtrij voor praatjes: nooit twee tegelijk, wat te oud is vervalt, niets herhaalt zich snel. |
| `prestatie.js` | Meet de beeldtijden (F3). |
| `slot.js` | De stand van het kinderslot, en of iets voor 18+ is. |
| `spelregels.js` | Wat het lopende spel aan de engine opgeeft (`regels`). |
| `staat.js` | Het gedeelde object `G`, de shaderwaarden `U` en kleine rekenfuncties. |
| `stad.js` | De gegevens van de gekozen stad (`STAD`). |
| `taken.js` | Werk dat niet meteen af hoeft: elk beeld een klein stukje, zodat het spel niet hapert. |
| `toetsen.js` | Toetsen zelf instellen. |
| `updates.js` | Engine en pakketten (steden en spellen van anderen) bekijken, installeren en bijwerken. |
| `voortgang.js` | Voortgang en geld van de speler. |
| `vooruit.js` | Haalt alvast op wat na de eerste bestanden nodig is. |

#### `kern/bron/`: waar bestanden vandaan komen

| Bestand | Wat |
|---|---|
| `adres.js` | Maakt van `eigenaar/naam@label` of een adres de plekken waar een pakket kan staan. |
| `aanbod.js` | De goedgekeurde landen, steden, spellen en uitbreidingen (docs/AANBOD.md). |
| `app.js`, `appversie.js` | De Android-app werkt zichzelf bij. |
| `begin.js` | Zet de bronnen klaar als de pagina een instelbestand noemt, en laat de starter zonder verbinding beginnen. |
| `landkeuze.js`, `landladen.js` | Welk land bij een stad hoort, en het landpakket ophalen (docs/LANDEN.md). |
| `stadlijst.js` | Rekenwerk voor een lange lijst steden: per land, zoeken, deellink. |
| `vanzelf.js` | Pakketten vanzelf bijwerken: wat mag, hoe vaak, en klaarzetten voor de volgende start. |
| `bronnen.js` | Haalt een bestand bij de eerste bron die het goede geeft, en bewaart het. |
| `code.js` | Leest wat code en css invoeren, en maakt van bewaarde code modules met verwijzingen naar elkaar. Werkt ook buiten de browser. |
| `nakijken.js` | Kijkt een vreemd pakket na: velden, paden, soorten, grootte en controlegetal. Werkt ook buiten de browser. |
| `ophalen.js` | Haalt de bestanden van een pakket op, een paar tegelijk, met voortgang. |
| `pakket.js` | De toegevoegde pakketten: lijst, bestanden, en of hun code aan staat. |
| `zoeken.js` | Zoekt steden en spellen van anderen via een onderwerp op GitHub, en bewaart het antwoord. |

#### `kern/invoer/`: controllers en menubediening, zie [BESTURING.md](BESTURING.md)

| Bestand | Wat |
|---|---|
| `acties.js` | Van knop naar actie, met de indeling van het spel en van de speler. |
| `focus.js` | Menu's bedienen met kruisje, stick en pijltjestoetsen. |
| `gevoelig.js` | Dode zone, stuurcurve, trekkers en draaisnelheid van het beeld. |
| `indeling.js` | De gewone indeling per manier van bewegen. |
| `knopbeeld.js` | Tekent knoppen in beeld in de vorm van de controller die in gebruik is. |
| `pad.js` | Welke controllers er zijn, wat er is ingedrukt en wie met welke speelt. |
| `padtabel.js` | Herkent controllers en zet knopnummers om in plekken. |
| `samen.js` | Samen op één scherm: elke controller zijn eigen auto. |
| `tril.js` | Trillen. |

#### `beeld/`: tekenmotor, licht, lucht, camera's

| Bestand | Wat |
|---|---|
| `afstand.js` | Lichte stand: grote modellen in vakken knippen en heel kleine onderdelen weglaten. |
| `contact.js` | Contactschaduw: het donkere vlekje vlak onder auto's, fietsen en voeten. |
| `drie.js` | three.js zoals het spel het gebruikt: de WebGPU-versie, met eigen materialen (mat.js) op de plek van de standaardmaterialen. |
| `glsl.js` | Kleine vertaler: zet de shaderstukken van dit spel (een deel van GLSL) om in TSL-knopen van three.js. |
| `hemel.js` | Hemellicht en verre schaduw, vooraf berekend uit de hoogtekaart. |
| `kijker.js` | Verrekijker: te voet inzoomen (toets B). |
| `krimp.js` | Lichte stand: geen plaat gaat groter dan nodig naar de videokaart. |
| `licht.js` | Losse lampen (zwaailicht, vuur, mondingsvuur, zaklamp): een vaste set echte lampen voor het hele spel. |
| `mat.js` | Materialen: three.js-knoopmaterialen met haakjes voor eigen shaderstukken (GLSL, vertaald door glsl.js), eigen omgevingslicht en spiegeling. |
| `oog.js` | Oogaanpassing: het beeld went langzaam aan licht en donker. |
| `opwarmen.js` | Alles één keer klaarzetten achter het laadscherm, zodat het spel niet hapert. |
| `regen.js` | Regen en sneeuw, en waar je droog staat. |
| `render.js` | Tekenmotor: WebGPU (of WebGL 2 als dat er niet is), zon met schaduwcascades en nabewerking met een eigen afwerking per beeldstijl. |
| `ronden.js` | Knipt zware tekenrondes op voor telefoonchips met weinig geheugen. |
| `sky.js` | De lucht: zon, maan, sterren, wolken en het licht dat daarbij hoort. |
| `spiegel.js` | De omgeving waar ruiten, autolak, nat wegdek en water in spiegelen. |
| `view.js` | Drie beeldstijlen die op elk moment in elkaar overlopen: 3D achter de speler, recht van boven en isometrische miniatuur. |
| `vakknip.js` | Het rekenwerk van `afstand.js`, zonder three.js, zodat de hulpdraden het kunnen doen. |
| `weer.js` | Het weer en het seizoen: welke stand er geldt en hoe hij langzaam verandert. |

#### `bouw/`: gereedschap om vormen en modellen te maken

| Bestand | Wat |
|---|---|
| `bibliotheek.js` | Vrije modellen en texturen voor eigen steden; het spel zelf gebruikt ze niet. |
| `bordtekst.js` | Bordjes met tekst op een canvas: één vlak, licht zelf een beetje op. |
| `bouw.js` | Vormen bouwen in code: rompen uit doorsneden, vleugels, buizen. |
| `geo.js` | Bouwdoos voor modellen: alles is procedureel, met kleur, ruwheid/metaal en lichtgevende delen per hoekpunt. |
| `glb.js` | Leest GLB-modellen, zonder extra pakketten. |
| `lint.js` | Rook- en damplinten in de lucht. |
| `logo.js` | Logo's als platte plaat, losse letters of lichtbak. |
| `modellen.js` | Compacte modellen (NGM, gemaakt met tools/modellen) uitpakken tot geometrie en texturen. |
| `waren.js` | Spullen voor in winkels en kramen, uit een gedeeld textuurvel. |

#### `wereld/`: de stad zelf: tegels, gevels, groen, wegennet, winkels

| Bestand | Wat |
|---|---|
| `binnen.js` | Een winkel of woning in en uit gaan, het licht en het uitzicht binnen. Het materiaal en het glas staan in `kamer/shader.js`. |
| `borden.js` | Vertrektijden en matrixborden die nu kloppen. |
| `brugje.js` | Vlonders waar een pad zonder brugdek over water loopt. |
| `deuren.js` | Waar de deuren van gebouwen zitten: opzoeken rond een plek, zie [Deuren en woningen](#deuren-en-woningen). |
| `detail.js` | Aangebouwde details (gevel.js) rond de camera, en tuinen, pleinen en stoepen vol spullen. |
| `gevel.js` | Gevels dichtbij: kozijnen, balkons, dakranden en schoorstenen als echte vormen. |
| `gevelbouw.js` | De bouwdoos voor gevels: blokken en vlakken in een net, en de kleuren. |
| `geveldak.js` | Wat er op een dak zit: schoorstenen, dakkapellen, goten, zonnepanelen. |
| `gevelstijl.js` | Gevels en daken in de tekenkaart: metselwerk, kozijnen, ramen met kamers erachter, dakpannen. |
| `glaslift.js` | Glazen lift, overal neer te zetten. |
| `grond.js` | De materialen van de grond en de gebouwen: welke tegel, steen of gras op welke plek. |
| `kunst.js` | Beelden en gedenktekens. |
| `markt.js` | De weekmarkt: kramen op hun plek zetten, hun lampjes en de stoepborden. |
| `nature.js` | Bomen, struiken en hagen: plaatsen, bijwerken rond de speler en omvallen. |
| `net.js` | Het wegennet: routes, navigatie, straatnamen en verkeerslichten. |
| `props.js` | Straatmeubilair op de echte plekken uit de BGT; hekken, hagen, naamborden en de lantaarn-lichtkaart. |
| `riet.js` | Riet langs de oevers. |
| `shops.js` | Winkels: welke winkel waar zit, welke pui en inrichting erbij hoort, en de puien bouwen. |
| `signs.js` | Verkeersborden, straatnaamborden en paaltjes langs de weg zetten. |
| `stoep.js` | Wat zaken buiten zetten: kisten, rekken en terrassen. |
| `straatvlak.js` | Hoe een stuk straat eruitziet: de kleur en een plat vlak dat op de echte straat aansluit. |
| `vakken.js` | Vakken van een live stad laden als ze klaar zijn, en weer opruimen. |
| `pui/naam.js` | Namen op de luifel van zaken zonder logo. |
| `stroom.js` | De stad rond de speler: tegels laden, plaatsen, verfijnen en weer opruimen. |
| `tegel.js` | Een tegel van de stad uitpakken tot netten. |
| `tegelwerk.js` | Hulpdraad die tegels ophaalt en uitpakt. |
| `verte.js` | De stad in de verte: grof landschap en een doos per gebouw. |
| `water.js` | Het water en de oevers. |
| `werkers.js` | Hulpdraden (tegelwerk.js) die tegels ophalen en uitrekenen, en welke tegel eerst aan de beurt is. |
| `world.js` | De wereld opbouwen: grond, gebouwen, water en de verre stad, en welke tegel klaarstaat. |
| `zaak.js` | Winkels in de buurt waar je zo naar binnen loopt. |

#### `wereld/weg/`: de snelweg en andere grote wegen

| bestand | wat het doet |
|---|---|
| `snelweg.js` | Haalt `data/snelweg.json` op als de stad die laag heeft. |
| `gemeten.js` | Rekenwerk op de ingemeten lijnen: strepen, pijlen, rijbanen en een rit over een rijstrook. Zonder beeld, dus los te toetsen. |
| `rijbaan.js` | Meet een weg zonder gegevens op aan het asfalt: hoeveel stroken, waar de strepen en de vangrails komen, waar het verkeer rijdt. |
| `belijning.js` | Bouwt strepen, vangrails en barriers per vak, en geeft het verkeer door waar de rijstrook ligt. |
| `masten.js` | Lichtmasten met hun licht op de weg, en de groene hectometerbordjes. |

#### `wereld/tegel/`: een tegel uitpakken

| Bestand | Wat |
|---|---|
| `deuren.js` | Kiest per gebouw waar de voordeur, achterdeur of ingang komt. |
| `gevels.js` | De muren van een tegel: trapgevels, zijgevels en de verdeling in vakken. |
| `pak.js` | Het pakketformaat van een tegel lezen. |
| `spoor.js` | Spoorbed en perrons: waar geen muur of hek mag komen. |
| `tuinen.js` | Tuinen: voortuin, achtertuin en hekken bij de woningen. |

#### `wereld/groen/`: bomen en gras

| Bestand | Wat |
|---|---|
| `bladeren.js` | Vorm en materiaal van bomen, struiken en hagen, dichtbij en als plaatje in de verte. |
| `gras.js` | Grassprieten rond de speler. |

#### `wereld/bord/`: verkeersborden

| Bestand | Wat |
|---|---|
| `plaatsen.js` | Kiezen welk bord waar staat: uit de open kaart waar het bekend is, anders zoals het hoort. |
| `tekenen.js` | Verkeersborden tekenen, volgens de Nederlandse bordenlijst. |

#### `wereld/pui/`: winkelpuien

| Bestand | Wat |
|---|---|
| `bak.js` | De bouwdoos voor puien: vlakken, kozijnen, glas en letters verzamelen in een paar grote netten. |
| `delen.js` | Losse delen voor aan een pui: luifel, uithangbord, scherm, vlag, krijtbord, neon, posters. |
| `etalage.js` | Wat er in de etalage en voor de deur staat. |
| `puien.js` | De puien zelf: in de winkelhal, aan de straat, bij een plein en in een oud pand. |

#### `wereld/kamer/`: winkels van binnen

| Bestand | Wat |
|---|---|
| `balie.js` | Inrichtingen: boeken en kaarten, kantoren met een balie, en een leeg pand. |
| `bouwen.js` | Een hele winkelkamer bouwen: gereedschap klaarzetten, de schil, en dan de inrichting die bij de winkel past. |
| `drukwerk.js` | Een tekenvel met al het drukwerk van de winkels: etiketten, affiches, menuborden, schermen en naambordjes. |
| `gereedschap.js` | Het gereedschap om een winkelkamer te bouwen: blokken, platen, glas, verpakkingen en gescande waren neerzetten. |
| `horeca.js` | Inrichtingen: koffiezaak, cafe en restaurant, ijssalon en snackbar. |
| `huis.js` | Inrichtingen: woonwinkel, bloemen, speelgoed en dieren. |
| `huisraad.js` | Huisraad voor woningen: bank, televisie, keukenblok, trap, eettafel en de rest. |
| `kleding.js` | Alles voor een modezaak: stapels, roedes, rekken, spiegels, paskamers en paspoppen. |
| `meubels.js` | Meubels: kasten, tafels, stoelen, banken, lampen en de toonbank met kassa. |
| `mode.js` | Inrichtingen: kleding, schoenen en tassen. |
| `plant.js` | Een kamerplant, elke keer net anders. |
| `schil.js` | De schil van de kamer: vloer, wanden, plafond, lampen, ruiten en deur, en de vaste plekken voor etalage en logowand. |
| `sport.js` | Inrichtingen: sportschool en fietsenzaak. |
| `spullen.js` | Losse spullen: planten, boeken, banden, bedden, schermen, bakken en mandjes. |
| `techniek.js` | Inrichtingen: telefoons, elektronica en speelhal. |
| `vers.js` | Inrichtingen: bakker, slager, snoepwinkel en slijter. |
| `verzorging.js` | Inrichtingen: parfumerie, juwelier, opticien, drogist en kapper. |
| `vitrines.js` | Vitrines, koelbalies, schalen, menuborden, molens en koelkasten. |
| `vormen.js` | Vormen die in veel kamers terugkomen: kleding aan een hanger, flessen, tassen, kippen. |
| `warenhuis.js` | Inrichtingen: supermarkt, discounter en warenhuis. |

#### `wereld/woning/`: woningen van binnen

| Bestand | Wat |
|---|---|
| `bewoners.js` | De bewoners: zitten, lopen, praten. |
| `bouwen.js` | Een woning bouwen in stapjes, pas als iemand aanbelt. |
| `inrichten.js` | Meubels neerzetten zonder dat een kamer dichtraakt. |
| `kamers.js` | Een plattegrond in kamers verdelen, met doorgangen. |
| `lopen.js` | Waar je kunt staan, routes en muren. |
| `omtrek.js` | Het raster en de omtrek van een pand. |
| `pand.js` | De plattegrond van een pand uit de tegel halen. |
| `schil.js` | Vloer, plafond, muren, ramen en deuren. |
| `stijl.js` | Welke stijl een adres heeft en of er iemand thuis is. |
| `teksten.js` | Wat er aan de deur en binnen gezegd wordt. |
| `woning.js` | Aanbellen, naar binnen, naar buiten, en de ingang voor spellen. |

#### `wereld/markt/`: de weekmarkt

| Bestand | Wat |
|---|---|
| `borden.js` | Een tekenvel met naamborden, prijskaartjes, dozen en krijtborden. |
| `kramen.js` | De kramen zelf: per soort hoe het zeil, de tafel en de waren eruitzien. |
| `uitstal.js` | Kratten, dozen en bakken met waren uitstallen. |

#### `leven/`: verkeer, mensen, dieren en schepen

| Bestand | Wat |
|---|---|
| `aankleden.js` | Kleding en spullen: een mens aankleden en een bouwpakket tekenen. |
| `aanvoer.js` | Hoe druk het is: nieuwe auto's, fietsers en mensen net buiten beeld laten beginnen en verre laten verdwijnen. |
| `actors.js` | Alles wat beweegt in de stad: de lijsten met auto's, fietsers en mensen, en de stap per beeld die ze laat komen, bewegen en verdwijnen. |
| `snelverkeer.js` | Verkeer op de ingemeten snelweg: afstand houden, inhalen, rechts houden, ritsen bij een oprit, en aan het eind van een afrit verder als stadsverkeer. |
| `autos.js` | Een auto maken (soort, kleur, bestuurder), en wat er met hem gebeurt als hij geraakt wordt en los uitglijdt. |
| `bijsturen.js` | Het verkeer bijsturen vanuit een spel: een auto laten vertragen, naar de kant sturen of laten stoppen voor mensen op straat. |
| `boten.js` | Boten op het water. |
| `bouwpakket.js` | Bouwpakketten: dieren, boten, meubels en auto-onderdelen als losse vormen die je in een pose tekent. |
| `dieren.js` | Dieren: honden, katten, eenden, zwanen en vogels in de lucht. |
| `drukte.js` | Hoe druk het is op straat, per buurt. |
| `fietsers.js` | Hoe fietsers rijden. |
| `kleding.js` | Willekeurige kleren voor wie er op straat loopt, fietst of rijdt. |
| `life.js` | Het leven op straat: dieren, boten, zittende mensen, marktlui en vliegtuigen plaatsen, bijwerken en tekenen. |
| `mensen.js` | Mensen tekenen: figuur kiezen, houding bepalen en alles in een paar grote tekenopdrachten zetten. |
| `opsmuk.js` | Wat een uitbreiding aan mensen verandert: hun maat en wat ze dragen. |
| `schepen.js` | Binnenvaartschepen op het grote water. |
| `tekenen.js` | Verkeer, fietsers en mensen elk beeld in de tekenlijsten zetten, met lampen, schaduwvlekken en tekstwolkjes. |
| `verkeer.js` | Hoe het verkeer rijdt: volgen, remmen, voorrang, stoplichten, overwegen, en loskomen als het vastloopt. |
| `voetgangers.js` | Hoe mensen lopen: om elkaar heen, opzij voor de speler, en verder als ze ergens uitstappen. |
| `wagenbeeld.js` | Opschriften en plaatjes op vrachtwagens, bussen en busjes. |
| `wagenlak.js` | De lak en de lampen van voertuigen in de tekenkaart. |
| `wagenlijst.js` | Welke wagens er zijn: maten, soorten, kleuren en hoe vaak ze voorkomen. |
| `wagens.js` | Voertuigen in beeld: de modellen laden en alle autos, bussen en fietsen in een paar tekenopdrachten zetten. |

#### `leven/spul/`: losse voorwerpen

| Bestand | Wat |
|---|---|
| `hand.js` | Oppakken, dragen, neerzetten, gooien en trappen. |
| `klank.js` | Hoe losse voorwerpen klinken, per materiaal. |
| `lijst.js` | De aangemelde soorten, en de lijst van wat er nu in de stad ligt. |
| `natuurkunde.js` | Vallen, stuiteren, rollen, omvallen, drijven en zinken. Zonder andere bestanden, dus los te testen. |
| `raken.js` | Wat een voorwerp in beweging zet: voeten, auto's, fietsen en elkaar. |
| `spul.js` | Voordeur en de stap per beeld. |
| `tekenen.js` | Eén tekenrij per soort, alleen rond de camera. |
| `vastspul.js` | Wat blijft staan als je ertegen komt (een doeltje), en vaste spullen die losraken zodra er iets tegenaan kan komen. |

#### `leven/mens/`: figuren en houdingen

| Bestand | Wat |
|---|---|
| `figuren.js` | De figuren laden: vorm, kleren en beweging. |
| `houding.js` | Houdingen: armen en benen buigen, zitten, fietsen, zwemmen en iets vasthouden. |

#### `ov/`: tram, bus en trein

| Bestand | Wat |
|---|---|
| `busbak.js` | De binnenkant van de lijnbus. |
| `bussen.js` | Lijnbussen: hun route, halteren en optrekken, met of zonder de dienstregeling van dit moment. |
| `busreis.js` | De speler als reiziger in de lijnbus: instappen, zitten, staan, rondkijken en uitstappen. |
| `busreizigers.js` | De andere reizigers in de bus waar je in zit. |
| `cabine.js` | De cabine bedienen: knoppen en hendels aanwijzen, indrukken en laten bewegen. |
| `cabinebouw.js` | De bouwdoos voor een cabine: panelen, knoppen, hendels en stoelen. |
| `grens.js` | Doorrijden naar de stad ernaast. |
| `losbus.js` | Laat zonder de stand Nu een bus aankomen als je bij een bushalte wacht. |
| `meerijden.js` | De speler in de tram: instappen, zitten, rondlopen, uitstappen en meekijken. |
| `meters.js` | Een scherm of ronde meter tekenen. |
| `perron.js` | De perrons: wat erop staat en waar. |
| `railklank.js` | Het geluid van de tram. |
| `reis.js` | De rit van dit moment voor wie meerijdt: haltes, stopknop en een veilige plek om uit te stappen. |
| `rijlijn.js` | De rijlijnen: gladgestreken sporen met haltes, gedeelde stukken, bochten en hoe hard je er mag. |
| `rijmodel.js` | Optrekken en remmen op rails, en de score van een dienst. |
| `tram.js` | De tram: de lijst met trams, de stap per beeld die ze laat rijden, en het tekenen. |
| `trambestuur.js` | Zelf rijden als bestuurder: knoppen, dienst, rijden, de cabine en wat er op het scherm staat. |
| `tramdienst.js` | Welke tram welke rit rijdt: de echte dienstregeling, de remise, keren aan het eindpunt en ruimte houden. |
| `tramreizigers.js` | Reizigers van de tram: wachten op het perron, in- en uitstappen, en weglopen zonder op het spoor te komen. |
| `tramtafel.js` | De stuurtafel van de tram en zijn scherm. |
| `tramvorm.js` | Hoe de tram eruitziet: de bak, het interieur, de materialen en de borden met lijn en bestemming. |
| `trein.js` | Treinen en metro: live, volgens het vertrekbord van het station, of anders in een vaste ronde. |

#### `spoor/`: treinreizen door het hele land

| Bestand | Wat |
|---|---|
| `kaart.js` | De vaste spoorkaart (`data/spoor.json`): stations, lijnen, diensten; zoeken, route en vertrektijden. |
| `baan.js` | Van een route één vloeiende lijn: bochten, hoogte, bruggen, overwegen en hoe hard je er mag. |
| `loop.js` | De rit als som, zonder beeld: optrekken, remmen, deuren, sein, halteren en de score. |
| `soorten.js` | De treintypes in getallen (lengte, aantal bakken, draaistellen, topsnelheid) en welk type op welke lijn rijdt. |
| `rit.js` | De rit in beeld: trein, tegenligger, uitzicht, schermen, omroep en geluid. |
| `rooster.js` | Welke trein van het vertrekbord in de stad op welk spoor rijdt. |
| `wereld.js` | Het land dat vooruit wordt neergezet en achter je opgeruimd; schuift het middelpunt mee. |
| `tegels.js`, `bronnen.js` | De kaartvakken langs de lijn ophalen, lezen en in de browser bewaren. |
| `landwerk.js`, `landwerker.js`, `land.js`, `strook.js`, `kunstwerk.js`, `perronbouw.js` | Hulpdraad die van een kaartvak huizen, water, wegen en bomen maakt, en van de lijn het spoor met bruggen, tunnels en perrons. |
| `stationsoort.js` | Welk soort station het wordt, uit de gegevens: knooppunt, stad, dorp of halte, met gebouw, kap, overgang en fietsen. |
| `stationsbouw.js`, `stationshal.js` | Het station langs de lijn: gebouw, plein, grote kap, loopbrug, trap en lift. De tien grootste hebben een eigen vorm. |
| `emplacement.js` | De andere sporen en perrons van een station, zoals ze op de kaart staan. |
| `vel.js`, `stof.js`, `borden.js`, `dingen.js` | Vormen, het ene materiaal voor alles, de borden, en koeien, schapen en molens. |
| `stel.js` | De treinen van een rit: reizigerstreinen, een goederentrein, en de coupé of de cabine waar je in zit. |
| `bakken.js` | Tekent reizigerstreinen, in de stad en tijdens een rit: per soort bak één tekenopdracht, verder weg een lichte uitvoering. |
| `treintypes.js` | Hoe elk type eruitziet, in maten: doorsnede, neus, ramen, deuren en kleuren. |
| `bak.js` | Bouwt van die maten een kop of een tussenbak, met draaistellen, stroomafnemer, lampen en borden met de bestemming. |
| `cabine.js`, `coupe.js` | De cabine van de machinist met schermen en rijhendel, en de coupé van de reiziger. |
| `perronding.js` | Wat er op een perron staat: lantaarns, banken, abri, kap, prullenbak, borden en plantenbakken. |
| `stad.js` | Het station in een stad: perrons, kap, vertrekbord, zuil met klok en instappen. |

#### `speler/`: lopen, rijden, varen en de camera

| Bestand | Wat |
|---|---|
| `autorijden.js` | Autorijden en fietsen: motor, versnellingen, grip, botsen en schade. |
| `boot.js` | Zelf varen in een sloep. |
| `botsen.js` | Botsingen tussen voertuigen: zwaar duwt licht weg, de klap grijpt aan waar de auto's elkaar raken, en het blik blijft gedeukt. |
| `camera.js` | De camera achter of in de ogen van de speler, en het schudden bij een klap. |
| `doen.js` | Wat de speler hier kan doen (E): instappen, uitstappen, een deur, een halte, een voorwerp. |
| `lopen.js` | Te voet: lopen, springen, zwemmen, roltrappen en door een winkeldeur. |
| `player.js` | De speler (`pl`) en de stap per beeld die lopen, rijden en de camera aanstuurt. |
| `rijden.js` | Rekenmodel van een auto, zonder beeld. |
| `rijgedrag.js` | Hoe auto's sturen, remmen en glijden: de kant-en-klare instellingen en wat de speler nu gekozen heeft. |
| `vast.js` | Waar de speler en zijn auto tegenaan komen: de vaste dingen in de buurt en de cirkels waarmee een auto botst. |

#### `effect/`: rook, knallen en sporen

| Bestand | Wat |
|---|---|
| `fx.js` | Effecten: rook, stof, vonken, spatwater, blaadjes en bandensporen. |
| `knal.js` | Ontploffingen en rondvliegende stukken. |
| `sloop.js` | Palen, borden en bomen die omgaan als je ze raakt. |
| `sporen.js` | Bandensporen van alle voertuigen. |

#### `geluid/`: geluid en muziek

| Bestand | Wat |
|---|---|
| `akoestiek.js` | Hoe een geluid klinkt op afstand, van opzij of achter een gebouw. |
| `audio.js` | Het geluid per beeld: motor, wind, regen, stad en wat er om je heen gebeurt. |
| `binnenklank.js` | Hoe het binnen klinkt: galm van de ruimte en een muziekje in de winkel. |
| `effecten.js` | Losse geluiden: klikken, botsen, dieren, wapens en opnamen. |
| `installatie.js` | De geluidsinstallatie: kanalen, galm, dempen en wakker worden na de eerste aanraking. |
| `klank.js` | Opgenomen geluiden en de muziek in drie lagen. |
| `motor.js` | Berekend motorgeluid, zonder opnames. |
| `omgevingsklank.js` | De plek klinkt mee: meet de muren rond de speler en stelt echo, galm en de demping van de straat daarop af. `omgeving.aan = false` zet het uit. |
| `radio.js` | Autoradio met zelfgemaakte muziek: elke zender is een klein muziekprogramma, live gespeeld met WebAudio. |
| `ruimte.js` | Het rekenwerk daarvoor: van afstanden tot de muren naar echo's en galm. |
| `voorbij.js` | Het geluid van verkeer dat langs je rijdt. |

#### `scherm/`: laden, menu en meters

| Bestand | Wat |
|---|---|
| `hud.js` | Meters en stand op het scherm, in twee stijlen. |
| `poort.js` | Leeftijdspoort voor spellen die niet voor kinderen zijn. |
| `start.js` | Van openen tot spelen: laden en een spel kiezen. |
| `telefoon.js` | Op een telefoon: hele scherm, liggend. |
| `titel.js` | De filmshots achter het menu. |
| `opmaak/waarden.css` | Vaste kleuren, letters, afstanden en rondingen van alle schermen. |
| `opmaak/bouwstenen.css` | Knoppen, velden, vlakken, vensters en balken. |

#### `samen/`: samen spelen

| Bestand | Wat |
|---|---|
| `network.js` | Samen spelen: kamers en verbindingen. |
| `records.js` | Persoonlijke records en spookritten. |
| `remote.js` | De andere spelers laten bewegen, en hun gegevens nakijken. |

#### `maak/`: een nieuwe stad bouwen in de browser

| Bestand | Wat |
|---|---|
| `aankleding.js` | Straten die nog niet op de grondkaart staan, winkels aan de gevels, lijnen op velden en parkeervakken. |
| `bestanden.js` | Schrijft de gebouwde stad weg als gewone stadsbestanden. |
| `bouw.js` | Een hele stad bouwen, van begin tot eind: gebied kiezen, vakken verdelen, en alles wat over de naden heen gaat. |
| `bronnen.js` | Open kaartgegevens ophalen. |
| `doorbouwen.js` | De rest van de plaats maken terwijl er gespeeld wordt. |
| `grond.js` | De grond: straat, stoep, gras en water per tegel. |
| `heel.js` | Alle vakken samen aflezen als één stad. |
| `inrichting.js` | Wegennet, bomen, straatmeubilair, hekken en geparkeerde auto's. |
| `lezers.js` | Leest de bestandsvormen van de kaartdiensten. |
| `live.js` | Een plek kiezen en daar een stad maken (`?plek=`). |
| `meetkunde.js` | Rekenwerk met vlakken en rasters. |
| `opslag.js` | Bestanden ingepakt bewaren in de browser, en plaatjes lezen en schrijven. |
| `ov.js` | Bus en tram: lijnen en haltes op het wegennet leggen en `data/ov.json` schrijven. |
| `ov/lijn.js` | Rekenwerk voor één lijn: wegen in volgorde, knippen op de rand, haltes en geschatte rijtijd. |
| `ov/tijden.js` | Van vertrektijden naar een dienstregeling voor een week. |
| `pakker.js` | Schrijft het pakketformaat dat `wereld/tegel/pak.js` leest. |
| `panden.js` | Gebouwen: van driehoeken naar gevels en daken. |
| `plekken.js` | Speelplekken kiezen uit het wegennet. |
| `straten.js` | De officiële straatlijst: welk gebied bij de plaats hoort, ontbrekende straten aanvullen en controleren. |
| `trein.js` | Doorgaande sporen, perrons, overwegen en het grind onder de rails. |
| `vak.js` | Eén vak van 1250 m bouwen, met een strook van de buren erbij. |
| `vakken.js` | De vakken over hulpdraden verdelen. |
| `vakwerker.js` | Hulpdraad die vakken bouwt. |
| `vlakken.js` | Van kaartgegevens naar grondvlakken en panden. |
| `werker.js` | Hulpdraad waarin de stad wordt gebouwd. |
| `zoeken.js` | Een adres of plaats opzoeken. |


## Een stad

Een stad is een map met:

| Bestand | Wat | Nodig |
|---|---|---|
| `stad.json` | gegevens: naam, oorsprong, venster, speelplekken, wijken, gaten in de kaart | ja |
| `data/` | kaartbestanden uit de pijplijn: tegels, water, wegennet, panden, winkels, dienstregeling | ja |
| `stad.js` | code: nagebouwde gebouwen, grappen, eigen opdrachten (`"code"` in stad.json) | nee |
| `dak.js` | een overdekte straat, met plafond en licht (`"hal"` in stad.json) | nee |
| `pijplijn.json` | uitzonderingen voor de scripts die de tegels maken: bruggen, sluizen, haltes, vrije doorgangen | nee |
| `pack.json` | lijst van alle bestanden met hun controlegetal, gemaakt met `node tools/compileer.mjs pack <id>` | alleen om de stad los aan te bieden |

Modellen, mensen, bewegingen en texturen zijn van alle steden en staan in `game/data` en `game/tex`. In `data/bibliotheek` en `tex/bibliotheek` staan vrije modellen en texturen (MIT of CC0) voor eigen steden. Het spel zelf gebruikt en laadt die niet; de code van een stad haalt ze op met `laadModel`, `laadGevel` of `laadNormal`.

`main.js` leest `?stad=<id>` (standaard `nieuwegein`), haalt `stad.json` op en start daarna pas het spel. Dat moet in die volgorde, want het venster van de kaart en het licht onder een dak worden in de shaders gebakken.

### Wat er in stad.json kan

Alleen de eerste regel is verplicht. Wat ontbreekt krijgt een gewone waarde of blijft weg.

| Sleutel | Betekenis |
|---|---|
| `naam`, `rd`, `venster`, `tegel` | naam, oorsprong in Rijksdriehoek, kaartvenster `{x, z, w, h}` in meters, tegelmaat 250 |
| `versie`, `engineMin` | versie van de stad en de oudste engine waarmee ze werkt |
| `rijdt`, `dichtheid` | `links` of `rechts` (zonder deze sleutel volgt het uit `plek`); inwoners per km², voor de drukte op straat |
| `inwoner`, `schepenNamen` | hoe een speler zonder naam heet; acht namen voor de boeg van binnenschepen |
| `plek`, `startWeg` | breedte en lengte voor zon en weer; waar je begint |
| `gaten` | `grond`, `pand`, `hek`, `eigen`, `ingericht`, `holte`, `binnengevel`, `hekopening`: waar de kaart plaatsmaakt voor een nagebouwd stuk |
| `wijken`, `rand`, `lampen`, `bakken` | vakken `[x0, z0, x1, z1, waarde]`; het eerste vak dat past telt |
| `raadgevels` | als hierboven, met daarachter de grenzen van de kijkrichting `nx0, nx1, nz0, nz1` |
| `start`, `spuiterij`, `dinos` | beginpunt te voet; plek van de spuiterijboog; dino's `[x, z, draaiing]` |
| `stallingen` | parkeergarages en fietsenstallingen op de kaart: `[x, z, 'P1' of 'F']` |
| `regenboog` | regenboogzebrapaden `[x, z, looprichting, halve breedte, halve lengte]` |
| `wijzers`, `bussen`, `tram`, `firmas`, `wijnen`, `drift` | namen op borden, bussen, vrachtwagens en etiketten |
| `adres` | openbaar adres van het spel voor uitnodigingen vanuit de app; zonder geldt `adres` uit `engine/versie.json` |
| `races`, `kartbanen`, `ringen`, `fotoplekken`, `boeven`, `ov`, `ziekenhuis` | gegevens van een spel. Ontbreekt de lijst, dan staat het spel niet in het menu; wordt het toch gestart, dan valt het terug op vrij rondlopen |
| `lagen` | extra bestanden die de stad heeft: `borden`, `drukte`, `kleurkaarten`, `spelfotos` (een foto per spel in `tex/spel/`), `kleinfoto` (`data/ortho-klein.jpg`, de luchtfoto op 2048 punten voor telefoons; `node tools/klein.mjs` maakt hem), `kunst` (beelden uit `data/kunst.json`), `weg` (matrixborden voor de stand Nu). Het spel haalt alleen op wat hier staat |
| `gevelstukken` | losse gevels die de kaart niet kent: `['flat' \| 'poort' \| 'gat', x0, z0, x1, z1, …]` |
| `spul` | losse voorwerpen die de stad er zelf bij zet: `[[soort, x, z, richting], …]`, bijvoorbeeld `[["voetbal", 12, -40], ["kliko", 15, -42, 1.57]]`. Soorten: zie `spellen/spul/` |
| `automix` | eigen cijfers voor het verkeer: `{soorten: {hatch, estate, suv, van}, kleuren: [[r, g, b, aandeel]]}`; zonder gelden landelijke cijfers |
| `vleugelpak` | sprongen voor het vleugelpak: `[{id, naam, hoog, naar: [x, z], uit: [dx, dz], doelen?}]`. Zonder deze lijst kiest het spel zelf sprongen rond het beginpunt |
| `sterren`, `depots`, `missies`, `ziekenhuis`, `brandkranen`, `plekken`, `titelbeelden` | plekken om te vinden, opdrachten, beelden achter het menu |

### Haken

De engine vraagt de stad nooit iets bij naam. De stad (of een spel) meldt zich aan met `haak(naam, f)` uit `engine/kern/haken.js`.

| Haak | Wanneer | Krijgt |
|---|---|---|
| `bouwWinkels`, `bouw`, `bouwLaat` | tijdens het laden, na elkaar; mag wachten | scène, gegevens |
| `trek` | de speler is een eind verder: laden en opruimen | x, z |
| `stap`, `leven`, `pret` | elk beeld | dt, speler |
| `omgeving` | elk beeld, voor licht en geluid van de plek | dt |
| `mensen`, `teken` | bij het tekenen van de menigte | tekenhulpjes |
| `daad` | de speler doet iets in de stad (`spellen/omgeving/`): wie erop wil reageren meldt zich aan | wat (`'zit'`, `'keil'`, `'hond'`, …, lijst in SPELLEN.md), ding |
| `spul` | er gebeurt iets met een los voorwerp, zie [Losse voorwerpen](#losse-voorwerpen) | soort, wat, voorwerp, getal, extra |
| `ding` | welk voorwerp ligt binnen handbereik (toets E)? eerste antwoord telt | speler |
| `binnen` | wat kan de speler in een woning of winkel met E doen? Eerste antwoord telt en gaat voor de knoppen van de winkel; `{ t: null }` is niets | speler |
| `binnenin`, `meerijden` | staat de speler in een ruimte of op iets dat beweegt? | speler |
| `reis` | de speler rijdt mee met bus of tram, zie [Meerijden als reiziger](#meerijden-als-reiziger) | wat, `reis`, extra |
| `code` | een ingetikte code; antwoord `true` als hij klopt | tekst |
| `toets` | bij elke toets; antwoord `true` als je hem zelf afhandelt | toets |
| `figuren`, `handen` | bij het tekenen: eigen mensen erbij, en wat iemand vasthoudt | zie `leven/tekenen.js`, `leven/mensen.js` |
| `ontploffing` | er gaat iets af (`ontplof` in `effect/knal.js`) | x, y, z, straal |
| `gevelStuk` | er valt een gat in een gevel (`effect/breuk.js`) | het gat: x, y, z, r, nx, nz, laag |
| `botsing`, `deuk`, `gesloopt`, `boomOm` | een auto raakt iets, krijgt een deuk, rijdt straatmeubilair of een boom om | snelheid, auto of voorwerp |
| `uitslag`, `uitslagOv`, `voortgangWissen` | een ronde is klaar, een rit is klaar, de speler begint opnieuw | gegevens van de uitslag |

### Meerijden als reiziger

Wie meerijdt heeft `pl.mode === 'tram'`, ook in de bus: `pl.tram` is dan het voertuig waar je in zit (bij een bus met `bus`, de auto uit `moving`). `meerijden.js` stuurt een bus door naar `busreis.js`. `reis` uit `ov/reis.js` zegt hoe de rit ervoor staat: `aan`, `soort` (`'bus'` of `'tram'`), `lijn`, `naar`, `st` (namen van de haltes), `i` (de halte waar hij heen rijdt of staat), `f` (hoe ver daarheen, 0 tot 1), `stop`, `staat`, `m` (gereden meters), `v`, `laat` (seconden vertraging). `drukStop()` is de stopknop.

`roep('reis', wat, reis, extra)`:

| `wat` | Wanneer | extra |
|---|---|---|
| `in` | ingestapt | |
| `nader` | de omroep noemt de volgende halte | |
| `stop` | er is op stop gedrukt | `'speler'` of `'ander'`; `true` als de lamp al brandde |
| `halte`, `weg` | hij staat stil met open deuren; hij rijdt weer | |
| `keer` | de tram gaat verder als een andere rit | |
| `uit` | weer buiten | `true` als het de laatste halte was |

- De tram stopt overal. De bus rijdt een halte voorbij als niemand op stop drukt, niemand wacht en niemand eruit wil: `c.mee.voorbij(halte, meters)` in `bussen.js` vraagt het aan `busreis.js`.
- Bij het eindpunt stapt iedereen uit. Verdwijnt het voertuig, dan staat de speler bij de laatste halte.
- `uitPlek()` zoekt eerst stoep, dan gras, en nooit water, spoor of een muur.

### Treinreizen: `spoor/`

- `laadSpoorkaart()` geeft de spoorkaart. `kaart.rechtstreeks(a)` zegt waar je zonder overstap komt, `kaart.vertrekken(a, minuut)` wat er vertrekt. De kaart wordt pas geladen als er een station in de stad ligt of het treinspel begint.
- `new Rit(scene)` maakt alles één keer aan. `begin({ kaart, weg, haltes, soort, zelf, minuut, eind })` start een rit, `stap(dt, camera)` hoort in `haak('stap')` en `klank(dt)` in `haak('pret')`. Tijdens de rit is `pl.mode === 'trein'`.
- De rit ligt ver naast de stad in hetzelfde beeld. Na 6,5 km schuift het middelpunt mee, dus ook na een uur rijden trilt er niets.
- Kaartvakken haalt de browser van de speler zelf op, hooguit drie tegelijk, en hij bewaart ze (`spoor-land` in IndexedDB). Lukt het bij de eerste dienst niet, dan bij de tweede; lukt dat ook niet, dan komt er een verzonnen landschap.
- Een stad met treinen in `world.json` (`treinen`) en een station uit de spoorkaart krijgt perrons en vertrekborden. Een spel dat reizen aanbiedt zet `G.treinReis = station => …`; `G.stationPlek(nummer, true)` zet de speler op het perron. De perrons liggen 76 cm boven de staven (`PERRONHOOG` in `ov/trein.js`), met een helling aan de einden en trapjes aan de straatkant.
- `rooster.js` zoekt bij elke trein van het vertrekbord een spoor dat de goede kant op gaat en geeft dat aan `zetRooster()` in `ov/trein.js`. Een trein vertrekt op de minuut van het bord. In een gewoon spel gaat de klok zestig keer zo snel als de trein; daarom rijden er dan minder treinen dan er op het bord staan (`kiesTreinen()`). Met de echte tijd rijden ze allemaal.
- Een tunnel van 250 meter of langer gaat onder de grond (`diep` in `baan.js`): eerst een open bak, dan de tunnel. Een station daarin krijgt een ondergronds perron en een gebouwtje met trap en lift. Een kortere tunnel is een overdekking met gras.
- Er zijn zes types reizigerstreinen, naar de maten van de treinen op het Nederlandse spoor maar zonder merk: `dubbeldekker`, `nieuw`, `doorloop` (hoge cabine), `laagvloer`, `sprinter` en `regio` (bedachte kleuren, ook voor de metro). `stelVoor()` in `soorten.js` kiest per dienst het type en de lengte. Een nieuw type is een regel in `TYPE` (`soorten.js`), een vorm in `VORM` (`treintypes.js`) en een rij in `DAKEN` (`bak.js`); `tools/test/los/treintypes.test.mjs` kijkt of het klopt en niet te zwaar is.
- Utrecht Maliebaan ligt aan een spoor zonder reizigerstreinen. Een bedachte sprinter rijdt er via Utrecht Blauwkapel heen en draait daar om. Zo’n `keerpunt` heeft geen perron en staat niet in de lijst met stations (`KEREN` in `tools/spoorkaart.py`).
- Een station een eigen gebouw geven: zet zijn code met een `hal` en eventueel een `kap` in `KENMERK` (`stationsoort.js`) en schrijf de vorm in `HAL` (`stationshal.js`). `stationsmodel.test.mjs` bouwt ze daarna allemaal na.
- De spoorkaart opnieuw maken: `python3 -B -I tools/spoorkaart.py <map met kaartgegevens> <gtfs.zip>`.

### Praatjes op volgorde: `kern/praatrij.js`

`const rij = new Praatrij({ toon(tekst, seconden, regel) { … } })`, elk beeld `rij.stap(dt)`, en dan `rij.zeg({ soort: 'weer', tekst: ['…', '…'], belang: 1, houdbaar: 8, koel: 45 })`. `belang` bepaalt wie voorgaat, na `houdbaar` seconden vervalt een regel, en over dezelfde `soort` is het daarna `koel` seconden stil. Een lijst teksten komt eerst helemaal langs voor er iets terugkomt. `geldt: () => …` kijkt vlak voor het zeggen of het nog klopt, `voorrang: true` breekt iets van minder belang af, `rij.zwijg(s)` maakt ruimte voor een omroep, `rij.stil()` wist alles. Geeft `toon` `false`, dan telt de regel niet als gezegd. De rij kent geen scherm en geen geluid.

### Losse voorwerpen

De engine (`leven/spul/`) doet de natuurkunde, het tekenen, oppakken en gooien. Het spel (`spellen/spul/`) zegt welke soorten er zijn en waar ze liggen. Wat stil ligt slaapt en kost niets; wat versleept is gaat na een minuut terug, als de speler er ver vandaan is.

- Een soort erbij: `soort('emmer', { naam, vorm, maat, kg, …, model(b) {…} })`, tijdens het laden en vóór `buildSpul`. `vorm` is `doos`, `bol` of `rol` (rechtopstaande cilinder), `maat` de halve maten, `model` tekent met de bouwdoos `GB` en staat op y = 0. Verder: `stuiter`, `glij`, `rol`, `lucht` (remming), `drijft`, `trap` en `gooi` (snelheid), `op` (hoe hoog een trap gaat), `dragen: false` (te zwaar), `breekt` (klap waarbij het stukgaat), `klank`.
- Zelf iets neerzetten: `zetNeer('emmer', x, z, richting, { eenmalig: true })`. Met `eenmalig` verdwijnt het vanzelf als de speler ver weg is.
- Iets dat nooit wijkt, zoals een doeltje: `muurvast: true` met `blok` (`[x0, x1, z0, z1, hoog]`, houdt mensen en voertuigen tegen), `staven` (palen en lat waar een bal op afketst), `net(x, y, z)` (is dit punt binnen het net?) en `mond(x, y, z)` (waar de bal er wel in en uit mag). Alles in meters vanuit het midden van het voorwerp, x naar voren.
- Vaste spullen uit de stad die moeten meegeven (nu de tuinkabouters en de pionnen bij wegwerk) staan in `losbaar` in `wereld/detail.js`. Komt er iets dichtbij, dan wordt het vaste exemplaar een los voorwerp van dezelfde soort op dezelfde plek; de twee modellen moeten dus gelijk zijn.
- In een spel waar ze in de weg zitten: `regels: { spul: false }`.

`roep('spul', soort, wat, voorwerp, getal, extra)`:

| `wat` | Wanneer | getal, extra |
|---|---|---|
| `schop` | de speler trapt ertegen | snelheid (m/s) |
| `pak`, `zet`, `gooi` | opgepakt, neergezet, gegooid | bij `gooi` de snelheid |
| `raak` | een auto of fiets rijdt ertegen | klap (m/s); `true` als het de speler was |
| `geraakt` | een ander voorwerp vliegt ertegen | klap; het andere voorwerp |
| `mens` | het raakt iemand; die mankeert niets | snelheid; de persoon |
| `om`, `recht` | omgevallen; weer rechtop gezet | bij `om` waardoor; bij `recht` hoe ver van huis (m) |
| `ligt` | het ligt weer stil | afstand (m); waardoor: `schop`, `gooi`, `wagen` of `geraakt` |
| `water`, `dak` | in het water; op een dak | bij `water` de klap |
| `stuk` | gebroken of geknapt | klap |
| `doel`, `poort`, `bak` | in een doel, tussen twee pionnen, in een prullenbak (uit `spellen/spul/`) | afstand (m) |
| `record`, `reeks` | verste trap; drie kliko's vlak na elkaar om (uit `spellen/spul/`) | meters; aantal |

### Deuren en woningen

Elk gebouw krijgt zijn deur bij het uitpakken van de tegel, uit de vorm van het pand en de grond eromheen. Dat werkt in elke stad. Ligt een voordeur achter een hek, haag of muur, dan komt daar een opening van 1,3 m in op de kortste weg naar de straat (`poortjes` in `wereld/tegel/deuren.js`).

- `deuren(x, z, straal = 30, f)` uit `wereld/deuren.js` geeft de deuren in geladen tegels, dichtstbij eerst. Per deur: `x, y, z`, `nx, nz` (naar buiten), `richting`, `gebouw` (vast nummer van de woning, gelijk voor voor- en achterdeur), `soort` (`huis`, `flat`, `kantoor`, `winkel`, `bedrijf`, `schuur`, `kerk`), `kant` (`voor` of `achter`), `breed`, `diep`, `zaad` en `open` (bereikbaar vanaf de straat).
- `deurBij(x, z, y)` geeft de deur waar iemand voor staat, of `null`.
- Bij `huis` en `flat` kan de speler aanbellen. De woning wordt dan pas gebouwd, volgt de omtrek van het pand en ziet er per adres altijd hetzelfde uit. Er staat er nooit meer dan een. Een huis begint met een gang (trap, toilet, meterkast, kapstok) waar de kamers op uitkomen; alleen een klein huis komt direct in de kamer uit. Achter de deur van een flat ligt een hal met brievenbussen, trap, lift en de dichte deuren van de buren; een woning kun je in. Binnen geldt `inside.on` en is `inside.huis` gevuld.
- In een spel waar het in de weg zit: `regels: { deuren: false }`.
- `roep('daad', wat, { x, z })` met `bel`, `binnen`, `tuin` (door de achterdeur naar buiten) en `belletje` (weggelopen voordat er iemand opendeed).

Iemand in een huis zetten, bijvoorbeeld voor een opdracht:

```js
import { deuren } from '../../engine/wereld/deuren.js';
import { zetInHuis, kanIn, inHuis } from '../../engine/wereld/woning/woning.js';

const d = deuren(pl.x, pl.z, 200, d => d.kant === 'voor' && d.open && kanIn(d))[0];
const gast = zetInHuis(d, outfit(), {
  tekst: 'Pakket geven', // staat bij de knop
  binnen() {}, // de speler stapt binnen
  aangesproken(persoon) {}, // de speler drukt op de knop
  weg() {}, // de speler gaat weer naar buiten
});
gast.klaar(); // hij hoort er niet meer te zijn
```

Zolang iemand zo in een huis zit, gaat de deur altijd open. `inHuis()` geeft het nummer van het huis waar de speler binnen is, of `null`. Een voorbeeld staat in `spellen/politie/voorvallen.js` (`startHuis`).

### Een nieuwe stad maken

De hele werkwijze staat in [NIEUWE-STAD.md](NIEUWE-STAD.md): de directe route (één commando, alles uit open data) en de volledige route (laag voor laag met de hand, zoals Nieuwegein). Kort:

```
python3 tools/maak_stad.py direct <id> --naam "…" --plek <breedte>,<lengte> [--km 2]
node tools/serve.mjs          # http://localhost:8080/?stad=<id>; op de gebouwde site /spel/?stad=<id>
```

Dat haalt de brongegevens op, maakt de tegels, kiest speelplekken, zet de stad in `steden/steden.json` en maakt `pack.json`. `steden/ijsselstein/` is zo gemaakt. `steden/kaal/` is de kleinste stad die werkt; ze leent de kaart van Nieuwegein met `"data"`. Met `"proef": true` in `steden.json` blijft een stad uit de keuzelijst van spelers.

Goed om te weten over de tegels:

- De browser bewaart de tegels per stadsversie. `direct` hoogt de versie zelf op. Wijzig je met de hand iets aan tegels of `stad.json`, hoog dan `"versie"` op en draai `node tools/compileer.mjs pack <id>`; anders blijft de oude stad in beeld.
- `tools/spoordak.py` houdt het spoor vrij: het dak van een viaduct dat in de bron een pand is zakt onder de rails, muurtjes en hekken dwars over het spoor vallen weg, rails die te diep onder gras of straat liggen komen omhoog (in de straat hoort de kop er net bovenuit te komen), en waar een rail over een paar meter door een dek zakt loopt hij recht door.
- `tools/dekrecht.py` trekt brede viaducten recht in de kant-en-klare tegels: de rand van een dek volgt het dichtstbijzijnde vlakke stuk. Ook dit is herhaalbaar.
- `tools/dichtmuren.py` werkt de gebouwtegels na en is herhaalbaar: het zet een muur onder dakranden die anders open zijn, geeft blinde wanden aan de straat ramen, en geeft hoge gevels boven een winkelplint ramen. `node --stack-size=8000 tools/test/gevels.mjs [stad]` kijkt daarna met stralen of er nog ergens een gevel ontbreekt.
- Elke muur in een tegel draagt vlaggen (vierde byte van `s`): de laagste twee bits zeggen aan welke kant hij staat (0 blind of gedeeld met de buren, 1 straatkant, 2 privékant), 8 = bovenbouw (de muur begint niet op de grond), 16 = kopgevel, 32 = de muur loopt boven de goot door, 64 = hoge bovenbouw die ramen krijgt vanaf de tweede verdieping. De shader in `engine/wereld/gevelstijl.js` tekent de ramen; `engine/wereld/gevel.js` zet de driedimensionale details erop.
- Hekken, muurtjes en hagen komen uit `t.hek` en worden botslijnen (`addSeg` in `engine/kern/botsing.js`). Een haag is `zacht`: `collide(..., door = true)` laat een voertuig erdoorheen en zet `haag.t`, lopend houdt hij je tegen.
- Komt een tegel niet binnen, dan ligt daar een effen vloer op de hoogte van de buren tot hij er alsnog is; je valt er niet doorheen.
- Extra bestanden van een stad haalt het spel alleen op als ze in `stad.json` onder `lagen` staan: `borden` (`data/borden.json`, de echte verkeersborden), `drukte` (`data/drukte.png`, inwoners per hectare) en `kleurkaarten` (vier kaarten met kleur en materiaal per buurt).

Buiten Nederland ontbreken BGT, AHN en de 3D Basisvoorziening. Daar is een andere bron voor de tegels nodig; het tegelformaat blijft hetzelfde. In `tools/bronnen/` staan daar losse hulpstukken voor (OpenStreetMap, bouwjaren, bomen, snelheden, hoogte). Ze zijn nog niet aan de stappen gekoppeld, dus een stad buiten Nederland bouwen kan nog niet.

## Schermen en opmaak

Alle schermen delen een opmaaklaag in `engine/scherm/opmaak/`, in de stijl van de bewegwijzering: effen blauwe vlakken, witte letters en per scherm een gele wegwijzer. `waarden.css` heeft de vaste kleuren, lettergroottes, afstanden en rondingen als variabelen (`--diep`, `--geel`, `--l3`, `--a4`, `--rond`). `bouwstenen.css` geeft daarmee elke gewone `<button>`, `<input>`, `<select>` en `<kbd>` zijn vorm. Wil je andere kleuren, verander dan alleen `waarden.css`.

| Klasse of kenmerk | Wat het is |
| --- | --- |
| `<button>` | gewone knop, minstens 44 px hoog; gekozen (`aria-pressed`, `aria-checked` of `aria-selected` op `true`) is wit |
| `op-hoofd` | de gele wegwijzer: de hoofdactie, een per scherm |
| `op-rustig`, `op-gevaar` | een knop als onderstreepte tekst (Annuleren), een rode knop (Wissen) |
| `op-keuzes`, `op-tabs` | een rij keuzes, een rij tabbladen |
| `op-paneel`, `op-plaat` | dicht vlak voor een venster, halfdoorzichtig vlak voor letters over het spelbeeld |
| `op-bord` | blauw bord met witte rand, zoals een straatnaam |
| `op-venster` met `op-voet` | `<dialog>` met een vraag, de knoppen onderaan |
| `op-balk` | voortgang: `<u class="op-balk"><s style="transform:scaleX(.4)"></s></u>` |
| `op-raak` | aanraakknop over het spelbeeld |

Daarna komen per scherm: `css/game.css` (de pagina en lagen), `hud.css` (tijdens het spelen), `begin.css`, `menu.css` en `uitslag.css`. Regels: letters over het spelbeeld staan altijd op een effen vlak, geen kleurverloop of vervaging, geen tekst onder 13 px, en niets beweegt zonder reden (`prefers-reduced-motion` zet alles stil).

## Een spel

Elk spel staat in een eigen map onder `spellen/` en heeft een regel in `SPELLEN` in `lijst.js`. Met `heeft: '<sleutel>'` zeg je welke lijst een stad moet hebben; zonder die lijst blijft het spel weg. `applyMode` in `modes.js` stopt eerst alle andere spellen en start daarna het nieuwe.

### Een los spel zonder code

Een klein spel kan ook een json-bestand zijn, zoals `game/data/modi/nachtrun.json`. Spelers voegen het toe bij Instellingen; een stad kan ze meeleveren in de lijst `modi` in `stad.json`.

| Sleutel | Betekenis |
|---|---|
| `id`, `naam`, `desc` | verplicht |
| `type` | `checkpoint`, `verzamel`, `tijdrit` of `verken` |
| `aantal`, `tijdLimiet`, `beloning` | hoeveel punten, hoeveel seconden, hoeveel euro |
| `uur`, `weer`, `auto`, `icoon` | sfeer, voertuig en plaatje |
| `entry` | een eigen script met `start`, `update`, `stop` en dergelijke; alleen van dezelfde site |

## Bijwerken en los toevoegen

Engine en stad hebben elk een eigen versie (`engine/versie.json` en `stad.json`).

- Een stad die bij het spel hoort komt altijd van de server. Bijwerken betekent: haar cache leegmaken en opnieuw laden.
- Een stad van elders wordt via haar `pack.json` opgehaald en in de browser (of de computerversie) bewaard. Elk bestand wordt met zijn controlegetal vergeleken; ontbreekt er iets of klopt het niet, dan wordt er niets geïnstalleerd. Eigen code en spellen van een pakket draaien mee uit die bewaarde bestanden, nooit rechtstreeks van internet; de speler kan ze per pakket uitzetten. Er is geen sandbox.
- Het formaat, de ingang voor code en de grenzen: [STADSPAKKET.md](STADSPAKKET.md).
- Bestanden van een oude versie ruimt de cache een halve minuut na het starten op.

### De lichte starter

`node tools/site.mjs --licht <naam>` bouwt een starter die alleen de code zelf serveert. Plaatjes, geluid en kaartgegevens haalt de browser van de speler uit de bronnen in `site/bronnen/<naam>.json`; `vercel` en `pages` staan klaar, een eigen `.json` mag ook. De uitvoer komt in `work/licht-<naam>`. Zonder `--licht` verandert er niets.

| Veld | Wat |
|---|---|
| `bronnen` | per naam een `soort`: `eigen`, `pages` of `adres` (met `adres`), `jsdelivr` of `raw` (met `repo`, `label` en `map`). `wortel` is het stuk van het pad dat daar ontbreekt, bijvoorbeeld `steden/nieuwegein/` bij een stad in een eigen repository |
| `standaard` | de volgorde waarin de bronnen geprobeerd worden |
| `delen` | een andere volgorde voor één stad: `"steden/<id>/": ["…"]` |
| `wacht` | na zoveel milliseconden stilte is de volgende bron aan de beurt |
| `reserve` | `true` zet alles ook op de eigen host, als laatste uitwijk |
| `vertrouwd` | steden uit een andere repository waarvan de code meegebouwd mag worden |
| `pakketcode` | code uit een pakket dat de speler zelf toevoegt: `vrij` (standaard), `vragen` (aanzetten achter de vraag van het kinderslot) of `uit` |
| `pakketlijst` | `uit` verbergt de lijsten met steden en spellen van anderen |

- **Code van het spel blijft op de eigen host.** Alles wat JavaScript is hoort bij elkaar en bij één versie; een andere host kan er dus niets in veranderen, en de regels van de pagina (CSP) hoeven niet ruimer.
- **Elk bestand is vastgezet** op grootte en SHA-256 in een lijst die bij de code staat. Geeft een bron een andere versie, dan telt dat als mislukt en komt de volgende.
- **Alles wordt bewaard.** Een tweede bezoek vraagt bijna niets, een nieuwe versie haalt alleen op wat veranderde, en na één volledig bezoek start het spel zonder verbinding. Bij Instellingen staat hoeveel er bewaard is, met een knop om het te wissen.
- `node tools/licht.mjs toets <map>` vraagt van elke bron een paar bestanden op en zegt of ze kloppen. Doe dat voor je een starter online zet.

De openbare starter op GitHub Pages bouw je met de werkstroom `.github/workflows/pages.yml`; die start alleen met de hand.

## Live gegevens, testen en meten

De map `api/` bevat kleine functies voor de stand Nu: `ov` (vertragingen van tram en bus), `weg` (matrixborden en metingen) en `weer`. Ze vragen geen sleutel; met `LIVE_AFZENDER` geef je op onder welke naam ze gegevens ophalen. Lokaal draai je ze met `node tools/test/api_dienst.mjs` (poort 8400). Zonder verbinding rijdt alles volgens de opgeslagen dienstregeling.

Die dienstregeling en de borden ververs je zo:

```
python3 tools/ov.py <gtfs-nl.zip van gtfs.ovapi.nl>                                  # game/steden/<id>/data/ov.json
python3 tools/weg.py <ndw_msi_shapefiles_latest.zip> <…meetlocaties.xml.gz>          # opendata.ndw.nu; game/steden/<id>/data/weg.json en api/_weg.mjs
```

Handige parameters in de URL:

| Parameter | Doet |
|---|---|
| `?stad=<id>`, `?gl`, `?q=laag` (of `zuinig`, `middel`, `hoog`) | stad, WebGL afdwingen, beeldkwaliteit |
| `?sz=nu` | seizoen Nu: echte klok, weer en dienstregeling |
| `?nu=2027-01-05T08:15` | doen alsof het dat moment is |
| `?offline` | geen live gegevens ophalen |
| `?api=http://localhost:8400/api/` | andere plek voor de live-functies |
| `?debug` | geen eigen beeldlus: een test stuurt zelf de stappen via `window.NG` |

`node tools/compileer.mjs test [stad]` draait de statische controles en daarna de rooktest. De rooktest (`node tools/test/rook.mjs [stad]`) start het spel echt in een browser zonder venster, probeert elk spel uit het menu van de stad, geeft een paar seconden gas en meldt per spel of het startte, de beelden per seconde en de fouten. De exitcode is 0 als alles zonder fouten startte. Nodig: Node 22 of nieuwer en Chrome of Chromium (staat hij niet op een gewone plek, zet dan `CHROME` op het programma). Er zijn geen pakketten nodig.

Opties: `--gl` (WebGL), `--tablet` (aanraakscherm), `--alle` (ook spellen die niet in het menu van de stad staan), `--beeld <map>` (schermbeeld per spel), `--json`. Het zombiespel en de geheime modus worden overgeslagen, tenzij je `--geboren d-m-jjjj` (de leeftijdspoort beslist gewoon) of `--code <woord>` meegeeft. Zonder videokaart zegt het aantal beelden per seconde niets. Getest op macOS; op Linux en Windows is het script nog niet gedraaid.

`node tools/test/meet.mjs` speelt vaste scènes op de videokaart en meet beeldtijden en tekenopdrachten. Het vraagt `puppeteer-core` en Chrome for Testing (zet `CHROME` op het programma als het niet op de standaardplek staat).

## Goed om te weten

- Assen: x = oost, y = hoogte, z = zuid (dus −noord), in meters. `rotation.y = h`: vooruit is `(cos h, 0, −sin h)`.
- WebGPU staat per stap hooguit 8 vertexbuffers, 16 attributen en 16 texturen toe. Shaderstukken die je met `patch()` (`engine/beeld/mat.js`) aanhaakt worden door `engine/beeld/glsl.js` vertaald; gebruik daarin geen const-arrays, uniform-arrays, structs of `#if`.
- Wat bij het laden in de scène hangt wordt door `warmOp` (`engine/beeld/opwarmen.js`) alvast één keer getekend. Maak je later iets met een nieuw materiaal, roep dan zelf `warmOp` aan op een moment dat een korte pauze niet opvalt; anders hapert het spel.

## Platforms

`node tools/compileer.mjs <browser|mac|win|android|switch>` maakt een versie (de site bouw je met `node tools/site.mjs`; `SITE_STAD=<id>` kiest de stad die vooraf geladen wordt, standaard `nieuwegein`); `status` laat zien wat er op deze computer kan en `doctor` controleert versies, lagen, steden, modellen en spellen. Mac en Windows gebruiken Electron (`desktop/`), Android is een schil om de site (`android/`). De Switch-versie (`switch/`) is een startscherm voor zelfgemaakte software, dat ditzelfde spel met zijn pakketten ophaalt en in Brewser opent.

Een release met een eigen keuze van steden en spellen, ook met een stad uit een andere repository, maak je met `node tools/bouwer/start.mjs`: zie [BOUWEN.md](BOUWEN.md).

## Waar het vandaan komt

Wat we van andere projecten hebben geleerd staat in `docs/studie/`. Overgenomen code staat met licentie in `game/licenties.txt`.
