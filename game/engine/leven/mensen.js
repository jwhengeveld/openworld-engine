// Mensen tekenen: figuur kiezen, houding bepalen en alles in een paar grote tekenopdrachten zetten.
import { eerste } from '../kern/haken.js';
import * as T from 'three';
import { G, clamp, lerp, angDiff, ground } from '../kern/core.js';
import { contact } from '../beeld/contact.js';
import { FIG, AV, seizoen, keuze, CL, pal, palT } from './mens/figuren.js';
import { uiterlijk, beginOpsmuk, zetOpsmuk, eindOpsmuk } from './opsmuk.js';
import {
  NB,
  sub,
  nrm,
  qm,
  qa,
  Q,
  Q2,
  S,
  PO,
  RT,
  RT2,
  monster,
  meng,
  gS,
  zS,
  huid,
  keten,
  buig,
  grijp,
  wapenArmen,
  zombHouding,
  opFiets,
  opStoel,
  opZwem,
  v,
} from './mens/houding.js';
export { EERST, laadMensen, laadRest } from './mens/figuren.js';

export const PA = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 9, 9, 11, 3, 13, 14, 15, 16, 16, 18, 0, 20, 21, 22, 0, 24, 25, 26],
  MAX = 384,
  PI = Math.PI;
export const BOT = { bekken: 0, rug: 3, nek: 4, hoofd: 5, L: 9, R: 16, voetL: 22, voetR: 26 };
export let KM = 900,
  frame = 0;
/** pakt een kleur [r, g, b] samen in één geheel getal */
export const pakKl = c =>
  (Math.round(Math.sqrt(Math.min(1, c[0])) * 255) << 16) +
  (Math.round(Math.sqrt(Math.min(1, c[1])) * 255) << 8) +
  Math.round(Math.sqrt(Math.min(1, c[2])) * 255);
export const AF = [-1, 0, 0],
  VOOR = [1, 0, 0];
// ---- toestand per persoon
const JAS = [
    [0.03, 0.05, 0.1],
    [0.02, 0.02, 0.022],
    [0.1, 0.11, 0.12],
    [0.18, 0.03, 0.03],
    [0.05, 0.1, 0.06],
    [0.24, 0.17, 0.09],
    [0.05, 0.14, 0.24],
    [0.42, 0.38, 0.32],
    [0.3, 0.2, 0.04],
    [0.12, 0.04, 0.1],
    [0.55, 0.54, 0.52],
    [0.36, 0.12, 0.05],
  ],
  BROEK = [
    [0.035, 0.055, 0.11],
    [0.03, 0.045, 0.09],
    [0.018, 0.018, 0.02],
    [0.09, 0.09, 0.1],
    [0.2, 0.16, 0.1],
    [0.06, 0.08, 0.13],
  ];
