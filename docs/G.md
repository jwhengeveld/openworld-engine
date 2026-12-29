# Het gedeelde object `G`

Engine, spellen en steden delen één object: `G` uit `engine/kern/staat.js`. Het houdt bij wat iedereen moet kunnen zien (de speler, de tijd, de kwaliteitsstand) en het is de plek waar een spel of stad een functie neerzet die de engine mag aanroepen als hij er is (`G.speelAls?.()`).

**Voor je er iets bij zet.** `G` is handig maar onzichtbaar: niets waarschuwt je als een naam niet meer bestaat. Kies daarom liever:

1. een gewone `export`, als de lezer jouw bestand mag invoeren (zie de lagen in [ENGINE.md](ENGINE.md));
2. een haak (`kern/haken.js`), als er meer dan één luisteraar kan zijn;
3. `regels` (`kern/spelregels.js`), als een spel de engine iets oplegt;
4. pas daarna `G`. Zet er dan een regel uitleg `/** … */` bij en vul deze lijst aan.

Hieronder staan alle 229 namen. Haakjes betekenen dat het een functie is. Paden zijn vanaf `game/engine/`, `game/steden/` of `game/` (alles onder `spellen/`), zonder `.js`.

## Tijd en lus

| Naam | Wat | Zet het | Leest het |
|---|---|---|---|
| `echteTijd()` | true tijdens een tram- of busdienst; de klok loopt dan in echte seconden | `spellen/ov/ovsim` | `spel.js` |
| `frame` | Teller van het aantal beelden sinds de start | `spel.js` | `leven/fietsers`, `leven/voetgangers` |
| `slowMo()` | Vertraagt het spel even: snelheidsfactor en duur in seconden | `spel.js` | `speler/autorijden`, `spellen/actie/politie`, `spellen/extra/vaten` en 3 meer |
| `speelt()` | true als het spel gestart is | `spel.js` | `spellen/groei/logboek`, `spellen/groei/volg`, `spellen/kaart/kaart` en 4 meer |
| `t` | Eigen klok in seconden van het fort, voor de bewegingen daar | `nieuwegein/fort` | `nieuwegein/fort` |
| `time` | Verstreken speltijd in seconden | `spel.js` | `beeld/render`, `effect/fx`, `effect/sporen` en 62 meer |

## Speler en besturing

| Naam | Wat | Zet het | Leest het |
|---|---|---|---|
| `cabGrijp()` | true als de speler een knop of hendel in de cabine vasthoudt; beeld draait niet mee | `ov/cabine` | `speler/player` |
| `grav` | Sterkte van de zwaartekracht; 1 is normaal, 0,22 is als op de maan | `spellen/scherm/rijgedrag`, `nieuwegein/fun` | `speler/autorijden`, `speler/lopen` |
| `losMuis()` | Laat de vastgezette muisaanwijzer los, zonder het menu te openen | `spel.js` | `scherm/hud`, `spellen/drone/drone`, `spellen/ov/ovsim` en 4 meer |
| `mobile` | true op een telefoon of tablet, of na een aanraking van het scherm | `kern/input` | `beeld/hemel`, `beeld/regen`, `beeld/render` en 19 meer |
| `pl` | De speler: positie, richting, snelheid, manier van bewegen en voertuig | `spel.js` | `beeld/render`, `beeld/spiegel`, `effect/knal` en 15 meer |
| `rumble()` | Laat de controller trillen: sterke kracht, zwakke kracht, duur in ms, en eventueel de trekkers en welke controller | `kern/input` | `effect/knal`, `speler/autorijden`, `speler/vast` en 7 meer |
| `padZoom()` | Zoomt met de controller: verrekijker en drone | `spel.js` | `kern/input` |
| `kijkerAan()` | true als de speler door de verrekijker kijkt | `spel.js` | `kern/invoer/acties` |
| `splitPad()` | De controller van speler 1 als er meer op één scherm spelen | `spellen/scherm/padspel` | `kern/invoer/acties` |
| `splitVaart()` | Hoe hard speler i rijdt, voor de stuurcurve | `spellen/split/splitscreen` | `kern/input` |
| `spelKnoppen()` | De eigen knoppen (`knoppen`) van een spel uit een pakket | `spellen/modes` | `spellen/knoppen` |
| `speelAls()` | Wisselt het figuur van de speler naar man of vrouw | `spellen/game` | `spellen/modes`, `spellen/scherm/menu` |
| `spelToetsH()` | Laat het lopende spel de claxontoets afhandelen; true als dat gebeurde | `spellen/modes` | `spel.js` |
| `spin` | Groter dan 0: de auto draait vanzelf rond, door een geheime code | `nieuwegein/fun` | `speler/autorijden` |
| `toetsVoor()` | Biedt toets k eerst aan kaart, cabine of les; true als die gebruikt is | `kern/input` | `spellen/ov/spel` |

## Camera en kijken

