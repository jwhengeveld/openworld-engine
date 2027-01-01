// De ingang voor code van een stad of van een spel uit een stadspakket: import { haak, G } from 'openworld'.
// Wat hier staat blijft binnen een hoofdversie van de engine werken (docs/STADSPAKKET.md, "De ingang"). De rest van de engine is te bereiken als
// 'openworld/engine/…' en 'openworld/spellen/…', maar mag bij elke versie veranderen.
import { STAD, STAD_ID } from '../engine/kern/stad.js';
import { tegelOp } from '../engine/kern/core.js';
import { opTegel } from '../engine/wereld/world.js';
import { pakketAdres, pakketBytes } from '../engine/kern/bron/pakket.js';
import { schrijf, leesObject } from '../engine/kern/bewaren.js';
import { taal, vulTekst } from '../engine/kern/taal/taal.js';
import { haak as bijHaak } from '../engine/kern/haken.js';

// ---- de stad en de wereld
export { STAD, STAD_ID };
export { LAND } from '../engine/kern/land.js';
export { landBestand } from '../engine/kern/bron/landladen.js';
export { laadLandModel } from '../engine/bouw/landmodel.js';
export { haak, roep } from '../engine/kern/haken.js';
export {
  G,
  U,
  CLS,
  clamp,
  rng,
  ground,
  cls,
  kaartKlas,
  addSeg,
  wegSeg,
  collide,
  rayWalls,
} from '../engine/kern/core.js';
export { opTegel, afTegel } from '../engine/wereld/world.js';
export { nearest, streetAt, navigate, startWeg, beginPlek, CARS, FEET } from '../engine/wereld/net.js';
export { setWeather, season } from '../engine/beeld/sky.js';
/**
 * Roept f(t) aan zodra het stuk kaart rond (x, z) geladen is, en opnieuw als de speler er later terugkomt. Dit is de plek voor muren:
 * addSeg([x0, z0, x1, z1, onder, boven], t.k) hoort bij dat stuk kaart en gaat er vanzelf mee weg.
 */
export const opPlek = (x, z, f) => void opTegel.push(t => tegelOp(x, z) === t && f(t));
// ---- uitbreidingen: wat in elk spel en elke stad anders is (docs/UITBREIDINGEN.md)
export { mensen, verkeer } from '../engine/kern/uitbreiding.js';
// ---- dingen maken
export { GB, Scatter, propMat } from '../engine/bouw/geo.js';
export { laadGlb } from '../engine/bouw/glb.js';
export { bordTex, signMesh, letters } from '../engine/bouw/bordtekst.js';
export { heeftLogo, logoPlaat, ratio as logoRatio } from '../engine/bouw/logo.js';
export { soort, zetNeer, plaatsPerTegel } from '../engine/leven/spul/spul.js';
export { Veel, verweef } from '../engine/kern/core.js';
// ---- een eigen voertuig (docs/SPELLEN.md, "Een eigen voertuig")
export { eigenVoertuig, legeStad, omver } from '../engine/speler/voertuig.js';
// ---- rook, vonken, knallen, en hoe hard je iets op een plek hoort
export { puff, sparks } from '../engine/effect/fx.js';
export { ontplof, hoor } from '../engine/effect/knal.js';
export { breek, herstelGevels } from '../engine/effect/breuk.js';
export { slotOpen } from '../engine/kern/slot.js';
// ---- de speler, meldingen en geluid
export { pl, place } from '../engine/speler/player.js';
export { on, input } from '../engine/kern/input.js';
export { ui } from '../engine/kern/melding.js';
export { sfx } from '../engine/geluid/audio.js';
export { laadEigen, speel, lus } from '../engine/geluid/klank.js';
// ---- de taal van de speler (docs/TAAL.md); de teksten zelf haal je met tekst()
export { taal, getal, afstand, geld, snelheid, datum, opsomming } from '../engine/kern/taal/taal.js';
// ---- een spel maken (docs/SPELLEN.md)
export { toonUitslag, sluitUitslag } from './uitslag.js';
export { klok, ver, telwoord, LAAG } from './deel.js';
export { beginBij } from './start/keuzes.js';
// ---- grappen en praatjes
export { EIGEN_GEHEIM, EIGEN_TEKST } from './grap/eigen.js';
export { REGELS } from './praat/teksten.js';

/**
 * Wat bij één pakket hoort. Code uit een toegevoegd pakket krijgt achter 'openworld' haar eigen versie hiervan; code van een stad die bij het
 * spel zit krijgt die hieronder. `meta` is de beschrijving van het pakket, of niets bij een stad van het spel zelf.
 */
export function voorPakket(id, meta) {
  let woorden = {};
  const mijn = {
    /** pack.json van dit pakket zonder de bestandenlijst, met je eigen velden onder `extra`; {} bij een stad die bij het spel hoort */
    PAKKET: meta?.manifest || {},
    /** een adres voor een bestand uit het pakket ('beelden/bord.webp'), voor <img>, laadGlb, laadEigen of een texture. null als het er niet is */
    bestand: async pad => (meta ? pakketAdres(id, pad) : `steden/${id}/${pad}`),
    /** de bytes van een bestand uit het pakket, of null */
    async bytes(pad) {
      if (meta) return pakketBytes(id, pad);
      const r = await fetch(`steden/${id}/${pad}`).catch(() => null);
      return r?.ok ? new Uint8Array(await r.arrayBuffer()) : null;
    },
    /** een json-bestand uit het pakket, of null */
    async lees(pad) {
      const b = await mijn.bytes(pad);
      return b && JSON.parse(new TextDecoder().decode(b));
    },
    /** kleine opslag voor dit pakket in deze stad: bewaar('stand', { … }) en haal('stand'). Blijft staan op dit apparaat */
    bewaar: (naam, waarde) => schrijf(`${STAD_ID}-pakket-${id}-${naam}`, JSON.stringify(waarde)),
    haal: naam => leesObject(`${STAD_ID}-pakket-${id}-${naam}`),
    /** de volledige naam van een spel uit dit pakket, voor G.switchMode(spelId('vlaggen')) */
    spelId: kort => `${id}/${kort}`,
    /** een tekst uit teksten/<taal>.json in de taal van de speler; {naam} wordt ingevuld uit `met`, en { one, other } is een meervoud op `n`.
        Zonder vertaling komt de sleutel zelf terug */
    tekst: (sleutel, met = {}) => vulTekst(woorden[sleutel] ?? sleutel, met),
    /** voor het spel zelf: haalt de teksten binnen voordat de code van het pakket geladen wordt */
    async klaarzetten() {
      const T = meta?.teksten || (!meta && STAD.teksten) || {},
        talen = Object.keys(T);
      if (!talen.length) return;
      const wil = [taal(), ...(navigator.languages || ['nl'])].flatMap(t => [t, t.split('-')[0]]),
        mijnTaal = wil.find(t => T[t]) || talen[0];
      woorden = { ...(mijnTaal === talen[0] ? null : await mijn.lees(T[talen[0]])), ...(await mijn.lees(T[mijnTaal])) };
    },
  };
  bijHaak('taal', () => void mijn.klaarzetten()); // de speler wisselt tijdens het spelen
  return mijn;
}
export const vanStad = voorPakket(STAD_ID, null);
export const { PAKKET, bestand, bytes, lees, bewaar, haal, spelId, tekst } = vanStad;
