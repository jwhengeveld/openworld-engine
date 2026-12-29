// Natuurkunde van losse voorwerpen: vallen, stuiteren, rollen, omvallen, drijven en tot rust komen. Kent alleen getallen, geen beeld.
// Een voorwerp o heeft een soort s, het midden (x, y, z), snelheid (vx, vy, vz), stand q (quaternion) en draaisnelheid w.
// De soort zegt: vorm 'bol' | 'doos' | 'rol' (rechtopstaande cilinder), maat [halve lengte, halve hoogte, halve breedte] en hoe het zich gedraagt.

const G0 = 9.8,
  ZACHT = new Set([10, 11, 12, 13, 16, 23]);
/** wat een soort niet opgeeft */
export const GEWOON = {
  vorm: 'doos',
  maat: [0.2, 0.2, 0.2],
  kg: 1,
  stuiter: 0.3,
  glij: 0.55,
  rol: 0.5,
  lucht: 0.05,
  zwaar: 1,
  zweef: 0,
  drijft: true,
  staat: 0.72,
};

/** hoe ver een plaatselijke as (0, 1, 2) omhoog wijst: 1 recht op, 0 plat, -1 ondersteboven */
export function omhoog(o, as) {
  const [x, y, z, w] = o.q;
  return as === 0 ? 2 * (x * y + w * z) : as === 1 ? 1 - 2 * (x * x + z * z) : 2 * (y * z - w * x);
}
/** staat het voorwerp zoals het hoort? Een soort met `omkeerbaar` mag ook op zijn kop */
export const staatRecht = o => omhoog(o, 1) > 0.8 || (!!o.s.omkeerbaar && omhoog(o, 1) < -0.8);
/** richting van een plaatselijke as in de wereld */
function richting(o, as) {
  const [x, y, z, w] = o.q;
  return as === 0
    ? [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)]
    : as === 1
      ? [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]
      : [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)];
}
/** hoogte van het midden boven de vloer als het voorwerp in deze stand ligt */
export function steun(o) {
  const { vorm, maat: m } = o.s;
  if (vorm === 'bol') return m[0];
  const u = Math.abs(omhoog(o, 1));
  if (vorm === 'rol') return u * m[1] + Math.sqrt(Math.max(0, 1 - u * u)) * m[0];
  return Math.abs(omhoog(o, 0)) * m[0] + u * m[1] + Math.abs(omhoog(o, 2)) * m[2];
}
/** straal waarmee het tegen muren en andere dingen komt */
export const straal = s => (s.vorm === 'doos' ? Math.min(Math.hypot(s.maat[0], s.maat[2]) * 0.85, 0.75) : s.maat[0]);

