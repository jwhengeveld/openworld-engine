// De fotodrone: rustig zweven, in- en uitzoomen en mooie plekken van bovenaf vastleggen. Als eigen spel met een
// lijst plekken en sterren, en overal anders als losse camera (toets P).
// Het uitzweven komt uit de helikopter van slop-singapore (MIT, © 2026 Mr.doob).
import { uitlegToets } from '../../engine/kern/toetsen.js'; import { STAD } from '../../engine/kern/stad.js'; import * as T from 'three';
import { G, clamp, lerp, ground, muren, rayWalls, rand, terug } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { input } from '../../engine/kern/input.js';
import { sfx } from '../../engine/geluid/audio.js';
import { ui } from '../../engine/kern/melding.js';
import { addMoney } from '../../engine/kern/voortgang.js'; import { PLACES } from '../game.js';

const LIJST = STAD.fotoplekken || [], KEY = 'ng-fotos', TOP = 120, V = new T.Vector3(), P = new T.Vector3();
export const droneState = { spel: false, plekken: [], sterren: 0, album: [] };
const d = { vx: 0, vy: 0, vz: 0, zoom: 1, wil: 1, rol: 0, neus: 0, flits: 0, hint: '', let: 0 }; let el = null, kaartT = 0;
const lees = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const opHoogte = (x, z) => { const g = ground(x, z, 1e9).h; let y = g + 8; muren(x, z, 16, s => { y = Math.max(y, s[5]); }); return g + (y - g) * .6; };

function bouwHud() {
  if (el) return; el = document.createElement('div'); el.id = 'drone'; el.hidden = true;
  el.innerHTML = '<div class="kader"><i></i><i></i><i></i><i></i></div><div class="doel" hidden><b></b><span></span><em></em></div><div class="stand"><b></b><span>meter hoog</span><b></b><span>km per uur</span><b></b><span>zoom</span></div><div class="flits"></div><figure hidden><canvas width="960" height="540"></canvas><figcaption><b></b><em></em><p></p></figcaption></figure>';
  document.getElementById('hud').append(el);
}
const ster = n => '★'.repeat(n) + '☆'.repeat(3 - n);

/** hoe goed staat een plek nu in beeld: [sterren, aanwijzing], of null als hij er niet op staat */
function keur(q, cam) {
  V.set(q.x, q.y, q.z); const af = V.distanceTo(cam.position); P.copy(V).project(cam); if (P.z > 1 || Math.abs(P.x) > .92 || Math.abs(P.y) > .92) return null;
  const groot = q.r / (af * Math.tan(cam.fov * Math.PI / 360)); if (groot < .1) return null; const f = rayWalls(cam.position.x, cam.position.y, cam.position.z, q.x, q.y + 6, q.z); if (f < 1 && f * af < af - q.r * 1.6) return null;
  const maat = groot > .3 && groot < 1.15, midden = Math.abs(P.x) < .4 && Math.abs(P.y) < .45, hoog = (cam.position.y - q.y) / af > .2;
  return [Math.max(1, +maat + +midden + +hoog), !maat ? groot < .3 ? 'Ga dichterbij of zoom in' : 'Ga iets verder weg' : !midden ? 'Zet hem meer in het midden' : !hoog ? 'Vlieg iets hoger' : 'Mooi zo, maak de foto'];
}
const dichtst = () => { let b = null, bd = 1e9; for (const q of droneState.plekken) { if (q.st) continue; const m = Math.hypot(q.x - pl.dx, q.z - pl.dz); if (m < bd) { bd = m; b = q; } } return b && { q: b, d: bd }; };