/** kiest gewogen toevallig een figuur bij rol, seizoen en eventueel geslacht */
export function kiesFig(rol, r = Math.random(), vrouw) {
  const z = seizoen(),
    K = Object.keys(AV).filter(n => {
      const f = FIG[n];
      if (rol ? f.rol !== rol : f.rol) return false;
      if (vrouw != null && !!AV[n].h.vrouw !== vrouw) return false;
      return !(f.s === 'z' && (z === 'winter' || z === 'herfst')) && !(f.s === 'w' && z === 'zomer');
    });
  if (!K.length) return rol ? kiesFig(null, r) : 'ma06';
  const t = K.reduce((a, n) => a + (FIG[n].g || 1), 0);
  let q = r * t;
  for (const n of K) if ((q -= FIG[n].g || 1) < 0) return n;
  return K[0];
}
/** kiest liefst een figuur dat hier in de buurt nog niet rondloopt */
function nieuw(h, x, z) {
  let n = h.fig && AV[h.fig] ? h.fig : null;
  if (!n) {
    const rol = h.rol || (h.jog && Math.random() < 0.6 ? 'loper' : null);
    for (let k = 0; k < 7; k++) {
      n = kiesFig(rol, k ? Math.random() : undefined, h.fr);
      let vrijig = true;
      for (const q of wie)
        if (q.a === AV[n] && (q.x - x) ** 2 + (q.z - z) ** 2 < 230) {
          vrijig = false;
          break;
        }
      if (vrijig) break;
    }
  }
  const a = AV[n],
    st = {
      a,
      rij: -1,
      laatst: 0,
      t: G.time,
      fase: Math.random(),
      cur: null,
      ct: Math.random() * 5,
      w: 1,
      prev: null,
      pt: 0,
      oog: 0,
      mond: 0,
      bl: Math.random() * 4,
      nr: Math.random(),
      kop: 0,
      stijl: Math.random(),
      wissel: 3 + Math.random() * 8,
      stil: 0,
    };
  if (!h.rol && !h.eigen && !FIG[n].rol) {
    if (a.h.zo[0] < 13 && a.h.lum[0] > 0.012 && Math.random() < 0.62) st.t1 = [...keuze(JAS), 0.93];
    if (a.h.zo[1] < 9 && a.h.lum[1] > 0.012 && Math.random() < 0.5) st.t2 = [...keuze(BROEK), 0.92];
  }
  if (h.t1) st.t1 = h.t1;
  if (h.t2) st.t2 = h.t2;
  if (h.zomb) st.zo = 1 + h.nrz;
  st.uit = uiterlijk(h, FIG[n], a);
  return (h.mn = st);
}
/** andere figuur of kleding kiezen */
export function kleed(h, fig, t1, t2) {
  h.fig = fig ?? h.fig;
  h.t1 = t1;
  h.t2 = t2;
  const o = h.mn;
  h.mn = null;
  if (o && o.rij >= 0) {
    vrij.push(o.rij);
    wie.delete(o);
  }
}
/** geeft de namen van alle geladen figuren */
export const figuren = () => Object.keys(AV);
/** geeft de gegevens van figuur met naam n */
export const figInfo = n => AV[n];
const vrij = Array.from({ length: MAX }, (_, i) => MAX - 1 - i),
  wie = new Set();

const clip = (g, ...L) => {
  for (const n of L) {
    const c = CL[g + n] || CL[(g === 'f_' ? 'm_' : 'f_') + n];
    if (c) return c;
  }
  return CL.m_idle_neutral_01;
};
const LOOP = {
  m_: ['walk_neutral_01', 'walk_neutral_02', 'walk_neutral_03', 'walk_stroll_01', 'walk_neutral_02', 'walk_cool_01'],
  f_: [
    'walk_neutral_01',
    'walk_neutral_02',
    'walk_neutral_03',
    'walk_stroll_01',
    'walk_self-assured',
    'walk_neutral_01',
  ],
};
const STA = [
    'idle_neutral_01',
    'idle_neutral_03',
    'idle_breathe_01',
    'idle_look_around_01',
    'idle_waiting_01',
    'idle_touch_hair_01',
  ],
  DANS = ['dancing_silly', 'dancing_cool', 'dancing_neutral'];