function draai(o, dt) {
  const [a, b, c] = o.w,
    q = o.q;
  if (!(a || b || c)) return;
  const [x, y, z, w] = q,
    h = dt / 2;
  q[0] = x + h * (a * w + b * z - c * y);
  q[1] = y + h * (b * w + c * x - a * z);
  q[2] = z + h * (c * w + a * y - b * x);
  q[3] = w + h * (-a * x - b * y - c * z);
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  for (let i = 0; i < 4; i++) q[i] /= l;
}
/** op de grond wil een doos plat op een kant liggen, en een rol staan of op zijn zij liggen */
function legPlat(o, dt) {
  let as = 1,
    u = omhoog(o, 1),
    kant = 1;
  if (o.s.vorm === 'doos') {
    const L = [omhoog(o, 0), u, omhoog(o, 2)];
    if (Math.abs(u) < o.s.staat) as = Math.abs(L[0]) > Math.abs(L[2]) ? 0 : 2;
    u = L[as];
    kant = Math.sign(u) || 1;
  } else kant = Math.abs(u) > o.s.staat ? Math.sign(u) || 1 : -u;
  const a = richting(o, as),
    k = 34 * kant * dt,
    rem = Math.exp(-3.2 * dt);
  o.w[0] = (o.w[0] - a[2] * k) * rem;
  o.w[1] *= Math.exp(-4 * dt);
  o.w[2] = (o.w[2] + a[0] * k) * rem;
}
/** remt v met a meter per seconde kwadraat af, zonder voorbij stilstand te gaan */
const rem = (o, a, dt) => {
  const v = Math.hypot(o.vx, o.vz),
    k = v > 0 ? Math.max(0, v - a * dt) / v : 0;
  o.vx *= k;
  o.vz *= k;
};
function overDeGrond(o, g, W, dt) {
  const s = o.s,
    zacht = ZACHT.has(g.c) ? 2.4 : 1;
  if (s.vorm === 'bol') {
    const d = 0.35,
      hx = (W.grond(o.x + d, o.z, o.y + 0.2).h - W.grond(o.x - d, o.z, o.y + 0.2).h) / (2 * d),
      hz = (W.grond(o.x, o.z + d, o.y + 0.2).h - W.grond(o.x, o.z - d, o.y + 0.2).h) / (2 * d),
      hel = Math.hypot(hx, hz),
      wr = s.rol * zacht + (o.t > 15 ? (o.t - 15) * 0.5 : 0);
    if (hel < 0.9 && (hel * G0 * 0.7 > wr || Math.hypot(o.vx, o.vz) > 0.3)) {
      o.vx -= hx * G0 * 0.7 * dt;
      o.vz -= hz * G0 * 0.7 * dt;
    }
    rem(o, wr, dt);
    o.w[0] = o.vz / s.maat[0];
    o.w[1] *= Math.exp(-2 * dt);
    o.w[2] = -o.vx / s.maat[0];
    return;
  }
  const u = Math.abs(omhoog(o, 1));
  legPlat(o, dt);
  if (s.vorm === 'rol' && u < 0.35) {
    // op zijn zij: dwars op de as rolt hij door, langs de as schuift hij
    const a = richting(o, 1),
      l = Math.hypot(a[0], a[2]) || 1,
      ax = a[0] / l,
      az = a[2] / l;
    let langs = o.vx * ax + o.vz * az,
      dwars = -o.vx * az + o.vz * ax;
    langs = Math.sign(langs) * Math.max(0, Math.abs(langs) - s.glij * G0 * dt);
    dwars = Math.sign(dwars) * Math.max(0, Math.abs(dwars) - s.rol * zacht * dt);
    o.vx = langs * ax - dwars * az;
    o.vz = langs * az + dwars * ax;
    const k = Math.min(1, dt * 14),
      r = dwars / s.maat[0];
    o.w[0] += (r * ax - o.w[0]) * k * Math.abs(ax);
    o.w[2] += (r * az - o.w[2]) * k * Math.abs(az);
    return;
  }
  rem(o, s.glij * G0 * (zacht > 1 ? 1.3 : 1), dt);
}
/** in het water: drijven en langzaam uitdeinen, of zinken tot het uit het zicht is */
function inWater(o, vlak, dt) {
  const s = o.s,
    hh = steun(o);
  o.vx *= Math.exp(-1.1 * dt);
  o.vz *= Math.exp(-1.1 * dt);
  for (let i = 0; i < 3; i++) o.w[i] *= Math.exp(-2.2 * dt);
  if (s.drijft) {
    o.vy = (o.vy + (vlak + hh * 0.35 - o.y) * 22 * dt) * Math.exp(-3.6 * dt);
    o.y += o.vy * dt;
    if (s.vorm !== 'bol') legPlat(o, dt);
  } else {
    o.vy += (-0.7 - o.vy) * Math.min(1, dt * 5);
    o.y += o.vy * dt;
    if (o.y < vlak - hh - 1) o.gezonken = true;
  }
}

/** Eén stap van dt seconden. W levert de wereld: grond(x, z, y) -> { h, c }, water(g), muur(p, r, y, h) -> bool, en zw (zwaartekracht, 1 = gewoon).
 *  Geeft terug hoe hard het de vloer (klap) of een muur (muur) raakte en of het net te water ging (plons), alles in m/s. */
