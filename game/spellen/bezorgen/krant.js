// De krantenwijk: vroeg op de fiets, een wijk vol brievenbussen, gooien in het voorbijrijden en een reeks zonder missen.
import { pl } from '../../engine/speler/player.js';
import { ui } from '../../engine/kern/melding.js';
import { speel } from '../../engine/geluid/klank.js';
import { input } from '../../engine/kern/input.js';
import { klok } from '../deel.js';
import { B, opFiets, opWeg, goed, fout, reeksErbij, reken, duw, kort, getallen } from './basis.js';
import { buurten, wijk, laad, afst } from './adressen.js';
import { zetBus, zetRing, zetPijl } from './beeld.js';
import { gooi, mikpunt, stapWorpen, wisWorpen } from './gooien.js';
import { zetHinder, stapHinder, wisHinder } from './hinder.js';
import { zetKnop } from './scherm.js';
import { zin } from './teksten.js';
import { t } from './taal/index.js';

const N = { kort: 10, gewoon: 15, lang: 20 };
let R = null; // { L: bussen, mis: aantal misworpen, rust: seconden tot de volgende worp, mid }
export const krant = {
  async begin(mijn) {
    const n = N[B.lengte];
    let L = [];
    for (const c of buurten(12, 200).slice(0, 5)) {
      const s = opWeg(c.x, c.z, k => k >= 3);
      opFiets(s.x, s.z, s.h);
      await laad(s.x, s.z);
      if (mijn !== B.beurt) return false;
      const q = wijk(c.x, c.z, n);
      if (q.length > L.length) L = q;
      if (L.length >= n) break;
    }
    if (L.length < 4) return t('krant.hierStaanTe');
    const a = L[0],
      b = L[1],
      l = afst(a, b) || 1,
      s = opWeg(a.wx - ((b.x - a.x) / l) * 14, a.wz - ((b.z - a.z) / l) * 14, k => k >= 3);
    await laad(s.x, s.z);
    if (mijn !== B.beurt) return false;
    opFiets(s.x, s.z, Math.atan2(-(a.z - s.z), a.x - s.x));
    let len = afst(s, a);
    for (let i = 1; i < L.length; i++) len += afst(L[i - 1], L[i]);
    R = { L: L.map(h => ({ ...h, vol: false })), mis: 0, rust: 0, mid: 0 };
    B.T = Math.round(len / 4.6 + L.length * 3.5 + 30);
    zetHinder(R.L);
    R.L.forEach((h, i) => zetBus(i, h, false));
    ui.toast(
      L.length < n
        ? t('krant.eenKleineWijk', { n: L.length, straat: a.straat })
        : t('krant.krantenTeBeginnen', { n: L.length, straat: a.straat }),
      'bz-start'
    );
    return true;
  },
  /** de wijk, wat al bezorgd is en waar je fietst */
  bewaar: () =>
    R && !pl.swim
      ? {
          L: R.L.map(h => [...[h.x, h.z, h.wx, h.wz, h.nx, h.nz].map(kort), h.k, h.vol ? 1 : 0, h.straat, h.naam]),
          mis: R.mis,
          mid: R.mid,
          plek: [pl.x, pl.z, pl.h].map(kort),
        }
      : null,
  async hervat(o, mijn) {
    if (!getallen(o.plek, 3) || !Array.isArray(o.L) || !o.L.length || !o.L.every(h => getallen(h, 8))) return false;
    const [x, z, h] = o.plek;
    opFiets(x, z, h);
    await laad(x, z);
    if (mijn !== B.beurt) return true; // intussen gestopt
    opFiets(x, z, h);
    const L = o.L.map(([x, z, wx, wz, nx, nz, k, vol, straat, naam]) => ({
      x,
      z,
      wx,
      wz,
      nx,
      nz,
      k,
      vol: !!vol,
      straat,
      naam,
    }));
    R = { L, mis: o.mis | 0, mid: o.mid | 0, rust: 0 };
    zetHinder(R.L);
    R.L.forEach((h, i) => zetBus(i, h, h.vol));
    return true;
  },
  stap(dt) {
    if (!R) return;
    const open = R.L.filter(h => !h.vol);
    R.rust -= dt;
    duw(dt, input.y);
    stapWorpen(dt);
    stapHinder(dt);
    if (B.fase !== 'rit') return;
    const m = mikpunt(open);
    R.m = m;
    zetRing(m?.h, m?.raak ? (m.mid ? 'groen' : 'wit') : 'geel', m?.mid ? 1.15 : 1);
    zetPijl(0, m?.h, 2);
    zetKnop(t('krant.gooi'), 'Spatie', !!m?.raak);
    R.L.forEach((h, i) => zetBus(i, h, h.vol));
    if (!open.length) this.klaar(true);
    else if (B.t >= B.T) this.klaar(false);
  },
  klaar(alles) {
    const n = R.L.length,
      k = R.L.filter(h => h.vol).length,
      over = Math.max(0, B.T - B.t);
    if (alles) B.verdiend += over * 0.08 + (R.mis ? 0 : 5);
    const st = k === n && !R.mis ? 3 : k >= n * 0.8 ? 2 : k >= n * 0.5 ? 1 : 0;
    zetKnop();
    zetRing();
    zetPijl(0);
    wisWorpen();
    wisHinder();
    reken({
      sterren: st,
      klaar: alles,
      rijen: [
        [t('krant.brievenbussen'), t('krant.van', { k, n })],
        [t('krant.misworpen'), `${R.mis}`],
        [t('krant.middenInDe'), `${R.mid}`],
        [t('krant.besteReeks'), `${B.besteReeks}`],
      ],
      tekst: !alles ? t('krant.deWekkerVan') : R.mis ? t('krant.alleKrantenBezorgd') : t('krant.alleKrantenRaak'),
      tellers: { bez_krant_foutloos: alles && !R.mis ? 1 : 0 },
      opnieuw: B.opnieuw,
    });
  },
  gooi() {
    if (B.fase !== 'rit' || !R || R.rust > 0) return;
    R.rust = 0.45;
    gooi(
      R.L.filter(h => !h.vol),
      w => {
        if (!R || B.fase !== 'rit') return;
        if (!w.h) {
          if (!w.wie) ui.toast(t('krant.geenBrievenbusIn'), 'bz-leeg');
          return;
        }
        if (w.h.vol) return;
        if (w.raak) {
          w.h.vol = true;
          const extra = reeksErbij();
          if (w.mid) R.mid++;
          B.verdiend += 1 + (w.mid ? 0.5 : 0) + extra;
          goed();
          if (w.mid) speel('munt', 0.6);
          ui.toast(
            extra ? t('krant.opRijExtra', { n: B.reeks }) : zin('krant'),
            extra ? 'bz-reeks' : 'bz-krant' + B.reeks
          );
        } else {
          R.mis++;
          B.reeks = 0;
          fout();
          ui.toast(zin('mis'), 'bz-mis' + R.mis);
        }
      }
    );
  },
  toets(k) {
    if (k === 'Space' || k === 'KeyE') {
      this.gooi();
      return true;
    }
    return false;
  },
  stand() {
    if (!R) return null;
    const k = R.L.filter(h => h.vol).length,
      over = Math.max(0, B.T - B.t);
    return {
      groot: `${k}/${R.L.length}`,
      eenheid: t('krant.kranten'),
      t: t('krant.krantenwijk'),
      s:
        t('krant.stand', { n: B.reeks, e: Math.round(B.verdiend) }) +
        (R.m && !R.m.raak ? '. ' + t('krant.dichterbij') : ''),
      balk: { naam: t('krant.nog', { tijd: klok(over) }), p: over / B.T, kl: over < 20 ? '#e0662a' : '#3ddc84' },
    };
  },
  doel() {
    const open = R?.L.filter(h => !h.vol);
    if (!open?.length) return null;
    return open.reduce((a, b) => (afst(a, pl) <= afst(b, pl) ? a : b));
  },
  markers: () => (R ? R.L.filter(h => !h.vol).map(h => ({ x: h.x, z: h.z, r: 6, c: '#c8561a', s: '#fff' })) : []),
  hulp: () => [
    [t('krant.gooiDeKrant'), 'Spatie'],
    [t('krant.harderTrappen'), 'Shift'],
    [t('krant.kaart'), 'M'],
  ],
  eind() {
    R = null;
    wisWorpen();
    wisHinder();
  },
};
