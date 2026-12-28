// De drie vliegtuigen, helemaal in code gebouwd: sportvliegtuig, straaljager en dubbeldekker. Lak op een eigen beeld,
// zodat strepen en letters scherp zijn. Neus +x, omhoog +y, rechts +z.
import * as T from 'three';
import { Bouw, snede, WIT } from '../../engine/bouw/bouw.js'; import { STAD } from '../../engine/kern/stad.js';
/** de naam van de stad op de romp; een lange naam wordt afgekort zodat hij past */ const NAAM = String(STAD.naam || '').toUpperCase().slice(0, 12);
const DONKER = [.03, .032, .036], METAAL = [.5, .51, .53], STAAL = [.2, .2, .21], RUBBER = [.045, .045, .05], LEER = [.16, .07, .03], G = 2048;

/** lakbeeld met vier vlakken: rechterkant, linkerkant, vleugels van boven en van onder. x0..x1 lengte, y0..y1 hoogte, sp halve spanwijdte, k0..k1 vleugel in de lengte */
function lak({ x0, x1, y0, y1, sp, k0, k1, maat }) {
  const c = document.createElement('canvas'); c.width = c.height = maat; const g = c.getContext('2d'); g.scale(maat / G, maat / G); g.fillStyle = '#fff'; g.fillRect(0, 0, G, G);
  const H = 600, W = 424, X = a => (a - x0) / (x1 - x0) * G, Y = b => (1 - (b - y0) / (y1 - y0)) * H, Zp = a => (a + sp) / (2 * sp) * G, K = b => (1 - (b - k0) / (k1 - k0)) * W;
  const V = { r: (a, b) => [X(a), Y(b)], l: (a, b) => [G - X(a), H + Y(b)], b: (a, b) => [Zp(a), 2 * H + K(b)], o: (a, b) => [G - Zp(a), 2 * H + W + K(b)] }, vak = { r: [0, 0, G, H], l: [0, H, G, H], b: [0, 2 * H, G, W], o: [0, 2 * H + W, G, W] };
  const uv = v => (a, b) => { const [x, y] = V[v](a, b); return [Math.min(.9995, Math.max(.0005, x / G)), 1 - Math.min(.9995, Math.max(.0005, y / G))]; }, in_ = (v, f) => { g.save(); g.beginPath(); g.rect(...vak[v]); g.clip(); f(); g.restore(); };
  return {
    vul: (v, kl) => { for (const q of v) in_(q, () => { g.fillStyle = kl; g.fillRect(...vak[q]); }); },
    /** vlak met rechte of ronde randen: punten [a, b] of [a, b, stuur a, stuur b] */
    vlak: (v, P, kl) => { for (const q of v) in_(q, () => { g.beginPath(); P.forEach((p, i) => { const s = V[q](p[0], p[1]); if (!i) g.moveTo(...s); else if (p.length > 2) g.quadraticCurveTo(...V[q](p[2], p[3]), ...s); else g.lineTo(...s); }); g.closePath(); g.fillStyle = kl; g.fill(); }); },
    lijn: (v, P, kl, d = 2) => { for (const q of v) in_(q, () => { g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...V[q](p[0], p[1]))); g.strokeStyle = kl; g.lineWidth = d; g.stroke(); }); },
    /** letters, h meter hoog, midden op a, b */
    tekst: (v, t, a, b, h, kl, { font = 'Overpass', dik = 800, schuin = 0 } = {}) => { for (const q of v) in_(q, () => { const [x, y] = V[q](a, b), [x2] = V[q](a + 1, b), [, y2] = V[q](a, b + 1), sx = Math.abs(x2 - x), sy = Math.abs(y2 - y); g.translate(x, y); g.transform(sx / 100, 0, -schuin * sx / 100, sy / 100, 0, 0); g.font = `${dik} ${h * 140}px ${font}, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = kl; g.fillText(t, 0, h * 8); }); },
    /** naden en klinknagels */
    naad: (v, L) => { for (const [a, b, c_, d] of L) for (const q of v) in_(q, () => { g.beginPath(); g.moveTo(...V[q](a, b)); g.lineTo(...V[q](c_, d)); g.strokeStyle = 'rgba(20,26,36,.28)'; g.lineWidth = 2.2; g.stroke(); }); },
    uvR: p => uv(p[2] >= 0 ? 'r' : 'l')(p[0], p[1]), uvKant: s => p => uv(s > 0 ? 'r' : 'l')(p[0], p[1]), uvB: p => uv('b')(p[2], p[0]), uvO: p => uv('o')(p[2], p[0]),
    klaar: () => { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, maat - 10, 12, 10); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; },
  };
}
/** romp in twee helften, zodat elke kant zijn eigen lak heeft */
const romp = (b, R, l) => { for (const s of [1, -1]) b.romp(R.map(([x, cy, w, bo, on, e = 2]) => snede(x, cy, w, bo, on, e, { n: 16, van: s > 0 ? -90 : 90, tot: s > 0 ? 90 : 270 })), WIT, { dicht: false, uv: l.uvKant(s), binnen: [R[R.length >> 1][0], R[R.length >> 1][1], 0] }); };
const vleugels = (b, l, o) => { for (const s of [1, -1]) b.vleugel({ ...o, plaats: (sp, k, d) => o.zet(sp, k, d, s), uvB: l.uvB, uvO: l.uvO }); };
const glas = (tint, op = .5) => new T.MeshStandardMaterial({ color: tint, roughness: .04, metalness: .6, transparent: true, opacity: op, side: T.DoubleSide, depthWrite: false });
/** kap: ronde koepel over de romp */
const kap = (R, m) => { const b = new Bouw(); b.romp(R.map(([x, y, w, h]) => snede(x, y, w, h, .01, 2, { n: 14, van: 0, tot: 180 })), WIT, { dicht: false }); const k = new T.Mesh(b.klaar(), m); k.renderOrder = 2; return k; };
/** draaiende schroef als waas: per hoek de dekking die een blad tijdens de belichting heeft */
function schijf(r, bladen, tip) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.translate(128, 128);
  for (let i = 0; i < bladen; i++) { g.save(); g.rotate(i / bladen * 6.28318); for (let k = 0; k < 40; k++) { g.save(); g.rotate(-k * .021); g.globalAlpha = .062 * (1 - k / 40) + .006; g.fillStyle = '#22252a'; g.beginPath(); g.moveTo(-5, 0); g.quadraticCurveTo(-13, 60, -6, 124); g.lineTo(6, 124); g.quadraticCurveTo(12, 60, 5, 0); g.fill(); g.fillStyle = tip; g.beginPath(); g.moveTo(-8, 108); g.lineTo(8, 108); g.lineTo(6, 124); g.lineTo(-6, 124); g.fill(); g.restore(); } g.restore(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(new T.PlaneGeometry(2 * r, 2 * r).rotateY(Math.PI / 2), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: T.DoubleSide })); m.renderOrder = 3; return m;
}
const lampBeeld = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), l = g.createRadialGradient(32, 32, 0, 32, 32, 32); l.addColorStop(0, '#fff'); l.addColorStop(.25, '#fffa'); l.addColorStop(1, '#fff0'); g.fillStyle = l; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); }; let LB;
const lamp = (kl, x, y, z, s) => { LB ||= lampBeeld(); const p = new T.Sprite(new T.SpriteMaterial({ map: LB, color: kl, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); p.position.set(x, y, z); p.scale.setScalar(s); return p; };
const samen = (b, l, m = {}) => { const k = new T.Mesh(b.klaar(), new T.MeshStandardMaterial({ map: l.klaar(), vertexColors: true, roughness: .32, metalness: .12, ...m })); k.castShadow = true; return k; };
/** bewegend roer: eigen vorm om zijn scharnier */
const roer = (g, m, x, y, z, bouw) => { const b = new Bouw(); bouw(b); const k = new T.Mesh(b.klaar(), m); k.position.set(x, y, z); k.castShadow = true; g.add(k); return k; };
/** wie erin zit hangt aan de kap: in de cockpit gaan ze samen weg, anders kijk je tegen de binnenkant van een helm */
const inzittenden = (ruit, b) => { const m = new T.Mesh(b.klaar(), new T.MeshStandardMaterial({ vertexColors: true, roughness: .55 })); m.castShadow = true; ruit.add(m); };
const piloot = (b, x, y, z, helm, sjaal) => { b.romp([[x - .02, y, .5, .02, .02], [x, y + .3, .52, .06, .06], [x + .02, y + .46, .2, .05, .05]].map(([px, py, w]) => Array.from({ length: 10 }, (_, k) => { const h = k / 10 * 6.283; return [px + Math.cos(h) * w * .36, py, z + Math.sin(h) * w * .5]; })), sjaal); const R = []; for (let i = 0; i <= 7; i++) { const t = i / 7 * Math.PI, r = Math.sin(t) * .15 + .001; R.push(Array.from({ length: 12 }, (_, k) => { const h = k / 12 * 6.283; return [x + .03 + Math.cos(h) * r, y + .64 - Math.cos(t) * .165, z + Math.sin(h) * r]; })); } b.romp(R, helm); b.buis([x + .12, y + .65, z - .09], [x + .12, y + .65, z + .09], .055, .055, [.03, .03, .03], 8); };

function sport(maat) {
  const l = lak({ x0: -5, x1: 3.5, y0: -1, y1: 1.95, sp: 4.9, k0: -1, k1: 1.7, maat }), g = new T.Group(), b = new Bouw(), wie = new Bouw(), BL = '#0b3f9e', OR = '#ff6a00', RL = ['r', 'l'], BO = ['b', 'o'];
  l.vul(RL, '#f5f6f8'); l.vlak(RL, [[3.5, -1], [3.5, -.06], [1.2, -.14], [-1.6, .06, -.4, -.2], [-5, .62, -3.4, .34], [-5, -1]], BL); l.vlak(RL, [[3.5, -.06], [3.5, .06], [1.2, -.03], [-1.6, .17, -.4, -.09], [-5, .74, -3.4, .45], [-5, .62], [-1.6, .06, -3.4, .34], [1.2, -.14, -.4, -.2]], OR);
  l.vlak(RL, [[-3.4, 2], [-4.2, .5], [-5, .5], [-5, 2]], BL); l.vlak(RL, [[-3.28, 2], [-4.08, .5], [-4.2, .5], [-3.4, 2]], OR); l.tekst(RL, 'PH-NGN', -2.35, .3, .3, BL); l.naad(RL, [[2.05, -1, 2.05, 1], [.9, -1, .9, .35], [-1.5, -1, -1.5, 1], [-.35, -.1, -.35, .4], [.75, -.1, .75, .4], [-.35, -.1, .75, -.1]]);
  l.vul(BO, '#f5f6f8'); for (const s of [1, -1]) { l.vlak(BO, [[s * 3.35, 2], [s * 4.9, 2], [s * 4.9, -1], [s * 3.6, -1]], BL); l.vlak(BO, [[s * 3.2, 2], [s * 3.35, 2], [s * 3.6, -1], [s * 3.45, -1]], OR); l.naad(BO, [[s * 1.05, 0, s * 2.7, .02], [s * 2.85, .02, s * 4.4, .08], [s * 1.05, 0, s * 1.05, -.4], [s * 2.77, 0, s * 2.77, -.4], [s * 1.9, .9, s * 1.9, .1]]); } l.tekst(['o'], 'PH-NGN', -2.1, .55, .75, BL);
  romp(b, [[3.18, -.02, .5, .24, .28, 2.2], [3.1, -.02, .82, .38, .46, 2.4], [2.8, -.02, 1.02, .46, .55, 2.6], [2.0, 0, 1.1, .5, .6, 2.8], [1.2, 0, 1.14, .5, .62, 2.9], [.2, 0, 1.16, .48, .62, 2.9], [-.9, .02, 1.08, .48, .56, 2.7], [-1.9, .07, .84, .42, .42, 2.4], [-3, .15, .52, .32, .26, 2.2], [-4.1, .24, .26, .22, .16, 2], [-4.75, .3, .08, .1, .06, 2]], l);
  b.dop(snede(3.18, -.02, .5, .24, .28, 2.2), DONKER, [2, 0, 0]); for (const s of [1, -1]) b.romp([[3.13, .1, .24, .1, .1, 2.6, .27], [2.98, .1, .24, .1, .1, 2.6, .27]].map(([x, y, w, o, u, e, z]) => snede(x + .02, y, w, o, u, e, { cz: s * z, n: 12 })), DONKER), b.dop(snede(3.155, .1, .22, .09, .09, 2.6, { cz: s * .27, n: 12 }), DONKER, [2, 0, 0]);
  vleugels(b, l, { wortel: [[.4, 1.35], [.4, -.42]], tip: [[4.55, 1.12], [4.55, -.12]], d0: .23, d1: .13, zet: (s, k, d, q) => [k, -.4 + d + (s - .4) * .092, q * s] });
  for (const s of [1, -1]) { b.vleugel({ wortel: [[0, 1.12], [0, -.12]], tip: [[.55, .42], [.55, -.2]], d0: .12, d1: .05, n: 4, kl: [1, .15, 0], plaats: (h, k, d) => [k, -.02 + h * .86, s * (4.55 + h * .34) + d * -s] }); b.wiel(.15, -1.02, s * 1.25, .2, .13); b.buis([.25, -.4, s * 1.0], [.18, -.98, s * 1.22], .055, .04, WIT, 8); b.romp([[.62, .02, .03], [.5, .15, .12], [.2, .24, .17], [-.12, .2, .13], [-.45, .03, .02]].map(([x, w, h]) => snede(x, -.92, w + .06, h, h * .55, 2, { cz: s * 1.25, n: 12 })), [1, .15, 0]); }
  b.wiel(2.35, -1.02, 0, .17, .11); b.buis([2.4, -.5, 0], [2.36, -1, 0], .045, .035, METAAL, 8); b.romp([[2.72, .02, .02], [2.6, .13, .11], [2.35, .19, .15], [2.05, .15, .11], [1.8, .02, .02]].map(([x, w, h]) => snede(x, -.94, w + .06, h, h * .55, 2, { n: 12 })), [1, .15, 0]);
  b.vleugel({ wortel: [[.42, -3.45], [.42, -4.62]], tip: [[1.78, -4.28], [1.78, -4.78]], d0: .12, d1: .05, plaats: (h, k, d) => [k, h, d], uvB: l.uvKant(1), uvO: l.uvKant(-1) });
  vleugels(b, { uvB: undefined, uvO: undefined }, { wortel: [[.08, -3.72], [.08, -4.32]], tip: [[1.62, -3.98], [1.62, -4.34]], d0: .09, d1: .05, n: 3, zet: (s, k, d, q) => [k, .28 + d, q * s] });
  b.romp([1.45, 1.35, -.6, -1.05].map((x, i) => snede(x, .36, [.7, .9, .9, .6][i], [.1, .14, .14, .1][i], .02, 2.2, { n: 12 })), [.05, .055, .065]); piloot(wie, .1, .28, .24, [.9, .9, .92], [.05, .15, .5]); piloot(wie, .1, .28, -.24, [1, .3, .02], [.12, .12, .14]);
  for (const [x, w, h] of [[1.02, .94, .56], [-.32, .9, .56]]) { const A = snede(x, .4, w, h, 0, 2.2, { n: 12, van: 0, tot: 180 }); for (let i = 0; i < 12; i++) b.buis(A[i], A[i + 1], .024, .024, WIT, 5, false); }
  const mesh = samen(b, l), hoogte = roer(g, mesh.material, -4.3, .28, 0, q => vleugels(q, {}, { wortel: [[.1, 0], [.1, -.36]], tip: [[1.6, -.02], [1.6, -.3]], d0: .06, d1: .04, n: 3, kl: [1, .15, 0], zet: (s, k, d, w) => [k, d, w * s] })), rol = [1, -1].map(s => roer(g, mesh.material, .05, -.02, s * 3.6, q => q.vleugel({ wortel: [[-.8, -.06], [-.8, -.32]], tip: [[.7, -.04], [.7, -.26]], d0: .06, d1: .05, n: 2, kl: [1, .15, 0], plaats: (z, k, d) => [k - .06, d + (z * .092) - .09, s * z] })));
  const ruit = kap([[1.62, .4, .5, .03], [1.3, .4, .86, .34], [1.0, .4, .94, .56], [.3, .4, .94, .62], [-.4, .4, .88, .54], [-1.05, .42, .7, .3], [-1.6, .42, .4, .04]], glas(0x223a52, .42)), prop = new T.Group(); prop.position.set(3.3, -.02, 0); const n = new Bouw(); n.romp([[-.1, .24], [.05, .23], [.22, .16], [.36, .06], [.4, .01]].map(([x, r]) => snede(x, 0, 2 * r, r, r, 2, { n: 16 })), [1, .15, 0]); const neus = new T.Mesh(n.klaar(), mesh.material), sch = schijf(1.02, 3, '#ff6a00'); sch.position.x = .06; prop.add(neus, sch);
  inzittenden(ruit, wie); g.add(mesh, ruit, prop); g.userData = { prop, hoogte, rol, ruit, oog: [.12, .96, 0], uitlaat: [-4.6, .3, 0], tippen: [[-.1, .4, 4.75], [-.1, .4, -4.75]], onder: 1.22, lampen: [lamp(0xff2010, .5, .42, -4.75, .5), lamp(0x18ff50, .5, .42, 4.75, .5), lamp(0xffffff, -4.8, 1.75, 0, .9)] }; g.add(...g.userData.lampen); return g;
}

function jet(maat) {
  const l = lak({ x0: -7, x1: 7.8, y0: -1.1, y1: 3.1, sp: 5.4, k0: -4, k1: 3.2, maat }), g = new T.Group(), b = new Bouw(), wie = new Bouw(), RL = ['r', 'l'], BO = ['b', 'o'], A = '#59626e', D = '#454d58', OR = '#ff6a00', L_ = '#7b8590';
  l.vul(RL, A); l.vlak(RL, [[7.8, -1.1], [7.8, -.08], [3, -.18], [-1, -.12], [-7, -.05], [-7, -1.1]], L_); l.vlak(RL, [[2.2, 1.2], [.9, .2, 1.5, .4], [-2.6, .02], [-7, .3, -4.6, 0], [-7, 1.2]], D); l.vlak(RL, [[7.8, .6], [6.1, .6], [5.85, -.6], [7.8, -.6]], '#2b3038'); l.vlak(RL, [[-3.9, 3.1], [-3.9, 2.35], [-7, 2.1], [-7, 3.1]], OR); l.vlak(RL, [[-3.9, 2.35], [-7, 2.1], [-7, 1.98], [-3.9, 2.23]], '#fff'); l.tekst(RL, '3430', -4.85, 1.35, .34, '#d5dae0'); l.tekst(RL, NAAM, 4.35, .02, .2, '#e4e8ec', { schuin: .2 }); l.naad(RL, [[5.1, -1, 5.1, .4], [3.1, -1, 3.1, .9], [1.2, -1, 1.2, .9], [-.6, -1, -.6, .9], [-2.4, -1, -2.4, .9], [-4.2, -1, -4.2, .8], [3.1, .1, -2.4, .1]]);
  l.vul(['b'], A); l.vul(['o'], L_); l.vlak(['b'], [[-2.2, 3.2], [2.2, 3.2], [1.6, .6], [2.4, -4], [-2.4, -4], [-1.6, .6]], D); for (const s of [1, -1]) { l.vlak(['b'], [[s * 4.55, 0], [s * 5.4, 0], [s * 5.4, -4], [s * 4.55, -4]], OR); l.vlak(['b'], [[s * 4.4, 0], [s * 4.55, 0], [s * 4.55, -4], [s * 4.4, -4]], '#fff'); l.naad(BO, [[s * 1.5, -2.5, s * 4.6, -2.75], [s * 3, -2.6, s * 3, -3.5], [s * 2, 1, s * 4.4, -1.4], [s * 2.6, .2, s * 2.6, -2.6], [s * 3.7, -.8, s * 3.7, -2.7]]); }
  romp(b, [[7.7, -.05, .04, .02, .02], [7.2, -.05, .36, .17, .17], [6.3, -.03, .8, .36, .36, 2.1], [5.2, 0, 1.16, .52, .5, 2.3], [4.0, .03, 1.42, .66, .6, 2.5], [2.9, .05, 1.62, .74, .66, 2.8], [1.6, .05, 2.3, .74, .7, 3.2], [.2, .04, 2.75, .74, .72, 3.6], [-1.6, .02, 2.8, .68, .7, 3.6], [-3.4, .02, 2.45, .6, .64, 3.2], [-4.8, .02, 1.8, .56, .58, 2.6], [-5.6, .02, 1.3, .54, .54, 2.1]], l);
  for (const s of [1, -1]) { const R = [[3.35, .02, .62, .48, .56, 4.5, 1.08], [2.9, .02, .74, .52, .6, 4.5, 1.1], [1.4, .02, .7, .5, .6, 4.5, 1.14], [-.4, 0, .46, .4, .5, 3.5, 1.24], [-2, 0, .12, .1, .1, 2, 1.3]].map(([x, y, w, o, u, e, z]) => snede(x - 0, y, w, o, u, e, { cz: s * z, n: 16 })); R[0] = R[0].map(([x, y, z]) => [x + (y - .02) * .5 - Math.abs(z - s * 1.08) * .2, y, z]); b.romp(R, [.1, .12, .15]); b.dop(R[0].map(([x, y, z]) => [x - .06, y * .9, s * 1.08 + (z - s * 1.08) * .86]), DONKER, [0, 0, s]);
    b.vleugel({ wortel: [[.45, -2.9], [.45, -5.1]], tip: [[2.55, -4.6], [2.55, -5.65]], d0: .15, d1: .05, plaats: (h, k, d) => [k, h, s * (1.0 + (h - .45) * .42) + d * s], uvB: l.uvKant(s), uvO: l.uvKant(s) }); b.buis([-1.6, -.42, s * 3.3], [.9, -.42, s * 3.3], .07, .07, [.75, .76, .77], 8); b.buis([.9, -.42, s * 3.3], [1.25, -.42, s * 3.3], .07, .01, [1, .15, 0], 8, false); b.voeg([[-.9, -.38, s * 3.3], [.5, -.38, s * 3.3], [.2, .02, s * 3.3], [-1.1, .02, s * 3.3]], Array(4).fill([.1, .12, .15]), [0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0]); }
  vleugels(b, l, { wortel: [[1.0, 2.0], [1.0, -3.3]], tip: [[5.2, -1.75], [5.2, -3.05]], d0: .2, d1: .06, zet: (s, k, d, q) => [k, .08 + d - (s - 1) * .02, q * s] });
  b.romp([[-5.55, .56], [-6.1, .55], [-6.75, .45], [-6.7, .4], [-6.0, .42]].map(([x, r]) => snede(x, .02, 2 * r, r, r, 2, { n: 20 })), STAAL); b.dop(snede(-6.0, .02, .84, .42, .42, 2, { n: 20 }), [.01, .01, .012], [-3, 0, 0]);
  b.romp([5.3, 5.1, 2.8, 2.3].map((x, i) => snede(x, [.46, .5, .64, .68][i], [.5, .66, .8, .6][i], [.05, .08, .1, .06][i], .02, 2.2, { n: 12 })), [.03, .033, .04]); piloot(wie, 3.7, .42, 0, [.85, .86, .88], [.1, .14, .08]);
  const mesh = samen(b, l, { roughness: .42, metalness: .35 }), hoogte = roer(g, mesh.material, -4.75, .02, 0, q => vleugels(q, {}, { wortel: [[.95, .7], [.95, -1.25]], tip: [[3.0, -.85], [3.0, -1.6]], d0: .1, d1: .04, n: 3, kl: [.1, .12, .15], zet: (s, k, d, w) => [k, d, w * s] })), rol = [1, -1].map(s => roer(g, mesh.material, -2.95, .05, s * 3.2, q => q.vleugel({ wortel: [[-1.5, 0], [-1.5, -.5]], tip: [[1.4, .1], [1.4, -.28]], d0: .07, d1: .05, n: 2, kl: [.1, .12, .15], plaats: (z, k, d) => [k - .1, d, s * z] })));
  const ruit = kap([[5.75, .44, .3, .02], [5.2, .48, .66, .3], [4.5, .54, .82, .56], [3.7, .6, .84, .62], [2.9, .66, .76, .42], [2.1, .7, .46, .05]], glas(0x9a6a18, .45));
  // vlam: twee kegels die naar achteren uitdoven
  const vc = document.createElement('canvas'); vc.width = 4; vc.height = 128; const q = vc.getContext('2d'), gr = q.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#fff'); gr.addColorStop(.18, '#ffd9a0'); gr.addColorStop(.45, '#ff7a28'); gr.addColorStop(1, '#000'); q.fillStyle = gr; q.fillRect(0, 0, 4, 128); q.globalCompositeOperation = 'lighter'; for (let i = 0; i < 5; i++) { q.fillStyle = `rgba(150,190,255,${.55 - i * .1})`; q.fillRect(0, 14 + i * 17, 4, 5); } const vt = new T.CanvasTexture(vc); vt.colorSpace = T.SRGBColorSpace;
  const vlam = new T.Group(); vlam.position.set(-6.3, .02, 0); for (const [r, h] of [[.4, 3.4], [.24, 2.4]]) { const m = new T.Mesh(new T.CylinderGeometry(r, r * .22, h, 16, 1, true).translate(0, -h / 2, 0).rotateZ(-Math.PI / 2), new T.MeshBasicMaterial({ map: vt, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, toneMapped: false })); m.renderOrder = 3; vlam.add(m); }
  inzittenden(ruit, wie); g.add(mesh, ruit, vlam); g.userData = { vlam, hoogte, rol, ruit, oog: [4.15, 1.0, 0], uitlaat: [-6.8, .02, 0], tippen: [[-2.6, .05, 5.2], [-2.6, .05, -5.2]], onder: 1.3, lampen: [lamp(0xff2010, -1.9, .1, -5.2, .6), lamp(0x18ff50, -1.9, .1, 5.2, .6), lamp(0xffffff, -5.5, 2.5, 1.9, 1)] }; g.add(...g.userData.lampen); return g;
}

function dubbel(maat) {
  const l = lak({ x0: -4.4, x1: 2.8, y0: -.9, y1: 1.6, sp: 4.7, k0: -.3, k1: 1.7, maat }), g = new T.Group(), b = new Bouw(), wie = new Bouw(), RL = ['r', 'l'], BO = ['b', 'o'], RD = '#b3161b', CR = '#f3e9cf', W = [.86, .8, .62], RK = [.44, .008, .01];
  l.vul(RL, RD); l.vlak(RL, [[1.9, .1], [-1, .16], [-4.4, .3], [-4.4, .16], [-1, -.04], [1.9, -.12]], CR); l.vlak(RL, [[-2.9, 1.6], [-3.7, .3], [-4.4, .3], [-4.4, 1.6]], CR); l.tekst(RL, NAAM, -1.62, .06, .15, RD, { dik: 700 }); l.tekst(RL, '6', -3.72, .74, .5, RD); l.naad(RL, [[1.9, -1, 1.9, 1], [1.1, -1, 1.1, 1], [-.9, -1, -.9, 1]]);
  l.vul(BO, RD); for (const s of [1, -1]) { for (let i = 0; i < 4; i++) l.vlak(['b'], [[s * (2.5 + i * .55), 1.7], [s * (2.78 + i * .55), 1.7], [s * (2.78 + i * .55), -.3], [s * (2.5 + i * .55), -.3]], CR); for (let i = 0; i < 9; i++) l.naad(BO, [[s * (.45 + i * .5), 1.7, s * (.45 + i * .5), -.3]]); } l.tekst(['o'], 'PH-GYN', 0, .72, .8, CR);
  romp(b, [[1.95, 0, 1.04, .52, .52], [1.5, 0, 1.06, .53, .54, 2.1], [.6, 0, .98, .5, .54, 2.4], [-.5, .02, .92, .48, .5, 2.6], [-1.6, .06, .72, .4, .4, 2.6], [-2.8, .13, .44, .28, .26, 2.4], [-3.8, .2, .18, .18, .14, 2.2], [-4.05, .22, .05, .1, .08]], l);
  b.romp([[2.62, .4], [2.68, .5], [2.5, .56], [1.96, .57], [1.86, .53]].map(([x, r]) => snede(x, 0, 2 * r, r, r, 2, { n: 24 })), W); b.dop(snede(2.5, 0, .92, .46, .46, 2, { n: 24 }), DONKER, [0, 0, 0]); for (let i = 0; i < 9; i++) { const h = i / 9 * 6.283; b.buis([2.52, Math.cos(h) * .12, Math.sin(h) * .12], [2.52, Math.cos(h) * .43, Math.sin(h) * .43], .085, .075, METAAL, 8); } b.buis([2.4, 0, 0], [2.7, 0, 0], .15, .1, STAAL, 12);
  const bv = { wortel: [[0, 1.55], [0, .12]], tip: [[4.45, 1.4], [4.45, .2]], d0: .15, d1: .12, n: 8 }, BOVEN = 1.32, ONDER = -.36; vleugels(b, { uvB: l.uvB, uvO: () => l.uvO([.2, 0, 4.62]) }, { ...bv, zet: (s, k, d, q) => [k, BOVEN + d + s * .02, q * s] }); vleugels(b, l, { ...bv, wortel: [[.35, 1.05], [.35, -.28]], tip: [[4.2, .92], [4.2, -.2]], zet: (s, k, d, q) => [k, ONDER + d + s * .035, q * s] });
  for (const s of [1, -1]) { for (const x of [1.2, .35]) { b.buis([x - .4, ONDER + .15, s * 3.3], [x, BOVEN + .07, s * 3.3], .035, .035, W, 6); b.buis([x - .1, .4, s * .42], [x, BOVEN, s * .62], .032, .032, W, 6); } for (const [p, q] of [[[.4, ONDER + .05, s * .55], [.8, BOVEN + .04, s * 3.25]], [[.4, BOVEN, s * .65], [.4, ONDER + .12, s * 3.25]]]) b.buis(p, q, .009, .009, [.55, .55, .56], 4, false); b.wiel(1.15, -1.12, s * .78, .3, .12, RUBBER, RK); b.buis([1.35, -.42, s * .34], [1.17, -1.1, s * .72], .04, .035, W, 6); b.buis([.65, -.42, s * .34], [1.13, -1.1, s * .72], .035, .035, W, 6); } b.buis([1.15, -1.12, -.72], [1.15, -1.12, .72], .03, .03, STAAL, 6); b.wiel(-3.75, -.12, 0, .1, .06); b.buis([-3.6, .08, 0], [-3.74, -.1, 0], .025, .02, STAAL, 6);
  b.vleugel({ wortel: [[.25, -3.0], [.25, -4.05]], tip: [[1.28, -3.55], [1.28, -4.2]], d0: .08, d1: .04, plaats: (h, k, d) => [k, h, d], uvB: l.uvKant(1), uvO: l.uvKant(-1) }); vleugels(b, {}, { wortel: [[.06, -2.95], [.06, -3.6]], tip: [[1.45, -3.2], [1.45, -3.62]], d0: .06, d1: .04, n: 3, kl: RK, zet: (s, k, d, q) => [k, .26 + d, q * s] });
  for (const x of [.15, -.95]) { const R = Array.from({ length: 16 }, (_, k) => { const h = k / 16 * 6.283; return [x + Math.cos(h) * .36, .5 - Math.abs(Math.cos(h)) * .02, Math.sin(h) * .3]; }); b.dop(R.map(([a, y, z]) => [a, y - .015, z * .92]), [.02, .015, .012], [x, 0, 0]); for (let i = 0; i < 16; i++) b.buis(R[i], R[(i + 1) % 16], .035, .035, LEER, 6, false); } piloot(wie, -1.0, .2, 0, [.25, .1, .035], [.9, .86, .75]);
  const mesh = samen(b, l, { roughness: .4, metalness: .04 }), hoogte = roer(g, mesh.material, -3.58, .26, 0, q => vleugels(q, {}, { wortel: [[.08, 0], [.08, -.4]], tip: [[1.4, -.02], [1.4, -.3]], d0: .05, d1: .03, n: 3, kl: W, zet: (s, k, d, w) => [k, d, w * s] })), rol = [1, -1].map(s => roer(g, mesh.material, -.2, ONDER + .12, s * 3.0, q => q.vleugel({ wortel: [[-1, 0], [-1, -.3]], tip: [[1, 0], [1, -.28]], d0: .05, d1: .04, n: 2, kl: W, plaats: (z, k, d) => [k, d + z * .035, s * z] })));
  const ruitG = new Bouw(); for (const x of [.52, -.58]) ruitG.voeg([[x, .47, -.26], [x, .47, .26], [x - .16, .74, .2], [x - .16, .74, -.2]], Array(4).fill(WIT), [0, 1, 2, 0, 2, 3]); const ruit = new T.Mesh(ruitG.klaar(), glas(0xbfd4e4, .35)), prop = new T.Group(); prop.position.set(2.78, 0, 0); const n = new Bouw(); n.romp([[-.06, .13], [.06, .12], [.16, .04]].map(([x, r]) => snede(x, 0, 2 * r, r, r, 2, { n: 12 })), METAAL); const sch = schijf(1.16, 2, '#f3c400'); prop.add(new T.Mesh(n.klaar(), mesh.material), sch);
  inzittenden(ruit, wie); g.add(mesh, ruit, prop); g.userData = { prop, hoogte, rol, ruit, oog: [-.95, 1.0, 0], uitlaat: [-4, .15, 0], tippen: [[.1, 1.4, 4.4], [.1, 1.4, -4.4]], onder: 1.42, lampen: [] }; return g;
}
function heli(maat) {
  const l = lak({ x0: -5.6, x1: 3.6, y0: -1.1, y1: 2.3, sp: 1.5, k0: -1.5, k1: 1.5, maat }), g = new T.Group(), b = new Bouw(), wie = new Bouw(), RL = ['r', 'l'], BO = ['b', 'o'], BL = '#0b3f9e', OR = '#ff6a00';
  l.vul(RL, '#f4f6f9'); l.vlak(RL, [[3.6, -1.1], [3.6, -.15], [1.2, -.2], [-1.8, .05], [-5.6, .55], [-5.6, -1.1]], BL);
  l.vlak(RL, [[3.6, -.15], [3.6, -.02], [1.2, -.06], [-1.8, .19], [-5.6, .69], [-5.6, .55], [-1.8, .05], [1.2, -.2]], OR);
  l.tekst(RL, 'PH-NGH', -2.6, .35, .28, BL);
  l.vul(BO, '#f4f6f9');
  // Cabine-romp
  romp(b, [[2.55, -.08, .65, .36, .34, 2.2], [2.25, -.02, 1.32, .68, .56, 2.4], [1.5, .06, 1.66, .88, .68, 2.6], [.3, .12, 1.72, .92, .72, 2.7], [-1.1, .16, 1.36, .74, .58, 2.5], [-2.1, .28, .66, .38, .3, 2.2], [-3.8, .44, .4, .22, .2, 2.1], [-5.25, .58, .28, .16, .15, 2]], l);
  // Staartvin
  b.vleugel({ wortel: [[.6, -4.45], [.6, -5.45]], tip: [[1.95, -5.05], [1.95, -5.65]], d0: .14, d1: .06, plaats: (h, k, d) => [k, h, d], uvB: l.uvKant(1), uvO: l.uvKant(-1) });
  // Horizontale stabilo op de staart
  vleugels(b, {}, { wortel: [[.1, -3.55], [.1, -4.0]], tip: [[.95, -3.65], [.95, -3.95]], d0: .06, d1: .04, n: 3, kl: [1, .35, 0], zet: (s, k, d, q) => [k, .5 + d, q * s] });
  // Landingsgestel (skids)
  for (const s of [1, -1]) {
    b.buis([1.75, -.98, s * .92], [-1.55, -.98, s * .92], .055, .055, STAAL, 8);
    b.buis([1.75, -.98, s * .92], [2.15, -.82, s * .92], .055, .04, STAAL, 8, false);
    b.buis([.95, -.42, s * .62], [.95, -.96, s * .92], .042, .042, STAAL, 6);
    b.buis([-.85, -.4, s * .6], [-.85, -.96, s * .92], .042, .042, STAAL, 6);
  }
  // Rotorhuis & mast
  b.buis([0, .92, 0], [0, 1.56, 0], .14, .11, DONKER, 12);
  piloot(wie, .78, -.1, .32, [.9, .9, .92], [.05, .15, .5]); piloot(wie, .78, -.1, -.32, [.15, .2, .28], [.9, .35, .05]);
  const mesh = samen(b, l, { roughness: .34, metalness: .16 });
  const ruit = kap([[2.55, .08, .66, .04], [2.2, .12, 1.28, .48], [1.45, .16, 1.62, .72], [.75, .22, 1.54, .68], [.2, .3, 1.22, .38]], glas(0x1f3954, .46));
  // Hoofdrotor (4 bladen + wazige rotorschijf)
  const rotor = new T.Group(); rotor.position.set(0, 1.58, 0);
  const bladMat = new T.MeshStandardMaterial({ color: 0x22262c, roughness: .42, metalness: .25 });
  const tipMat = new T.MeshStandardMaterial({ color: 0xff6a00, roughness: .38 });
  for (let i = 0; i < 4; i++) {
    const arm = new T.Group(); arm.rotation.y = i * Math.PI / 2;
    const blad = new T.Mesh(new T.BoxGeometry(4.6, .035, .22), bladMat); blad.position.x = 2.4; blad.castShadow = true;
    const tip = new T.Mesh(new T.BoxGeometry(.45, .038, .225), tipMat); tip.position.x = 4.55;
    arm.add(blad, tip); rotor.add(arm);
  }
  const hSch = schijf(4.75, 4, '#ff6a00'); hSch.rotation.set(0, 0, Math.PI / 2); hSch.position.y = -.02; rotor.add(hSch);
  // Staartrotor
  const staartRotor = new T.Group(); staartRotor.position.set(-5.35, 1.32, .22);
  for (let i = 0; i < 2; i++) {
    const sb = new T.Mesh(new T.BoxGeometry(.09, 1.22, .03), bladMat); sb.rotation.z = i * Math.PI / 2; staartRotor.add(sb);
  }
  inzittenden(ruit, wie); g.add(mesh, ruit, rotor, staartRotor);
  g.userData = { rotor, staartRotor, ruit, oog: [.85, .58, 0], uitlaat: [-1.45, .95, 0], tippen: [[0, 1.55, 4.7], [0, 1.55, -4.7]], onder: 1.04, lampen: [lamp(0xff2010, .4, .2, -.88, .5), lamp(0x18ff50, .4, .2, .88, .5), lamp(0xffffff, -5.45, 1.95, 0, .9)] };
  g.add(...g.userData.lampen); return g;
}
const MAAK = { sport, jet, biplane: dubbel, heli }, klaar = {};
/** het toestel met deze naam; wordt pas gebouwd als het nodig is */
export function toestel(id, maat = 2048) { return klaar[id] ||= MAAK[id](maat); }
/** roeren, schroef, vlam en lampen laten meebewegen. s: { rol, neus, gas, boost, toeren, t } */
export function beweeg(g, s) { const u = g.userData; if (u.hoogte) u.hoogte.rotation.z = -s.neus * .42; u.rol?.forEach((r, i) => { r.rotation.z = (i ? 1 : -1) * -s.rol * .4; }); if (u.prop) u.prop.rotation.x = s.toeren; if (u.rotor) u.rotor.rotation.y = s.toeren * .55; if (u.staartRotor) u.staartRotor.rotation.z = s.toeren * 2.1; if (u.vlam) { const k = s.boost ? 1.5 + Math.random() * .35 : .28 + s.gas * .5 + Math.random() * .05; u.vlam.scale.set(k, s.boost ? 1.12 : .8, s.boost ? 1.12 : .8); } u.lampen.forEach((l, i) => { l.visible = i < 2 || (s.t * 1.1 % 1) < .08; }); }
