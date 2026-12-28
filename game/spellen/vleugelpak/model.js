// De spullen van het vleugelpak: de helikopter, het doek tussen armen, romp en benen, de matrasparachute, de helm en de landingsdoelen. Alles wordt bij het laden één keer gemaakt.
import * as T from 'three';

const stof = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .6, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0, schaduw = true) => { const q = new T.Mesh(g, m); q.position.set(x, y, z); q.castShadow = schaduw; return q; };
/** een staaf van a naar b */
function staaf(a, b, r, m, r2 = r) { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), q = mesh(new T.CylinderGeometry(r2, r, d.length(), 8), m); q.position.copy(A).addScaledVector(d, .5); q.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return q; }

/** neus naar +x, de open deur links (−z). Je staat op de rand bij deurplek */
export const DEURPLEK = [.1, -1.02, -1.38];
export function helikopter() {
  const g = new T.Group(), rood = stof(0xc4352a, { roughness: .35 }), wit = stof(0xe8e6df, { roughness: .4 }), donker = stof(0x1b2026, { roughness: .5 }), ruit = stof(0x1d2c38, { roughness: .12, metalness: .5 }), grijs = stof(0x8d939a, { roughness: .4, metalness: .6 });
  const bol = new T.SphereGeometry(1, 24, 16), romp = mesh(bol, rood, 0, 0, 0); romp.scale.set(2.3, 1.15, 1.08); const neus = mesh(bol, ruit, 1.28, .12, 0); neus.scale.set(1.12, .82, .9); const band = mesh(bol, wit, -.1, -.42, 0); band.scale.set(2.24, .62, 1.09);
  g.add(romp, neus, band);
  // de schuifdeur staat open: een donker gat met de deur naar achteren geschoven
  g.add(mesh(new T.BoxGeometry(1.25, 1.25, .1), donker, .1, -.02, -1.06, false), mesh(new T.BoxGeometry(1.1, 1.2, .06), rood, -1.2, -.02, -1.06), mesh(new T.BoxGeometry(.72, .48, .08), ruit, -1.2, .2, -1.07, false));
  g.add(staaf([-1.7, .25, 0], [-5.4, .55, 0], .42, rood, .16), mesh(new T.BoxGeometry(.55, 1.15, .1), wit, -5.45, .95, 0), mesh(new T.BoxGeometry(.5, .08, 1.7), rood, -4.6, .5, 0));
  for (const z of [-1.05, 1.05]) { g.add(staaf([-1.5, -1.62, z], [1.7, -1.62, z], .07, grijs), staaf([1.7, -1.62, z], [2.1, -1.42, z], .07, grijs), staaf([.9, -1.6, z], [.6, -.8, z * .7], .055, grijs), staaf([-.8, -1.6, z], [-.6, -.8, z * .7], .055, grijs)); }
  g.add(mesh(new T.BoxGeometry(1.7, .09, .42), grijs, .15, -1.12, -1.25));
  const rotor = new T.Group(); rotor.position.set(-.1, 1.62, 0); g.add(mesh(new T.CylinderGeometry(.14, .2, .6, 10), grijs, -.1, 1.3, 0), rotor);
  const blad = new T.BoxGeometry(5.1, .035, .28); for (let i = 0; i < 4; i++) { const arm = new T.Group(); arm.rotation.y = i * Math.PI / 2; arm.add(mesh(blad, donker, 2.65, 0, 0, false)); rotor.add(arm); }
  const waas = mesh(new T.CircleGeometry(5.2, 40), new T.MeshBasicMaterial({ color: 0x23282d, transparent: true, opacity: .1, depthWrite: false, side: T.DoubleSide }), 0, .01, 0, false); waas.rotation.x = -Math.PI / 2; rotor.add(waas);
  const staart = new T.Group(); staart.position.set(-5.5, .75, .2); for (let i = 0; i < 2; i++) { const b = mesh(new T.BoxGeometry(1.5, .14, .04), donker, 0, 0, 0, false); b.rotation.z = i * Math.PI / 2; staart.add(b); } g.add(staart);
  g.userData = { rotor, staart }; return g;
}