| Naam | Wat | Zet het | Leest het |
|---|---|---|---|
| `cabZicht()` | true als de speler in de cabine kijkt met de muis vast in beeld | `ov/cabine` | `spellen/ui` |
| `camDir` | Richting waarin de camera kijkt over de grond, als x en z | `spel.js` | `kern/taken`, `spellen/praat/praat`, `spellen/vrij/sterren` |
| `eye` | Plek van waaruit gekeken wordt; in bovenaanzicht een punt boven de speler | `kern/staat` | `beeld/regen`, `beeld/view`, `effect/fx` en 27 meer |
| `fovDirty` | true als de beeldhoek veranderde en de schaduwlagen opnieuw berekend moeten worden | `beeld/view`, `scherm/titel`, `speler/camera` en 3 meer | `spel.js` |
| `halIn` | Van 0 tot 1 hoe ver de camera onder het dak is, geleidelijk | `nieuwegein/plaza` | `beeld/mat`, `beeld/sky`, `geluid/audio` en 2 meer |
| `kijkBij()` | Zet bij spel id de passende kijkstand: eigen camera of laatst gekozen | `spel.js` | `spellen/modes` |
| `kijkerAan()` | true als de verrekijker of zoomkijker aanstaat | `beeld/kijker` | `speler/camera` |
| `kijkerZoom()` | Huidige vergroting van de kijker | `beeld/kijker` | `speler/camera` |
| `kijkNu` | Huidige kijkstand: 3d, top of iso | `beeld/view` | `beeld/kijker`, `spellen/scherm/uitleg` |
| `shake()` | Laat het beeld schudden met een sterkte van 0 tot 1 | `speler/camera` | `effect/knal`, `effect/sloop`, `spellen/actie/combat` en 7 meer |
| `viewDrag()` | Gebruikt muisbeweging om platte kijkstanden te draaien; geeft de rest terug | `spel.js` | `speler/player` |
| `viewYaw` | Draaihoek van het beeld in radialen | `beeld/view` | `effect/fx`, `geluid/akoestiek`, `geluid/omgevingsklank` en 6 meer |
| `vr` | Kijkafstand in de platte standen; 0 in 3D | `beeld/view` | `beeld/render`, `leven/aanvoer`, `leven/life` en 4 meer |
| `w3` | Aandeel van de 3D-stand in het beeld, van 0 tot 1 | `beeld/view` | `beeld/oog`, `beeld/render`, `beeld/sky` en 10 meer |
| `wi` | Aandeel van de schuine stand (iso) in het beeld, van 0 tot 1 | `beeld/view` | `beeld/render`, `leven/tekenen`, `spellen/praat/praat` en 1 meer |
| `wt` | Aandeel van het bovenaanzicht in het beeld, van 0 tot 1 | `beeld/view` | `beeld/render`, `leven/life`, `leven/tekenen` en 1 meer |

## Beeld en kwaliteit