export function startDrone() {
  bouwHud(); const S = lees(); droneState.spel = true; droneState.plekken = LIJST.map(id => { const p = PLACES.find(q => q[0] === id); return p && { id, naam: p[1], x: p[2], z: p[3], y: opHoogte(p[2], p[3]), r: clamp(p[4] * .5, 16, 70), tekst: p[5], st: S[id] || 0 }; }).filter(Boolean); tel();
  Object.assign(pl, { x: 60, z: 8, vx: 0, vz: 0, v: 0 }); pl.y = ground(60, 8, 6).h; opstijgen(-40, 50, 128, Math.atan2(-(44 + 40), -(38 - 128)), -.3); ui.toast('Fotografeer vijftien bekende plekken van bovenaf', 'drone');
}
/** drone in de lucht zetten; de speler blijft staan waar hij stond */
export function opstijgen(x, y, z, yaw, pitch) { bouwHud(); Object.assign(pl, { mode: 'drone', px: pl.x, pz: pl.z, dx: x, dy: y, dz: z }); if (yaw !== undefined) { pl.yaw = yaw; pl.pitch = pitch; } Object.assign(d, { vx: 0, vy: 0, vz: 0, zoom: 1, wil: 1, rol: 0, neus: 0 }); el.hidden = false; }
export function stopDrone() { droneState.spel = false; if (el) { el.hidden = true; el.querySelector('figure').hidden = true; } }
G.drone = opstijgen; G.droneWeg = () => { if (el) el.hidden = true; };
const tel = () => { droneState.sterren = droneState.plekken.reduce((a, q) => a + q.st, 0); };
export const zoomDrone = k => { d.wil = clamp(d.wil * k, 1, 6); };

