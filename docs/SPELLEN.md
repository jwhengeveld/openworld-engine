# Spellen: elk spel een eigen map

De engine (`game/engine/`) is gedeeld. Elk spel staat in `game/spellen/<id>/` en heeft daar één ingang: `spel.js`. Alle spellen staan in `game/spellen/lijst.js`. De verdeler `game/spellen/modes.js` start en stopt ze, en geeft toetsen, kaartpunten, de stand linksboven en de muziek door aan het spel dat loopt.

## Je eerste spel in tien minuten

`game/spellen/voorbeeld/spel.js` is een compleet spel van nog geen zestig regels: haal een paar vlaggen voordat de tijd om is. Het werkt in elke stad. Zo maak je er je eigen spel van:

1. **Probeer het.** Start `node tools/serve.mjs` en open `http://localhost:8080/?voorbeeld`. Onderaan de lijst staat "Vlaggen halen". (In de kale proefstad, `?stad=kaal`, staat het er altijd.)
2. **Kopieer de map** naar `game/spellen/mijnspel/` en geef het in `spel.js` een eigen `id`, `naam` en `desc`. Verander ook `G.switchMode('voorbeeld')` in jouw id.
3. **Meld het aan** in `game/spellen/lijst.js`: één regel invoer en één naam in `SPELLEN`. Laad de pagina opnieuw en het staat in het menu.
4. **Verander iets.** Het hele spel is een voorwerp `spel` met de stand van de ronde, en vier functies:
   - `start(w)` zet de ronde klaar; `w` is wat de speler op het startscherm koos (`instellingen`);
   - `stap(dt)` loopt elk beeld: klok bijwerken, kijken waar de speler is (`pl.x`, `pl.z`), punten geven;
   - `stand()` zegt wat er linksboven staat en `markers()` wat er op de kaart staat;
   - `stop()` ruimt alles op, ook als er geen ronde liep.
5. **Sluit af** met `toonUitslag`, dan telt de ronde mee in het logboek.

Handige bouwstenen: `nearest(x, z, FEET)` geeft een plek op een pad of weg, `ground(x, z).h` de hoogte daar, `ui.toast('…')` een korte melding, `sfx.ok()` een geluidje. Bouw 3D-dingen één keer in `bouw(scene)` en zet ze daarna aan en uit met `visible`; steeds nieuwe dingen maken laat het spel haperen.

## Je spel als pakket uitgeven

Een spel hoeft niet in deze repository. In een eigen repository voegt iedereen het toe met `eigenaar/naam`, en het verschijnt dan als tegel in elke stad: ook in die van een ander en in een plaats die net in de browser gemaakt is.

```
node tools/compileer.mjs nieuw-pakket ../mijn-spel --soort spel --maker jouw-naam
node tools/compileer.mjs proef ../mijn-spel        # speel het hier
node tools/compileer.mjs uitgeven ../mijn-spel     # na elke wijziging
node tools/compileer.mjs nakijken ../mijn-spel
```

Je krijgt "Vlaggen halen" als werkend begin. De vorm van `spel.js` is dezelfde als hieronder; dit is anders:

- **Invoer** komt uit `'openworld'` in plaats van `'../../engine/…'`: `import { G, pl, ui, toonUitslag } from 'openworld'`. Wat daar niet in zit bereik je als `'openworld/engine/…'`, maar dat kan bij een nieuwe versie veranderen.
- **Aanmelden** doe je in `pack.json` bij `spellen`, niet in `lijst.js`.
- **Eigen bestanden** haal je met `bestand('…')` in plaats van `new URL(…, import.meta.url)`: `laadEigen({ fluit: await bestand('geluid/fluit.mp3') })`.
- **De id** wordt `<pakket>/<spel>`. Gebruik `spelId('vlaggen')` voor `G.switchMode`. Een ingebouwd spel vervangen kan niet.
- **Wat je nodig hebt** zet je bij `nodig` in `pack.json` (water, spoor, ov, een minimaal gebied). Waar het er niet is, staat er geen tegel en leest de speler bij Instellingen waarom.
- **Wapens of griezelig?** Zet `"volwassen": true`; het spel valt dan onder het kinderslot.

