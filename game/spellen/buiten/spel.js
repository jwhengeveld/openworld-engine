// Buiten spelen: tikkertje, verstoppertje en vlaggenroof met de kinderen uit de buurt, op een plek die het spel zelf uit de kaart
// haalt. Hier staan de keuzekaart, het veld, de kringen en vlaggen, en wat alle spelletjes delen.
import * as T from 'three';
import { G, ground, clamp } from '../../engine/kern/core.js';
import { sleutel } from '../../engine/kern/stad.js';
import { setWeather } from '../../engine/beeld/sky.js';
import { zetLive } from '../../engine/kern/live.js';
import { input } from '../../engine/kern/input.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { pl, place, leave } from '../../engine/speler/player.js';
import { cars, riders, say } from '../../engine/leven/actors.js';
import { TYPES } from '../../engine/bouw/geo.js';
import { kleed, gebaar } from '../../engine/leven/mensen.js';
import { stroomKlaar } from '../../engine/wereld/world.js';
import { toonUitslag, sluitUitslag } from '../uitslag.js';
import { LAAG } from '../deel.js';
import { zoekPlekken, Veld, STRAAL } from './veld.js';
import { maakKinderen, stapKind, roep } from './kind.js';
import { tikkertje, SOORTEN } from './tikkertje.js';
import { verstoppertje } from './verstoppertje.js';
import { vlaggenroof } from './vlaggenroof.js';

const SPELEN = { ...SOORTEN, verstop: 'Verstoppertje', vlag: 'Vlaggenroof', middag: 'Speelmiddag' };
const UITLEG = { tik: 'Wie getikt is, is hem. Anderhalve minuut.', bevries: 'Wie getikt is staat stil, tot een vriend hem aantikt.', ketting: 'Wie getikt is, hoort bij de ketting. Wie blijft over?', verstop: 'Tellen, zoeken en afbuten. Of zelf een plek zoeken.', vlag: 'Twee ploegen. Haal de rode vlag naar de blauwe kant.', middag: 'Tikkertje, verstoppertje en vlaggenroof achter elkaar.' };
const ROLLEN = { tik: ['Ik ren', 'Ik ben hem'], bevries: ['Ik ren', 'Ik ben hem'], ketting: ['Ik ren', 'Ik begin de ketting'], verstop: ['Ik zoek', 'Ik verstop me'] };
const keus = { spel: 'tik', rol: 0, plek: 0 };
let scene, plekken = null, paneel = null, donkerDiv = null, aan = false, ronde = null, gen = 0;

