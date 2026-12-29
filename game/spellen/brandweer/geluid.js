// Eigen geluiden van de brandweer: een miauw, de kettingzaag en de pomp. Ze worden hier uitgerekend (geen opnamen) en als wav aan het geluid gegeven.
import { laadEigen } from '../../engine/geluid/klank.js';

const SR = 22050;
/** een stukje geluid van s seconden, f(t) geeft de uitslag van -1 tot 1 */
function wav(s, f) {
  const n = Math.round(s * SR),
    b = new DataView(new ArrayBuffer(44 + n * 2)),
    tekst = (o, t) => {
      for (let i = 0; i < t.length; i++) b.setUint8(o + i, t.charCodeAt(i));
    };
  tekst(0, 'RIFF');
  b.setUint32(4, 36 + n * 2, true);
  tekst(8, 'WAVEfmt ');
  b.setUint32(16, 16, true);
  b.setUint16(20, 1, true);
  b.setUint16(22, 1, true);
  b.setUint32(24, SR, true);
  b.setUint32(28, SR * 2, true);
  b.setUint16(32, 2, true);
  b.setUint16(34, 16, true);
  tekst(36, 'data');
  b.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, f(i / SR, i / n))) * 32000, true);
  return URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' }));
}

let klaar = false;
export function laadGeluiden() {
  if (klaar) return;
  klaar = true;
  let fase = 0,
    fase2 = 0,
    ruis = 0;
  const miauw = wav(0.75, (t, u) => {
    const f = 520 + 420 * Math.sin(Math.PI * Math.min(1, u * 1.5)) - 180 * u;
    fase += (f / SR) * 6.283;
    const env = Math.min(1, t / 0.07) * Math.min(1, (1 - u) / 0.35);
    return (Math.sin(fase) * 0.6 + Math.sin(fase * 2) * 0.28 + Math.sin(fase * 3) * 0.16 * (1 - u)) * env * 0.55;
  });
  const zaag = wav(0.6, (t, u) => {
    fase2 += (96 + 14 * Math.sin(t * 31)) / SR;
    ruis = ruis * 0.55 + (Math.random() * 2 - 1) * 0.45;
    const tand = (fase2 % 1) * 2 - 1;
    return (
      (tand * 0.5 + ruis * 0.55) *
      (0.75 + 0.25 * Math.sin(t * 6.283 * 24)) *
      Math.min(1, t / 0.04, (1 - u) / 0.08) *
      0.45
    );
  });
  const pomp = wav(0.55, (t, u) => {
    ruis = ruis * 0.93 + (Math.random() * 2 - 1) * 0.07;
    return (
      (Math.sin(t * 6.283 * 62) * 0.35 + Math.sin(t * 6.283 * 124) * 0.12 + ruis * 2.2) *
      (0.8 + 0.2 * Math.sin(t * 6.283 * 9)) *
      Math.min(1, t / 0.05, (1 - u) / 0.09) *
      0.5
    );
  });
  laadEigen({ brandweerkat: miauw, brandweerzaag: zaag, brandweerpomp: pomp });
}