/** het doek tussen armen, romp en benen: zes driehoeken die elk beeld aan de botten worden gehangen */
export function vleugeldoek() {
  const g = new T.BufferGeometry(), P = new T.BufferAttribute(new Float32Array(18 * 3), 3), K = new Float32Array(18 * 3), A = new T.Color(0x1f5fbf), B = new T.Color(0xf08a1d), N = new T.BufferAttribute(new Float32Array(18 * 3), 3);
  for (let i = 0; i < 18; i++) (i >= 12 ? B : A).toArray(K, i * 3); P.setUsage(T.DynamicDrawUsage); g.setAttribute('position', P); g.setAttribute('normal', N); g.setAttribute('color', new T.BufferAttribute(K, 3));
  const m = mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: T.DoubleSide })); m.frustumCulled = false; return m;
}
export function helm() { const g = new T.Group(); const b = mesh(new T.SphereGeometry(.145, 16, 12, 0, Math.PI * 2, 0, Math.PI * .58), stof(0xf4f2ec, { roughness: .25 })); b.rotation.z = .3; g.add(b); g.matrixAutoUpdate = false; return g; }

/** matras van negen cellen in een boog, met lijnen naar het harnas op (0, 0, 0). x = vooruit */
export function parachute() {
  const g = new T.Group(), doek = new T.Group(), kl = [0xf08a1d, 0xf2efe6, 0x1f5fbf].map(c => stof(c, { roughness: .65, side: T.DoubleSide })), R = 6.2, H = 5.6, N = 9, stap = .135, lijn = [];
  const cel = new T.BoxGeometry(2.7, .34, R * stap * .99); const P = cel.attributes.position; for (let i = 0; i < P.count; i++) if (P.getX(i) < 0) P.setY(i, P.getY(i) * .25); cel.computeVertexNormals();
  for (let i = 0; i < N; i++) { const a = (i - (N - 1) / 2) * stap, q = mesh(cel, kl[[0, 0, 1, 2, 2, 2, 1, 0, 0][i]], 0, H - R + R * Math.cos(a), R * Math.sin(a)); q.rotation.x = a; doek.add(q); }
  for (let i = 0; i <= N; i += 1) { const a = (i - N / 2) * stap, y = H - R + R * Math.cos(a) - .15, z = R * Math.sin(a); for (const x of [1.1, -.9]) lijn.push(x, y, z, 0, .75, Math.sign(z) * .25); }
  lijn.push(0, .75, .25, 0, 0, .2, 0, .75, -.25, 0, 0, -.2);
  const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(lijn, 3)); const lijnen = new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0x23282d }));
  g.add(doek, lijnen); g.userData = { doek, lijnen }; return g;
}

/** een doel op de grond: ringen om en om, het midden telt het zwaarst */
export function doel() {
  const g = new T.Group(), wit = stof(0xf2efe6, { roughness: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), oranje = stof(0xe8641a, { roughness: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  [[7.5, 9, oranje], [5.6, 7.5, wit], [3.7, 5.6, oranje], [1.8, 3.7, wit], [0, 1.8, oranje]].forEach(([a, b, m]) => { const q = mesh(new T.RingGeometry(a, b, 40), m, 0, 0, 0, false); q.rotation.x = -Math.PI / 2; q.receiveShadow = true; g.add(q); });
  // een vlag naast het doel: ook van opzij te vinden
  g.add(staaf([9.6, 0, 0], [9.6, 4, 0], .05, wit)); const v = mesh(new T.PlaneGeometry(1.5, .85), new T.MeshStandardMaterial({ color: 0xe8641a, side: T.DoubleSide }), 10.35, 3.5, 0, false); g.add(v); return g;
}