| Naam | Wat | Zet het | Leest het |
|---|---|---|---|
| `aniso` | Hoeveel texturen scherp blijven onder een schuine hoek (anisotropie, hoogstens 16) | `beeld/render` | `bouw/modellen`, `kern/platen`, `leven/wagenbeeld` en 1 meer |
| `bouwLos` | Of nieuwe shaders op de achtergrond gebouwd worden zonder het beeld te laten wachten | `beeld/hemel`, `beeld/opwarmen`, `beeld/render` en 1 meer | `beeld/hemel`, `beeld/render`, `beeld/sky` |
| `bouwt` | Aantal shaders dat nog op de achtergrond gebouwd wordt | `beeld/render` | `beeld/hemel`, `beeld/opwarmen`, `beeld/sky` |
| `csm` | Schaduwlagen (dichtbij tot ver); heeft bereik, lampen en functies voor verversen | `beeld/render` | `beeld/sky`, `beeld/spiegel`, `beeld/view` en 2 meer |
| `desktop` | true in de desktopversie van het spel; kiest hogere standaardkwaliteit | `spellen/scherm/menu` | `beeld/render`, `beeld/spiegel`, `wereld/stroom` en 1 meer |
| `gpu` | true als het beeld met WebGPU getekend wordt, anders WebGL2 | `beeld/render` | `beeld/opwarmen`, `spel.js` |
| `gpuName` | Naam van de videokaart, hoogstens 32 tekens | `beeld/render` | `spel.js` |
| `groundMat` | Materiaal van de grond | `wereld/grond` | `beeld/afstand` |
| `kA` | Vaste factor voor de sterkte van het omgevingslicht op materialen | `beeld/render` | `beeld/mat` |
| `licht` | true als platen en kaarten kleiner mogen: telefoon, of een computer met de lichte stand | `beeld/render` | `beeld/hemel`, `beeld/regen`, `wereld/nature` en 3 meer |
| `naBeeld()` | Eenmalige functie die na het tekenen het beeld krijgt, voor de dronefoto | `beeld/render`, `spellen/drone/drone` | `beeld/render`, `spellen/drone/drone` |
| `nabij` | Afstand in m waarbinnen de volledige tegels van de wereld geladen worden | `beeld/render` | `wereld/stroom` |
| `oog` | Op 0 zet de automatische aanpassing van de belichting uit | gereedschap of test | `beeld/oog` |
| `oogNu` | 1 laat de belichting meteen wennen, zoals na een sprong | `beeld/oog` | `beeld/oog` |
| `portalEye` | Kijkpunt voor een losse winkelkamer die achter de deur getekend wordt | `wereld/binnen` | `beeld/spiegel`, `geluid/omgevingsklank`, `leven/mensen` |
| `q` | Instellingen van de gekozen kwaliteit, zoals zichtafstand en simpel tekenen | `beeld/render` | `beeld/afstand`, `beeld/licht`, `beeld/mat` en 17 meer |
| `qn` | Naam van de gekozen kwaliteit: laag, middel, hoog of ultra | `beeld/render` | `beeld/spiegel`, `bouw/logo`, `bouw/modellen` en 15 meer |
| `R` | De tekenmachine met renderer, scène en camera | `spel.js` | `effect/fx`, `effect/knal`, `leven/mensen` en 14 meer |
| `schaduwNu` | 1 laat alle schaduwen dit beeld opnieuw berekenen | `beeld/render`, `wereld/detail`, `wereld/shops` en 2 meer | `beeld/render` |
| `spiegel` | true als de weerspiegeling in ramen en natte vlakken klaar is om te gebruiken | `beeld/spiegel` | `beeld/mat` |
| `splits` | Verdeling van de schaduwlagen over de kijkafstand, per aantal lagen | `beeld/view` | `beeld/render` |
| `spNu` | 1 laat de weerspiegeling meteen helemaal opnieuw opnemen | `beeld/sky`, `beeld/spiegel`, `spel.js` | `beeld/spiegel`, `spel.js` |
| `stand` | Welke beeldkwaliteit er gekozen is, of dat vanzelf ging en waarom | `spel.js` | `spel.js` |
| `tekenNu()` | Tekent direct een beeld, om shaders vooraf klaar te maken | `spel.js` | `spellen/vleugelpak/spel`, `spellen/vliegen/vliegtuig` |
| `uni` | Gedeelde shaderwaarden, gebruikt voor de materialen van dieren en winkels | `leven/life`, `wereld/shops` | `leven/bouwpakket`, `wereld/stoep` |
| `zuinig` | Trap van zuinig tekenen, 0 tot 3; hoger is zuiniger | `spel.js`, `spellen/split/splitscreen` | `beeld/render`, `beeld/spiegel`, `beeld/view` |

## Weer, seizoen en licht

| Naam | Wat | Zet het | Leest het |
|---|---|---|---|
| `eigenTijd()` | Schakelt van live tijd en weer over op eigen instellingen | `spel.js` | `spellen/scherm/menu` |
| `envGround` | Grondschijf in de omgevingsopname, die de kleur van de horizon krijgt | `beeld/sky` | `beeld/sky` |
| `glow` | Lijst van lichtvlekken op straat (x, z, sterkte) van etalages en lampjes | `wereld/shops`, `spel.js`, `nieuwegein/inrichting` | `wereld/props` |
| `hemel` | Omgevingstextuur van de lucht voor weerkaatsing en licht op materialen | `beeld/sky` | `beeld/mat` |
| `hour` | Tijd van de dag in uren, van 0 tot 24 | `kern/live`, `scherm/titel`, `spel.js` en 20 meer | `beeld/sky`, `ov/trambestuur`, `ov/tramdienst` en 11 meer |
| `kerst` | Groep met de kerstverlichting, zichtbaar rond kerst | `wereld/shops` | `beeld/sky`, `beeld/weer` |
| `kiesTijd()` | Kiest seizoen v, of live tijd en weer bij nu, en bewaart dat | `spel.js` | `spellen/scherm/menu` |
| `lampVlek` | Klein stipplaatje waarmee lichtvlekken op de lichtkaart getekend worden | `wereld/props` | `wereld/props` |
| `lampVuil` | 1 als de lichtkaart van de straatlampen opnieuw getekend moet worden | `effect/sloop`, `wereld/props` | `wereld/props` |
| `night` | Hoe donker het is, van 0 (dag) tot 1 (nacht) | `beeld/sky` | `beeld/oog`, `beeld/render`, `beeld/view` en 18 meer |
| `rain` | Hoeveel het regent, van 0 tot 1 | `beeld/sky` | `beeld/render`, `leven/actors`, `leven/life` en 8 meer |
| `rainK` | Factor waarmee het regengebied groter wordt in de platte kijkstanden | `beeld/view` | `beeld/regen`, `nieuwegein/grappen` |
| `schuil` | Hoe sterk de kijker beschut is tegen regen; 0 is in de open lucht | `beeld/regen` | `effect/fx`, `geluid/audio`, `leven/tekenen` |
| `sky` | Het 3D-object van de lucht | `beeld/sky` | `beeld/spiegel`, `wereld/binnen` |
| `snow` | Hoeveel sneeuw er ligt, van 0 tot 1 | `beeld/sky` | `beeld/regen`, `geluid/audio`, `geluid/effecten` en 4 meer |
| `wet` | Hoe nat de straat is, van 0 tot 1 | `beeld/sky`, `spel.js` | `effect/fx`, `geluid/audio`, `geluid/effecten` en 4 meer |
| `zon` | Het zonlicht: lamp, kleur en een functie voor richting, kleur en sterkte | `beeld/render` | `beeld/sky` |
| `zonRicht` | Richting van de zon als vector | `beeld/sky` | `beeld/hemel` |

