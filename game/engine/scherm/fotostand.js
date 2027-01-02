// De fotostand (toets O): de wereld staat stil en je loopt met een losse camera om alles heen. Kies lens, uur, weer, seizoen,
// onscherpte en uitsnede, en bewaar het beeld groot. Bij het sluiten is alles weer zoals het was.
// Naar een idee uit Meanwhile in Tampere 2027 (MIT, © 2026 The Meanwhile in Tampere contributors).
import * as T from 'three';
import { G, clamp, ground, rayWalls } from '../kern/core.js';
import { STAD } from '../kern/stad.js';
import { input, ingedrukt } from '../kern/input.js';
import { t as tekst } from '../taal/index.js';
import { GR } from '../beeld/render.js';
import { W as weer, WEATHERS, SEASONS, season, setSeason, setWeather } from '../beeld/sky.js';
import { view } from '../beeld/view.js';
import { inside } from '../wereld/shops.js';
import { pl } from '../speler/player.js';
import { demp, sfx } from '../geluid/audio.js';

const LENS = [12, 200] /* mm, als op een kleinbeeldcamera */,
  ONSCHERP = [0, 1, 2.4, 5],
  SNEDE = { heel: 0, '3:2': 1.5, '16:9': 16 / 9, '1:1': 1, '4:5': 0.8, '9:16': 9 / 16 },
  /** zo ver mag je van de speler af, in meters */ VER = 140,
  VER_BINNEN = 7,
  GROOT = 3840;
const hoekVan = mm => (Math.atan(12 / mm) * 360) / Math.PI,
  mmVan = fov => 12 / Math.tan((fov * Math.PI) / 360);

/** aan: de wereld staat stil; jij: sta je zelf op de foto; bezig: er wordt een foto getekend */
export const foto = { aan: false, jij: true, bezig: false };
const p = new T.Vector3(),
  p0 = new T.Vector3(),
  V = new T.Vector3(),
  E = new T.Euler(0, 0, 0, 'YXZ'),
  kies = { onscherp: 0, snede: 'heel', lijnen: false, x: 0.5, y: 0.5 };
let H = null,
  el = null,
  was = null,
  yaw = 0,
  pitch = 0,
  rol = 0,
  mm = 24;

/** H: wat het spel meegeeft: cam, maat(schaal) om het beeld groter te tekenen en teken() voor één beeld */
export function buildFotostand(h) {
  H = h;
}

const maak = (soort, eig = {}, ...in_) => {
  const e = Object.assign(document.createElement(soort), eig);
  e.append(...in_);
  return e;
};
const regel = (naam, ding, waarde = '') => maak('label', {}, maak('span', {}, naam), maak('output', {}, waarde), ding);
function schuif(naam, van, tot, stap, lees, zet, toon) {
  const s = maak('input', { type: 'range', min: van, max: tot, step: stap }),
    r = regel(naam, s);
  r.ververs = () => {
    s.value = lees();
    r.children[1].textContent = toon(lees());
  };
  s.oninput = () => {
    zet(+s.value);
    r.ververs();
  };
  return r;
}
function lijst(naam, opties, lees, zet) {
  const s = maak('select', {}, ...opties.map(([v, t]) => maak('option', { value: v }, t))),
    r = regel(naam, s);
  r.className = 'kort';
  r.ververs = () => (s.value = lees());
  s.onchange = () => zet(s.value);
  return r;
}
const klok = u => `${Math.floor(u)}.${String(Math.round((u % 1) * 60)).padStart(2, '0')}`;