const UIT = { klap: 0, muur: 0, plons: 0 };
export function beweeg(o, dt, W) {
  const s = o.s,
    r = Math.max(0.1, straal(s)),
    n = Math.min(12, Math.ceil((Math.hypot(o.vx, o.vy, o.vz) * dt) / (r * 0.9)) || 1),
    h = dt / n;
  UIT.klap = UIT.muur = UIT.plons = 0;
  o.t += dt;
  let opGrond = false;
  for (let i = 0; i < n; i++) {
    const vh = Math.hypot(o.vx, o.vz),
      hh = steun(o),
      k = Math.exp(-s.lucht * h),
      mag = Math.min(0.5, 0.18 + hh);
    if (!o.nat) o.vy -= G0 * (W.zw || 1) * s.zwaar * (1 - Math.min(0.88, s.zweef * vh * vh)) * h;
    o.vx *= k;
    o.vy *= k;
    o.vz *= k;
    const p = { x: o.x + o.vx * h, z: o.z + o.vz * h };
    let g = W.grond(p.x, p.z, o.y - hh + 0.3);
    if (!W.water(g) && g.h > o.y - hh + mag) {
      // een kade, stoep of trap die te hoog is: terug
      UIT.muur = Math.max(UIT.muur, vh);
      o.vx *= -0.35;
      o.vz *= -0.35;
      p.x = o.x;
      p.z = o.z;
      g = W.grond(p.x, p.z, o.y - hh + 0.3);
    }
    const x0 = p.x,
      z0 = p.z;
    if (W.muur(p, r, o.y - hh, hh * 2)) {
      const dx = p.x - x0,
        dz = p.z - z0,
        l = Math.hypot(dx, dz);
      if (l > 1e-5) {
        const vn = (o.vx * dx + o.vz * dz) / l;
        if (vn < 0) {
          UIT.muur = Math.max(UIT.muur, -vn);
          o.vx -= ((1 + s.stuiter * 0.8) * vn * dx) / l;
          o.vz -= ((1 + s.stuiter * 0.8) * vn * dz) / l;
        }
      }
      if (l > 0.6 + r) {
        p.x = o.x;
        p.z = o.z;
      }
      g = W.grond(p.x, p.z, o.y - hh + 0.3);
    }
    o.x = p.x;
    o.z = p.z;
    if (W.water(g)) {
      o.gc = g.c;
      if (!o.nat) {
        o.y += o.vy * h;
        draai(o, h);
        opGrond = false;
        if (o.y - hh > g.h) continue;
        UIT.plons = Math.max(0.5, -o.vy);
        o.nat = true;
        o.vy *= 0.4;
      }
      inWater(o, g.h, h);
      draai(o, h);
      opGrond = s.drijft;
      continue;
    }
    o.nat = false;
    o.y += o.vy * h;
    if (o.y - hh <= g.h + 0.004) {
      o.y = g.h + hh;
      o.gc = g.c;
      opGrond = true;
      if (o.vy < 0) {
        const v = -o.vy,
          op = v * s.stuiter * (ZACHT.has(g.c) ? 0.75 : 1);
        if (v > 0.6) UIT.klap = Math.max(UIT.klap, v);
        o.vy = op > 0.45 ? op : 0;
        if (o.vy && s.vorm !== 'bol') rem(o, v * 0.35, 1);
      }
      if (!o.vy) overDeGrond(o, g, W, h);
    } else opGrond = false;
    draai(o, h);
    const vloer = g.h + steun(o);
    if (o.y < vloer) o.y = vloer;
  }
  // tot rust: even stil is slapen, dan wordt er niets meer gerekend tot iemand het aanraakt
  const stil =
    opGrond && Math.abs(o.vy) < 0.08 && Math.hypot(o.vx, o.vz) < 0.09 && Math.hypot(o.w[0], o.w[1], o.w[2]) < 0.35;
  o.stil = stil ? o.stil + dt : 0;
  if (o.stil > (o.nat ? 1.5 : 0.35)) {
    o.slaapt = true;
    o.vx = o.vy = o.vz = o.stil = o.t = 0;
    o.w.fill(0);
  }
  return UIT;
}

/** twee voorwerpen die elkaar raken: het lichte vliegt weg, het zware merkt er weinig van. Geeft de snelheid van de klap */
export function bots(a, b) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    d = Math.hypot(dx, dz),
    R = straal(a.s) + straal(b.s);
  if (d >= R || d < 1e-4 || Math.abs(a.y - b.y) > steun(a) + steun(b)) return 0;
  const nx = dx / d,
    nz = dz / d,
    ma = a.s.kg,
    mb = b.s.kg,
    vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  a.x -= (nx * (R - d) * mb) / (ma + mb);
  a.z -= (nz * (R - d) * mb) / (ma + mb);
  if (vn <= 0.05) return 0;
  const j = (1.4 * vn) / (1 / ma + 1 / mb);
  a.vx -= (nx * j) / ma;
  a.vz -= (nz * j) / ma;
  b.vx += (nx * j) / mb;
  b.vz += (nz * j) / mb;
  const om = Math.min(9, (j / mb) * 1.6);
  if (b.s.vorm !== 'bol' && om > 0.8) {
    b.vy = Math.max(b.vy, om * 0.22);
    b.w[0] += nz * om;
    b.w[2] -= nx * om;
  }
  return vn;
}