## Wereld en winkels

| Naam | Wat | Zet het | Leest het |
|---|---|---|---|
| `bikeScatter` | Verzameling geparkeerde fietsen in de wereld, om dichtbij te tekenen en op te pakken | `wereld/props` | `speler/doen`, `nieuwegein/garage` |
| `boomPlof()` | Geeft geluid, schudden en deeltjes als boom b op de grond valt | `effect/sloop` | `wereld/nature` |
| `bordVuil` | 1 als de borden rond de speler opnieuw geplaatst moeten worden | `effect/sloop`, `wereld/props` | `wereld/props` |
| `bos` | Lijst met instanties van bomen per vak, die op grote afstand verborgen worden | `wereld/nature` | `beeld/afstand` |
| `brugjes` | Lijst van de kleine brugjes die over het water gebouwd zijn | `wereld/brugje` | `wereld/brugje` |
| `doodle` | Krabbeltextuur die het winkelcentrum bij het bouwen gebruikt | `nieuwegein/inrichting`, `nieuwegein/stad` | `nieuwegein/plaza` |
| `geenGras()` | Zegt of op plek x, z geen gras mag groeien, bijvoorbeeld op de kartbaan | `spellen/kart/kartbaan` | `wereld/groen/gras` |
| `grasNieuw()` | Plaatst het gras bij de volgende stap opnieuw | `wereld/groen/gras` | `spellen/kart/kartbaan` |
| `grass` | Het 3D-object met het gras, verborgen als de camera hoog staat | `wereld/groen/gras` | `beeld/afstand` |
| `hal` | Groep met alle 3D-onderdelen van de grote winkelhal | `nieuwegein/plaza` | gereedschap of test |
| `halAf` | Afstand in m van de speler tot de winkelhal | `nieuwegein/plaza` | `beeld/spiegel`, `nieuwegein/gasten`, `nieuwegein/inrichting` en 1 meer |
| `halKlaar` | true als de winkelhal is opgebouwd | `nieuwegein/plaza` | `beeld/spiegel`, `wereld/zaak`, `nieuwegein/hal` |
| `halOpen` | 1 tussen 7 en 22.30 uur, anders 0: de hal is open | `nieuwegein/gasten` | `geluid/binnenklank`, `nieuwegein/omroep` |
| `inMat` | Materiaal van de ingerichte binnenruimtes, met instelbaar buitenlicht | `wereld/binnen` | gereedschap of test |
| `lift` | Glazen lift in de hal: positie, verdiepingshoogten en een functie om hem te zetten | `nieuwegein/plaza` | `nieuwegein/gasten`, `nieuwegein/hal`, `nieuwegein/lift` |
| `onBrandkraan()` | Laat de geraakte brandkraan een tijd lang water spuiten | `spellen/stadextra` | `effect/sloop` |
| `plats` | Lijst van losse vloervlakken, zoals tramperrons, waarop je kunt staan | `kern/ondergrond` | `ov/perron`, `wereld/zaak`, `nieuwegein/fort` en 5 meer |
| `scatters` | Alle verzamelingen van veel losse dingen die rond de speler getekend worden | `bouw/geo` | `wereld/detail`, `wereld/stroom`, `spel.js` en 3 meer |
| `shops` | Lijst van alle winkels in de wereld | `wereld/shops` | `wereld/detail`, `spellen/politie/meldkamer` |
| `spoor` | 3D-onderdelen van de tramrails, op grote afstand verborgen | `wereld/props` | `beeld/afstand` |
| `spoorbed` | 3D-onderdelen van het bed onder de rails, op afstand verborgen | `wereld/props` | `beeld/afstand` |
| `startVuurwerk()` | Steekt vuurwerk af boven de stad | `spel.js` | `nieuwegein/fun` |
| `ver` | Eenvoudige vormen van de stad in de verte | `wereld/verte` | `beeld/afstand` |
| `vlekken` | Vormen op de grond die alleen van dichtbij getekend worden | `wereld/nature` | `beeld/afstand` |
| `waters` | 3D-vlakken met het water | `wereld/water` | `wereld/water` |

## Voertuigen en verkeer

