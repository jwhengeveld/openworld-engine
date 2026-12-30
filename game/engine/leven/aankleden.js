// Kleding en spullen: een mens aankleden en een bouwpakket tekenen.
import { botM, BOT, palm } from './mensen.js';
import * as T from 'three';
import { G } from '../kern/core.js';
import { outfit, drawHuman } from './actors.js';
import { season } from '../beeld/sky.js';
import { pick } from './life.js';
import { CC, pools } from './bouwpakket.js';

/** geef een voorbijganger iets mee */
export function dress(h) {
  const r = Math.random();
  h.kc = pick(CC);
  if (r < 0.16) h.kit = 'rugzak';
  else if (r < 0.32) h.kit = 'tas';
  else if (r < 0.36) {
    h.kit = 'rollator';
    h.sp = 0.55;
    h.c3 = [0.5, 0.49, 0.47];
    h.jog = false;
    h.old = true;
  } else if (r < 0.41) {
    h.kit = 'kinderwagen';
    h.jog = false;
  } else if (r < 0.55 && !h.jog) {
    h.dog = {
      t: (Math.random() * 3) | 0,
      s: 0.55 + Math.random() * 0.6,
      c: pick([
        [0.35, 0.22, 0.1],
        [0.03, 0.03, 0.03],
        [0.75, 0.7, 0.6],
        [0.3, 0.16, 0.07],
        [0.55, 0.4, 0.22],
      ]),
    };
    h.sp = Math.min(h.sp, 1.35);
  } else if (r < 0.68) {
    h.kid = { ...outfit(), rol: 'kind', ph: Math.random() * 6, s: 0.92 + Math.random() * 0.14 };
    h.sp = Math.min(h.sp, 1.15);
  }
  h.um = Math.random() < 0.55;
  h.hat = Math.random() < 0.28;
  return h;
}
const KM_ = new T.Matrix4(),
  KH_ = new T.Matrix4(),
  KT = new T.Matrix4(),
  KP = new T.Vector3(),
  KQ = new T.Quaternion(),
  KS = new T.Vector3(),
  UPv = new T.Vector3(0, 1, 0);