// ---- wat er op het veld staat (een keer gemaakt, daarna alleen verplaatst)
let ringen = [], pylonen = [], vlaggen = [], struiken = [], paal = null, kegelM = null, mat = {}, nRing = 0;
function bouw(sc) {
  scene = sc;
  const m = (c, o = 1) => new T.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, depthWrite: o >= 1, side: T.DoubleSide });
  mat = { rood: m(0xd8261c, .9), blauw: m(0x2f78e0, .9), wit: m(0xf2f2ee, .75), geel: m(0xf4b91d, .95) };
  const rg = new T.RingGeometry(.78, 1, 32).rotateX(-Math.PI / 2);
  const mesh = (g, mt, L) => { const q = new T.Mesh(g, mt); q.visible = false; q.frustumCulled = false; scene.add(q); L?.push(q); return q; };
  for (let i = 0; i < 18; i++) mesh(rg, mat.wit, ringen);
  const kg = new T.ConeGeometry(.13, .34, 10).translate(0, .17, 0), oranje = new T.MeshLambertMaterial({ color: 0xe8641c });
  for (let i = 0; i < 24; i++) mesh(kg, oranje, pylonen);
  const staak = new T.CylinderGeometry(.03, .03, 1.9, 8).translate(0, .95, 0), doek = new T.PlaneGeometry(.5, .32).translate(.27, 1.72, 0), hout = new T.MeshLambertMaterial({ color: 0x8a6a42 });
  const vlagDoek = c => new T.MeshBasicMaterial({ color: c, side: T.DoubleSide }); // ook in de schaduw meteen herkenbaar
  for (const c of [0x1f62c8, 0xc8221a]) { const g = new T.Group(); g.add(new T.Mesh(staak, hout), new T.Mesh(doek, vlagDoek(c))); g.visible = false; scene.add(g); vlaggen.push(g); }
  paal = new T.Group(); paal.add(new T.Mesh(staak, hout), new T.Mesh(doek, vlagDoek(0xf4b91d))); paal.visible = false; scene.add(paal);
  const blad = new T.IcosahedronGeometry(.55, 1), groen = [0x3d6a2a, 0x4c7a30, 0x35602a].map(c => new T.MeshLambertMaterial({ color: c, flatShading: true }));
  for (let i = 0; i < 12; i++) { const g = new T.Group(); [[0, .55, 0, 1.2], [.4, .42, .2, .9], [-.38, .4, .15, .95], [.05, .38, -.4, .85], [0, .95, .05, .8]].forEach(([x, y, z, s], j) => { const b = new T.Mesh(blad, groen[(i + j) % 3]); b.position.set(x, y, z); b.scale.setScalar(s); b.rotation.set(j, i + j * 2, 0); b.castShadow = true; g.add(b); }); g.visible = false; scene.add(g); struiken.push(g); }
  const N = 20, vorm = new T.BufferGeometry(); vorm.setAttribute('position', new T.BufferAttribute(new Float32Array((N + 2) * 3), 3)); const ix = []; for (let i = 1; i <= N; i++) ix.push(0, i, i + 1); vorm.setIndex(ix);
  kegelM = mesh(vorm, m(0xffe27a, .26));
  // de kinderen tekenen mee met de rest van de mensen
  const voor = G.tekenHulp; G.tekenHulp = (human, zetMens) => { voor?.(human, zetMens); if (aan && ronde?.kinderen) for (const k of ronde.kinderen) { const h = k.h; human(h, h.x, h.y, h.z, h.h, h.ph, 0, h.v); } };
}
function ring(h, kleur, r) { const q = ringen[nRing++]; if (!q) return; q.visible = true; q.material = mat[kleur]; q.position.set(h.x, (h.y ?? ground(h.x, h.z).h) + .06, h.z); q.scale.setScalar(r); }
let kegelTik = 0;
/** de kijkrichting van de zoeker op de grond, afgebroken door muren, bomen en auto's */
function kegel(h, bereik, half, zichtbaar) {
  if (!h || !zichtbaar || !ronde?.veld) { kegelM.visible = false; return; }
  kegelM.visible = true; if (kegelTik++ % 2) return;
  const P = kegelM.geometry.attributes.position, A = P.array, N = P.count - 2, veld = ronde.veld, y = h.y + .08; A[0] = h.x; A[1] = y; A[2] = h.z;
  for (let i = 0; i <= N; i++) { const a = h.h - half + 2 * half * i / N, c = Math.cos(a), s = -Math.sin(a); let lo = 0, hi = bereik; if (veld.zicht(h.x, h.z, h.y + .9, h.x + c * bereik, h.z + s * bereik, h.y + .5)) lo = bereik; else for (let j = 0; j < 5; j++) { const m = (lo + hi) / 2; veld.zicht(h.x, h.z, h.y + .9, h.x + c * m, h.z + s * m, h.y + .5) ? lo = m : hi = m; } A[(i + 1) * 3] = h.x + c * lo; A[(i + 1) * 3 + 1] = y; A[(i + 1) * 3 + 2] = h.z + s * lo; }
  P.needsUpdate = true;
}
function donker(zet, tekst, getal) {
  if (!donkerDiv) { donkerDiv = document.createElement('div'); donkerDiv.id = 'buiten-donker'; donkerDiv.append(document.createElement('b'), document.createElement('span')); document.body.append(donkerDiv); }
  donkerDiv.hidden = !zet; if (!zet) return; if (getal !== undefined) donkerDiv.firstChild.textContent = getal; else if (donkerDiv.lastChild.textContent !== tekst) donkerDiv.firstChild.textContent = ''; donkerDiv.lastChild.textContent = tekst;
}
function verberg() { for (const q of [...ringen, ...pylonen, ...vlaggen, ...struiken]) q.visible = false; if (paal) paal.visible = false; if (kegelM) kegelM.visible = false; nRing = 0; donker(false); }