const ACT = {
  praat: ['gestic_talk_neutral_01', 'gestic_talk_relaxed_01', 'gestic_talk_excited_01'],
  luister: ['gestic_listen_neutral_01', 'gestic_listen_accept_01'],
  lach: ['gestic_laugh_low'],
  bel: ['cell_phone_talk_01'],
  app: ['cell_phone_textmessage'],
  werk: ['work_mid'],
  tafel: ['work_table'],
  drink: ['drink_idle'],
  foto: ['take_picture'],
  boos: ['gestic_talk_angry_01', 'gestic_talk_angry_02'],
  krant: ['newspaper_hand_idle'],
  hurk: ['crouch_gestic', 'crouch_idle'],
  klap: ['claphands_01'],
  juich: ['cheer_01', 'cheer_03'],
  zwaai: ['wave_01'],
  schouders: ['gestic_shrug_01'],
  dronken: ['idle_drunk_01'],
  dans: DANS,
  slok: ['drink_drinking'],
  schater: ['gestic_laugh_loud'],
};
/** eenmalig gebaar: zwaai, juich, schouders, lach, foto, slok, schater */
export const gebaar = (h, n) => {
  if (h.mn && ACT[n]) {
    h.mn.geb = clip(h.mn.a.g, keuze(ACT[n]));
    h.mn.gt = 0;
  }
};
function doel(h, st, pose, v) {
  const g = st.a.g;
  if (pose === 3) {
    const T_ = h.ter;
    return clip(
      g,
      ...(T_
        ? st.stijl < 0.5
          ? ['sit_table_idle_neutral_01']
          : ['sit_table_breathe_01', 'sit_table_idle_touch_hair']
        : st.stijl < 0.4
          ? ['sit_chair_idle_neutral_01']
          : st.stijl < 0.75
            ? ['sit_chair_idle_relaxed_01']
            : ['sit_chair_idle_look_around'])
    );
  }
  if (h.zomb && v > 0.14 && v < 2.25) return clip('m_', 'walk_drunk');
  if (h.zomb && v <= 0.14) return clip(g, 'idle_drunk_01');
  const grens = h === G.pl ? 2.85 : 2.25;
  /* zelf stap je flink door zonder te gaan rennen */ if (v > grens || (st.ren && v > grens - 0.3)) {
    st.ren = true;
    return v < 3.6 ? clip(g, 'run_slow_01') : v < 4.9 ? clip(g, 'run_neutral_01') : clip(g, 'run_fast_01');
  }
  st.ren = false;
  if (v > 0.14) {
    if (h.gek) return clip(g, 'walk_funny_01');
    if (h.dronken) return clip('m_', 'walk_drunk');
    if (h.old) return clip(g, 'walk_slow_01');
    return v > 1.62
      ? clip(g, 'walk_fast_01')
      : v < 0.8
        ? clip(g, 'walk_slow_01')
        : clip(g, LOOP[g][(st.stijl * 6) | 0]);
  }
  if (h.act) {
    st.anr ??= Math.random();
    const L = ACT[h.act];
    return clip(g, L[(st.anr * L.length) | 0], L[0]);
  }
  if (pose === 2) return clip(g, st.stijl < 0.5 ? 'work_table' : 'work_mid');
  st.nrs ??= (st.stijl * 5) | 0;
  return clip(g, STA[st.nrs]);
}
/** hoogteverschil onder een voet: meer dan een stoeprand of traptrede is een andere vloer (winkel, tram, lift), dan blijft de voet vlak */
const trede = d => (Math.abs(d) > 0.3 ? 0 : clamp(d, -0.24, 0.24));
const M = new T.Matrix4(),
  E = new T.Euler(),
  QT = new T.Quaternion(),
  P = new T.Vector3(),
  SV = new T.Vector3();