function bouw() {
  const naam = (groep, L) => L.map(n => [n, tekst(`foto.${groep}.${n}`)]);
  const regels = [
    /* de schuif loopt in gelijke stappen van wijd naar ver, dus in de logaritme */
    schuif(
      tekst('foto.lens'),
      Math.log(LENS[0]),
      Math.log(LENS[1]),
      0.01,
      () => Math.log(mm),
      v => (mm = Math.exp(v)),
      () => `${Math.round(mm)} mm`
    ),
    schuif(
      tekst('foto.scheef'),
      -45,
      45,
      1,
      () => Math.round((rol * 180) / Math.PI),
      v => (rol = (v * Math.PI) / 180),
      v => `${v}°`
    ),
    schuif(
      tekst('foto.uur'),
      0,
      23.75,
      0.25,
      () => G.hour,
      v => (G.hour = v),
      klok
    ),
    lijst(
      tekst('foto.weer'),
      naam('weer_', WEATHERS),
      () => weer.name,
      v => setWeather(v, 1)
    ),
    lijst(tekst('foto.seizoen'), naam('seizoen_', Object.keys(SEASONS)), () => season.name, setSeason),
    /* de lichte beeldstand heeft geen nabewerking en dus geen onscherpte */
    !G.q.simpel &&
      lijst(
        tekst('foto.onscherp'),
        ONSCHERP.map((_, i) => [i, tekst('foto.onscherp_.' + i)]),
        () => kies.onscherp,
        v => (kies.onscherp = +v)
      ),
    lijst(
      tekst('foto.snede'),
      Object.keys(SNEDE).map(k => [k, k === 'heel' ? tekst('foto.heel') : k]),
      () => kies.snede,
      v => {
        kies.snede = v;
        kader();
      }
    ),
  ].filter(Boolean);
  const vink = (sleutel, lees, zet) => {
    const c = maak('input', { type: 'checkbox' }),
      r = maak('label', { className: 'vink' }, maak('span', {}, tekst(sleutel)), c);
    r.ververs = () => (c.checked = lees());
    c.onchange = () => zet(c.checked);
    return r;
  };
  regels.push(
    vink(
      'foto.jij',
      () => foto.jij,
      v => (foto.jij = v)
    ),
    vink(
      'foto.lijnen',
      () => kies.lijnen,
      v => {
        kies.lijnen = v;
        kader();
      }
    )
  );
  const knop = (t, f, c = '') => maak('button', { type: 'button', className: c, onclick: f }, t);
  const open = () => el.classList.toggle('leeg');
  el = maak(
    'div',
    { id: 'fotostand' },
    maak('div', { className: 'kader' }),
    maak('div', { className: 'flits' }),
    maak(
      'div',
      { className: 'paneel op-plaat' },
      maak(
        'div',
        { className: 'regels' },
        ...regels,
        maak('p', {}, tekst(document.body.classList.contains('touch') ? 'foto.hulpRaak' : 'foto.hulp'))
      ),
      maak(
        'div',
        { className: 'knoppen' },
        knop(tekst('foto.sluit'), sluitFoto, 'op-rustig'),
        knop(tekst('foto.keuzes'), open, 'instel op-rustig'),
        knop(tekst('foto.maak'), maakFoto, 'op-hoofd')
      )
    )
  );
  el.append(maak('div', { className: 'zeg op-plaat', role: 'status' }));
  el.regels = regels;
  document.body.append(el);
}
const ververs = () => el.regels.forEach(r => r.ververs());
/** de uitsnede midden in een beeld van b bij h */
const snede = (b, h) => {
  const v = SNEDE[kies.snede];
  return !v ? [b, h] : b / h > v ? [Math.round(h * v), h] : [b, Math.round(b / v)];
};
function kader() {
  const k = el.firstChild,
    [b, h] = snede(innerWidth, innerHeight);
  k.style.width = b + 'px';
  k.style.height = h + 'px';
  k.classList.toggle('lijnen', kies.lijnen);
}
let zegT = 0;
function zeg(t) {
  const z = el.lastChild;
  z.textContent = t;
  z.classList.add('aan');
  clearTimeout(zegT);
  zegT = setTimeout(() => z.classList.remove('aan'), 4200);
}