// ---- de keuzekaart
const el = (tag, tekst, o = {}) => Object.assign(document.createElement(tag), { textContent: tekst ?? '', ...o });
const record = k => { try { return +localStorage.getItem(sleutel('buiten-' + k)) || 0; } catch { return 0; } };
function toonMenu(focus) {
  stopRonde(); document.body.classList.add('buiten-kies'); input.enabled = false; G.losMuis?.();
  if (!paneel) { paneel = el('section', '', { id: 'buiten-menu' }); paneel.setAttribute('aria-label', 'Buiten spelen'); (document.getElementById('hud') || document.body).append(paneel); }
  const rij = (L, gekozen, kies) => { const d = el('div'); L.forEach((t, i) => { const b = el('button', t, { type: 'button' }); b.setAttribute('aria-pressed', i === gekozen); b.onclick = () => { kies(i); toonMenu(t); }; d.append(b); }); return d; };
  const ids = Object.keys(SPELEN), rec = record(keus.spel + keus.rol);
  const start = el('button', 'Naar buiten', { type: 'button', className: 'start' }); start.onclick = () => begin();
  paneel.replaceChildren(el('h2', 'Buiten spelen'), el('p', UITLEG[keus.spel] + (rec ? ` Je record: ${rec} punten.` : '')),
    el('h3', 'Wat gaan we spelen?'), rij(ids.map(i => SPELEN[i]), ids.indexOf(keus.spel), i => { keus.spel = ids[i]; keus.rol = 0; }),
    ...(ROLLEN[keus.spel] ? [el('h3', 'Wie ben jij?'), rij(ROLLEN[keus.spel], keus.rol, i => { keus.rol = i; })] : []),
    el('h3', 'Waar?'), rij(plekken.map(p => p.naam), keus.plek, i => { if (i !== keus.plek) { keus.plek = i; naarPlek(); } }),
    start);
  [...paneel.querySelectorAll('button')].find(b => focus ? b.textContent === focus : b === start)?.focus({ preventScroll: true });
}
function sluitMenu() { paneel?.remove(); paneel = null; document.body.classList.remove('buiten-kies'); input.enabled = true; }
function naarPlek() { const p = plekken[keus.plek]; place(p.x, p.z, pl.h); }