Zet het onderwerp `openworld-spel` op je repository en het staat in de lijst "Spellen van anderen". Alle velden, de ingang en de grenzen: [STADSPAKKET.md](STADSPAKKET.md).

## De spellen

| Map | Spel | Eigen bestanden |
|---|---|---|
| `vrij/` | Rondlopen | `sterren.js` |
| `buiten/` | Buitenspelen | `veld.js`, `kind.js`, `tikkertje.js`, `verstoppertje.js`, `vlaggenroof.js`, `teksten.js` |
| `rijles/` | Rijles | `rijles.js`, `route.js`, `beeld.js`, `scherm.js`, `teksten.js` |
| `race/` | Straatrace | `race.js`, `racelijn.js`, `rakelings.js` |
| `kart/` | Karten | `kart.js`, `kartbaan.js`, `kartrijden.js`, `kartmodel.js`, `karthud.js` |
| `split/` | Samen op één scherm (niet op een telefoon) | `splitscreen.js` |
| `ov/` | Tram en bus | `ovsim.js` (voertuigen en cabines: `engine/ov/`) |
| `trein/` | Trein: zelf rijden of meerijden tussen twee stations | `reizen.js` (waarheen), `netkaart.js` (het kaartje), `scherm.js`, `overstap.js` (uitstappen in een andere stad); treinen en land: `engine/spoor/` |
| `politie/` | Politie | `politiedienst.js` |
| `brandweer/` | Brandweer | `brandweer.js` |
| `ambulance/` | Ambulance | `ambulance.js` |
| `bezorgen/` | Bezorgen: krantenwijk, pakketten, maaltijden | `krant.js`, `pakket.js`, `maaltijd.js`, `basis.js`, `adressen.js`, `gooien.js`, `hinder.js`, `beeld.js`, `scherm.js`, `teksten.js` |
| `vliegen/` | Vliegen | `vliegtuig.js`, `toestel.js`, `cockpit.js` |
| `drone/` | Fotodrone | `drone.js` |
| `vleugelpak/` | Vleugelpak | `vlucht.js`, `hoogte.js`, `model.js` |
| `daklijn/` | Spinnenmodus (in het Engels Spider Mode): slingeren, gevels op, pakjes van dak naar dak | `beweging.js`, `ankers.js`, `kies.js`, `route.js`, `wereld.js`, `figuur.js`, `camera.js`, `scherm.js` |
| `sloop/` | Slopen | `derby.js` |
| `zombie/` | Zombies | `zombies.js` |
| `gta/` | Geheime modus | wapens en gezocht-systeem in `actie/` |
| `voorbeeld/` | Vlaggen halen: het voorbeeldspel, alleen met `?voorbeeld` of in de kale proefstad | |

Gedeeld tussen spellen: `deel.js` (tijd en afstand opschrijven, muzieklagen, politiekeuze), `actie/` (wapens, gevecht, politie die je zoekt), `uitslag.js`, `ui.js`, `game.js`, `klus.js`, `missies.js`, `stadextra.js`, `wijken.js` (verkeer dat voor een sirene opzij gaat), `meldingen.css` (vaste plek per soort melding).

| Map | Wat |
|---|---|
| `start/` | het startscherm vóór elk spel (`start.js`, `start.css`) |
| `bewaar/` | waar je was: vanzelf bewaren, verdergaan, en de voortgang als bestand |
| `scherm/` | het scherm tijdens het spelen: kaartje, menu, uitleg, praatwolkjes, wapen en stand (`ui.js` is de voordeur) |
| `extra/` | dingen om te vinden in de stad: taxi, vuurwerk, vaten, garage, driften, nieuws (`stadextra.js` is de voordeur) |
| `kaart/` | de grote kaart, route en reizen (toets M) |
| `groei/` | ervaring, prestaties, dagdoelen, beloningen en het logboek |
| `opdrachten/` | de klussen die je van mensen en via de telefoon krijgt |
| `praat/` | vaste figuren, gesprekken en wat voorbijgangers zeggen |
| `grap/` | dingen om te lezen, reacties op wat je doet, geheimen en kleine berichten |

## Wat `spel.js` teruggeeft

