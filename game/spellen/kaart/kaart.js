// De grote kaart: altijd met M (of een tik op het kaartje) over het spel heen. Slepen en zoomen, lagen aan en uit, zoeken,
// een route ergens heen of er meteen heen. Speel je alleen, dan staat het spel zolang stil; met anderen erbij loopt het door.
import { actief, sticks } from '../../engine/kern/invoer/pad.js';
import { laatGaan } from '../../engine/kern/invoer/focus.js';
import { plekVan } from '../../engine/kern/invoer/padtabel.js';
import { haak } from '../../engine/kern/haken.js';
import { G, GEB, rand, clamp } from '../../engine/kern/core.js';
import { STAD, sleutel } from '../../engine/kern/stad.js';
import { input } from '../../engine/kern/input.js';
import { rol, uitlegToets } from '../../engine/kern/toetsen.js';
import { net, nearSegs, streetAt } from '../../engine/wereld/net.js';
import { vakStand } from '../../engine/wereld/vakken.js';
import { shops } from '../../engine/wereld/shops.js';
import { live, haalRegeling, patronen } from '../../engine/kern/live.js';
import { S } from '../../engine/kern/voortgang.js';
import { keuzes } from '../../engine/scherm/hud.js';
import { sfx } from '../../engine/geluid/audio.js';
import { pl } from '../../engine/speler/player.js';
import { PLACES, game, setWay } from '../game.js';
import { figuren, inUren } from '../praat/figuren.js';
import { zorgPlekken } from '../vrij/ontdek.js';
import { eigen, zetBestemming, wisBestemming, waar, afstand, KLEUR } from './route.js';
import { reis, reisReden } from './reizen.js';
import { straten, gebieden } from './zoeken.js';
import { zoekIn } from './treffers.js';
import { t as tekst2 } from '../taal/index.js';

const el = (n, t, c) => {
  const q = document.createElement(n);
  if (t !== undefined) q.textContent = t;
  if (c) q.className = c;
  if (n === 'button') q.type = 'button';
  return q;
};
{
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = new URL('./kaart.css', import.meta.url).href;
  document.head.append(l);
}

const LAGEN = () => [
  ['plekken', tekst2('kaart.lagen.plekken')],
  ['sterren', tekst2('kaart.lagen.sterren')],
  ['spel', tekst2('kaart.lagen.spel')],
  ['winkels', tekst2('kaart.lagen.winkels')],
  ['haltes', tekst2('kaart.lagen.haltes')],
  ['mensen', tekst2('kaart.lagen.mensen')],
];
let lagen = null;
const leesLagen = () => {
  if (lagen) return lagen;
  lagen = Object.fromEntries(LAGEN().map(([k]) => [k, true]));
  try {
    Object.assign(lagen, JSON.parse(localStorage.getItem(sleutel('kaart-lagen')) || '{}'));
  } catch {}
  return lagen;
};

let B = null; // wat ui.js aanlevert: { onder, overlay, scherp, straten, halten, grens }
let e = null,
  doek,
  zij,
  zoekveld,
  treffers,
  kaartje,
  extra,
  lagenvak,
  open = false,
  pauze = false;
let V = { x: 0, z: 0, k: 0.5 },
  onthouden = 0,
  keus = null,
  vies = false,
  klok = 0,
  oud = null,
  kruis = false;
export const kaartOpen = () => open;

// ---- wat er op de kaart te vinden is
const kortHalte = n => n.replace(/^[^,]+, /, '');
function halten() {
  if (live.haltes.length) {
    const P = new Map();
    for (const h of live.haltes)
      if (rand(h.x, h.z) > 0) {
        const k = `${h.n}|${Math.round(h.x / 80)}|${Math.round(h.z / 80)}`;
        if (!P.has(k))
          P.set(k, {
            n: kortHalte(h.n),
            s: h.lijnen.length
              ? tekst2('kaart.halteLijn', { lijnen: h.lijnen.slice(0, 5).join(', ') })
              : tekst2('kaart.halte'),
            x: h.x,
            z: h.z,
          });
      }
    return [...P.values()];
  }
  return B.halten().map(h => ({ n: h[0], s: tekst2('kaart.halte'), x: h[1], z: -h[2] }));
}
const winkel = q => ({
  n: q.name,
  s: `${q.soort || tekst2('kaart.winkel')}${q.y > 5 ? tekst2('kaart.verdieping') : q.y < 1 && q.stijl === 'onder' ? tekst2('kaart.kelder') : ''}`,
  x: q.x + q.nx * 2.2,
  z: q.z + q.nz * 2.2,
  px: q.x,
  pz: q.z,
});
const plek = p => {
  const f = S.found.includes(p[0]);
  return {
    n: f ? p[1] : tekst2('kaart.onontdekt'),
    s: f ? tekst2('kaart.plek') : tekst2('kaart.onontdektSub'),
    x: p[2],
    z: p[3],
    verhaal: f ? p[5] : '',
    geheim: !f,
  };
};
const mensen = () =>
  figuren
    .filter(f => f.def && inUren(f.def, G.hour))
    .map(f => ({ n: f.def.naam.replace(/^./, c => c.toUpperCase()), s: tekst2('kaart.praten'), x: f.h.x, z: f.h.z }));
