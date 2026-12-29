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
| `politie/` | Politie | `politiedienst.js` |
| `brandweer/` | Brandweer | `brandweer.js` |
| `ambulance/` | Ambulance | `ambulance.js` |
| `bezorgen/` | Bezorgen: krantenwijk, pakketten, maaltijden | `krant.js`, `pakket.js`, `maaltijd.js`, `basis.js`, `adressen.js`, `gooien.js`, `hinder.js`, `beeld.js`, `scherm.js`, `teksten.js` |
| `vliegen/` | Vliegen | `vliegtuig.js`, `toestel.js`, `cockpit.js` |
| `drone/` | Fotodrone | `drone.js` |
| `vleugelpak/` | Vleugelpak | `vlucht.js`, `hoogte.js`, `model.js` |
| `sloop/` | Slopen | `derby.js` |
| `zombie/` | Zombies | `zombies.js` |
| `gta/` | Geheime modus | wapens en gezocht-systeem in `actie/` |
| `voorbeeld/` | Vlaggen halen: het voorbeeldspel, alleen met `?voorbeeld` of in de kale proefstad | |

Gedeeld tussen spellen: `deel.js` (tijd en afstand opschrijven, muzieklagen, politiekeuze), `actie/` (wapens, gevecht, politie die je zoekt), `uitslag.js`, `ui.js`, `game.js`, `klus.js`, `missies.js`, `stadextra.js`, `wijken.js` (verkeer dat voor een sirene opzij gaat), `meldingen.css` (vaste plek per soort melding).

| Map | Wat |
|---|---|
| `start/` | het startscherm vóór elk spel (`start.js`, `start.css`) |
| `scherm/` | het scherm tijdens het spelen: kaartje, menu, uitleg, praatwolkjes, wapen en stand (`ui.js` is de voordeur) |
| `extra/` | dingen om te vinden in de stad: taxi, vuurwerk, vaten, garage, driften, nieuws (`stadextra.js` is de voordeur) |
| `kaart/` | de grote kaart, route en reizen (toets M) |
| `groei/` | ervaring, prestaties, dagdoelen, beloningen en het logboek |
| `opdrachten/` | de klussen die je van mensen en via de telefoon krijgt |
| `praat/` | vaste figuren, gesprekken en wat voorbijgangers zeggen |

## Wat `spel.js` teruggeeft

```js
export default {
  id: 'race', naam: 'Straatrace', desc: 'Tekst in het menu.',
  tekening: 'M3 15h2l2-4h7',     // plaatje in het menu: het pad van een svg van 24 bij 24
  heeft: 'races',        // optioneel: lijst in stad.json die de stad moet hebben
  bouw(scene) {},        // één keer bij het laden
  start(opt) {},         // het spel begint (wereld is al opgeruimd)
  stop() {},             // opruimen; wordt ook aangeroepen als het spel niet liep
  stap(dt, cam, vuur) {},// elk beeld
  stand() {},            // wat linksboven staat: { groot, eenheid, t, s, balk, rij, toets, rechts, icoon, soort, streep }
  keuzes() {},           // de la (toets I): [{ kop, opties: [{ t, aan, blijf, f }] }]
  markers() {},          // punten op de kaart
  muziek(ster) {},       // { naam, lagen: [basis, spanning, climax], tempo }
  hulp(m) {},            // toetsenhulp rechts: [['Nitro', 'Shift'], ...] of null voor de gewone
  actieE() {}, actieF() {}, toetsX() {}, // true als het spel de toets gebruikt
  toetsH() {},           // de claxontoets (ook de aanraakknop); true als het spel hem zelf afhandelt, zoals de sirene van de brandweer
  sirene() {},           // true als de wagen waar de speler in zit een sirene van het spel heeft: de aanraakknop heet dan Sirene
  prompt() {},           // tekst onderin als er iets te doen is
  neer(reden) {},        // de speler is uitgeschakeld
  fase() {},             // vrije tekst voor wie wil weten in welk deel je zit
  // vlaggen: geheim, politie (gezocht worden aan), hp (gezondheidsbalk), vuurknop,
  // geenBranden, eigenBord (spel zet zelf het straatnaambord), css (laadt spel.css uit de map)
};
```