/** de wereld stilzetten; geeft false als het nu niet kan */
export function openFoto() {
  if (foto.aan || !H || G.splitCount > 1 || view.intro) return false;
  if (!el) bouw();
  const c = H.cam;
  E.setFromQuaternion(c.quaternion);
  p.copy(c.position);
  p0.copy(c.position);
  ({ y: yaw, x: pitch } = E);
  rol = 0;
  mm = mmVan(c.fov);
  was = {
    uur: G.hour,
    weer: weer.name,
    seizoen: season.name,
    fov: c.fov,
    fp: pl.fp,
    show: pl.show,
    aanraak: input.vang,
  };
  foto.aan = true;
  foto.jij = !pl.fp;
  /* uit eigen ogen is de speler onzichtbaar: voor de foto mag die er wel op */ if (pl.fp && pl.mode === 'walk')
    pl.show = true;
  pl.fp = false;
  input.vang = toets;
  if (document.pointerLockElement) {
    input.keep = true;
    document.exitPointerLock();
  }
  demp(true);
  document.body.classList.add('photo', 'fotostand');
  el.classList.toggle('leeg', innerHeight < 480);
  addEventListener('resize', kader);
  kader();
  ververs();
  zeg(tekst('foto.stil'));
  return true;
}
/** terug naar het spel, met het uur, het weer en het seizoen van daarvoor */
export function sluitFoto() {
  if (!foto.aan || foto.bezig) return;
  foto.aan = false;
  input.vang = was.aanraak;
  G.hour = was.uur;
  if (weer.name !== was.weer) setWeather(was.weer, 1);
  if (season.name !== was.seizoen) setSeason(was.seizoen);
  pl.fp = was.fp;
  pl.show = was.show;
  H.cam.fov = was.fov;
  H.cam.updateProjectionMatrix();
  G.fovDirty = true;
  GR.lens.value.set(0, 0, 0.5, 0.5);
  removeEventListener('resize', kader);
  document.body.classList.remove('photo', 'fotostand');
  document.activeElement?.blur?.();
  demp(false);
}
/** alle toetsen komen hier eerst langs: in de fotostand doet het spel er niets mee */
function toets(k) {
  if (k === 'KeyO' || k === 'Escape') sluitFoto();
  else if (k === 'Enter' || k === 'KeyF') maakFoto();
  else if (k === 'KeyH') el.classList.toggle('leeg');
  return true;
}
/** een stap van de camera: niet door een muur, niet onder de grond en niet te ver van de speler */
function verplaats(dx, dy, dz) {
  const max = inside.on ? VER_BINNEN : VER;
  for (const [x, y, z] of [
    [dx, 0, 0],
    [0, dy, 0],
    [0, 0, dz],
  ]) {
    if (!x && !y && !z) continue;
    const X = p.x + x,
      Y = p.y + y,
      Z = p.z + z;
    if (Math.hypot(X - p0.x, Y - p0.y, Z - p0.z) > max) continue;
    /* een handbreed verder kijken, anders staat de lens in de muur */
    const r = 1 + 0.25 / Math.max(0.001, Math.abs(x + y + z));
    if (rayWalls(p.x, p.y, p.z, p.x + x * r, p.y + y * r, p.z + z * r) < 1) continue;
    p.set(X, inside.on ? Y : Math.max(Y, ground(X, Z, Y + 0.3).h + 0.2), Z);
  }
}
/** elk beeld: kijken en lopen, en de camera van het spel neerzetten */
export function stapFoto(dt) {
  const c = H.cam;
  if (!foto.bezig) {
    input.poll();
    const k = hoekVan(mm) / 62,
      d = input.look(),
      v = (input.run ? 14 : 3.2) * Math.min(dt, 0.05);
    yaw -= d.x * k;
    pitch = clamp(pitch - d.y * k, -1.55, 1.55);
    const op = input.hoog || 0;
    V.set(input.x, 0, -input.y).applyEuler(E.set(pitch, yaw, 0));
    verplaats(V.x * v, V.y * v + op * v, V.z * v);
    const q = (ingedrukt('KeyQ') ? 1 : 0) - (ingedrukt('KeyE') ? 1 : 0);
    if (q) {
      rol = clamp(rol + q * dt * 0.35, -0.785, 0.785);
      ververs();
    }
  }
  c.position.copy(p);
  c.rotation.set(pitch, yaw, rol, 'YXZ');
  const fov = hoekVan(mm);
  if (Math.abs(c.fov - fov) > 1e-4) {
    c.fov = fov;
    c.updateProjectionMatrix();
    G.fovDirty = true;
  }
  lens();
}
/** hoe langer de lens, hoe zachter de achtergrond, net als in het echt */
function lens() {
  const h = GR.rs.value.y,
    s = ONSCHERP[kies.onscherp];
  GR.lens.value.set(h * s * 0.0065 * (mm / 20) ** 1.2, h * 0.011 * Math.min(1.5, 0.7 + s * 0.16), kies.x, kies.y);
}
/** inzoomen met het wiel of de controller */
export const zoomFoto = k => {
  mm = clamp(mm * k, ...LENS);
  ververs();
};
/** tik op iets in beeld om daarop scherp te stellen */
export function scherpOp(x, y) {
  kies.x = x / innerWidth;
  kies.y = y / innerHeight;
  if (kies.onscherp) zeg(tekst('foto.scherp'));
}

const beeld = () => new Promise(r => requestAnimationFrame(r));
/** tekent het beeld groot, laat het tot rust komen en bewaart de uitsnede als plaatje */
export async function maakFoto() {
  if (!foto.aan || foto.bezig) return null;
  foto.bezig = true;
  let blob = null,
    c = null;
  try {
    const lang = Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio || 1, G.q.px);
    H.maat(Math.max(1, (G.q.simpel ? 1920 : GROOT) / lang));
    /* de kantverzachting telt een paar beelden bij elkaar op */
    for (let i = 0; i < (G.q.taa ? 20 : 3); i++) {
      await beeld();
      stapFoto(0);
      if (i === (G.q.taa ? 19 : 2))
        G.naBeeld = cv => {
          const [b, h] = snede(cv.width, cv.height);
          c = maak('canvas', { width: b, height: h });
          c.getContext('2d').drawImage(cv, (cv.width - b) >> 1, (cv.height - h) >> 1, b, h, 0, 0, b, h);
        };
      H.teken();
    }
    blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.94));
  } catch (e) {
    console.warn('foto', e);
  }
  H.maat(0);
  foto.bezig = false;
  if (!blob) {
    zeg(tekst('foto.mislukt'));
    return null;
  }
  const a = maak('a', {
    href: URL.createObjectURL(blob),
    download: `${STAD.id || 'stad'}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.jpg`,
  });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
  sfx.sluiter?.();
  const f = el.querySelector('.flits');
  f.classList.remove('aan');
  void f.offsetWidth;
  f.classList.add('aan');
  zeg(tekst('foto.bewaard', { b: c.width, h: c.height }));
  return { b: c.width, h: c.height, blob };
}
