// Pakketten: acht adressen, zelf de volgorde kiezen, netjes parkeren, uitstappen en naar de deur. Breekbaar wil rustig rijden.
import { G, angDiff, clamp, ground } from '../../engine/kern/core.js';
import { pl, leave } from '../../engine/speler/player.js';
import { input } from '../../engine/kern/input.js';
import { nearest, CARS } from '../../engine/wereld/net.js';
import { ui } from '../../engine/kern/melding.js';
import { speel } from '../../engine/geluid/klank.js';
import { sfx } from '../../engine/geluid/audio.js';
import { goTo, setWay } from '../game.js';
import { klok, ver } from '../deel.js';
import { B, inBus, opWeg, goed, fout, reeksErbij, reken, kort, getallen } from './basis.js';
import { buurten, adressen, zaken, laad, afst } from './adressen.js';
import { klant, zetRing, zetPijl, zetDoos } from './beeld.js';
import { toonPlan, sluitPlan, planToets, afstanden, kortste, rondeLengte, zetKnop, LETTER } from './scherm.js';
import { zin } from './teksten.js';
import { getal } from '../../engine/kern/taal/taal.js';
import { t } from './taal/index.js';

const N = { kort: 6, gewoon: 8, lang: 8 },
  RUIM = { kort: [50, 260], gewoon: [60, 380], lang: [100, 650] };
/** R: { L: adressen (index = nummer - 1), M, volg, best, gedaan: [nummers], heel: 100, park } */
let R = null,
  vorig = 0,
  rem = 0;