```js
export default {
  id: 'race', naam: 'Straatrace', desc: 'Tekst in het menu.',
  tekening: 'M3 15h2l2-4h7',     // voor de tegel als er geen beeld is: het pad van een svg van 24 bij 24
  beeld: false,          // er is geen tex/spel/<id>-klein.webp (320 bij 180) en <id>.webp (1600 bij 900)
  heeft: 'races',        // optioneel: lijst in stad.json die de stad moet hebben
  bouw(scene) {},        // één keer bij het laden
  start(opt) {},         // het spel begint (wereld is al opgeruimd)
  stop() {},             // opruimen; wordt ook aangeroepen als het spel niet liep
  stap(dt, cam, vuur) {},// elk beeld
  stand() {},            // wat linksboven staat: { groot, eenheid, t, s, balk, rij, toets, rechts, icoon, soort, streep }
  keuzes() {},           // de la (toets I): [{ kop, opties: [{ t, aan, blijf, f }] }]
  markers() {},          // punten op de kaart
  muziek(ster) {},       // { naam, lagen: [basis, spanning, climax], tempo }
  knoppen: {},           // eigen knoppen voor een controller, zie BESTURING.md
  hulp(m) {},            // toetsenhulp rechts: [['Nitro', 'Shift'], ...] of null voor de gewone
  actieE() {}, actieF() {}, toetsX() {}, // true als het spel de toets gebruikt
  toetsH() {},           // de claxontoets (ook de aanraakknop); true als het spel hem zelf afhandelt, zoals de sirene van de brandweer
  sirene() {},           // true als de wagen waar de speler in zit een sirene van het spel heeft: de aanraakknop heet dan Sirene
  prompt() {},           // tekst onderin als er iets te doen is
  neer(reden) {},        // de speler is uitgeschakeld
  fase() {},             // vrije tekst voor wie wil weten in welk deel je zit
  // vlaggen: kijkVast (eigen camera, geen andere kijkstanden), geheim, politie (gezocht worden aan), hp (gezondheidsbalk), vuurknop,
  // geenBranden, eigenBord (spel zet zelf het straatnaambord), css (laadt spel.css uit de map)
};
```

Alles behalve `id`, `naam`, `desc` en `start` is optioneel. Een spel wisselt naar zichzelf of een ander spel met `G.switchMode(id)`; doorschakelen zonder de wereld opnieuw klaar te zetten gaat met `G.naarSpel(id, opt)`.

## Wat de engine moet weten: `regels`

De engine kent je spel niet. Moet ze zich anders gedragen, dan zeg je dat met `regels` in `spel.js`. Wat je weglaat blijft gewoon, en na jouw spel springt alles vanzelf terug. De lijst met uitleg staat in `engine/kern/spelregels.js`:

| Regel | Wat |
|---|---|
| `autoVast` | je blijft in je auto: E laat je niet uitstappen |
| `snelbeeld` | voor races: de camera lager en dichter op de auto, vervagende zijkanten bij snelheid en warmer licht |
| `nitroTempo`, `nitroVol` | hoe snel de nitro zich vult; of hij nooit opraakt |
| `hud` | `'bord'` (verkeersborden) of `'race'` (schuine letters) |
| `droneVast`, `cabineKnop`, `ritOpnieuw` | voor drone- en tramspellen |
| `autos` | wie auto's anders laat meenemen dan door in te stappen |
| `deuren` | `false`: niet aanbellen en niet naar binnen bij huizen |
| `breekt` | `true`: een harde klap of een ontploffing slaat een gat in de gevel, met een kamer erachter. Een laag gat is een doorgang. Bij het volgende spel is alles weer heel |
| `toestel`, `besturing` | een eigen vliegtuig of voertuig, met eigen `stap` en `camera` |

```js
regels: { autoVast: true, hud: 'race' },
```

### Een eigen voertuig

Een tank, een grasmaaier of een hovercraft: jouw spel rekent uit waar hij rijdt en waar de camera hangt, `eigenVoertuig()` regelt de rest (instappen, motorgeluid, kaart, aanraakknoppen, uitstappen). Alles hieronder staat in de vaste ingang, dus een pakket hoeft geen `engineMax` te zetten:

```js
import { eigenVoertuig, legeStad, omver, input, ground, clamp } from 'openworld';

let wagen, q;
start() {
  legeStad();                                  // geen mensen en rijdend verkeer, zolang dit spel loopt
  q = { x: 0, z: 0, y: 0, h: 0, v: 0, gas: 0 };
  wagen = eigenVoertuig({
    x: q.x, z: q.z, h: q.h,
    motor: 'diesel',                           // of 'zwaar', 'kart'
    dicht: new Set(['KeyC']),                  // toetsen die nu niets doen
    aanraak: { vuur: 'Schieten', richt: 'Vizier', extra: 'Wissel' }, // knoppen op een tablet; wat je niet noemt is er niet
    stap(dt) {
      q.gas = input.y;
      q.v += (input.y * 12 - q.v) * dt;
      q.h -= input.x * dt;
      q.x += Math.cos(q.h) * q.v * dt;         // vooruit is (cos h, -sin h)
      q.z -= Math.sin(q.h) * q.v * dt;
      q.y = ground(q.x, q.z, q.y + 1).h;
      omver({ ...q, lang: 3, breed: 1.5 });    // palen en bomen om, geparkeerde auto's opzij
      wagen.zet(q);
    },
    camera(dt, cam, zetFov) {
      cam.position.set(q.x - Math.cos(q.h) * 9, q.y + 4, q.z + Math.sin(q.h) * 9);
      cam.lookAt(q.x, q.y + 1.5, q.z);
      zetFov(60);
    },
  });
},
stop() { wagen?.weg(); wagen = null; },
```