// ---- een ronde
function stopRonde() { gen++; ronde = null; verberg(); sluitUitslag(); pl.act = undefined; }
async function begin(spel = keus.spel, middag = null) {
  stopRonde(); sluitMenu();
  if (spel === 'middag') { middag = { rij: ['tik', 'verstop', 'vlag'], i: 0, punten: [] }; spel = 'tik'; }
  const g = gen, plek = plekken[keus.plek], mijn = ronde = { spel, middag, laden: true, kinderen: null };
  if (pl.mode !== 'walk') leave(true);
  place(plek.x, plek.z, pl.h);
  await Promise.race([stroomKlaar(plek.x, plek.z), new Promise(r => setTimeout(r, 15000))]); await new Promise(r => setTimeout(r, 500));
  if (g !== gen || !aan) return;
  const veld = new Veld(plek.x, plek.z);
  if (veld.cellen.length < 250) { ui.toast('Hier is te weinig ruimte. Kies een andere plek', 'buiten'); return toonMenu(); }
  // de buut: een open vak zo dicht mogelijk bij het midden
  const N = veld.N; let buut = null, bd = 1e9; for (const k of veld.cellen) { if (![-1, 1, -N, N, -N - 1, N + 1].every(o => veld.vrij[k + o])) continue; const p = veld.punt(k), d = Math.hypot(p.x - plek.x, p.z - plek.z); if (d < bd) { bd = d; buut = p; } }
  buut ||= veld.punt(veld.cellen[0]); buut.y = veld.hoogte(buut.x, buut.z);
  const start = veld.punt(veld.bij(buut.x + 1.4, buut.z + 1.4)); place(start.x, start.z, Math.atan2(start.z - veld.cz, veld.cx - start.x));
  const n = spel === 'vlag' ? 5 : spel === 'tik' ? 5 : 4;
  Object.assign(mijn, { veld, buut, kinderen: maakKinderen(n, veld, [{ x: pl.x, z: pl.z }]), laden: false, adem: 1, moe: 0, vorig: { x: pl.x, z: pl.z }, uit: null, wacht: 0, weg: 0, nStruik: 0 });
  // oranje hoedjes rond het veld, alleen waar je kunt staan
  pylonen.forEach((q, i) => { const a = i / pylonen.length * 6.283; for (let r = veld.R; r > veld.R - 7; r -= .7) { const x = veld.cx + Math.cos(a) * r, z = veld.cz + Math.sin(a) * r; if (!veld.isVrij(x, z)) continue; q.position.set(x, veld.hoogte(x, z), z); q.visible = true; return; } });
  const ctx = {
    veld, buut, kinderen: mijn.kinderen, ring, kegel, donker,
    meld: t => ui.toast(t, 'buiten' + t),
    struik: (x, z) => { const q = struiken[mijn.nStruik]; if (!q || !veld.struik(x, z)) return; mijn.nStruik++; q.position.set(x, veld.hoogte(x, z), z); q.visible = true; },
    verf: L => L.forEach(([k, c]) => { kleed(k.h, k.h.fig, [...c, .92]); k.kleur = c; }),
    vlag: (i, p, gedragen) => { const q = vlaggen[i]; q.visible = true; q.position.set(p.x, (p.y ?? veld.hoogte(p.x, p.z)) + (gedragen ? .55 : 0), p.z); q.rotation.y = gedragen ? (p.h || 0) + Math.PI : Math.sin(G.time * 1.3 + i) * .15; q.scale.setScalar(gedragen ? .7 : 1); },
    einde: u => { if (mijn.uit) return; mijn.uit = u; mijn.wacht = 2.6; },
  };
  mijn.game = spel === 'verstop' ? verstoppertje(ctx, (middag ? 0 : keus.rol) ? 'verstop' : 'zoek') : spel === 'vlag' ? vlaggenroof(ctx) : tikkertje(ctx, spel, !middag && !!keus.rol);
  paal.position.set(buut.x, buut.y, buut.z); paal.visible = spel !== 'vlag';
  for (const k of mijn.kinderen) if (Math.random() < .35) { roep(k, 'begin'); break; }
}
function uitslag(r) {
  const u = r.uit, m = r.middag, k = r.spel + (m ? 0 : keus.rol), oud = record(k), nieuw = Math.round(u.punten);
  if (nieuw > oud) try { localStorage.setItem(sleutel('buiten-' + k), nieuw); } catch {}
  (u.gewonnen ? sfx.win : sfx.ok)?.();
  const knoppen = [], extra = nieuw > oud && oud ? `, nieuw record (was ${oud})` : '';
  let tekst = `${u.tekst}. ${nieuw} punten${extra}`;
  if (m) {
    m.punten.push(nieuw); const volgt = m.rij[++m.i], som = m.punten.reduce((a, b) => a + b, 0);
    if (volgt) knoppen.push([`Verder met ${SPELEN[volgt].toLowerCase()}`, () => begin(volgt, m)]);
    else { tekst = `${u.tekst}. Hele middag: ${som} van ${m.rij.length * 100} punten`; if (som > record('middag0')) try { localStorage.setItem(sleutel('buiten-middag0'), som); } catch {} knoppen.push(['Nog een middag', () => begin('middag')]); }
  } else knoppen.push(['Nog een keer', () => begin(r.spel)]);
  if (ROLLEN[r.spel] && !m) knoppen.push([`Nu als: ${ROLLEN[r.spel][1 - keus.rol].toLowerCase()}`, () => { keus.rol = 1 - keus.rol; begin(r.spel); }]);
  knoppen.push(['Ander spel', () => toonMenu()]);
  toonUitslag({ kop: u.kop, baan: `${SPELEN[r.spel]}, ${plekken[keus.plek].naam}`, rijen: u.rijen, tekst, knoppen });
}