let lijst = null,
  lijstT = 0;
function zoeklijst() {
  if (lijst && performance.now() - lijstT < 4000) return lijst;
  lijstT = performance.now();
  const L = [];
  for (const p of PLACES) if (S.found.includes(p[0])) L.push({ ...plek(p), r: 0 });
  for (const q of shops) if (!q.leeg) L.push({ ...winkel(q), r: 0 });
  for (const q of mensen()) L.push({ ...q, r: 0 });
  for (const h of halten()) L.push({ ...h, r: 1 });
  for (const s of straten()) L.push({ ...s, r: 2 });
  if (STAD.wijken?.length) for (const w of gebieden()) L.push({ ...w, r: 1 });
  lijst = L.filter(
    (o, i) => o.r || !L.some((q, j) => j < i && !q.r && q.n === o.n && Math.hypot(q.x - o.x, q.z - o.z) < 90)
  ); /* een zaak met twee puien staat er één keer in */
  return lijst;
}

// ---- tekenen
const vraag = () => {
  if (!vies && open) {
    vies = true;
    requestAnimationFrame(teken);
  }
};
const maat = () => {
  const r = doek.getBoundingClientRect(),
    d = Math.min(2, devicePixelRatio || 1),
    w = Math.round(r.width * d),
    h = Math.round(r.height * d);
  if (w && (doek.width !== w || doek.height !== h)) {
    doek.width = w;
    doek.height = h;
  }
  return { r, d, w: r.width, h: r.height };
};
const kMin = () => {
  const { w, h } = maat(),
    P = B.grens() || [
      [-2400, -2400],
      [2400, 2400],
    ],
    X = P.map(p => p[0]),
    Z = P.map(p => p[1]);
  return {
    k: Math.min(w / (Math.max(...X) - Math.min(...X) + 300), h / (Math.max(...Z) - Math.min(...Z) + 300)),
    x: (Math.max(...X) + Math.min(...X)) / 2,
    z: (Math.max(...Z) + Math.min(...Z)) / 2,
  };
};
const zet = (x, z, k = V.k) => {
  V = {
    x: clamp(x, GEB.x, GEB.x + GEB.w),
    z: clamp(z, GEB.z, GEB.z + GEB.h),
    k: clamp(k, Math.min(0.12, V.k0 || 0.12), 8),
    k0: V.k0,
  };
  vraag();
};
/** zoomen rond een punt van het scherm (in beeldpunten vanaf het midden) */
const zoomOm = (f, mx = 0, my = 0) => {
  const k = clamp(V.k * f, Math.min(0.12, V.k0 || 0.12), 8),
    x = mx / V.k + V.x,
    z = my / V.k + V.z;
  zet(x - mx / k, z - my / k, k);
};

