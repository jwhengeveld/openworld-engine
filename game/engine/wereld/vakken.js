// Een live stad (engine/maak) komt in vakken van 1250 bij 1250 m binnen: wat rond het begin ligt staat er meteen, de rest komt erbij zodra het gemaakt is en gaat weer weg als je ver weg bent.
// STAD.vakken = { alle, vast, klaar } met nummers [a, b] (vak a loopt van a × 1250 m naar het oosten, b naar het noorden); STAD.bouwer = { wil(lijst, dichtbij, x, z), op(f), vol } zolang er nog gebouwd wordt.
import { STAD } from '../kern/stad.js';
import { G, pak, taak, werk, tk } from '../kern/core.js';
import { bestaat } from './world.js';
import { t as tekst } from '../taal/index.js';

export const MAAT = 1250;
/** seintje als een vak binnenkomt: f(vak, Pak) zet iets neer en geeft een functie terug die het weer weghaalt. Mag een generator zijn, dan spreidt het werk zich over de beelden */
export const opVak = [],
  /** seintje als de bouwer een vak af heeft: f(a, b, gemaakt) */ opGemaakt = [];
const V = new Map(),
  MAKEN = 0,
  KLAAR = 1,
  LADEN = 2,
  ER = 3;
let bezig = 0,
  laatst = 0,
  vorige = '',
  eerst = null,
  bord = null;
const sl = (a, b) => a * 4096 + b;
for (const [a, b] of STAD.vakken?.alle || []) V.set(sl(a, b), { a, b, st: MAKEN, weg: [], fout: 0 });
for (const [a, b] of STAD.vakken?.klaar || []) if (V.has(sl(a, b))) V.get(sl(a, b)).st = KLAAR;
for (const [a, b] of STAD.vakken?.vast || [])
  if (V.has(sl(a, b))) Object.assign(V.get(sl(a, b)), { st: ER, vast: true });
/* weg: de opslag was vol en dit vak lag het verst weg */ STAD.bouwer?.op((a, b, weg) => {
  const v = V.get(sl(a, b));
  if (v?.st === MAKEN && !weg) v.st = KLAAR;
  else if (v?.st === KLAAR && weg) v.st = MAKEN;
  for (const f of opGemaakt) f(a, b, !weg);
});
/** bestaat deze stad uit vakken die komen en gaan? */
export const inVakken = V.size > 0;
const vakOp = (x, z) => V.get(sl(Math.floor(x / MAAT), Math.floor(-z / MAAT))),
  ver = (v, x, z) => Math.hypot(Math.max(v.a * MAAT - x, 0, x - (v.a + 1) * MAAT), Math.max(-(v.b + 1) * MAAT - z, 0, z + v.b * MAAT)); // prettier-ignore