// ---- veiligheid: wie op straat rijdt, stopt voor spelende kinderen
function remVerkeer(dt, veld, mensen) {
  const rem = (c, lang) => { const fx = Math.cos(c.h), fz = -Math.sin(c.h), ver = 6 + lang + (c.v || 0) ** 2 / 7; for (const p of mensen) { const dx = p.x - c.x, dz = p.z - c.z, f = dx * fx + dz * fz; if (f > -.5 && f < ver && Math.abs(dx * fz - dz * fx) < 2.6) { c.v = Math.max(0, c.v - 11 * dt); c.brake = true; return; } } };
  cars.near(veld.cx, veld.cz, veld.R + 45, c => { if (c.state === 'ai' && c.v > 0) rem(c, TYPES[c.type].L / 2); });
  for (const b of riders) if (Math.abs(b.x - veld.cx) < veld.R + 20 && Math.abs(b.z - veld.cz) < veld.R + 20 && b.v > 0) rem(b, 0);
}

function stap(dt) {
  const r = ronde; nRing = 0;
  if (!r || r.laden) { for (const q of ringen) q.visible = false; return; }
  const { veld, buut, kinderen, game } = r;
  if (r.uit) { // even nagenieten, dan de uitslag
    const ander = kinderen.map(k => k.h); for (const k of kinderen) stapKind(k, dt, 0, veld, ander);
    if (r.wacht > 0 && (r.wacht -= dt) <= 0) uitslag(r);
  } else {
    if (pl.mode !== 'walk' && pl.mode !== 'drone') { leave(true); ui.toast('Buiten spelen doen we te voet', 'voet'); }
    // jouw adem: lang sprinten en je moet even gas terugnemen, net als de rest
    const dx = pl.x - r.vorig.x, dz = pl.z - r.vorig.z, v = Math.hypot(dx, dz) / Math.max(dt, .001);
    if (r.moe > 0) { r.moe -= dt; if (v > 3 && v < 20) { pl.x = r.vorig.x + dx * .5; pl.z = r.vorig.z + dz * .5; } }
    r.adem = clamp(r.adem + (v > 4.5 && v < 20 && r.moe <= 0 ? -dt / 9 : dt / (v < 1 ? 3 : 7)), 0, 1);
    if (r.adem <= 0 && r.moe <= 0) { r.moe = 2.8; say(pl, 'Even... adem', 2); }
    if (game.stil()) { pl.x = r.vorig.x; pl.z = r.vorig.z; pl.vx = pl.vz = pl.v = pl.vis = 0; }
    game.stap(dt);
    const d = Math.hypot(pl.x - veld.cx, pl.z - veld.cz);
    if (d > veld.R + 8) ui.toast('Terug binnen de hoedjes', 'hoedjes');
    if (d > veld.R + 30) { const p = veld.punt(veld.bij(pl.x, pl.z)); place(p.x, p.z, pl.h); }
  }
  r.vorig.x = pl.x; r.vorig.z = pl.z;
  if (paal.visible) ring(buut, 'geel', 1.6);
  for (let i = nRing; i < ringen.length; i++) ringen[i].visible = false;
  remVerkeer(dt, veld, [pl, ...kinderen.map(k => k.h)]);
}