function teken() {
  vies = false;
  if (!open) return;
  const { d, w, h } = maat();
  if (!w) return;
  const g = doek.getContext('2d'),
    k = V.k,
    L = leesLagen();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#dde2d6';
  g.fillRect(0, 0, doek.width, doek.height);
  g.setTransform(k * d, 0, 0, k * d, doek.width / 2 - V.x * k * d, doek.height / 2 - V.z * k * d);
  g.imageSmoothingQuality = 'high';
  B.onder(g);
  const rx = w / k / 2 + 40,
    rz = h / k / 2 + 40,
    in_ = (x, z) => Math.abs(x - V.x) < rx && Math.abs(z - V.z) < rz;
  // ingezoomd de wegen scherp eroverheen: het plaatje zelf is daar te grof
  if (k > 1.1) {
    const E = new Set();
    nearSegs(V.x, V.z, Math.min(900, Math.hypot(rx, rz)), s => E.add(s));
    g.lineCap = g.lineJoin = 'round';
    for (const [soort, breed, kleur] of [
      [k => k >= 7, 2.2, '#fbfaf5'],
      [k => k >= 5 && k < 7, 4.6, '#fff'],
      [k => k === 3 || k === 4, 6.5, '#fff'],
      [k => k === 2, 7, '#fff6cf'],
      [k => k <= 1, 9, '#ffe08a'],
    ]) {
      g.strokeStyle = kleur;
      g.lineWidth = breed;
      g.beginPath();
      for (const s of E) if (soort(s.k)) s.p.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[2]));
      g.stroke();
    }
  }
  const tekst = (t, x, z, px, kleur, dik = 600, rand_ = 'rgba(255,255,255,.92)') => {
    g.font = `${dik} ${px / k}px Overpass,Arial`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.strokeStyle = rand_;
    g.lineWidth = 3.4 / k;
    g.strokeText(t, x, z);
    g.fillStyle = kleur;
    g.fillText(t, x, z);
  };
  const stip = (x, z, r, kleur) => {
    g.beginPath();
    g.arc(x, z, r / k, 0, 7);
    g.fillStyle = kleur;
    g.fill();
    g.lineWidth = 1.6 / k;
    g.strokeStyle = '#fff';
    g.stroke();
  };
  if (L.haltes) lijnen(g, k);
  // namen die elkaar zouden raken blijven weg
  const bezet = [],
    past = (x, z, b, hoog) => {
      if (bezet.some(o => Math.abs(o[0] - x) < o[2] + b && Math.abs(o[1] - z) < o[3] + hoog)) return false;
      bezet.push([x, z, b, hoog]);
      return true;
    };
  if (L.winkels && k > 0.9)
    for (const q of shops) {
      if (q.leeg || !in_(q.x, q.z)) continue;
      stip(q.x, q.z, k > 1.9 ? 3.4 : 2.6, '#a3261b');
    }
  B.overlay(g, k, 0, L);
  if (L.haltes)
    for (const hh of halten()) {
      if (!in_(hh.x, hh.z)) continue;
      if (k > 0.3) {
        g.fillStyle = '#fff';
        g.strokeStyle = '#0b3f9e';
        g.lineWidth = 2 / k;
        const s = (k > 1 ? 11 : 7) / k;
        g.fillRect(hh.x - s / 2, hh.z - s / 2, s, s);
        g.strokeRect(hh.x - s / 2, hh.z - s / 2, s, s);
      }
      if (k > 0.8) {
        g.font = `700 ${12 / k}px Overpass,Arial`;
        const z = hh.z + 14 / k;
        if (past(hh.x, z, g.measureText(hh.n).width / 2 + 2 / k, 7 / k)) tekst(hh.n, hh.x, z, 12, '#0b3f9e', 700);
      }
    }
  if (L.mensen)
    for (const q of mensen()) {
      if (!in_(q.x, q.z)) continue;
      stip(q.x, q.z, 7, '#12806a');
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(q.x, q.z - 1.8 / k, 2 / k, 0, 7);
      g.arc(q.x, q.z + 4.4 / k, 3.4 / k, Math.PI, 0);
      g.fill();
      if (k > 1.2) {
        g.font = `600 ${12 / k}px Overpass,Arial`;
        const z = q.z + 16 / k;
        if (past(q.x, z, g.measureText(q.n).width / 2, 7 / k)) tekst(q.n, q.x, z, 12, '#0a5c4c');
      }
    }
  if (L.plekken)
    for (const p of PLACES)
      if (S.found.includes(p[0]) && k > 0.25 && in_(p[2], p[3])) {
        g.font = `700 ${13 / k}px Overpass,Arial`;
        const z = p[3] + 18 / k;
        if (past(p[2], z, g.measureText(p[1]).width / 2, 8 / k)) tekst(p[1], p[2], z, 13, '#0b3f9e', 700);
      }
  if (L.winkels && k > 1.9)
    for (const q of shops) {
      if (q.leeg || !in_(q.x, q.z)) continue;
      const x = q.x - ((q.nx * 11) / k) * (q.y > 5 ? 2.4 : 1),
        z = q.z - ((q.nz * 11) / k) * (q.y > 5 ? 2.4 : 1);
      g.font = `600 ${11.5 / k}px Overpass,Arial`;
      if (past(x, z, g.measureText(q.name).width / 2 + 2 / k, 6.5 / k)) tekst(q.name, x, z, 11.5, '#5b1d16');
    }
  if (k > 0.45) straatnamen(g, k, rx, rz, bezet, tekst);
  // waar je op klikte
  if (keus) {
    g.save();
    g.translate(keus.x, keus.z);
    g.scale(1 / k, 1 / k);
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-3, -10, -12, -14, -12, -24);
    g.arc(0, -24, 12, Math.PI, 0);
    g.bezierCurveTo(12, -14, 3, -10, 0, 0);
    g.fillStyle = '#0d1216';
    g.fill();
    g.lineWidth = 2.5;
    g.strokeStyle = '#fff';
    g.stroke();
    g.beginPath();
    g.arc(0, -24, 4.5, 0, 7);
    g.fillStyle = '#fff';
    g.fill();
    g.restore();
  }
  // jezelf, met waar je heen kijkt
  const [px, pz] = waar(),
    kijk = G.viewYaw ?? pl.yaw,
    richting =
      pl.mode === 'walk'
        ? Math.atan2(-Math.cos(kijk), -Math.sin(kijk))
        : pl.mode === 'drone'
          ? Math.atan2(-Math.cos(pl.yaw), -Math.sin(pl.yaw))
          : -pl.h;
  g.save();
  g.translate(px, pz);
  g.scale(1 / k, 1 / k);
  g.rotate(richting);
  g.beginPath();
  g.moveTo(0, 0);
  g.arc(0, 0, 46, -0.5, 0.5);
  g.closePath();
  g.fillStyle = 'rgba(11,63,158,.20)';
  g.fill();
  g.beginPath();
  g.arc(0, 0, 15, 0, 7);
  g.fillStyle = '#fff';
  g.fill();
  g.beginPath();
  g.moveTo(12, 0);
  g.lineTo(-8, 8.5);
  g.lineTo(-4, 0);
  g.lineTo(-8, -8.5);
  g.closePath();
  g.fillStyle = '#0b3f9e';
  g.fill();
  g.restore();
  if (kruis) {
    g.setTransform(d, 0, 0, d, doek.width / 2, doek.height / 2);
    g.strokeStyle = '#0d1216';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-14, 0);
    g.lineTo(-4, 0);
    g.moveTo(4, 0);
    g.lineTo(14, 0);
    g.moveTo(0, -14);
    g.lineTo(0, -4);
    g.moveTo(0, 4);
    g.lineTo(0, 14);
    g.stroke();
  }
  // schaalstok
  g.setTransform(d, 0, 0, d, 0, 0);
  let m = 10;
  for (const q of [25, 50, 100, 200, 500, 1000, 2000]) if (q * k < 130) m = q;
  const y = h - 16;
  g.fillStyle = 'rgba(255,255,255,.85)';
  g.fillRect(8, y - 20, m * k + 20, 28);
  g.fillStyle = '#0d1216';
  g.fillRect(18, y, m * k, 3);
  g.fillRect(18, y - 5, 2, 8);
  g.fillRect(16 + m * k, y - 5, 2, 8);
  g.font = '600 12px Overpass,Arial';
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillText(m < 1000 ? `${m} m` : `${m / 1000} km`, 22, y - 6);
}
/** buslijnen en tramlijnen uit de dienstregeling, per lijnnummer de langste rit */
let LIJN = null;
function lijnen(g, k) {
  if (!LIJN && patronen()?.length) {
    const best = new Map();
    for (const p of patronen()) {
      const n = p.L[1] + '|' + p.L[2];
      if (!best.has(n) || best.get(n).x.length < p.x.length) best.set(n, p);
    }
    LIJN = [...best.values()];
  }
  if (!LIJN) return;
  g.save();
  g.lineJoin = g.lineCap = 'round';
  g.globalAlpha = 0.55;
  for (const p of LIJN) {
    g.strokeStyle = '#' + (p.L[4] || '0b3f9e');
    g.lineWidth = (p.L[2] === 'tram' ? 4.5 : 3) / k;
    g.beginPath();
    for (let i = 0; i < p.x.length; i++) g[i ? 'lineTo' : 'moveTo'](p.x[i], p.z[i]);
    g.stroke();
  }
  g.restore();
}
/** Straatnamen langs de weg. Elke naam is een rij stippen over de lengte van de tekst: raakt er een een andere naam, dan schuift hij langs de straat of blijft hij weg */
function straatnamen(g, k, rx, rz, bezet, tekst) {
  const gezien = [],
    vol = new Map(),
    m = 13 / k,
    vak = (x, z) => Math.floor(x / m) + '_' + Math.floor(z / m),
    vrij = (x, z) => {
      if (bezet.some(o => Math.abs(o[0] - x) < o[2] && Math.abs(o[1] - z) < o[3] + 6 / k)) return false;
      for (const i of [-m, 0, m])
        for (const j of [-m, 0, m])
          if (vol.get(vak(x + i, z + j))?.some(o => Math.hypot(o[0] - x, o[1] - z) < m)) return false;
      return true;
    };
  for (const s of B.straten()) {
    const n = net.names[s.n];
    if (s.L < (40 / k) * 0.8) break;
    for (const deel of [0.5, 0.3, 0.7]) {
      const i = Math.max(1, Math.min(s.p.length - 1, Math.floor(s.p.length * deel))),
        a = s.p[i - 1],
        b = s.p[i],
        x = (a[0] + b[0]) / 2,
        z = (a[2] + b[2]) / 2;
      if (Math.abs(x - V.x) > rx || Math.abs(z - V.z) > rz) continue;
      if (gezien.some(o => o[2] === n && Math.hypot(o[0] - x, o[1] - z) < 156 / k)) break;
      let r = Math.atan2(b[2] - a[2], b[0] - a[0]);
      if (r > Math.PI / 2) r -= Math.PI;
      if (r < -Math.PI / 2) r += Math.PI;
      const half = (n.length * 3.1) / k,
        st = Math.max(1, Math.ceil(half / m)),
        P = [];
      for (let q = -st; q <= st; q++) P.push([x + (Math.cos(r) * half * q) / st, z + (Math.sin(r) * half * q) / st]);
      if (!P.every(p => vrij(p[0], p[1]))) continue;
      for (const p of P) (vol.get(vak(p[0], p[1])) || vol.set(vak(p[0], p[1]), []).get(vak(p[0], p[1]))).push(p);
      gezien.push([x, z, n]);
      g.save();
      g.translate(x, z);
      g.rotate(r);
      tekst(n, 0, 0, 11.5, '#33404f');
      g.restore();
      break;
    }
  }
}