| Naam | Wat | Zet het | Leest het |
|---|---|---|---|
| `boatZeil` | Of de boot van de speler een zeilboot is; de meter toont dan Z | `speler/boot` | `spellen/ui` |
| `flits` | Lijst met plekken van de flitspalen, elk met x en z | `nieuwegein/fun` | gereedschap of test |
| `honkPl` | Speltijd waarop de speler voor het laatst toeterde | `spel.js`, `spellen/ov/ovsim`, `nieuwegein/fun` | `nieuwegein/fun` |
| `rechtzetten()` | Zet de auto van de speler weer recht op de weg of racelijn | `spellen/extra/garage` | `spellen/modes`, `spellen/race/race`, `spellen/sloop/derby` |
| `rijdend` | Lijst van de rijdende auto's, onder meer voor passeergeluid | `leven/actors` | `geluid/audio`, `speler/autorijden`, `spellen/politie/opdrachten` |
| `spelSirene()` | true als het lopende spel zelf een sirene op de wagen heeft | `spellen/modes` | `spellen/ui` |
| `tekenBoot()` | Tekent de boten en houdt de ligplaatsen rond de kijker bij | `speler/boot` | `leven/tekenen` |
| `vlucht` | Toestand van het vliegen, zoals gas en soort toestel; null als niet | `spellen/vleugelpak/spel`, `spellen/vliegen/vliegtuig` | `geluid/audio`, `spellen/ui` |

## Openbaar vervoer

| Naam | Wat | Zet het | Leest het |
|---|---|---|---|
| `busBinnen` | Of de camera nu binnen in de bus zit | `ov/busbak` | `leven/tekenen`, `spellen/ov/ovsim`, `spellen/ui` |
| `busCam()` | Regelt de camera en cabine in de bus; geeft true als het beeld geregeld is | `ov/busbak` | `speler/camera` |
| `busDienst` | Of er een busdienst loopt; auto's vlak bij de speler worden dan niet losgemaakt | `spellen/ov/ovsim` | `leven/verkeer`, `speler/autorijden`, `spellen/ov/spel` en 3 meer |
| `busHud()` | Geeft lijn, halte en tijden voor de regel linksboven tijdens een busdienst | `spellen/ov/ovsim` | `spellen/ui` |
| `busUit()` | Haalt de buscabine en het buszicht weg, ook bij het wisselen van spel | `ov/busbak` | `spellen/modes` |
| `inDienst()` | true als de speler in een lopende busdienst achter het stuur zit | `spellen/ov/ovsim` | `spellen/ui` |
| `ovDoorsLocked` | true zolang de deuren open zijn: het voertuig kan dan niet rijden | `spellen/modes`, `spellen/ov/ovsim` | `speler/autorijden` |
| `tramBinnen` | true als de camera in de cabine van de zelf bestuurde tram zit | `ov/trambestuur` | `spellen/ui` |
| `tramTurbo` | Vermenigvuldiger voor de snelheid van de tram, 1 of 1,9 | `nieuwegein/fun` | `ov/rijlijn`, `ov/trambestuur` |

## Mensen en dieren

| Naam | Wat | Zet het | Leest het |
|---|---|---|---|
| `crowd` | Vermenigvuldiger voor de drukte aan mensen; 0 is niemand, 1 is normaal | `spel.js`, `spellen/buiten/spel`, `spellen/kart/kart` en 4 meer | `leven/actors`, `nieuwegein/gasten` |
| `geenBurgers` | true als er geen gewone mensen mogen zijn, zoals in het zombiespel | `spellen/modes`, `spellen/zombie/spel` | `leven/tekenen`, `ov/meerijden`, `ov/tram` en 1 meer |
| `hindernis` | Lijst van cirkels (x, z, straal) waar voetgangers omheen lopen | `nieuwegein/grappen` | `leven/voetgangers` |
| `opFort` | Plekken van de terrastafels bij het fort (x, z, aantal stoelen, draaiing) | `nieuwegein/fort` | `nieuwegein/fort` |
| `opTerras()` | Zet mensen op de stoelen van de terrassen van tegel k | `leven/life` | `wereld/shops`, `nieuwegein/fort` |
| `opWerk()` | Zet een groepje bouwvakkers neer bij werkplek w | `leven/life` | `wereld/detail` |
| `roep()` | De speler groet te voet; iemand in de buurt kan antwoorden | `nieuwegein/fun` | `spel.js` |
| `schrikMensen()` | Laat mensen binnen straal r van x, z schrikken van schoten of klappen | `leven/voetgangers` | `spellen/actie/combat` |
| `uitstap()` | Laat de bestuurder uit auto c stappen die in brand vliegt | `leven/voetgangers` | `spellen/actie/combat` |

## Geluid