Alles behalve `id`, `naam`, `desc` en `start` is optioneel. Een spel wisselt naar zichzelf of een ander spel met `G.switchMode(id)`; doorschakelen zonder de wereld opnieuw klaar te zetten gaat met `G.naarSpel(id, opt)`.

## Wat de engine moet weten: `regels`

De engine kent je spel niet. Moet ze zich anders gedragen, dan zeg je dat met `regels` in `spel.js`. Wat je weglaat blijft gewoon, en na jouw spel springt alles vanzelf terug. De lijst met uitleg staat in `engine/kern/spelregels.js`:

| Regel | Wat |
|---|---|
| `autoVast` | je blijft in je auto: E laat je niet uitstappen |
| `nitroTempo`, `nitroVol` | hoe snel de nitro zich vult; of hij nooit opraakt |
| `hud` | `'bord'` (verkeersborden) of `'race'` (schuine letters) |
| `droneVast`, `cabineKnop`, `ritOpnieuw` | voor drone- en tramspellen |
| `autos` | wie auto's anders laat meenemen dan door in te stappen |
| `toestel`, `besturing` | een eigen vliegtuig of voertuig, met eigen `stap` en `camera` |

```js
regels: { autoVast: true, hud: 'race' },
```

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

## Uitslag en logboek

Sluit een ronde af met `toonUitslag` uit `uitslag.js`; het logboek haakt daar vanzelf op in en zet eronder wat het opleverde. Extra gegevens geef je mee in `meta`:

```js
toonUitslag({ kop: 'Gewonnen', baan: 'Tikkertje', rijen: [{ naam: 'Jij', tijd: '1:30', ik: true }], knoppen: [['Nog een keer', opnieuw]], meta: { gewonnen: true } });
```

Een klus zonder uitslagscherm meldt zich met het venster-event `ng-gedaan`; dat geeft ervaring en de voorbijgangers reageren erop:

```js
dispatchEvent(new CustomEvent('ng-gedaan', { detail: { soort: 'opdracht', id: 'ijs', punten: 40, stad: STAD.id } }));
```

## Prestaties en dagdoelen toevoegen

1. Tel wat er gebeurt: `tel('mijn_ronde')` (of `zet('mijn_record', punten)`) in `groei/volg.js`, in `uitslag()` bij jouw `G.gameMode`. Wat ervaring oplevert staat per teller in `groei/groei.js`.
2. Prestatie in `groei/prestaties.js`: `P('mijn-eerste', 'Eerste keer', 'Speel een rondje.', 'mijn_ronde', 1, 1, { spel: 'mijnspel' })` (id, naam, wat je doet, teller, doel, rang 1–3).
3. Dagdoel in `groei/dagen.js`, in `DAG`: `['mijnspel', 'mijn_ronde', 2, 'Speel 2 rondjes']`.

## Gesprekken en opdrachten toevoegen

Een gesprek komt onder een figuur in `praat/gesprekken.js` (`GESPREKKEN`); een nieuwe figuur ook in `FIGUREN`, met zijn standplaats in `praat/figuren.js` (`anker`).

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

## Een spel in meerdere bestanden: `bezorgen/`

`spel.js` is alleen de ingang: het beschrijft het spel en geeft elke aanroep (`stap`, `stand`, `markers`, `toets`, `hulp`) door aan de dienst die draait. Elke dienst staat in een eigen bestand met dezelfde namen (`begin`, `stap`, `klaar`, `eind`), de gedeelde stand en het afrekenen in `basis.js`, het zoeken van adressen in `adressen.js`, wat je in de wereld ziet in `beeld.js` en de eigen vakken op het scherm in `scherm.js`. `begin()` geeft `true`, of een zin als er in deze stad te weinig adressen zijn.

## Een nieuw spel

Maak `game/spellen/<id>/spel.js`, en voeg het in `lijst.js` toe aan de invoer en aan `SPELLEN`. Meer is niet nodig.