const rest = () => R.volg.filter(i => !R.gedaan.includes(i));
const volgendeStop = () => {
  const i = rest()[0];
  return i ? R.L[i - 1] : null;
};
/** staat de bus netjes: langs de straat, niet dwars en niet midden op de weg of ver op de stoep */
function parkeert(c) {
  const q = nearest(c.x, c.z, CARS, 30);
  if (!q) return false;
  const scheef = Math.abs(angDiff(q.h, c.h));
  return Math.min(scheef, Math.PI - scheef) < 0.3 && q.d < (q.e.k <= 3 ? 8 : 6);
}
export const pakket = {
  async begin(mijn) {
    const n = N[B.lengte],
      [min, max] = RUIM[B.lengte];
    let L = [],
      depot = null;
    for (const c of buurten(8, 350).slice(0, 4)) {
      const d = zaken(c.x, c.z, 260, null, 1)[0],
        s = opWeg(d.x, d.z);
      inBus(s.x, s.z, s.h);
      await laad(s.x, s.z);
      if (mijn !== B.beurt) return false;
      const q = adressen(s.x, s.z, min, max, n);
      if (q.length > L.length) {
        L = q;
        depot = { x: s.x, z: s.z, h: s.h, naam: d.naam };
      }
      if (L.length >= n) break;
    }
    if (L.length < 3) return t('pakket.hierZijnTe');
    await laad(depot.x, depot.z);
    if (mijn !== B.beurt) return false;
    inBus(depot.x, depot.z, depot.h);
    const P = [depot, ...L],
      M = afstanden(P),
      best = kortste(M);
    const breek = new Set();
    while (breek.size < Math.min(3, L.length)) breek.add(1 + ((Math.random() * L.length) | 0));
    R = {
      L,
      P,
      M,
      best,
      volg: best.volg.map((_, i) => i + 1),
      gedaan: [],
      breek,
      heel: 100,
      gebroken: 0,
      netjes: 0,
      man: null,
      depot,
      klap: 0,
    };
    B.T = Math.round(best.len / 7 + L.length * 22 + 45);
    vorig = 0;
    rem = 0;
    this.kies(true);
    return true;
  },
  /** de adressen, je volgorde, wat al bezorgd is, de schade en waar de bus staat (en jij, als je loopt) */
  bewaar() {
    const c = B.bus;
    if (!R || !c || pl.swim) return null;
    return {
      L: R.L.map(a => [kort(a.x), kort(a.z), a.straat, a.naam]),
      depot: R.depot,
      volg: R.volg,
      gedaan: R.gedaan,
      breek: [...R.breek],
      heel: kort(R.heel),
      gebroken: R.gebroken,
      netjes: R.netjes,
      bus: [c.x, c.z, c.h].map(kort),
      lopen: pl.mode === 'walk' ? [pl.x, pl.z, pl.h].map(kort) : null,
      plan: B.fase === 'plan',
    };
  },
  async hervat(o, mijn) {
    const nrs = L => Array.isArray(L) && L.every(i => Number.isInteger(i) && i > 0 && i <= o.L.length);
    if (!Array.isArray(o.L) || !o.L.length || !o.L.every(a => getallen(a, 2))) return false;
    if (!nrs(o.volg) || !nrs(o.gedaan) || !nrs(o.breek) || o.volg.length !== o.L.length) return false;
    if (!getallen(o.bus, 3) || !Number.isFinite(o.depot?.x) || !Number.isFinite(o.depot.z)) return false;
    const [x, z, h] = o.bus;
    inBus(x, z, h);
    await laad(x, z);
    if (mijn !== B.beurt) return true; // intussen gestopt
    inBus(x, z, h);
    if (getallen(o.lopen, 3)) {
      leave(true);
      const [lx, lz, lh] = o.lopen;
      Object.assign(pl, { x: lx, z: lz, y: ground(lx, lz).h, h: lh, yaw: lh - Math.PI / 2 });
    }
    const L = o.L.map(([x, z, straat, naam]) => ({ x, z, straat, naam })),
      P = [o.depot, ...L],
      M = afstanden(P);
    R = {
      L,
      P,
      M,
      best: kortste(M),
      volg: [...o.volg],
      gedaan: [...o.gedaan],
      breek: new Set(o.breek),
      heel: Number.isFinite(o.heel) ? o.heel : 100,
      gebroken: o.gebroken | 0,
      netjes: o.netjes | 0,
      man: null,
      depot: o.depot,
      klap: 0,
    };
    vorig = rem = 0;
    if (o.plan) this.kies(!R.gedaan.length);
    else {
      B.fase = 'rit';
      this.wijs();
    }
    return true;
  },
  /** de kaart met alle adressen; bij het begin staat de klok nog stil */
  kies(eerste) {
    if (!R) return;
    const gedaan = R.gedaan;
    B.fase = 'plan';
    input.enabled = false;
    G.losMuis?.();
    zetKnop();
    const klaar = volg => {
      if (!R) return;
      R.volg = gedaan.length ? [...gedaan, ...volg.filter(i => !gedaan.includes(i))] : volg;
      B.fase = 'rit';
      input.enabled = true;
      speel('start', 0.7);
      this.wijs();
      if (eerste) ui.toast(t('pakket.vanafEerstNaar', { depot: R.depot.naam, naam: volgendeStop().naam }), 'bz-start');
    };
    toonPlan({ P: R.P, M: R.M, volg: eerste ? [] : R.volg, breek: R.breek, klaar });
  },
  wijs() {
    const s = volgendeStop();
    if (s) goTo(s.x, s.z, 1);
    else setWay(null);
  },
  stap(dt) {
    if (!R || B.fase !== 'rit') return;
    const c = B.bus,
      rijdt = pl.mode === 'car',
      v = rijdt ? Math.abs(pl.v) : 0;
    // hard remmen en klappen: alleen tellen zolang er nog iets breekbaars achterin ligt
    const vracht = [...R.breek].some(i => !R.gedaan.includes(i));
    rem += ((vorig - v) / Math.max(dt, 0.008) - rem) * Math.min(1, dt * 8);
    vorig = v;
    if (vracht && rijdt && B.t > 2 && rem > 7) this.schade((rem - 7) * dt * 6);
    R.klap -= dt;
    const open = rest().map(i => R.L[i - 1]);
    let bij = null;
    for (const a of open) {
      const d = afst(a, pl);
      if (!bij || d < bij.d) bij = { a, d };
    }
    // de klant komt pas naar buiten als je in de buurt bent
    if (bij && bij.d < 90 && !bij.a.man) bij.a.man = klant(bij.a);
    const stop = volgendeStop();
    zetPijl(0, stop, 2.6);
    for (const a of open) if (a.man) a.man.h = Math.atan2(-(pl.z - a.man.z), pl.x - a.man.x);
    const aan = bij && !rijdt && pl.mode === 'walk' && bij.d < 5;
    R.bij = bij && bij.d < 5 ? bij.a : null;
    zetRing(!rijdt && bij && bij.d < 60 ? bij.a : stop, aan ? 'groen' : 'wit', 1.8);
    if (pl.mode === 'walk' && bij && c && afst(c, bij.a) < 45) {
      zetDoos({ x: pl.x + Math.cos(pl.h) * 0.38, z: pl.z - Math.sin(pl.h) * 0.38, y: pl.y + 1.02, h: pl.h });
    } else zetDoos();
    zetKnop(aan ? t('pakket.aanbellen') : null, 'E');
    if (B.t >= B.T) this.klaar(false);
  },
  schade(n) {
    if (!R) return;
    const was = R.heel;
    R.heel = Math.max(0, R.heel - n);
    if (Math.floor(was / 10) !== Math.floor(R.heel / 10)) {
      ui.toast(t('pakket.rustigErRinkelt'), 'bz-breek');
      speel('glas', 0.3);
    }
  },
  bots(v) {
    if (
      R &&
      B.fase === 'rit' &&
      pl.mode === 'car' &&
      R.klap <= 0 &&
      v > 2 &&
      [...R.breek].some(i => !R.gedaan.includes(i))
    ) {
      R.klap = 0.5;
      this.schade(clamp(v * 3, 5, 30));
    }
  },
  bel() {
    const a = R?.bij,
      c = B.bus;
    if (B.fase !== 'rit' || !a || pl.mode !== 'walk') return false;
    if (!c || afst(c, a) > 45) {
      ui.toast(t('pakket.hetPakjeLigt'), 'bz-ver');
      return true;
    }
    const i = R.L.indexOf(a) + 1,
      netjes = parkeert(c),
      breekbaar = R.breek.has(i);
    R.gedaan.push(i);
    speel('klik', 0.8);
    sfx.bell();
    R.bij = null;
    zetDoos();
    zetKnop();
    let euro = 4,
      tekst = zin('pak');
    if (netjes) {
      R.netjes++;
      euro += 1;
    }
    if (breekbaar) {
      if (R.heel >= 80) {
        euro += 2;
        tekst = zin('breek');
      } else {
        R.gebroken++;
        tekst = zin('stuk');
      }
    }
    const heel = !breekbaar || R.heel >= 80;
    if (netjes && heel) euro += reeksErbij();
    else B.reeks = 0;
    B.verdiend += euro;
    if (heel) goed();
    else fout();
    if (a.man) a.man.act = 'zwaai';
    ui.toast(`${tekst} ${zin(netjes ? 'park' : 'scheef')}`, 'bz-pak' + i);
    if (rest().length) this.wijs();
    else this.klaar(true);
    return true;
  },
  klaar(alles) {
    const n = R.L.length,
      k = R.gedaan.length,
      lengte = rondeLengte(R.M, R.gedaan),
      beste = alles ? R.best.len : 0,
      kort = alles && lengte <= beste * 1.08,
      heel = R.heel >= 80;
    const over = Math.max(0, B.T - B.t);
    if (alles) B.verdiend += over * 0.06 + (kort ? 8 : 0);
    const st = k < n * 0.6 ? 0 : 1 + (kort ? 1 : 0) + (alles && heel ? 1 : 0);
    setWay(null);
    zetKnop();
    zetRing();
    zetPijl(0);
    zetDoos();
    const km = m => `${getal(m / 1000, 2)} km`;
    reken({
      sterren: st,
      klaar: alles,
      rijen: [
        [t('pakket.pakjes'), t('krant.van', { k, n })],
        ...(alles
          ? [
              [t('pakket.jouwRonde'), km(lengte)],
              [t('pakket.kortsteRonde'), km(beste)],
            ]
          : []),
        [t('pakket.netjesGeparkeerd'), t('krant.van', { k: R.netjes, n: k })],
        [t('pakket.breekbaar'), t('pakket.heel', { p: Math.round(R.heel) })],
      ],
      tekst: !alles ? t('pakket.deWerkdagZit') : kort ? t('pakket.eenRondeWaar') : t('pakket.allesBezorgdMet'),
      tellers: { bez_route_best: alles && lengte <= beste * 1.01 ? 1 : 0 },
      opnieuw: B.opnieuw,
    });
  },
  toets(k) {
    if (B.fase === 'plan') return planToets(k) || k === 'KeyE' || k === 'KeyM';
    return false;
  },
  actie() {
    if (B.fase === 'rit' && pl.mode === 'walk' && R?.bij) return this.bel();
    return false;
  },
  knop() {
    this.bel();
  },
  stand() {
    if (!R) return null;
    const s = volgendeStop(),
      over = Math.max(0, B.T - B.t),
      vracht = [...R.breek].some(i => !R.gedaan.includes(i));
    return {
      groot: `${R.gedaan.length}/${R.L.length}`,
      eenheid: t('pakket.pakjes2'),
      t: s
        ? R.breek.has(R.L.indexOf(s) + 1)
          ? t('pakket.breekbaarNaam', { naam: s.naam })
          : s.naam
        : t('pakket.pakketten'),
      s: (s ? ver(afst(s, pl)) + ', ' : '') + t('pakket.stand', { tijd: klok(over), e: Math.round(B.verdiend) }),
      balk: vracht
        ? {
            naam: t('pakket.breekbaarHeel', { p: Math.round(R.heel) }),
            p: R.heel / 100,
            kl: R.heel < 80 ? '#e0662a' : '#3ddc84',
          }
        : { naam: t('krant.nog', { tijd: klok(over) }), p: over / B.T, kl: over < 30 ? '#e0662a' : '#3ddc84' },
    };
  },
  doel: () => R && volgendeStop(),
  markers: () =>
    R
      ? rest().map((i, n) => ({
          x: R.L[i - 1].x,
          z: R.L[i - 1].z,
          r: n ? 7 : 10,
          c: n ? '#0c2448' : '#c8561a',
          s: '#fff',
          tx: LETTER[i - 1],
        }))
      : [],
  prompt: () => (B.fase === 'rit' && pl.mode === 'walk' && R?.bij ? t('pakket.aanbellen') : null),
  hulp: m =>
    m === 'car'
      ? [
          [t('pakket.uitstappen'), 'E'],
          [t('pakket.volgorde'), 'I'],
          [t('krant.kaart'), 'M'],
        ]
      : [
          [t('pakket.aanbellenOfInstappen'), 'E'],
          [t('pakket.rennen'), 'Shift'],
          [t('krant.kaart'), 'M'],
        ],
  keuzes: () => (R && B.fase === 'rit' ? [{ t: t('pakket.volgordeOpnieuwKiezen'), f: () => pakket.kies() }] : []),
  eind() {
    if (R) setWay(null);
    R = null;
    sluitPlan();
    input.enabled = true;
  },
};
