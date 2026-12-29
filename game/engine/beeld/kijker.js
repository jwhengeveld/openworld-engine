// Verrekijker (bewerkt naar rolandsmeenk/ede-in-3d, MIT): te voet in 3D-beeld inzoomen (4x–12x),
// kompasrichting, gemeten afstand en automatische herkenning van bekende plekken uit STAD.plekken.
import { STAD } from '../kern/stad.js';
import { getal } from '../kern/taal/taal.js';
import { G, clamp, rayWalls, ground } from '../kern/core.js';

const kijker = { aan: false, zoom: 6 };
const RICHT = ['N', 'NO', 'O', 'ZO', 'Z', 'ZW', 'W', 'NW'];

let el = null,
  elZ = null,
  elK = null,
  elA = null,
  elP = null,
  lastT = 0;

function pakDom() {
  if (el) return el;
  el = document.getElementById('kijker');
  if (!el) return null;
  elZ = document.getElementById('kj-zoom');
  elK = document.getElementById('kj-kompas');
  elA = document.getElementById('kj-afst');
  elP = document.getElementById('kj-plek');
  return el;
}

/** geeft aan of de verrekijker nu aan staat */
export const isKijker = () => kijker.aan;

G.kijkerAan = () => kijker.aan;
G.kijkerZoom = () => kijker.zoom;

function sluitKijker() {
  if (!kijker.aan) return;
  kijker.aan = false;
  document.body.classList.remove('kijker');
  const d = pakDom();
  if (d) d.hidden = true;
}

/** zet de verrekijker aan of uit, aanzetten kan alleen te voet in 3D-beeld */
export function toggleKijker(pl) {
  if (kijker.aan) {
    sluitKijker();
    return false;
  }
  if (!pl || pl.mode !== 'walk') return false;
  if (G.kijkNu && G.kijkNu !== '3d') return false;
  kijker.aan = true;
  kijker.zoom = clamp(kijker.zoom || 6, 4, 12);
  document.body.classList.add('kijker');
  const d = pakDom();
  if (d) d.hidden = false;
  return true;
}

/** vermenigvuldigt de zoom van de verrekijker met factor, begrensd van 4x tot 12x */
export function zoomKijker(factor) {
  if (!kijker.aan) return false;
  kijker.zoom = clamp(kijker.zoom * factor, 4, 12);
  return true;
}

function kompasVan(fx, fz) {
  // Noord = -Z, Oost = +X
  const gr = ((((Math.atan2(fx, -fz) * 180) / Math.PI) % 360) + 360) % 360;
  return { gr: Math.round(gr), naam: RICHT[Math.round(gr / 45) % 8] };
}

function zoekPlek(ox, oz, fx, fz) {
  const L = STAD.plekken;
  if (!L || !L.length) return '';
  let best = null,
    bd = 1200;
  for (const p of L) {
    const dx = p[2] - ox,
      dz = p[3] - oz,
      d = Math.hypot(dx, dz);
    if (d < 15 || d > bd) continue;
    const dot = (dx * fx + dz * fz) / d;
    // Kijkkegel ~10 graden (cos(10°) ≈ 0.985)
    if (dot > 0.982) {
      bd = d;
      best = p[1];
    }
  }
  return best || '';
}

/** werkt elk beeld de afstand en plek in de verrekijker bij, of sluit hem */
export function updateKijker(dt, pl) {
  if (!kijker.aan) return;
  if (!pl || pl.mode !== 'walk' || (G.kijkNu && G.kijkNu !== '3d')) {
    sluitKijker();
    return;
  }
  lastT -= dt;
  if (lastT > 0) return;
  lastT = 0.08;

  const d = pakDom();
  if (!d) return;
  const fx = -Math.sin(pl.yaw) * Math.cos(pl.pitch);
  const fy = Math.sin(pl.pitch);
  const fz = -Math.cos(pl.yaw) * Math.cos(pl.pitch);
  const ox = pl.x,
    oy = pl.y + 1.64,
    oz = pl.z;
  const L = 600;
  const f = rayWalls(ox, oy, oz, ox + fx * L, oy + fy * L, oz + fz * L);
  let afst = f < 1 ? Math.round(f * L) : null;
  if (afst === null && fy < -0.02) {
    // Grond-snijpunt benaderen
    const gy = ground(ox, oz, oy).h;
    const t = (gy - oy) / fy;
    if (t > 1 && t < L) afst = Math.round(t);
  }
  const km = kompasVan(fx, fz);
  const plek = zoekPlek(ox, oz, fx, fz);

  if (elZ) elZ.textContent = `${getal(kijker.zoom, 1)}×`;
  if (elK) elK.textContent = `${km.naam} ${km.gr}°`;
  if (elA) elA.textContent = afst != null ? `${afst} m` : '> 600 m';
  if (elP) {
    elP.textContent = plek;
    elP.hidden = !plek;
  }
}