/** iets aan een bot hangen: o = het punt in het voorwerp dat op het bot valt */
const aan = (h, bot, k, o, c, sc = 1, d = [0, 0, 0]) => {
  const M = botM(h, bot, KM_, ...d);
  if (!M) return false;
  KT.makeScale(sc, sc, sc).setPosition(-o[0] * sc, -o[1] * sc, -o[2] * sc);
  pools[k].putM(M.multiply(KT), c);
  return true;
};
/** tekent de spullen van mens h, zoals rugzak of tas, passend bij zijn houding */
export function drawKit(h, x, y, z, a, pose, v) {
  const s = h.s > 5 ? h.s - 10 : h.s;
  if (h.kit === 'rugzak') {
    if (pose !== 3) aan(h, BOT.rug, 'rugzak', [-0.1, 1.27, 0], h.kc, 1, [-0.1, 0, 0]);
  } else if (h.kit === 'tas') {
    if (pose !== 1 && pose !== 3 && palm(h, 1, KP)) {
      KQ.setFromAxisAngle(UPv, a);
      KS.setScalar(1);
      KM_.compose(KP, KQ, KS);
      KT.makeTranslation(-0.02, -0.82, -0.27);
      pools.tas.putM(KM_.multiply(KT));
    }
  } else if (h.kit && pose !== 1 && pose !== 3) pools[h.kit]?.put(x, y, z, a, s, h.kc);
  if (h.pl && pose !== 1 && y < 200 && palm(h, 1, KP)) {
    KQ.setFromAxisAngle(UPv, a);
    KS.setScalar(1);
    KM_.compose(KP, KQ, KS);
    /* de rand van het doek blijft een handbreedte boven het hoofd: wie zijn hand laag houdt, pakt de steel lager vast */ const hoofd =
        botM(h, BOT.hoofd, KH_),
      hoger = hoofd ? Math.min(0.3, Math.max(0, hoofd.elements[13] + 0.34 - (KP.y + 0.74))) : 0.12;
    KT.makeTranslation(-0.05, -1.16 + hoger, -0.16);
    pools.paraplu.putM(KM_.multiply(KT), h.kc);
  }
  if (h.hat && season.name === 'winter' && !h.politie)
    aan(h, BOT.hoofd, 'muts', [-0.005, 1.6, 0], null, 1.12, [0.005, 0.02, 0]);
  if (h.politie) {
    aan(h, BOT.hoofd, 'politiepet', [0, 1.63, 0], null, pose === 3 ? 0.98 : 1.04, [0.01, 0.02, 0]);
    if (pose !== 3) aan(h, BOT.rug, 'politievest', [0, 1.24, 0], null, 1.0, [0, 0, 0]);
  }
  if (h.sc) {
    aan(h, BOT.hoofd, 'helm', [0, 1.62, 0], h.bc, 1.06, [0.012, 0.03, 0]);
    if (h.bx) pools.box.put(x, y, z, a, 1, h.kc);
  }
  if (h.bak) pools.bakfiets.put(x, y, z, a, 1, null);
  const c = Math.cos(a),
    q = -Math.sin(a);
  if (h.dog) {
    const D = h.dog,
      wob = Math.sin(h.ph * 0.23) * 0.25;
    D.p = (D.p || 0) + (h.v || 0) * 0.16;
    pools.hond.put(
      x + c * (0.75 + wob) - q * 0.55,
      y,
      z + q * (0.75 + wob) + c * 0.55,
      a + wob * 0.5,
      D.s,
      D.c,
      D.p * 2 + (h.v > 0.1 ? h.ph * 1.9 : 0),
      0
    );
  }
  if (h.kid) {
    const k = h.kid;
    drawHuman(k, x + c * 0.1 + q * 0.55, y, z + q * 0.1 - c * 0.55, a, h.ph * 1.45, 0, h.vis ?? h.v ?? 0);
  }
}
/** geeft een auto zonder daklading eventueel toevallig een passend dakonderdeel */
export const carKit = o => {
  if (o.kit) return o;
  const r = Math.random(),
    t = o.type;
  if (t === 'gran' || t === 'etron') o.kit = r < 0.2 ? 'dakkoffer' : null;
  else if (t === 'prius' || t === 'merc') o.kit = r < 0.45 ? 'taxi' : null;
  else if (t === 't2' || t === 't221' || t === 'c3') o.kit = r < 0.2 ? 'surfplank' : null;
  if (
    !o.kit &&
    season.name === 'winter' &&
    ['gran', 'etron', 'leon', 'c3', 'a2', 'micra', 'patrol'].includes(t) &&
    r > 0.9
  )
    o.kit = 'kerstboom';
  return o;
};

const ROOF_FIT = {
  gran: [-0.1, -0.01],
  sprinter: [0.78, -0.03],
  merc: [-0.22, -0.01],
  tesla: [-0.12, -0.01],
  etron: [-0.15, -0.01],
};
/** tekent het dakonderdeel op auto c van type t, met knipperlichten bij nood */
export function drawCarKit(c, t) {
  const p = pools[c.kit];
  if (!p) return;
  const [xOff, yAdj] = ROOF_FIT[c.type] || [0, 0];
  const dy = t.H - 1.47 - (t.k === 'big' ? 0.1 : 0) + yAdj;
  const co = Math.cos(c.h),
    si = -Math.sin(c.h),
    lx = xOff - Math.sin(c.pitch || 0) * dy;
  const bx = c.x + co * lx,
    bz = c.z + si * lx,
    by = c.y + dy;
  p.put(bx, by, bz, c.h, 1, null, 0, 0, c.pitch, c.roll);
  if (c.kit === 'balk' && c.nood) {
    const ph = Math.floor(G.time * 12) % 8;
    const leftOn = ph === 0 || ph === 2,
      rightOn = ph === 4 || ph === 6;
    if (leftOn) pools.zwaai.put(bx - si * -0.39, by, bz + co * -0.39, c.h, 1, null, 0, 0, c.pitch, c.roll);
    if (rightOn) pools.zwaai.put(bx - si * 0.39, by, bz + co * 0.39, c.h, 1, null, 0, 0, c.pitch, c.roll);
    if (c.chase && (ph === 1 || ph === 2 || ph === 5 || ph === 6))
      pools.stopBalk.put(bx, by, bz, c.h, 1, null, 0, 0, c.pitch, c.roll);
    if (ph === 0 || ph === 4) {
      const gx = t.L / 2 - 0.14,
        gy = t.k === 'van' ? 0.82 : 0.74;
      pools.grille.put(c.x + co * gx, c.y + gy, c.z + si * gx, c.h, 1, null, 0, 0, c.pitch, c.roll);
    }
  }
}