| Naam | Wat | Zet het | Leest het |
|---|---|---|---|
| `bell()` | Laat de fietsbel van fietser o horen als die dichtbij genoeg is | `geluid/audio` | `leven/fietsers` |
| `droneGeluid` | Snelheid van de drone van 0 tot 1, voor het gezoem | `spellen/drone/drone` | `geluid/audio` |
| `droog` | true als de speler binnen of onder een dak staat | `speler/lopen` | `geluid/effecten` |
| `halDruk` | Hoeveel gasten in de hal dichtbij zijn, voor het geroezemoes | `nieuwegein/gasten` | `geluid/binnenklank` |
| `heliVol` | Hoe luid de politiehelikopter klinkt, van 0 tot 1 | `spellen/actie/politie` | `geluid/audio` |
| `honk()` | Laat de claxon van auto o horen, zachter op afstand | `geluid/audio` | `leven/verkeer` |
| `liftV` | 1 als de lift beweegt binnen 14 m van de kijker, anders 0 | `nieuwegein/lift` | `geluid/binnenklank` |
| `muziekStand()` | Zegt welke muziek nu moet klinken: naam, lagen en tempo | `spellen/modes` | `geluid/klank` |
| `sireneVol` | Hoe luid de sirene klinkt, van 0 tot 1 | `spellen/actie/politie`, `spellen/ambulance/ambulance`, `spellen/brandweer/brandweer` en 1 meer | `geluid/audio` |
| `tramBell()` | Laat de tramschel van tram t horen als die dichtbij is | `geluid/audio` | `ov/tramdienst` |
| `wekGeluid()` | Start het geluid na de eerste knopdruk op de controller | `geluid/installatie` | `kern/input` |

## Spellen en opdrachten

| Naam | Wat | Zet het | Leest het |
|---|---|---|---|
| `_actieveExtModus` | Los toegevoegde spelmodus die nu loopt, levert stand en muziek; null als er geen is | `spellen/modes` | `spellen/scherm/spelstand` |
| `combatAan()` | true als wapens en gevechten aanstaan | `spellen/actie/combat` | `spellen/scherm/uitleg` |
| `crowdKart` | Drukte van voor het karten, om daarna terug te zetten | `spellen/kart/kart` | `spellen/kart/kart` |
| `dienstFase()` | Geeft de fase van het lopende spel of de dienst, anders een lege tekst | `spellen/modes` | `spellen/scherm/uitleg` |
| `drone()` | Laat de drone opstijgen vanaf het opgegeven punt | `spellen/drone/drone` | `speler/doen` |
| `droneStap()` | Werkt elk beeld de drone en zijn camera bij, met dt en camera | `spellen/drone/drone` | `speler/player` |
| `droneWeg()` | Haalt de drone terug en laat hem landen | `spellen/drone/drone` | `speler/doen` |
| `egg()` | Geeft de verborgen prestatie met deze id, met een beloning, als die nieuw is | `nieuwegein/fun` | `spellen/actie/politie`, `spellen/actie/stelen`, `spellen/extra/taxi` en 3 meer |
| `ev()` | Meldt een gebeurtenis (naam, extra) voor grappen en prestaties, zoals schrik of markt | `nieuwegein/fun` | `leven/dieren`, `leven/life`, `leven/tekenen` en 8 meer |
| `GAME_MODES` | Lijst van de spelmodi, onder meer met de regel of snel reizen mag | `spel.js` | `spellen/kaart/reizen`, `spellen/scherm/menu` |
| `gameMode` | id van het spel dat nu loopt, zoals vrij, drone, sloop of kart | `spellen/modes` | `spel.js`, `spellen/actie/combat`, `spellen/extra/drift` en 23 meer |
| `geheimeCode()` | Geeft een ingetypte code aan de spellen; true als een spel hem gebruikt | `spellen/modes` | `spel.js`, `nieuwegein/fun` |
| `granaatGeo` | 3D-vorm van de granaat voor het gooien | `spellen/actie/wapens` | `spellen/actie/combat` |
| `heatUp()` | Verhoogt de aandacht van de politie met een hoeveelheid en een reden | `spellen/actie/politie` | `spellen/extra/vaten` |
| `kartActive` | true tijdens het karten; andere spelonderdelen slaan dan over | `spellen/kart/kart` | `spel.js`, `spellen/kart/spel`, `spellen/scherm/uitleg` en 1 meer |
| `koop` | Wat je in een winkel kunt kopen: tekst van de knop en de actie | `spellen/game` | `speler/doen` |
| `mikKijker()` | true als de speler door het vizier van een wapen kijkt | `spellen/actie/combat` | `speler/camera`, `spellen/scherm/spelstand` |
| `mikM()` | Hoe ver de speler aan het mikken is, van 0 tot 1 | `spellen/actie/combat` | `speler/camera`, `speler/lopen`, `speler/player` |
| `mikRicht()` | true als de speler mikt of net schiet en zich naar voren moet draaien | `spellen/actie/combat` | `speler/lopen` |
| `mikZoom()` | Beeldhoek van het huidige wapen bij volledig mikken | `spellen/actie/combat` | `speler/camera` |
| `naarSpel()` | Gaat direct naar spel id zonder de wereld opnieuw klaar te zetten | `spellen/modes` | `spellen/split/spel`, `spellen/split/splitscreen` |
| `nieuwDing()` | Krijgt elk nieuw neergezet ding; op de kartbaan haalt hij het van de weg | `spellen/kart/kart` | `bouw/geo` |
| `onPlayerDown()` | Geeft aan het lopende spel door dat de speler neer is, met de reden | `spellen/modes` | `spellen/actie/combat` |
| `onSloopBonus()` | Telt extra punten in het sloopspel voor een ontploffing | `spellen/sloop/derby` | `spellen/actie/combat`, `spellen/extra/vaten` |
| `politieEnabled` | true als de politie achter de speler aan mag | `spellen/actie/politie` | `leven/verkeer`, `spellen/deel`, `spellen/gta/spel` en 1 meer |
| `pret` | Aanstaande grappen door geheime codes, zoals eend of maan | `nieuwegein/fun` | `leven/tekenen` |
| `propM` | Gedeeld materiaal voor wapens en granaten | `spellen/actie/wapens` | `spellen/actie/combat`, `spellen/zombie/zombies` |
| `raakAuto()` | Geeft schade aan auto c met een opgegeven kracht | `spellen/actie/combat` | `speler/autorijden`, `speler/botsen`, `spellen/split/splitscreen` |
| `racePrompt()` | Geeft de knop om een straatrace vlakbij te starten, anders null | `spel.js` | `spellen/ui` |
| `setPolitieEnabled()` | Zet de politie aan of uit | `spellen/actie/politie` | `spellen/politie/politiedienst`, `spellen/scherm/rijgedrag` |
| `steal` | Aftelklok in s tot een meeuw de patat van de speler steelt | `leven/life`, `nieuwegein/fun` | `nieuwegein/fun` |
| `switchMode()` | Wisselt naar het spel met deze id | `spellen/modes` | `spellen/ambulance/ambulance`, `spellen/ambulance/spel`, `spellen/brandweer/brandweer` en 15 meer |
| `terugOpLijn()` | Zet de speler in een race terug op de racelijn; null zonder race | `spellen/race/race` | `spellen/extra/garage` |
| `verversModi()` | Bouwt de lijst met spelmodi in het scherm opnieuw op | `spellen/modes`, `spellen/scherm/pakketten` | `spellen/scherm/pakketten` |
| `wantedLevel` | Aantal sterren waarmee de politie je zoekt | `spellen/actie/politie` | `spellen/kaart/reizen`, `spellen/modes` |
| `wantSpray` | true zolang de blusknop of vuurknop ingedrukt is | `spel.js` | `spellen/brandweer/spel` |