Zet op het spel zelf `kijkVast: true` als er maar één camera is: het beeld staat dan op straat en de toetsen 1, 2 en 3 doen niets. Een uitgewerkt voorbeeld is het tankspel: [openworld-tanks](https://github.com/jwhengeveld/openworld-tanks).

Tijdens het spelen stel je ze bij met `import { regels } from '../../engine/kern/spelregels.js'`.

Wil je weten dat er iets gebeurt, gebruik dan een haak in plaats van een functie van de engine te vervangen: `const af = haak('botsing', v => …)` in `start` en `af()` in `stop`. De haken staan in [ENGINE.md](ENGINE.md). Verkeer opzij of stil laten staan gaat met `stuurBij`, `laatRijden` en `remVoor` uit `engine/leven/bijsturen.js`; voor een sirene is dat al gedaan in `wijken.js`.

## Het startscherm: `instellingen`

Elk spel begint met hetzelfde scherm (`start/start.js`). Je schrijft het niet zelf: je geeft een lijst keuzes op, en `start(w)` krijgt wat de speler koos. Tijd en weer komen er vanzelf bij (tenzij `vasteSfeer: true`). De laatste keuze wordt per spel en per stad onthouden.

```js
instellingen: [
  { sleutel: 'rondes', naam: 'Aantal rondes', std: 3, opties: [1, 3, 5].map(n => ({ w: n, t: `${n}` })) },
  { sleutel: 'route', naam: 'Route', rooster: true, opties: () => ROUTES.map(r => ({ w: r.id, t: r.naam, sub: r.uitleg })) },
],
start(w = {}) { beginRonde(w.route, w.rondes || 3); },
```

- Een optie: `{ w: waarde, t: tekst, sub, kleur, uit: 'waarom nog niet', kaart: { lijn, punten } }`. `rooster` zet ze in twee kolommen, `sfeer: true` zet de keuze bij de tweede stap, `onthoud: false` bewaart hem niet, `toon(w)` verbergt hem.
- `beginBij('voet')` (uit `start/start.js`) in de lijst laat de speler een wijk of straat kiezen om te beginnen. De stad is daar geladen als `start()` komt, en de plek wordt per stad onthouden:
  - `beginBij('voet')`: de speler staat er al, op de stoep.
  - `beginBij('weg')`: `startWeg()` uit `engine/wereld/net.js` geeft de weg daar.
  - `beginBij('zelf')`: je leest `beginPlek()` (`{ n, x, z }` of `null`) uit `engine/wereld/net.js`, zoals de drone en het bezorgen.
  - Een tweede parameter: `{ naam, gewoon, toon(w) }`. Ligt de plek van je spel vast (een baan, een lijn, een veld), zet de keuze er dan niet bij, of verberg hem met `toon`.
- Op het spel zelf: `record(w)` (regel onder het plaatje), `extra()` (knoppen onderaan, `[[tekst, functie]]`), `terug` (tekst op de annuleerknop), `laad()` (belofte; daarna tekent het scherm opnieuw), `loopt: true` (de wereld staat niet stil).
- `start()` zonder keuze mag zelf om het scherm vragen: `G.kiesSpel('mijnspel', () => G.switchMode('vrij'))`; de tweede parameter is wat "Annuleren" doet.
- `eigenScherm: true` is de uitweg voor een spel dat zijn keuzescherm echt zelf tekent. Geen spel gebruikt het nu; doe je dat wel, zet dan ook `G.keuzeOpen` en `G.keuzeSpelen`, die de tests gebruiken om voorbij het scherm te komen.
- `kanNiet: () => 'uitleg'` als het spel op dit toestel niet kan (zie `split/`).

## Aanraakknop, kaart en meldingen

```js
knop: () => 'Toeter',                       // zo heet de grote aanraakknop nu
reizen: 'Tijdens de race rijd je er zelf heen.',  // op de kaart niet meteen ergens heen
reizen: () => bezig ? 'Eerst je rit afmaken.' : '', // of alleen soms niet
```

Zonder `reizen` kan de speler vanaf de grote kaart meteen naar een plek.

## Controller

Een spel werkt vanzelf met een controller: die geeft dezelfde toetsen door. Wil je andere knoppen of een eigen uitleg, geef dan `knoppen` op; het voorbeeld en de namen van de knoppen staan in [BESTURING.md](BESTURING.md#eigen-knoppen-voor-een-spel). Noem een toets in een tekst met `knopOf('E')`, dan staat er de goede knop bij.

## Verdergaan waar je was: `bewaar` en `hervat`

Waar de speler is, wordt vanzelf bewaard (`bewaar/`), per stad: spel, plek, kijkrichting, te voet of welk voertuig, uur en weer. Op het beginscherm staat dan "Verder waar je was". Een spel zonder `hervat` opent daar gewoon zijn startscherm; dat past het best bij korte rondes. Wil je halverwege verder kunnen, geef dan deze twee mee:

```js
bewaar: hier => (S.ronde ? { ronde: S.ronde, punten: S.punten } : null),
async hervat(o, zetNeer) {
  if (!RONDES[o.ronde]) return false; // bestaat niet meer: de speler krijgt het startscherm
  if (!(await zetNeer())) return false; // terug op de bewaarde plek, in hetzelfde voertuig
  begin(o.ronde, o.punten);
},
```

- `bewaar(hier)` loopt om de vijf seconden en bij het sluiten: houd het klein en snel. Geef gewone gegevens (JSON, hooguit 20.000 tekens), `null` tussen twee rondes, of `undefined` als het nu even niet kan (de vorige stand blijft dan staan). `hier` is `null` in een val, onder water, in de lucht of in een winkel.
- `hervat(o, zetNeer)` komt vlak na `start({ verder: true })`. Zet in `start` dan alles klaar, maar vraag niets en begin geen ronde. `zetNeer()` is niet verplicht: een spel met een eigen route kiest zelf de plek.
- Kijk `o` na: het kan van een oudere versie zijn. `false` of een fout brengt de speler naar het startscherm.
- Geef niets twee keer uit: wat al is uitbetaald hoort niet in de stand.
- `hervatTekst(o)` (mag weg) is wat er op de knop staat in plaats van de straat.
- Voorbeeld van halverwege verdergaan: `bezorgen/` (de dienst schrijft zijn wijk of bestellingen als gewone getallen op en bouwt ze na het laden van de straten weer op).

Andere gegevens bewaar je onder `sleutel('mijnspel')` met `schrijf` en `lees` uit `engine/kern/bewaren.js`. Namen die met de stad beginnen gaan vanzelf mee in "Voortgang bewaren als bestand". Zelf proberen: `?verder` in het adres slaat de knop over. `NG.bewaarNu()` bewaart meteen.

## Uitslag en logboek

Sluit een ronde af met `toonUitslag` uit `uitslag.js`; het logboek haakt daar vanzelf op in en zet eronder wat het opleverde. Extra gegevens geef je mee in `meta`:

```js
toonUitslag({ kop: 'Gewonnen', baan: 'Tikkertje', rijen: [{ naam: 'Jij', tijd: '1:30', ik: true }], knoppen: [['Nog een keer', opnieuw]], meta: { gewonnen: true } });
```

Een spel uit een pakket geeft met `meta: { ervaring: 25 }` op hoeveel ervaring een ronde waard is (5 tot 60, gewoon 10).

Een klus zonder uitslagscherm meldt zich met het venster-event `ng-gedaan`; dat geeft ervaring en de voorbijgangers reageren erop:

```js
dispatchEvent(new CustomEvent('ng-gedaan', { detail: { soort: 'opdracht', id: 'ijs', punten: 40, stad: STAD.id } }));
```

## Prestaties en dagdoelen toevoegen

1. Tel wat er gebeurt: `tel('mijn_ronde')` (of `zet('mijn_record', punten)`) in `groei/volg.js`, in `uitslag()` bij jouw `G.gameMode`. Wat ervaring oplevert staat per teller in `groei/groei.js`.
2. Prestatie in `groei/prestaties.js`: `P('mijn-eerste', 'Eerste keer', 'Speel een rondje.', 'mijn_ronde', 1, 1, { spel: 'mijnspel' })` (id, naam, wat je doet, teller, doel, rang 1–3).
3. Dagdoel in `groei/dagen.js`, in `DAG`: `['mijnspel', 'mijn_ronde', 2, 'Speel 2 rondjes']`.

## Gesprekken en opdrachten toevoegen

Een gesprek komt onder een figuur in `praat/gesprekken-werk.js` of `praat/gesprekken-buiten.js` (samen `GESPREKKEN`); een nieuwe figuur ook in `FIGUREN` in `praat/gesprekken.js`, met zijn standplaats in `praat/figuren.js` (`anker`).

```js
{ id: 'v5', k: { a: ['Beet!', ['Wat is het?', 'b'], ['Succes', null]], b: ['Een laars. Weer.', ['Dag', null]] } },
```

Een opdracht is een object in een bestand in `opdrachten/` (kijk naar `rennen.js`), dat je in `SOORTEN` in `opdrachten.js` opneemt:

```js
export const rondje = {
  id: 'rondje', titel: 'Een blokje om', waar: 'huis', wie: ['De buurman'], knop: 'Ga lopen', wat: 'Loop naar de vlag.',
  maak(o) { return { doel: adres(o.x, o.z, 60, 120) }; },   // wat er te doen is; null = nu niet
  begin(j) { heen(j.d.doel); },
  stap(j) { if (dicht(j.d.doel, 6)) klaar(j, 25, 'Mooi, je bent er.'); },
  hud: j => ({ d: 'Loop naar de vlag', dist: ver(j.d.doel) }),
};
```

Telefoonmissies en praatjes die bij één stad horen staan in de map van die stad (`game/steden/<stad>/`), niet in de engine.

## Eigen geluid en beelden

Zet bestanden in de map van het spel en verwijs er relatief naar:

```js
import { laadEigen, speel } from '../../engine/geluid/klank.js';
laadEigen({ fluit: new URL('./snd/fluit.mp3', import.meta.url) });
speel('fluit', .8);
```

Beelden net zo: `new URL('./tex/bord.webp', import.meta.url).href`. Eigen opmaak: `spel.css` in de map en `css: true` in `spel.js`. De muziek zelf (`game/snd/muziek.json`) is gedeeld.

## Knoppen en vlakken in de stijl van het spel

Je hoeft niets te doen: een gewone `<button>`, `<input>` of `<select>` ziet er meteen goed uit. Voor de rest zijn er klassen: `op-hoofd` voor de ene gele hoofdknop, `op-plaat` voor tekst over het beeld, `op-paneel` voor een dicht vlak, `op-balk` voor voortgang en `op-venster` voor een vraag. Schrijf je toch een `spel.css`, gebruik dan de vaste namen (`var(--diep)`, `var(--geel)`, `var(--l3)`, `var(--rond)`) in plaats van eigen kleuren en maten. De hele lijst staat in [ENGINE.md](ENGINE.md#schermen-en-opmaak).

## Een spel in meerdere bestanden: `bezorgen/`

`spel.js` is alleen de ingang: het beschrijft het spel en geeft elke aanroep (`stap`, `stand`, `markers`, `toets`, `hulp`) door aan de dienst die draait. Elke dienst staat in een eigen bestand met dezelfde namen (`begin`, `stap`, `klaar`, `eind`), de gedeelde stand en het afrekenen in `basis.js`, het zoeken van adressen in `adressen.js`, wat je in de wereld ziet in `beeld.js` en de eigen vakken op het scherm in `scherm.js`. `begin()` geeft `true`, of een zin als er in deze stad te weinig adressen zijn.

## Een nieuw spel

Maak `game/spellen/<id>/spel.js`, en voeg het in `lijst.js` toe aan de invoer en aan `SPELLEN`. Meer is niet nodig.

## Meer doen met de stad: `omgeving/`

`game/spellen/omgeving/` geeft de vaste dingen in de stad een handeling (toets E en de aanraakknop): bankje, prullenbak, lantaarnpaal, oversteekknop, halte, brievenbus, glasbak, verdeelkast, kunstwerk, vlaggenmast, schommel, glijbaan, wipkip, hond, eenden, duiven, keilen, vissen, waterkant, sneeuwpop (winter) en zandkasteel (lente en zomer, alleen op echt zand). Alleen te voet in vrij rondlopen. Een nieuwe handeling meld je in een eigen bestand aan met `soort()` uit `basis.js`; de zinnen staan in `teksten.js` (minstens acht per lijst). Duurt een handeling even, laat de camera dan meekijken met `draaiCamera(dt, yaw, pitch)`; wie zelf rondkijkt gaat voor.

Elke handeling roept `roep('daad', wat, ding)` aan. Waarden van `wat`: `zit`, `duifbezoek`, `buur`, `muntje`, `bakkijken`, `lamp`, `stoplicht`, `halte`, `brievenbus`, `container`, `kast`, `kunst`, `vlag`, `schommel`, `wip`, `glij`, `hond`, `eend`, `duif`, `keil`, `keilmeester`, `vis`, `vangst`, `waterkant`, `sneeuwpop`, `zandkasteel`. `ding` is per plek hetzelfde voorwerp (een bankje, een lamp), dus te tellen.

## Meerijden met bus en tram: `reizen/`

`game/spellen/reizen/` is wat de reiziger ziet: het lijnkaartje met de stopknop (toets H), medereizigers die iets zeggen, en de tellers voor het logboek. Het instappen en rijden zelf doet de engine (`engine/ov/`, zie ENGINE.md), dus het werkt in elk spel waar je vrij rondloopt.

- **Zin erbij**: `teksten.js`, een lijst per aanleiding. Hooguit 75 tekens, 60 tot 80 regels in totaal; `{halte}` wordt ingevuld. De toets `tools/test/los/reizen.test.mjs` let erop.
- **Aanleiding erbij**: een lijst in `teksten.js` en een `zeg('naam', { … })` in `praatjes.js`.
- **Zelf iets doen met een rit**: `haak('reis', (wat, reis) => …)`.
- **Tellers**: `mee_rit`, `mee_m` (meters), `mee_heel` (van de eerste tot de laatste halte), `mee_lijnen` (in hoeveel verschillende lijnen) en `mee_alle_trams` (1 als je in alle tramlijnen van de stad zat).

Voor een bijrijder of ander gepraat in een spel gebruik je dezelfde wachtrij: `engine/kern/praatrij.js`. Eén rij per stem of per spel; geef dringende zinnen een hoger `belang` en een korte `houdbaar`.

## Leesteksten, reacties en geheimen: `grap/`

`game/spellen/grap/` werkt in elke stad: briefjes op lantaarnpalen, bordjes bij voordeuren, krijtborden, plaatjes op bankjes, verbodsborden, mededelingen bij haltes en kleine plaquettes. De plek volgt uit de kaart en blijft altijd hetzelfde. Alleen in vrij rondlopen.

- **Tekst erbij**: zet een regel onder `hangt` in elke taal in `grap/taal/`, op dezelfde plek in de lijst: alle talen hebben daar evenveel regels, want de plek in de stad kiest het nummer. Bij een verbod staat de kop voor de `|`. `{stad}` en `{straat}` worden ingevuld. Houd het onder de 115 tekens; de toets `tools/test/los/grap.test.mjs` let op lengte, dubbele en lege regels.
- **Voorbijgangers**: in `grap/taal/`. `gedaan` is wat jij net deed (`kliko`, `stoeprijden`, `uitwater`), `erbij` vult de lijsten van `praat/` aan. Een nieuwe reden: een lijst in `gedaan` en `reageer('naam')` op de plek waar het gebeurt.
- **Geheim erbij**: een regel in `teksten/geheimen.js` (`id`, `euro`), `naam`, `tip` en `zin` onder `geheim.<id>` in `grap/taal/`, en een functie met dezelfde id in `toetsen.js`, of `teken['id'] = true` bij een gebeurtenis. Het staat dan vanzelf in het logboek, met de tip erbij.
- **Alleen voor één stad**: vul in `steden/<stad>/fun.js` de lijsten `EIGEN_GEHEIM` en `EIGEN_TEKST` uit `grap/eigen.js`. Een tekst mag een functie zijn (`() => t('…')`) en een geheim mag getters hebben: dan volgt hij de taal van de speler.
- **Nieuws**: `nieuws` in `grap/taal/` komt af en toe langs; `nieuws.<naam>` in `extra/taal/` geeft een vast bericht steeds andere woorden (`postNieuws('brandkraan')`).

Er wordt geluisterd naar `roep('spul', soort, wat, voorwerp)`, `roep('daad', wat, ding)`, `gesloopt` en `botsing`. Ontbreken die, dan blijven alleen de reacties daarop uit.

In een gesprek (`praat/`) kun je ook `m.betaal(euro)` gebruiken (geeft `false` als er te weinig geld is), `m.extra('vaart')` voor een minuut sneller rennen, en `{hint}` in de tekst voor de tip van een geheim dat nog niet gevonden is.

## Een vriend uitdagen: straatrace en kartbaan

Op de uitslag van een straatrace of een losse kartrace ("Daag iemand uit" of "Daag terug uit") en op het startscherm (je beste rit op de gekozen baan) maak je een link: `?stad=<id>&mode=race#u=<rit>` of `mode=kart`. Wat achter `#` staat gaat niet naar een server. Wie de link opent komt op het startscherm, met baan en auto of snelheid al gekozen, en rijdt tegen de oranje auto of kart met jouw naam; bovenin staat het verschil.

- `race/uitdaagcode.js` (geen scherm, getest in `tools/test/los/uitdaging.test.mjs`): `verpak(u)`, `pakUit(code)` en `volgAfstand(baan, stand, x, z)`. In de link staan het soort (`race` of `kart`), stad, baan, auto (op de kartbaan de snelheid), naam, tijd, baanlengte, tussentijden (kart: na elke ronde) en de rit (punten op de grond in halve meters, als tweede verschillen, samengeperst, met controlesom). `pakUit` geeft `null` bij alles wat niet klopt.
- `race/duel.js`: wat beide delen (link lezen, venster, naambordje, verschil, uitslagregel). `race/uitdaging.js` en `kart/uitdagen.js` doen de rest.
- Het verschil gaat op meters langs de baan, niet op poorten of rondetelling: een gemiste poort maakt het niet scheef.
- De kartbaan bewaart je beste rit per baan en snelheid, alleen als je alleen rijdt. Een uitdaging doet niet mee in de beker.
- Een rit die niet in de link past (of niet compleet bewaard is) gaat als alleen tijden mee: dan verschil per tussenpunt of ronde. Gemiddeld sneller dan 85 m/s telt als onmogelijk: wel te zien, niets eraan verbonden.
- Wie wint van een geldige uitdaging: `window`-gebeurtenis `ng-uitdaging` met `{ stad, baan, verschil }` (voor een prestatie).
- Niet in een stad die in de browser is gemaakt: een ander heeft die niet.
