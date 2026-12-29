// Karten: zes banen met voorwerpen, voor een tot vier spelers (kart.js, kartbaan.js, kartrijden.js, kartmodel.js, karthud.js).
import { G } from '../../engine/kern/core.js'; import { applyHandlingPreset } from '../../engine/speler/player.js';
import { buildKart, startKart, stopKart, kartMarkers, kartState, kartRonden, kartKeuzes } from './kart.js'; import { LAAG } from '../deel.js';
import { STAD } from '../../engine/kern/stad.js'; import { telwoord } from '../deel.js';

export default {
  eigenScherm: true, // heeft zelf een keuzescherm
  reizen: 'Op de kartbaan rijd je er zelf heen.', // op de kaart niet meteen ergens heen
  id: 'kart', heeft: 'kartbanen', geenBranden: true, naam: 'Karten', desc: `${telwoord(STAD.kartbanen?.length).replace(/^./, c => c.toUpperCase())} ${STAD.kartbanen?.length === 1 ? 'baan' : 'banen'} vol bochten om doorheen te driften, met voorwerpen om naar elkaar te gooien. Voor een tot vier spelers.`,
  bouw: buildKart, css: true, keuzes: kartKeuzes,
  /** opt.spelers: zo veel spelers rijden mee (vanuit Samen op één scherm) */
  start(opt) { applyHandlingPreset('supercar'); startKart(kartState.baan, opt?.spelers || 1); },
  stop: () => stopKart(false),
  markers: kartMarkers,
  actieE: () => true, actieF: () => true,
  muziek() { const f = kartState.fase, k = kartState.karts.filter(q => q.mens), ik = k[0], R = k.some(q => q.ronde >= kartRonden() && !q.klaar); if (f === 'laden' || f === 'kies') return { naam: 'kart', lagen: LAAG(.75) }; if (f === 'aftellen') return { naam: 'kart', lagen: LAAG(kartState.tel > 3 ? .55 : .16) }; if (f === 'race') return { naam: 'kart', lagen: LAAG(1, 1, R ? 1 : 0), tempo: R ? 1.07 : 1, over: ik?.ster > .4 && k.length === 1 ? 'ster' : null }; return { naam: 'kart', lagen: LAAG(.8, f === 'klaar' ? .5 : .2) }; },
  hulp: () => G.kartActive ? [['Driften', 'Spatie'], ['Voorwerp gebruiken', 'F'], ['Achteromkijken', 'C'], ...(kartState.spelers < 3 ? [['Keuzes', 'I']] : [])] : null,
};