G.droneStap = (dt, cam) => {
  // vooruit is de kijkrichting over de grond; loslaten is rustig uitzweven
  const s = Math.sin(pl.yaw), c = Math.cos(pl.yaw), snel = input.run, top = snel ? 42 : 13, a = snel ? 30 : 16, wx = (-s * input.y + c * input.x) * top, wz = (-c * input.y - s * input.x) * top, wy = ((input.hb ? 1 : 0) - (input.down ? 1 : 0)) * (snel ? 16 : 7), naar = (v, w, m) => v + clamp((w - v) * 2.6, -m, m) * dt;
  d.vx = naar(d.vx, wx, a * 1.6); d.vz = naar(d.vz, wz, a * 1.6); d.vy = naar(d.vy, wy, a * 1.4); const x0 = pl.dx, z0 = pl.dz; pl.dx += d.vx * dt; pl.dz += d.vz * dt; pl.dy += d.vy * dt;
  if (rand(pl.dx, pl.dz) < -80) { const o = { x: pl.dx, z: pl.dz }; terug(o, -80); pl.dx = o.x; pl.dz = o.z; }
  const m = Math.hypot(pl.dx - x0, pl.dz - z0); if (m > .001) { const q = .9 / m, f = rayWalls(x0, pl.dy, z0, pl.dx + (pl.dx - x0) * q, pl.dy, pl.dz + (pl.dz - z0) * q); if (f < 1) { pl.dx = x0; pl.dz = z0; d.vx *= -.25; d.vz *= -.25; } } // niet door gevels
  const g = ground(pl.dx, pl.dz, pl.dy + 1).h; if (pl.dy < g + .7) { pl.dy = g + .7; d.vy = Math.max(0, d.vy); } if (pl.dy > g + TOP) { pl.dy = lerp(pl.dy, g + TOP, 1 - Math.exp(-dt * 4)); if (d.vy > 1 && d.let <= 0) { d.let = 20; ui.toast('Hoger dan 120 meter mag een drone in Nederland niet', 'hoogte'); } d.vy = Math.min(d.vy, 0); } d.let -= dt;
  const vv = (-s * d.vx - c * d.vz) / 42, zij = (c * d.vx - s * d.vz) / 42; d.neus = lerp(d.neus, -vv * .07, 1 - Math.exp(-dt * 4)); d.rol = lerp(d.rol, -zij * .12, 1 - Math.exp(-dt * 4)); pl.pitch = clamp(pl.pitch, -1.5, .6);
  d.zoom = lerp(d.zoom, d.wil, 1 - Math.exp(-dt * 7)); const w = 1 / d.zoom, t = G.time; cam.position.set(pl.dx, pl.dy + Math.sin(t * 1.7) * .05, pl.dz); cam.rotation.set(pl.pitch + d.neus * w + Math.sin(t * .9) * .0022 * w, pl.yaw + Math.sin(t * .61) * .0026 * w, d.rol * w, 'YXZ'); const f = 2 * Math.atan(Math.tan(29 * Math.PI / 180) / d.zoom) * 180 / Math.PI; if (Math.abs(f - cam.fov) > .01) { cam.fov = f; cam.updateProjectionMatrix(); G.fovDirty = true; } cam.updateMatrixWorld(); pl.vis = 0; pl.show = true; hud(dt, cam, g);
  G.droneGeluid = Math.min(1, Math.hypot(d.vx, d.vy, d.vz) / 42);
};
const set = (e, t) => { if (e._t !== t) { e._t = t; e.textContent = t; } };
function hud(dt, cam, g) {
  const st = el.querySelector('.stand').children; set(st[0], String(Math.round(pl.dy - g))); set(st[2], String(Math.round(Math.hypot(d.vx, d.vy, d.vz) * 3.6))); set(st[4], d.zoom.toFixed(1).replace('.', ',') + '×');
  if (d.flits > 0) { d.flits -= dt * 3.2; el.querySelector('.flits').style.opacity = Math.max(0, d.flits); } if (kaartT > 0) { kaartT -= dt; if (kaartT <= 0) el.querySelector('figure').hidden = true; }
  const D = el.querySelector('.doel'); let q = null, k = null; if (droneState.spel) { for (const p of droneState.plekken) { if (p.st === 3) continue; const r = keur(p, cam); if (r && (!k || r[0] > k[0])) { q = p; k = r; } } if (!q) q = dichtst()?.q; } D.hidden = !q; if (!q) return;
  V.set(q.x, q.y + q.r * .5, q.z).project(cam); const voor = V.z < 1, x = voor ? clamp(V.x, -.86, .86) : V.x > 0 ? -.86 : .86, y = voor ? clamp(V.y, -.62, .74) : 0; D.style.transform = `translate(${((x * .5 + .5) * innerWidth).toFixed(1)}px,${((-y * .5 + .5) * innerHeight).toFixed(1)}px) translate(-50%,-100%)`; D.classList.toggle('goed', !!k && k[0] === 3); const af = Math.hypot(q.x - pl.dx, q.z - pl.dz); set(D.children[0], q.naam); set(D.children[1], k ? k[1] : af < 1000 ? `${Math.round(af / 10) * 10} meter` : `${(af / 1000).toFixed(1).replace('.', ',')} km`); set(D.children[2], k ? ster(k[0]) : q.st ? ster(q.st) : '');
}
/** de sluiter: het beeld van dit moment vastleggen en keuren */
export function maakFoto() {
  if (pl.mode !== 'drone' || G.naBeeld) return false;
  G.naBeeld = (cv, cam) => {
    const F = el.querySelector('figure'), c = F.firstChild, x = c.getContext('2d'), v = cv.width / cv.height, h = v > 16 / 9 ? cv.height : cv.width * 9 / 16, b = h * 16 / 9; x.drawImage(cv, (cv.width - b) / 2, (cv.height - h) / 2, b, h, 0, 0, 960, 540);
    d.flits = 1; sfx.sluiter?.(); let best = null, k = null; for (const q of droneState.plekken) { const r = droneState.spel && keur(q, cam); if (r && (!k || r[0] > k[0])) { best = q; k = r; } }
    const nieuw = best && k[0] > best.st, eerst = best && !best.st; if (nieuw) { const er = k[0] - best.st; best.st = k[0]; tel(); const S = lees(); S[best.id] = best.st; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} addMoney(er * 20); sfx.ok?.(); }
    const C = F.lastChild.children; C[0].textContent = best ? best.naam : 'Vrije foto'; C[1].textContent = best ? ster(k[0]) : ''; C[2].textContent = best ? k[0] === 3 ? best.tekst : `${k[1]} voor meer sterren.` : droneState.spel ? 'Hier staat geen plek van de lijst op.' : ''; F.hidden = false; kaartT = best && k[0] === 3 ? 9 : 4.5;
    c.toBlob(bl => { if (!bl) return; droneState.album.push({ u: URL.createObjectURL(bl), naam: C[0].textContent, st: best ? k[0] : 0 }); if (droneState.album.length > 40) URL.revokeObjectURL(droneState.album.shift().u); }, 'image/jpeg', .9);
    if (eerst && droneState.plekken.every(q => q.st)) { sfx.win?.(); G.big?.('Alle plekken vastgelegd', `${droneState.sterren} van ${droneState.plekken.length * 3} sterren`, 'vrij'); addMoney(300); }
  }; return true;
}
/** fotoalbum van deze keer; een klik bewaart de foto op de computer */
export function toonAlbum() {
  const a = document.createElement('dialog'); a.id = 'album'; a.innerHTML = '<header><h2>Fotoalbum</h2><div><button type="button" class="col" hidden>4-foto collage opslaan</button><button type="button" class="sl">Sluiten</button></div></header><div></div>'; const L = a.lastChild;
  if (!droneState.album.length) L.textContent = `Nog geen foto’s. Druk op ${uitlegToets('F')} om er een te maken.`; for (const f of [...droneState.album].reverse()) { const k = document.createElement('a'); k.href = f.u; k.download = `${f.naam.replace(/[^\w-]+/g, '-')}.jpg`; k.innerHTML = '<img alt=""><b></b><em></em>'; k.children[0].src = f.u; k.children[1].textContent = f.naam; k.children[2].textContent = f.st ? ster(f.st) : ''; k.title = 'Klik om te bewaren'; L.append(k); }
  const colBtn = a.querySelector('.col');
  if (colBtn && droneState.album.length >= 2) {
    colBtn.hidden = false;
    colBtn.onclick = async () => {
      const items = [...droneState.album].slice(-4);
      const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080;
      const cx = cv.getContext('2d'); cx.fillStyle = '#0c1319'; cx.fillRect(0, 0, 1920, 1080);
      const imgs = await Promise.all(items.map(it => new Promise(res => { const im = new Image(); im.onload = () => res([im, it]); im.onerror = () => res(null); im.src = it.u; })));
      const goed = imgs.filter(Boolean), pad = 20, w = (1920 - pad * 3) / 2, h = (1080 - pad * 3) / 2;
      goed.forEach(([im, it], i) => {
        const x = pad + (i % 2) * (w + pad), y = pad + Math.floor(i / 2) * (h + pad);
        cx.drawImage(im, x, y, w, h);
        cx.fillStyle = 'rgba(12,19,25,.72)'; cx.fillRect(x, y + h - 46, w, 46);
        cx.fillStyle = '#fff'; cx.font = 'bold 24px system-ui, sans-serif';
        cx.fillText(`${it.naam}${it.st ? '  ' + ster(it.st) : ''}`, x + 16, y + h - 15);
      });
      cx.fillStyle = 'rgba(255,255,255,.9)'; cx.font = 'bold 20px system-ui, sans-serif';
      cx.fillText(`${STAD.naam} — Open City Engine`, pad, 1080 - 6);
      cv.toBlob(bl => {
        if (!bl) return;
        const u = URL.createObjectURL(bl), lk = document.createElement('a');
        lk.href = u; lk.download = `${(STAD.id || 'stad')}-collage.jpg`; lk.click();
        setTimeout(() => URL.revokeObjectURL(u), 2000);
        ui.toast('4-foto collage opgeslagen!', 'foto');
      }, 'image/jpeg', .92);
    };
  }
  document.body.append(a); input.enabled = false; G.losMuis?.(); a.addEventListener('keydown', e => e.stopPropagation()); a.onclose = () => { a.remove(); input.enabled = true; }; a.querySelector('.sl').onclick = () => a.close(); a.showModal();
}
export function wisFotos() { try { localStorage.removeItem(KEY); } catch {} for (const q of droneState.plekken) q.st = 0; tel(); }
export const droneMarkers = () => droneState.spel ? droneState.plekken.map(q => ({ x: q.x, z: q.z, r: 7, c: q.st ? '#3ddc84' : '#ffc917', s: '#5a4500', tx: q.st ? String(q.st) : '' })) : [];
export const droneStand = () => { const n = droneState.plekken.filter(q => q.st).length, v = dichtst(); return { icoon: 'drone', groot: n, eenheid: `van ${droneState.plekken.length} plekken`, t: v ? v.q.naam : 'Alles staat erop', s: v ? `Nog ${v.d < 1000 ? Math.round(v.d / 10) * 10 + ' meter' : (v.d / 1000).toFixed(1).replace('.', ',') + ' km'}` : '', rechts: { groot: '★ ' + droneState.sterren, s: `van ${droneState.plekken.length * 3}` } }; };