/** is het stuk stad op (x, z) er helemaal? Buiten de stad is dat altijd waar */
export const vakEr = (x, z) => {
  const v = V.size && vakOp(x, z);
  return !v || v.st === ER;
};
/** de vakken die nog gemaakt moeten worden, voor de kaart: [[a, b]] */
export const nogMaken = () => [...V.values()].filter(v => v.st === MAKEN).map(v => [v.a, v.b]);
/** hoeveel er gemaakt is en hoeveel er in het geheugen staat */
export const vakStand = () => {
  const L = [...V.values()];
  return { alle: L.length, gemaakt: L.filter(v => v.st !== MAKEN).length, er: L.filter(v => v.st === ER).length };
};
/** tot zo ver staan de vakken er: daarbuiten zie je de luchtfoto met de hoogte van het land */
const straal = () => (G.q?.simpel ? 1300 : G.mobile ? 1600 : 2700);
async function laad(v) {
  v.st = LADEN;
  bezig++;
  try {
    const P = await pak(`vak_${v.a}_${v.b}`);
    await new Promise((ok, nee) =>
      taak(
        (function* () {
          try {
            for (const f of opVak) {
              let r = f(v, P);
              if (r?.next) r = yield* r;
              if (typeof r === 'function') v.weg.push(r);
              yield;
            }
            ok();
          } catch (e) {
            nee(e);
          }
        })(),
        null,
        { niveau: 0, vast: ver(v, G.eye.x, G.eye.z) === 0 }
      )
    );
    P.b = null; // tientallen MB; de functies om op te ruimen houden P zelf nog vast
    for (const [x, y] of P.h.tegels) bestaat.add(tk(x, y));
    v.tegels = P.h.tegels;
    v.st = ER;
  } catch (e) {
    console.warn('vak', v.a, v.b, e);
    ruim(v);
    v.straks = performance.now() + 8000 * ++v.fout;
  }
  bezig--;
}
function ruim(v) {
  for (const [x, y] of v.tegels || []) bestaat.delete(tk(x, y));
  for (const f of v.weg.splice(0).reverse()) f();
  v.tegels = null;
  v.st = KLAAR;
}
const wens = (x, z) => {
  if (!STAD.bouwer) return;
  const L = [...V.values()].filter(v => v.st === MAKEN);
  for (const v of L) v.d = Math.hypot((v.a + 0.5) * MAAT - x, -(v.b + 0.5) * MAAT - z) + ver(v, x, z);
  const uit = L.sort((a, b) => a.d - b.d).map(v => [v.a, v.b]),
    k = uit.slice(0, 6).join();
  if (k !== vorige) STAD.bouwer.wil(uit, L.filter(v => ver(v, x, z) < 2500).length, x, z);
  vorige = k;
};
/** laadt wat dichtbij komt, ruimt op wat ver weg is en vertelt de bouwer welk vak het eerst nodig is; twee keer per seconde vanuit het spel */
export function vakStap(x, z) {
  if (!V.size || performance.now() - laatst < 500) return;
  laatst = performance.now();
  const p = G.pl || {},
    /* tien tellen vooruit in de richting waarin je beweegt */ X = eerst ? eerst.x : x + (p.vx || 0) * 10,
    Z = eerst ? eerst.z : z + (p.vz || 0) * 10,
    R = straal();
  let best = null,
    bd = R;
  for (const v of V.values()) {
    const d = Math.min(ver(v, X, Z), ver(v, x, z));
    if (v.st === KLAAR && d < bd && !(v.straks > laatst)) {
      bd = d;
      best = v;
    } else if (v.st === ER && !v.vast && d > R + 900) ruim(v);
  }
  if (best && bezig < 1) laad(best);
  wens(X, Z);
  if (!eerst) {
    const v = vakOp(x, z);
    meld(v && v.st < ER && G.pl?.y < 60 ? (STAD.bouwer?.vol && v.st === MAKEN ? tekst('vak.vol') : tekst('vak.nogBezig')) : ''); // prettier-ignore
  }
}
/** wachten tot het stuk stad op (x, z) er is: het wordt dan als eerste gemaakt en geladen */
export async function vakKlaar(x, z, max = 120e3) {
  const v = V.size && vakOp(x, z);
  if (!v || v.st === ER) return true;
  const t0 = performance.now(),
    mijn = (eerst = { x, z });
  while (v.st !== ER && v.fout < 3 && performance.now() - t0 < max) {
    if (eerst && Math.hypot(eerst.x - x, eerst.z - z) > 1) return false; // er is intussen een andere plek gekozen
    eerst ??= mijn;
    wens(x, z);
    if (v.st === KLAAR && !(v.straks > performance.now())) laad(v);
    werk(12);
    if (performance.now() - t0 > 500) meld(v.st === MAKEN ? tekst('vak.ladenMaken') : tekst('vak.laden'));
    await new Promise(r => setTimeout(r, 16));
  }
  if (eerst && Math.hypot(eerst.x - x, eerst.z - z) < 1) eerst = null;
  meld('');
  return v.st === ER;
}
function meld(t) {
  if (!bord && !t) return;
  if (!bord) {
    bord = Object.assign(document.createElement('div'), { id: 'vakwacht' });
    bord.setAttribute('role', 'status');
    document.body.append(bord);
  }
  if (bord.textContent !== t) bord.textContent = t;
  bord.hidden = !t;
}