/** geeft aan of mens h praat, standaard altijd nee */
export let spreekt = () => false;
/** vervangt de functie die bepaalt of iemand praat */
export const zetSpreekt = f => (spreekt = f);
/** begint een nieuw beeld: berekent de camerafactor en leegt alle tekenlijsten */
export function beginMensen() {
  frame++;
  const c = G.R.cam;
  KM = (innerHeight * 0.5) / Math.tan((c.fov * PI) / 360) / (c.zoom || 1);
  for (const n in AV) for (const l of AV[n].L) l.n = 0;
  beginOpsmuk();
}
/** o: { fiets, dist, stuur, helling, auto } */
export function zetMens(h, x, y, z, a, pose, v, sc = 1, o = null) {
  const cam = G.portalEye && y < 200 ? G.portalEye : G.R.cam.position,
    d = Math.max(0.2, Math.hypot(x - cam.x, y + 1 - cam.y, z - cam.z)),
    px = ((1.8 * sc) / d) * KM;
  if (px < 5) return;
  const st = h.mn || nieuw(h, x, z),
    A = st.a,
    dt = clamp(G.time - st.t, 0, 0.1);
  st.t = G.time;
  if (st.rij < 0) {
    if (!vrij.length) {
      let o = null;
      for (const q of wie) if (!o || q.laatst < o.laatst) o = q;
      if (!o || o.laatst >= frame - 1) return;
      vrij.push(o.rij);
      o.rij = -1;
      wie.delete(o);
    }
    st.rij = vrij.pop();
    wie.add(st);
    st.laatst = frame;
    st.nw = 1;
  }
  st.laatst = frame;
  st.x = x;
  st.z = z;
  // wie zit (in een auto, op een fiets) houdt zijn maat: anders past hij niet meer op de stoel
  const s = h.s > 5 ? h.s - 10 : h.s || 1,
    S1 = (o?.auto ? clamp(s, 0.93, 1.01) : clamp(s, 0.9, 1.1)) * sc * (o?.auto || o?.fiets ? 1 : st.uit?.maat || 1);
  h.mens = st;
  E.set(o?.helling || 0, a, o?.pitch || 0, 'YZX');
  QT.setFromEuler(E);
  P.set(x, y, z);
  SV.setScalar(S1);
  M.compose(P, QT, SV);
  st.M ??= new T.Matrix4();
  st.M.copy(M);
  if (st.nw || px > 70 || (frame + st.rij) % (px > 30 ? 2 : px > 22 ? 4 : 6) === 0) {
    st.nw = 0;
    const dts = px > 70 ? dt : dt * (px > 30 ? 2 : px > 22 ? 4 : 6);
    poseer(h, st, A, pose, v, dts, x, y, z, a, o, px);
  }
  if (px > 34 && !o?.auto && !o?.swim)
    o?.fiets ? contact(x, y, z, a, 0, 0.82, 0.13, 0.5) : contact(x, y, z, a, 0, 0.2, 0.21, 0.62 * Math.min(1, px / 80));
  const lg = G.qn === 'laag';
  if (st.uit && !o?.auto) zetOpsmuk(h, st.uit.op);
  let l = px > (lg ? 460 : 230) ? 0 : px > (lg ? 120 : 62) ? 1 : 2;
  while (l < 3 && A.L[l].n >= A.L[l].cap) l++;
  if (l < 3) A.L[l].put(M, st);
}
function poseer(h, st, A, pose, v, dt, x, y, z, a, o, px) {
  if (o?.fiets) opFiets(A, st, o.fiets, o.dist || 0, o.stuur || 0);
  else if (o?.auto) {
    opStoel(A, st, o.stuur || 0, o.auto);
  } else if (o?.swim) {
    opZwem(A, st, o.swimV ?? v);
  } else {
    const c = doel(h, st, pose, v),
      gang = c[3] > 0;
    if (c !== st.cur) {
      if (st.cur) {
        st.prev = st.cur;
        st.pt = st.ct;
        st.w = 0;
      }
      st.cur = c;
      if (!gang) st.ct = st.stijl * c[2];
    }
    st.w = Math.min(1, st.w + dt / (pose === 3 ? 0.5 : 0.28));
    const w = st.w * st.w * (3 - 2 * st.w);
    const loop = c => {
      const r = c[3] * A.been * clamp(h.s > 5 ? h.s - 10 : h.s || 1, 0.5, 1.1);
      return clamp(v / r, 0.25, 2.4);
    };
    if (gang) st.fase += dt * loop(c);
    else {
      st.ct += dt;
      if (pose !== 3 && !h.act && (st.wissel -= dt) < 0) {
        st.wissel = 5 + Math.random() * 9;
        st.nrs = (Math.random() * 6) | 0;
      }
    }
    monster(c, gang ? st.fase * c[2] : st.ct, Q, RT);
    if (w < 1 && st.prev) {
      const p = st.prev;
      st.pt += dt;
      monster(p, p[3] > 0 ? st.fase * p[2] : st.pt, Q2, RT2);
      meng(Q, Q2, 1 - w);
      for (let i = 0; i < 3; i++) RT[i] = lerp(RT2[i], RT[i], w);
    }
    if (st.geb) {
      st.gt += dt;
      const g = st.geb,
        k = Math.min(1, st.gt / 0.25, (g[2] - st.gt) / 0.3);
      if (k <= 0 && st.gt > 0.3) st.geb = null;
      else {
        monster(g, st.gt, Q2, RT2);
        meng(Q, Q2, clamp(k, 0, 1), gang || pose === 3 ? 1 : 0, 20);
      }
    }
    // bovenlijf: paraplu, telefoon, tas
    st.pw = clamp((st.pw || 0) + (h.pl ? dt * 4 : -dt * 4), 0, 1);
    if (st.pw > 0) {
      monster(clip(A.g, 'umbrella_idle_01'), st.ct, Q2, RT2);
      meng(Q, Q2, st.pw, 13, 20);
    }
    if (h.tel && gang) {
      monster(clip(A.g, h.tel === 2 ? 'cell_phone_talk_01' : 'cell_phone_textmessage'), G.time + st.nr * 9, Q2, RT2);
      meng(Q, Q2, 1, 4, 20);
    }
    huid(A);
    PO[0] = RT[0] * A.been;
    PO[1] = RT[1] * A.been;
    PO[2] = RT[2] * A.been;
    keten(A);
    if (pose === 3) {
      const zt = (h.zt ?? 0.45) / Math.max(0.6, h.s > 5 ? h.s - 10 : h.s || 1),
        dy = zt + 0.115 - PO[1];
      if (Math.abs(dy) > 0.004) {
        const vl = v3(22),
          vr = v3(26);
        PO[1] += dy;
        keten(A);
        for (const [k, b, f] of [
          [0, 20, vl],
          [1, 24, vr],
        ]) {
          const kn = sub(v3(b + 1), v3(b));
          buig(A, b, f, [kn[0], kn[1] + 0.25, kn[2]], VOOR);
        }
      }
    } else {
      // Procedurele romp-inertie: acceleratie-leun, bocht-banking, kijk-/draai-anticipatie en ademen
      const dtt = Math.max(dt, 0.016),
        acc = clamp((v - (st.pv ?? v)) / dtt, -8, 8),
        yawRate = clamp(angDiff(st.pa ?? a, a) / dtt, -6, 6);
      st.pv = v;
      st.pa = a;
      const sm = 1 - Math.exp(-dtt * 9);
      let squash = st.squash || 0;
      if (h === G.pl) {
        if (h.land > 0) {
          squash = Math.max(squash, h.land);
          h.land = 0;
        }
        squash *= Math.exp(-dtt * 8.5);
        st.squash = squash;
      }
      const breathe = v < 0.12 ? Math.sin(G.time * 2.1 + st.nr * 9) * 0.015 : 0;
      st.leanF = lerp(st.leanF || 0, clamp(v * 0.028 + acc * 0.022, -0.12, 0.22) + squash * 0.16 + breathe, sm);
      st.bank = lerp(st.bank || 0, clamp(-yawRate * Math.min(v, 5) * 0.018, -0.16, 0.16), sm);
      st.turnLead = lerp(st.turnLead || 0, clamp(yawRate * 0.14, -0.28, 0.28), sm);
      if (Math.abs(st.leanF) > 0.002 || Math.abs(st.bank) > 0.002 || Math.abs(st.turnLead) > 0.002) {
        const ws = [0.28, 0.34, 0.38];
        for (let i = 0; i < 3; i++) {
          const b = i + 1,
            w = ws[i];
          const qr_ = qm(qa(0, 1, 0, st.turnLead * w), qm(qa(1, 0, 0, st.bank * w), qa(0, 0, 1, -st.leanF * w)));
          zS(b, qm(qr_, gS(b)));
        }
        keten(A, 1);
      }
      // Landing-demping op het bekken
      if (squash > 0.004) {
        PO[1] -= squash * 0.14;
        keten(A, 1);
      }
      // Realtime terrein-voet-IK: ondergrond onder beide voeten meten, bekken soepel verlagen, knieën via buig() oplossen
      const doIK =
        !h.lig &&
        y < 200 &&
        !(h === G.pl && h.mode === 'tram') &&
        (h === G.pl || px > 65) &&
        !(h === G.pl && h.air > 0.12) &&
        !(h.kit === 'rollator' || h.kit === 'kinderwagen');
      if (!doIK && st.pelvY) st.pelvY = 0;
      if (doIK) {
        const sc = clamp(h.s > 5 ? h.s - 10 : h.s || 1, 0.9, 1.1),
          co = Math.cos(a),
          si = -Math.sin(a);
        const l0 = PO[22 * 3],
          l1 = PO[22 * 3 + 1],
          l2 = PO[22 * 3 + 2];
        const r0 = PO[26 * 3],
          r1 = PO[26 * 3 + 1],
          r2 = PO[26 * 3 + 2];
        const wxL = x + (l0 * co - l2 * si) * sc,
          wzL = z + (l0 * si + l2 * co) * sc;
        const wxR = x + (r0 * co - r2 * si) * sc,
          wzR = z + (r0 * si + r2 * co) * sc;
        const ghL = trede((ground(wxL, wzL, y + 0.6).h - y) / sc);
        const ghR = trede((ground(wxR, wzR, y + 0.6).h - y) / sc);
        const wL = 1 - clamp((l1 - 0.09) / 0.14, 0, 1),
          wR = 1 - clamp((r1 - 0.09) / 0.14, 0, 1);
        const wantDrop = Math.min(0, Math.min(ghL * wL, ghR * wR));
        st.pelvY = lerp(st.pelvY || 0, wantDrop, 1 - Math.exp(-dtt * 14));
        if (Math.abs(st.pelvY) > 0.003) {
          PO[1] += st.pelvY;
          keten(A, 1);
        }
        const fL = v3(22),
          fR = v3(26);
        if (wL > 0.08 && Math.abs(ghL) > 0.008) {
          const kL = sub(v3(21), v3(20));
          buig(A, 20, [fL[0], Math.max(l1, ghL + 0.085), fL[2]], [kL[0], Math.max(0.1, kL[1]), kL[2]], VOOR);
        }
        if (wR > 0.08 && Math.abs(ghR) > 0.008) {
          const kR = sub(v3(25), v3(24));
          buig(A, 24, [fR[0], Math.max(r1, ghR + 0.085), fR[2]], [kR[0], Math.max(0.1, kR[1]), kR[2]], VOOR);
        }
      }
    }
    if (h.zomb) zombHouding(A, h, v);
    if (h === G.pl && !h.geenWapen) {
      const w = eerste('handen');
      if (w) wapenArmen(A, w);
    }
    if (h.kit === 'rollator' || h.kit === 'kinderwagen') {
      const g = h.kit === 'rollator' ? [0.34, 0.93, 0.23] : [0.42, 0.99, 0.16];
      for (const s of [0, 1]) {
        const zt = s ? 1 : -1;
        buig(A, s ? 14 : 7, [g[0] - 0.09, g[1] + 0.03, zt * g[2]], [-0.6, -1, zt * 0.4], AF);
        grijp(A, s, nrm([1, -0.35, 0]), [0, 0.1, -zt], 0.8);
      }
    }
  }
  // hoofd draait mee naar wie er tegen je praat
  let yaw = 0;
  const pl = G.pl;
  if (px > 90 && pl && h !== pl && !o?.auto) {
    const dx = pl.x - x,
      dz = pl.z - z,
      dd = Math.hypot(dx, dz);
    if (dd < 4.2 && dd > 0.3) {
      yaw = angDiff(a, Math.atan2(-dz, dx));
      if (Math.abs(yaw) > 1.75) yaw = 0;
      yaw = clamp(yaw, -1.05, 1.05) * (st.nr < 0.8 ? 1 : 0.2);
    }
  } else if (o?.auto && !o.auto.pass) yaw = clamp((o.stuur || 0) * 0.45, -0.35, 0.35);
  st.kop = lerp(st.kop, yaw, 1 - Math.exp(-dt * 5));
  if (Math.abs(st.kop) > 0.01) {
    zS(4, qm(qa(0, 1, 0, st.kop * 0.35), gS(4)));
    zS(5, qm(qa(0, 1, 0, st.kop * 0.9), gS(5)));
    keten(A, 5);
  } else if (o) keten(A, 5); // handen en voeten zijn net gedraaid: vingers en tenen horen mee te gaan
  // knipperen en praten
  if (px > 120) {
    st.bl -= dt;
    if (st.bl < -0.14) st.bl = 1.5 + Math.random() * 4.5;
    st.oog = st.bl < 0 ? Math.sin((-st.bl / 0.14) * PI) : 0;
    const pr = spreekt(h) || h.act === 'praat' || h.act === 'bel' || h.act === 'boos';
    st.mond = lerp(
      st.mond,
      pr ? Math.max(0, Math.sin(G.time * 13 + st.nr * 9) * 0.6 + Math.sin(G.time * 21.7) * 0.5) : 0,
      0.45
    );
  }
  const H = A.HB;
  let k = st.rij * NB * 12;
  for (let b = 0; b < NB; b++) {
    const i = b * 4,
      X = S[i],
      Y = S[i + 1],
      Z = S[i + 2],
      W = S[i + 3],
      h0 = H[b * 3],
      h1 = H[b * 3 + 1],
      h2 = H[b * 3 + 2],
      a0 = 1 - 2 * (Y * Y + Z * Z),
      a1 = 2 * (X * Y - Z * W),
      a2 = 2 * (X * Z + Y * W),
      b0 = 2 * (X * Y + Z * W),
      b1 = 1 - 2 * (X * X + Z * Z),
      b2 = 2 * (Y * Z - X * W),
      c0 = 2 * (X * Z - Y * W),
      c1 = 2 * (Y * Z + X * W),
      c2 = 1 - 2 * (X * X + Y * Y);
    pal[k++] = a0;
    pal[k++] = a1;
    pal[k++] = a2;
    pal[k++] = PO[b * 3] - a0 * h0 - a1 * h1 - a2 * h2;
    pal[k++] = b0;
    pal[k++] = b1;
    pal[k++] = b2;
    pal[k++] = PO[b * 3 + 1] - b0 * h0 - b1 * h1 - b2 * h2;
    pal[k++] = c0;
    pal[k++] = c1;
    pal[k++] = c2;
    pal[k++] = PO[b * 3 + 2] - c0 * h0 - c1 * h1 - c2 * h2;
  }
  if (o?.auto?.kaal) zonderHoofd(st);
}
/** uit eigen ogen in de auto: hoofd en nek krimpen tot een punt, anders kijk je tegen de binnenkant van je gezicht aan */
function zonderHoofd(st) {
  for (const b of [BOT.nek, BOT.hoofd]) {
    const k = st.rij * NB * 12 + b * 12;
    for (let i = 0; i < 12; i++) pal[k + i] = i % 4 === 3 ? PO[BOT.nek * 3 + (i >> 2)] : 0;
  }
}
const v3 = b => v(PO, b),
  BM = new T.Matrix4();