## Kaart en plekken

| Naam | Wat | Zet het | Leest het |
|---|---|---|---|
| `kaart` | Bediening van de grote kaart: open, sluit, wissel en isOpen | `spellen/kaart/kaart` | `spel.js`, `spellen/scherm/menu` |
| `kaartPauze` | true als het spel stilstaat door de open kaart of snel reizen | `spellen/kaart/kaart`, `spellen/kaart/reizen` | `spellen/ui` |
| `kartTrackPts` | Punten (x, z) van de kartbaan, om op het kaartje te tekenen | `spellen/kart/kartbaan` | `spellen/scherm/kaartje` |
| `modeMarkers()` | Geeft de markeringen van het lopende spel voor kaart en kaartje | `spellen/modes` | `spellen/kaart/kaart`, `spellen/scherm/kaartje` |
| `routeNu()` | Geeft de punten van de huidige route naar het doel | `spellen/game` | `speler/autorijden` |
| `routeSigns` | Lijst van de routeborden langs de wegen | `wereld/signs` | gereedschap of test |
| `vaar` | Vaarwegen van de stad, waar boten liggen | `spel.js` | `speler/boot`, `nieuwegein/fun` |

## Schermen en meldingen

| Naam | Wat | Zet het | Leest het |
|---|---|---|---|
| `beeldWeg()` | Meldt dat de videokaart is weggevallen en vraagt de pagina opnieuw te laden | `spel.js` | `beeld/render` |
| `big()` | Toont een grote melding in beeld: titel, ondertitel en eventueel een stijlklasse | `nieuwegein/fun` | `spellen/actie/politie`, `spellen/gta/klussen`, `spellen/gta/spel` en 7 meer |
| `keuzeOpen()` | true als een startscherm van een spel openstaat | `spellen/start/start` | gereedschap of test |
| `keuzes()` | Geeft de groepen knoppen voor het keuzemenu van het lopende spel | `spellen/modes` | `scherm/hud`, `spellen/scherm/menu`, `spellen/scherm/uitleg` |
| `keuzeSpelen()` | Drukt op spelen in het open startscherm | `spellen/start/start` | gereedschap of test |
| `kiesSpel()` | Opent het startscherm van spel id; tweede parameter is voor teruggaan | `spellen/modes` | `spellen/buiten/spel`, `spellen/kart/kart`, `spellen/ov/spel` en 3 meer |
| `menuDicht()` | Sluit het menu als het openstaat | `spellen/scherm/menu` | `spellen/kaart/kaart` |
| `nieuws()` | Plaatst een nieuwsbericht met de opgegeven tekst | `spellen/stadextra` | `spellen/actie/politie`, `spellen/actie/stelen` |
| `openCode()` | Opent het invoerveld voor een geheime code | `spel.js` | `spellen/scherm/menu` |
| `ovPrompt()` | Geeft de actieknop die een spel nu wil tonen, anders null | `spellen/modes` | `spellen/ui` |
| `radioTxt()` | Toont even de zendernaam en tekst van de radio | `spel.js` | `geluid/installatie` |
| `rt_` | Timer die de radiotekst weer verbergt | `spel.js` | `spel.js` |
| `spelHulp()` | Geeft de eigen hulpregels van het lopende spel voor bewegingswijze m | `spellen/modes` | `spellen/scherm/uitleg` |
| `spelKnop()` | Geeft de tekst voor de knop van de hoofdactie in het lopende spel | `spellen/modes` | `spellen/ui` |
| `startOpen` | true als een startscherm openstaat; het spel staat dan stil | `spellen/start/start` | `spellen/kaart/kaart`, `spellen/ui` |
| `toetsenAnders()` | Werkt het toetsenmenu bij als de toetsenbordindeling bekend is | `spellen/toetsenmenu` | `kern/toetsen` |
| `toggleTuner()` | Opent of sluit het paneel om het rijgedrag bij te stellen | `spellen/scherm/rijgedrag` | `spel.js` |
| `uitslag()` | Toont de uitslag van een tram- of busdienst, met opnieuw spelen | `spellen/ov/ovsim`, `spellen/ui` | `ov/trambestuur` |
| `wieUit()` | Zet in het menu de juiste knop voor man of vrouw aan | `spellen/scherm/menu` | `spellen/game` |

