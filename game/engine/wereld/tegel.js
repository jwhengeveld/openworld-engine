// Een tegel van de stad uitpakken tot netten: grond, gebouwen, bomen. Draait in een hulpdraad, dus zonder beeldscherm.
import { EIGENPAND, inGat } from '../kern/stad.js';
import { vlak16, vlak8, Pak } from './tegel/pak.js';
import { trapgevels, zijgevel, gevels } from './tegel/gevels.js';
import { bijPerron, zonderPerronmuur, zonderEigen, spoorbed, zonderMuur } from './tegel/spoor.js';
import { voortuinen, hekGeo, achtertuin } from './tegel/tuinen.js';
import { deuren } from './tegel/deuren.js';
import { tongWeg, tunnelVrij, openMonden } from './tegel/tunnel.js';
export { vlak16, vlak24, vlak8, rij, uitpak, gLay, gSc, Pak } from './tegel/pak.js';

/** geeft aan of punt x, z in een gebied met een eigen pand ligt */
export const eigen = (x, z) => inGat(EIGENPAND, x, z);
/** een tegelbestand helemaal uitpakken: tekenklare buffers, muren, hekken, struiken en rasters. ox/oy = midden van de tegel */
export function tegelUit(buf) {
  const p = new Pak(buf),
    { ix, iy } = p.h,
    ox = (ix + 0.5) * 250,
    oy = (iy + 0.5) * 250,
    t = { ix, iy, ox, oz: -oy, perron: bijPerron(ox, -oy) },
    hoogte = (g, st) => {
      const s = new Int16Array(g.v),
        n = s.length,
        q = st / 2;
      let a = 32767,
        b = -32768,
        m = 0;
      for (let i = 0; i < n; i += q) {
        const z = s[i + 2];
        if (z < a) a = z;
        if (z > b) b = z;
        const x = Math.abs(s[i]),
          y = Math.abs(s[i + 1]);
        if (x > m) m = x;
        if (y > m) m = y;
      }
      g.y0 = a / 100;
      g.y1 = b / 100;
      g.r = m / 100;
      return g;
    };
  if (p.heeft('grond')) t.grond = hoogte(zonderPerronmuur(p.grond('grond'), ox, -oy, 8), 16);
  if (p.heeft('pand')) t.pand = hoogte(zonderEigen(trapgevels(p.pand('pand')), ox, -oy), 24);
  if (p.heeft('muur')) {
    const [o, , n] = p.deel('muur'),
      a = new Int16Array(n * 6),
      f = (t.muur = new Float32Array(n * 6));
    vlak16(p.b, o, n, 6, a);
    for (let i = 0; i < n; i++) {
      const k = i * 6;
      f[k] = ox + a[k] / 100;
      f[k + 1] = -oy - a[k + 1] / 100;
      f[k + 2] = ox + a[k + 2] / 100;
      f[k + 3] = -oy - a[k + 3] / 100;
      f[k + 4] = a[k + 4] / 100;
      f[k + 5] = a[k + 5] / 100;
    }
    t.muur = zonderMuur(f, ox, -oy);
  }
  if (p.heeft('hek')) {
    const [o, , n] = p.deel('hek'),
      a = new Int16Array(n * 8),
      f = (t.hek = new Float32Array(n * 8));
    vlak16(p.b, o, n, 8, a);
    for (let i = 0; i < n; i++) {
      const k = i * 8;
      f[k] = ox + a[k] / 100;
      f[k + 1] = -oy - a[k + 1] / 100;
      f[k + 2] = a[k + 2] / 100;
      f[k + 3] = ox + a[k + 3] / 100;
      f[k + 4] = -oy - a[k + 4] / 100;
      f[k + 5] = a[k + 5] / 100;
      f[k + 6] = a[k + 6] / 100;
      f[k + 7] = a[k + 7];
    }
  }
  if (p.heeft('struik')) {
    const [o, , n] = p.deel('struik'),
      a = new Int16Array(n * 3),
      b = new Uint8Array(n * 2),
      f = (t.struik = new Float32Array(n * 5));
    vlak8(p.b, vlak16(p.b, o, n, 3, a), n, 2, b);
    for (let i = 0; i < n; i++)
      f.set(
        [ox + a[i * 3] / 50, a[i * 3 + 2] / 100, -oy - a[i * 3 + 1] / 50, b[i * 2] / 80, b[i * 2 + 1] / 255],
        i * 5
      );
  }
  if (t.pand) {
    zijgevel(t);
    gevels(t);
  }
  t.klas = p.ruw('klas');
  if (t.hek) t.hek = achtertuin(t);
  if (p.heeft('top')) t.top = p.ruw('top');
  t.hoogte = p.getallen('hoogte', 127 * 127);
  if (p.heeft('dek')) t.dek = p.getallen('dek', 252 * 252);
  spoorbed(t);
  tongWeg(t);
  tunnelVrij(t);
  openMonden(t, ox, -oy);
  if (t.gevel) {
    deuren(t, t.voet);
    delete t.voet;
    voortuinen(t);
  }
  if (t.hek) t.hekG = hekGeo(t.hek);
  return t;
}
// hekken, muren en hagen: 0 hek, 1 muur, 2 geluidsscherm, 3 haag, 4 schutting, 5 leuning -> punten, normalen, aF = (langs, omhoog, hoogte, soort)
export const DIK = [0, 0.11, 0.08, 0.32, 0.03, 0];
/** alle buffers van een uitgepakte tegel, om zonder kopie door te geven */
export const buffers = t =>
  [
    t.grond?.v,
    t.grond?.ix.buffer,
    t.pand?.v,
    t.pand?.ix.buffer,
    t.muur?.buffer,
    t.hek?.buffer,
    t.struik?.buffer,
    t.gevel?.buffer,
    t.deur?.buffer,
    t.dak?.buffer,
    t.hekG?.p.buffer,
    t.hekG?.n.buffer,
    t.hekG?.f.buffer,
    t.hekG?.ix.buffer,
    t.klas.buffer,
    t.top?.buffer,
    t.hoogte.buffer,
    t.dek?.buffer,
  ].filter(Boolean);
/** blok verre panden: alle tegels in een keer, met het tegelnummer per punt */
export function verUit(buf) {
  const p = new Pak(buf),
    L = p.h.b.map(([ix, iy]) => [
      ix,
      iy,
      zonderEigen(trapgevels(p.pand(ix + '_' + iy)), (ix + 0.5) * 250, -(iy + 0.5) * 250),
    ]);
  let nv = 0,
    ni = 0;
  for (const l of L) {
    nv += l[2].nv;
    ni += l[2].ix.length;
  }
  const v = new Uint32Array(nv * 7),
    ix = new Uint32Array(ni);
  let o = 0,
    q = 0,
    a = 32767,
    b = -32768;
  for (const [x, y, g] of L) {
    const s = new Uint32Array(g.v),
      k = (x + 128) | ((y + 128) << 8),
      h = new Int16Array(g.v);
    for (let i = 0; i < g.nv; i++) {
      const d = (o + i) * 7,
        e = i * 6;
      for (let j = 0; j < 6; j++) v[d + j] = s[e + j];
      v[d + 6] = k;
      const z = h[i * 12 + 2];
      if (z < a) a = z;
      if (z > b) b = z;
    }
    for (let i = 0; i < g.ix.length; i++) ix[q + i] = g.ix[i] + o;
    o += g.nv;
    q += g.ix.length;
  }
  return { v, ix, nv, y0: a / 100, y1: b / 100, tegels: p.h.b };
}