// ---- kiezen
/** wat ligt er onder (x, z) op het scherm */
function wijsAan(x, z) {
  const L = leesLagen(),
    r = 16 / V.k;
  let best = null,
    bd = r;
  const kijk = (o, px = o.x, pz = o.z, voor = 0) => {
    const d = Math.hypot(px - x, pz - z) - voor;
    if (d < bd) {
      bd = d;
      best = o;
    }
  };
  if (L.plekken) for (const p of PLACES) kijk(plek(p), p[2], p[3], 4 / V.k);
  if (L.haltes) for (const h of halten()) kijk(h);
  if (L.mensen) for (const q of mensen()) kijk(q);
  if (L.winkels && V.k > 0.9) for (const q of shops) if (!q.leeg) kijk(winkel(q), q.x, q.z);
  for (const m of G.modeMarkers?.() || [])
    if (L[m.tx === '★' ? 'sterren' : 'spel'])
      kijk({
        n:
          m.tx === '★'
            ? tekst2('kaart.ster')
            : m.tx === '!'
              ? tekst2('kaart.opdracht')
              : m.tx === 'H'
                ? tekst2('kaart.halte')
                : tekst2('kaart.punt'),
        s: '',
        x: m.x,
        z: m.z,
      });
  if (best) return best;
  if (rand(x, z) <= 0) return null;
  const s = streetAt(x, z);
  return { n: s || tekst2('kaart.opKaart'), s: s ? tekst2('kaart.aangewezen') : '', x, z };
}
function kies(o, ga) {
  keus = o;
  kaartjeZet();
  if (o && ga) {
    const smal = maat().w;
    zet(o.x, o.z, Math.max(V.k, smal < 500 ? 1 : 1.4));
  }
  vraag();
}
function knop(t, f, c) {
  const b = el('button', t, c);
  b.onclick = () => {
    sfx.menu?.();
    f();
  };
  return b;
}
function doeRoute(o = keus) {
  if (!o) return;
  setWay && !game.job && setWay(null);
  zetBestemming(o.x, o.z, o.geheim ? tekst2('kaart.nieuw') : o.n);
  sluit();
}
function doeReis(o = keus) {
  if (!o || reisReden() || o.geheim) return;
  const naam = o.n === tekst2('kaart.opKaart') ? '' : o.n;
  sluit();
  reis(o.x, o.z, naam);
}
function kaartjeZet() {
  const o = keus;
  kaartje.hidden = !o && !eigen.doel;
  extra.hidden = !!o || !!zoekveld.value;
  kaartje.replaceChildren();
  if (!o) {
    if (eigen.doel)
      kaartje.append(
        el('h3', eigen.doel.naam),
        el('p', tekst2('kaart.routeAan', { ver: afstand(eigen.rest || 0) })),
        knop(tekst2('kaart.routeWis'), () => {
          wisBestemming();
          kaartjeZet();
          vraag();
        })
      );
    return;
  }
  const [px, pz] = waar(),
    reden = o.geheim ? tekst2('kaart.zelfOntdekken') : reisReden(),
    is = eigen.doel && Math.hypot(eigen.doel.x - o.x, eigen.doel.z - o.z) < 2;
  const rij = el('div', undefined, 'ks-doe');
  rij.append(
    is
      ? knop(tekst2('kaart.routeWis'), () => {
          wisBestemming();
          kaartjeZet();
          vraag();
        })
      : knop(tekst2('kaart.routeHier'), () => doeRoute(), 'ks-eerst')
  );
  if (!reden) rij.append(knop(tekst2('kaart.gaHier'), () => doeReis()));
  const x = knop('×', () => kies(null), 'ks-weg');
  x.setAttribute('aria-label', tekst2('kaart.sluitKeuze'));
  kaartje.append(
    x,
    el('h3', o.n),
    el(
      'p',
      [o.s, tekst2('kaart.vanHier', { ver: afstand(Math.hypot(o.x - px, o.z - pz)) })].filter(Boolean).join('. ')
    ),
    rij
  );
  if (o.verhaal) kaartje.append(el('p', o.verhaal));
  if (reden) kaartje.append(el('p', reden, 'ks-reden'));
  if (game.job) kaartje.append(el('p', tekst2('kaart.doelBlijft'), 'ks-reden'));
}
function zoek() {
  const q = zoekveld.value.trim();
  treffers.replaceChildren();
  extra.hidden = !!q || !!keus;
  lagenvak.hidden = !!q;
  if (!q) return;
  const [px, pz] = waar(),
    L = zoekIn(zoeklijst(), q, [px, pz]);
  treffers.append(
    ...L.map(o => {
      const li = el('li'),
        b = el('button');
      b.append(el('b', o.n), el('small', `${o.s}, ${afstand(Math.hypot(o.x - px, o.z - pz))}`));
      b.onclick = () => {
        zoekveld.value = '';
        zoek();
        zoekveld.blur();
        kies(o, true);
        sfx.menu?.();
      };
      li.append(b);
      return li;
    })
  );
  if (!L.length) treffers.append(el('li', tekst2('kaart.niets')));
}
/** onder de keuze: snel naar een wijk, en de plekken die je al kent */
function extraZet() {
  extra.replaceChildren();
  const rij = (kop, L) => {
    if (!L.length) return;
    const d = el('div', undefined, 'ks-chips');
    d.append(...L.map(o => knop(o.n, () => kies(o, true))));
    extra.append(el('h4', kop), d);
  };
  rij(tekst2('kaart.wijken'), STAD.wijken?.length ? gebieden().slice(0, 20) : []);
  rij(
    tekst2('kaart.ontdekt', { n: PLACES.filter(p => S.found.includes(p[0])).length, tot: PLACES.length }),
    PLACES.filter(p => S.found.includes(p[0])).map(plek)
  );
}