## Samen spelen

| Naam | Wat | Zet het | Leest het |
|---|---|---|---|
| `drawRemotePlayers()` | Tekent de andere online spelers rond de positie cx, cz | `spel.js` | `leven/tekenen` |
| `kijkers` | Posities van de andere spelers op gedeeld scherm, anders null | `spellen/split/splitscreen` | `leven/tekenen`, `leven/wagens` |
| `mpApi` | Functies voor online spelen, zoals kamergegevens en de spelersnaam lezen of zetten | `spel.js` | `spellen/kaart/kaart`, `spellen/scherm/samen` |
| `mpMarkers()` | Geeft posities en kleuren van online spelers voor het kaartje | `spel.js` | `spellen/scherm/kaartje` |
| `splitCount` | Aantal spelers op één scherm, 1 tot 4 | `spellen/split/splitscreen` | `kern/input`, `spel.js`, `spellen/kaart/kaart` |
| `splitRender()` | Tekent het verdeelde scherm; geeft true als het tekenen gedaan is | `spellen/split/splitscreen` | `beeld/render` |
| `toggleMp()` | Opent of sluit het venster voor samen spelen | `spellen/scherm/samen` | `spel.js`, `spellen/scherm/menu` |
| `updateMpUI()` | Werkt het venster voor samen spelen bij met de kamergegevens | `spellen/scherm/samen` | `spel.js` |

## Laden en bewaren

| Naam | Wat | Zet het | Leest het |
|---|---|---|---|
| `bewaarNu()` | Bewaart meteen waar de speler is | `spel.js` | `spellen/bewaar/scherm` |
| `cacheHits` | Aantal bestanden en tegels dat uit de bewaarde cache kwam | `kern/laden`, `wereld/werkers` | `spel.js` |
| `set` | Instellingen van de speler, zoals volume, gevoeligheid, weer en drukte | `spellen/scherm/menu` | `geluid/audio`, `geluid/installatie`, `geluid/klank` en 19 meer |
| `stats` | Bewaarde voortgang van de speler, zoals geld, kilometers en vondsten | `kern/voortgang` | `speler/autorijden` |
| `workers` | Aantal hulpprocessen dat tegels op de achtergrond uitpakt | `wereld/werkers` | `spel.js` |

## Testen

| Naam | Wat | Zet het | Leest het |
|---|---|---|---|
| `debug` | true als de pagina met ?debug in het adres geopend is | `spel.js` | `beeld/view`, `ov/tramdienst`, `scherm/titel` en 4 meer |
| `deelMs` | Opgetelde tijd in ms die het opdelen van grote vormen in vakken kostte | `beeld/afstand` | `beeld/afstand` |
| `doos` | Maakt van elke winkelkamer een kleine kale ruimte; het etalagegereedschap zet dit aan | gereedschap of test | `wereld/binnen` |
| `halFout` | Namen van looproutesoorten in de hal die niet aangesloten konden worden | `nieuwegein/hal` | `nieuwegein/hal` |
| `kartAuto` | Laat de karts van spelers vanzelf rijden, voor proefritten; het spel zelf zet dit nooit aan | gereedschap of test | `spellen/kart/kart` |
| `proef` | Onderdelen van de stad die aan de testfuncties worden toegevoegd | `nieuwegein/stad` | `spel.js` |
| `regie()` | Vaste camera voor foto's en filmbeelden; krijgt de camera om te zetten | gereedschap of test | `beeld/view` |
| `ronden` | Aantal keer dat tekenwerk in een extra ronde is geknipt | `beeld/ronden` | `beeld/ronden` |
| `shaderLijst` | Verzamelt de gebouwde shaders als daar bij het starten om gevraagd is | `beeld/render` | gereedschap of test |