export default {
  reizen: () => ronde ? 'Midden in een spelletje blijf je erbij.' : '', // op de kaart niet meteen ergens heen
  id: 'buiten', naam: 'Buitenspelen', desc: 'Tikkertje, verstoppertje en vlaggenroof met de kinderen uit de buurt, op een plein, veld of woonstraat in de stad.',
  css: true, bouw,
  start() {
    aan = true; zetLive(false); G.hour = 15.5; setWeather('helder', true); G.crowd = .35;
    plekken ||= zoekPlekken(); keus.plek = Math.min(keus.plek, plekken.length - 1);
    if (pl.mode !== 'walk') leave(true);
    naarPlek(); toonMenu();
  },
  stop() { if (!aan) return; aan = false; stopRonde(); sluitMenu(); },
  stap,
  stand() {
    const r = ronde;
    if (!r) return null;
    if (r.laden) return { t: 'Buiten spelen', s: 'Even de vriendjes ophalen' };
    const s = r.game.stand();
    if (!r.game.eigenBalk) s.balk = { naam: r.moe > 0 ? 'Buiten adem' : 'Adem', p: r.adem, kl: r.moe > 0 || r.adem < .25 ? '#ffb020' : '#3ddc84' };
    return s;
  },
  markers() {
    if (!aan || !plekken) return [];
    const r = ronde; if (!r?.game) return plekken.map((p, i) => ({ x: p.x, z: p.z, r: i === keus.plek ? 7 : 5, c: i === keus.plek ? '#ff5722' : '#f4b91d', s: '#122', tx: String(i + 1) }));
    return [...(paal.visible ? [{ x: r.buut.x, z: r.buut.z, r: 6, c: '#f4b91d', s: '#122', tx: 'B' }] : []), ...r.game.markers()];
  },
  actieE() { const r = ronde; if (!r?.game || r.uit) return false; r.game.actie(); return true; },
  prompt() {
    const r = ronde; if (!r?.game || r.uit || pl.mode !== 'walk') return null;
    const t = r.game.prompt(); if (t) return { t: 'buiten', txt: t };
    let auto = false; cars.near(pl.x, pl.z, 3.3, c => { if (Math.hypot(c.x - pl.x, c.z - pl.z) < 3.3) auto = true; });
    return auto ? { t: 'buiten', txt: 'Afblijven, die is van de buren' } : null;
  },
  toetsH() { const r = ronde; if (!r?.kinderen) return false; say(pl, 'Hé!', 1.5); const k = r.kinderen.find(k => Math.hypot(k.h.x - pl.x, k.h.z - pl.z) < 9 && k.toestand !== 'verstopt'); if (k) gebaar(k.h, 'zwaai'); return true; },
  keuzes: () => [
    { kop: 'Buiten spelen', opties: [...(ronde ? [{ t: 'Opnieuw beginnen', f: () => begin(ronde.spel, ronde.middag) }] : []), { t: 'Ander spel of andere plek', f: () => toonMenu() }] },
  ],
  muziek: () => ronde?.game && !ronde.uit ? ronde.game.muziek() : { naam: 'vlucht', lagen: LAAG(.45) },
  hulp: m => m === 'walk' ? [['Lopen', '← ↑ ↓ →'], ['Rennen', 'Shift'], ['Tikken', 'E'], ['Ander spel', 'I']] : null,
  fase: () => !ronde ? 'kies' : ronde.laden ? 'laden' : ronde.uit ? 'uitslag' : ronde.spel,
  /** voor wie wil meekijken (tests) */ kijk: () => ({ ronde, plekken, keus, begin, toonMenu }),
};