// ---- het scherm
function maak() {
  e = el('section');
  e.id = 'kaartscherm';
  e.hidden = true;
  e.setAttribute('role', 'dialog');
  e.setAttribute('aria-label', tekst2('kaart.kaart'));
  const vak = el('div', undefined, 'ks-vak');
  doek = el('canvas');
  vak.append(doek);
  const knoppen = el('div', undefined, 'ks-zoom'),
    kz = (t, label, f) => {
      const b = knop(t, f);
      b.setAttribute('aria-label', label);
      b.title = label;
      return b;
    };
  knoppen.append(
    kz('+', tekst2('kaart.in'), () => zoomOm(1.5)),
    kz('−', tekst2('kaart.uit'), () => zoomOm(1 / 1.5)),
    kz(tekst2('kaart.ik'), tekst2('kaart.ikNaar'), () => zet(...waar(), Math.max(V.k, 1))),
    kz(tekst2('kaart.stad'), tekst2('kaart.stadHeel'), () => {
      const q = kMin();
      zet(q.x, q.z, q.k);
    })
  );
  vak.append(knoppen);
  zij = el('aside');
  const kop = el('header'),
    dicht = knop(tekst2('kaart.sluiten'), () => sluit(), 'ks-dicht');
  kop.append(el('h2', tekst2('kaart.kaart')), dicht);
  zoekveld = el('input');
  zoekveld.type = 'search';
  zoekveld.placeholder = tekst2('kaart.zoekPlek');
  zoekveld.autocomplete = 'off';
  zoekveld.spellcheck = false;
  zoekveld.setAttribute('aria-label', tekst2('kaart.zoeken'));
  zoekveld.oninput = zoek;
  treffers = el('ul', undefined, 'ks-treffers');
  kaartje = el('div', undefined, 'ks-keus');
  extra = el('div', undefined, 'ks-extra');
  lagenvak = el('div', undefined, 'ks-lagen');
  zij.append(kop, zoekveld, treffers, kaartje, lagenvak, extra);
  const uitleg = el('p', undefined, 'ks-pad');
  uitleg.dataset.uitleg = tekst2('kaart.pad');
  vak.append(uitleg);
  e.append(vak, zij);
  document.body.append(e);
  // slepen, knijpen en tikken
  const vingers = new Map();
  let bewogen = 0,
    meer = false;
  const plaats = ev => {
    const r = doek.getBoundingClientRect();
    return [ev.clientX - r.left - r.width / 2, ev.clientY - r.top - r.height / 2];
  };
  doek.onpointerdown = ev => {
    if (!vingers.size) {
      bewogen = 0;
      meer = false;
    } else meer = true;
    vingers.set(ev.pointerId, [ev.clientX, ev.clientY]);
    try {
      doek.setPointerCapture(ev.pointerId);
    } catch {}
    zoekveld.blur();
    kruis = false;
  };
  doek.onpointermove = ev => {
    const o = vingers.get(ev.pointerId);
    if (!o) return;
    const voor = [...vingers.values()].map(q => [...q]);
    vingers.set(ev.pointerId, [ev.clientX, ev.clientY]);
    const na = [...vingers.values()];
    bewogen += Math.abs(ev.clientX - o[0]) + Math.abs(ev.clientY - o[1]);
    if (na.length === 1) return zet(V.x - (ev.clientX - o[0]) / V.k, V.z - (ev.clientY - o[1]) / V.k);
    const mid = L => [(L[0][0] + L[1][0]) / 2, (L[0][1] + L[1][1]) / 2],
      span = L => Math.hypot(L[0][0] - L[1][0], L[0][1] - L[1][1]) || 1,
      m0 = mid(voor),
      m1 = mid(na);
    zet(V.x - (m1[0] - m0[0]) / V.k, V.z - (m1[1] - m0[1]) / V.k);
    const r = doek.getBoundingClientRect();
    zoomOm(span(na) / span(voor), m1[0] - r.left - r.width / 2, m1[1] - r.top - r.height / 2);
  };
  doek.onpointerup = ev => {
    if (!vingers.delete(ev.pointerId)) return;
    if (!vingers.size && !meer && bewogen < 10) {
      const [a, b] = plaats(ev),
        o = wijsAan(a / V.k + V.x, b / V.k + V.z);
      if (o) {
        kies(o);
        sfx.menu?.();
      }
    }
  };
  doek.onpointercancel = ev => vingers.delete(ev.pointerId);
  doek.addEventListener(
    'wheel',
    ev => {
      ev.preventDefault();
      zoomOm(Math.exp(-clamp(ev.deltaY, -200, 200) * (ev.ctrlKey ? 0.01 : 0.0022)), ...plaats(ev));
    },
    { passive: false }
  );
  doek.ondblclick = ev => zoomOm(2, ...plaats(ev));
  addEventListener('resize', vraag);
}
function lagenZet() {
  const L = leesLagen(),
    heeft = {
      plekken: PLACES.length,
      sterren: (G.modeMarkers?.() || []).some(m => m.tx === '★'),
      spel: true,
      winkels: shops.length,
      haltes: live.haltes.length || B.halten().length,
      mensen: figuren.length,
    };
  const v = vakStand();
  lagenvak.replaceChildren(
    ...(v.gemaakt < v.alle ? [el('p', tekst2('kaart.maken', { gemaakt: v.gemaakt, alle: v.alle }))] : []), // prettier-ignore
    el('h4', tekst2('kaart.laagKop')),
    ...LAGEN()
      .filter(([k]) => heeft[k])
      .map(([k, t]) => {
        const b = knop(t, () => {
          L[k] = !L[k];
          b.setAttribute('aria-pressed', L[k]);
          try {
            localStorage.setItem(sleutel('kaart-lagen'), JSON.stringify(L));
          } catch {}
          vraag();
        });
        b.setAttribute('aria-pressed', !!L[k]);
        return b;
      })
  );
}