/** wereldmatrix van een bot (stand volgens de rusthouding: x vooruit, y omhoog); plek = punt in rusthouding t.o.v. het bot */
export function botM(h, b, uit = BM, dx = 0, dy = 0, dz = 0) {
  const st = h.mn;
  if (!st || st.rij < 0) return null;
  const k = st.rij * NB * 12 + b * 12,
    H = st.a.HB,
    x = H[b * 3] + dx,
    y = H[b * 3 + 1] + dy,
    z = H[b * 3 + 2] + dz,
    p = pal;
  uit.set(
    p[k],
    p[k + 1],
    p[k + 2],
    p[k] * x + p[k + 1] * y + p[k + 2] * z + p[k + 3],
    p[k + 4],
    p[k + 5],
    p[k + 6],
    p[k + 4] * x + p[k + 5] * y + p[k + 6] * z + p[k + 7],
    p[k + 8],
    p[k + 9],
    p[k + 10],
    p[k + 8] * x + p[k + 9] * y + p[k + 10] * z + p[k + 11],
    0,
    0,
    0,
    1
  );
  return uit.premultiply(st.M);
}
/** midden van de handpalm in de wereld */
export function palm(h, k, uit) {
  const st = h.mn;
  if (!st) return null;
  const f = st.a.hand[k][0],
    M = botM(h, k ? 16 : 9, BM, f[0] * 0.085, f[1] * 0.085, f[2] * 0.085);
  if (!M) return null;
  return uit.setFromMatrixPosition(M);
}
/** rondt het tekenen van mensen af en geeft ongebruikte plekken weer vrij */
export function eindMensen() {
  for (const n in AV) for (const l of AV[n].L) l.end();
  eindOpsmuk();
  palT.needsUpdate = true;
  if (frame % 20 === 0)
    for (const st of wie)
      if (st.laatst < frame - 12) {
        vrij.push(st.rij);
        st.rij = -1;
        wie.delete(st);
      }
}