// ---- toetsen en controller, zolang de kaart open is
function toets(ev) {
  if (!open) return;
  const c = rol(ev.code),
    typt = ev.target === zoekveld;
  if (c === 'Escape') {
    ev.preventDefault();
    ev.stopImmediatePropagation();
    if (typt && zoekveld.value) {
      zoekveld.value = '';
      zoek();
    } else if (typt) zoekveld.blur();
    else sluit();
    return;
  }
  if (typt) {
    if (c === 'Enter') treffers.querySelector('button')?.click();
    ev.stopImmediatePropagation();
    return;
  }
  if (ev.metaKey || ev.ctrlKey) return;
  ev.stopImmediatePropagation(); // het spel krijgt niets te horen
  if (c === 'Tab' || c === 'Space') return;
  const stap = 90 / V.k;
  if (c === 'KeyM' || (c === 'KeyB' && samen())) {
    if (!ev.repeat) sluit();
  } else if (c === 'ArrowLeft' || c === 'KeyA') zet(V.x - stap, V.z);
  else if (c === 'ArrowRight' || c === 'KeyD') zet(V.x + stap, V.z);
  else if (c === 'ArrowUp' || c === 'KeyW') zet(V.x, V.z - stap);
  else if (c === 'ArrowDown' || c === 'KeyS') zet(V.x, V.z + stap);
  else if (ev.key === '+' || ev.key === '=') zoomOm(1.35);
  else if (ev.key === '-') zoomOm(1 / 1.35);
  else if (c === 'Enter' && keus && !ev.target.closest?.('button')) doeRoute();
  else if (ev.key === '/') {
    ev.preventDefault();
    zoekveld.focus();
  }
}
addEventListener('keydown', toets, true);
let padT = 0;
/** linkerstick schuift, trekkers of rechterstick zoomen; de knoppen komen via padKnop, het kruisje gaat langs de knoppen ernaast */
function pad(t) {
  if (!open) return;
  requestAnimationFrame(pad);
  const dt = Math.min(0.05, (t - padT) / 1000 || 0);
  padT = t;
  const p = actief();
  if (!p || document.querySelector('.fk-laag')) return;
  const { l, r } = sticks(p),
    zm = p.los ? (p.k.R || 0) - (p.k.ZL || p.k.ZR || 0) : (p.k.ZR || 0) - (p.k.ZL || 0) - r.y;
  if (l.x || l.y) {
    kruis = true;
    laatGaan();
    zet(V.x + (l.x * 420 * dt) / V.k, V.z + (l.y * 420 * dt) / V.k);
  }
  if (Math.abs(zm) > 0.1) {
    kruis = true;
    zoomOm(Math.exp(clamp(zm, -1, 1) * 1.8 * dt));
  }
}
/** een knop van de controller; true als de kaart hem gebruikt. Staat er iets aangewezen, dan is bevestigen van die knop */
function padKnop(k, p, gekozen) {
  if (k === plekVan('ja', p.soort)) {
    if (gekozen) return false;
    kruis = true;
    const o = wijsAan(V.x, V.z);
    if (o) kies(o);
    vraag();
  } else if (k === plekVan('nee', p.soort)) sluit();
  else if (k === 'links') doeRoute();
  else if (k === 'boven') doeReis();
  else if (k === 'min' || k === 'plus') sluit();
  else return false;
  return true;
}

/** mag de kaart nu open? */
const kan = () =>
  !!G.speelt?.() &&
  !G.startOpen &&
  !document.body.classList.contains('start') &&
  !document.querySelector('dialog[open]');
export function openKaart() {
  if (open || !kan()) return;
  if (!e) maak();
  G.menuDicht?.();
  keuzes(false);
  // met anderen erbij loopt het spel door
  const mp = G.mpApi?.getInfo?.();
  pauze = !(mp?.connected && mp.count > 1);
  oud = { input: input.enabled };
  const slik = k => {
    if (k === 'KeyM' || k === 'Escape' || (k === 'KeyB' && samen())) sluit();
    return true;
  };
  oud.toetsenLos = haak('toets', slik, true);
  open = true;
  G.kaartPauze = pauze;
  input.enabled = false;
  input.keep = true;
  document.exitPointerLock?.();
  e.hidden = false;
  document.body.classList.add('kaart-open');
  zoekveld.value = '';
  treffers.replaceChildren();
  keus = null;
  kruis = false;
  lagenvak.hidden = false;
  lijst = null;
  const q = kMin(),
    { w, h } = maat();
  V.k0 = q.k;
  const [px, pz] = waar();
  zet(px, pz, onthouden || Math.max(q.k, Math.min(w, h) / 800));
  lagenZet();
  extraZet();
  kaartjeZet();
  B.scherp(pl.x, pl.z);
  vraag();
  teken();
  // plekken en haltes die nog niet geladen zijn komen er even later bij
  zorgPlekken().then(() => {
    if (open) {
      lagenZet();
      extraZet();
      kaartjeZet();
      vraag();
    }
  });
  if (STAD.ov || STAD.lagen?.includes?.('ov'))
    haalRegeling()
      .then(() => {
        if (open) {
          lagenZet();
          lijst = null;
          vraag();
        }
      })
      .catch(() => {});
  let n = 0;
  klok = setInterval(() => {
    if (!pauze || n++ < 6) vraag();
  }, 500);
  padT = performance.now();
  requestAnimationFrame(pad);
}
export function sluit() {
  if (!open) return;
  open = false;
  clearInterval(klok);
  onthouden = V.k;
  G.kaartPauze = false;
  input.enabled = oud.input;
  oud.toetsenLos();
  input.keep = false;
  zoekveld.blur();
  e.hidden = true;
  document.body.classList.remove('kaart-open');
}
/** toets M en de knop Kaart */
export function wisselKaart() {
  if (open) return sluit();
  if (samen() && !document.body.classList.contains('touch')) return; // met meer op één toetsenbord is M de driftknop van speler twee; daar opent B de kaart
  openKaart();
}
/** met meer spelers op één scherm */
const samen = () => G.gameMode === 'split' && (G.splitCount || 1) > 1;
addEventListener('keydown', ev => {
  if (ev.code !== 'KeyB' || ev.repeat || open || !samen() || ev.target.closest?.('input,select')) return;
  setTimeout(openKaart); /* na deze aanslag, anders sluit dezelfde B hem weer */
});

export function initKaart(bron) {
  B = bron;
  G.kaart = { open: openKaart, sluit, wissel: wisselKaart, isOpen: kaartOpen, padKnop };
  // een tik op het kaartje in beeld opent de grote
  const k = document.getElementById('kaartje');
  if (k) {
    k.title = tekst2('kaart.groot', { toets: uitlegToets('M') });
    k.setAttribute('role', 'button');
    k.setAttribute('aria-label', tekst2('kaart.grootOpen'));
    k.addEventListener('pointerdown', ev => ev.stopPropagation());
    k.addEventListener('click', ev => {
      ev.stopPropagation();
      openKaart();
    });
  }
}
