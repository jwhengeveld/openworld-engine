// Namen op de luifel van zaken zonder eigen logo: gewone letters, getekend op één plaat met een strook per zaak. Komt een zaak in beeld, dan krijgt hij een strook; gaat hij weg, dan komt die vrij.
import * as T from 'three';
import { G, patch } from '../../kern/core.js';
import { lapPlaat } from '../../beeld/lap.js';
const B = 512,
  H = 48,
  W = 2048;
let N = 0,
  plaat = null,
  stof = null,
  hulp = null;
const vrij = [];
function begin() {
  const h = G.mobile || G.qn === 'laag' ? 1024 : 2048,
    c = document.createElement('canvas');
  N = Math.floor(h / H) * (W / B);
  for (let i = N - 1; i >= 0; i--) vrij.push(i);
  c.width = W;
  c.height = h;
  c.getContext('2d').fillRect(0, 0, W, h); // zwart: geen letters
  plaat = new T.CanvasTexture(c);
  plaat.flipY = false;
  plaat.userData.heel = 1; /* komt in stroken binnen (lapPlaat) */
  plaat.generateMipmaps = false;
  plaat.minFilter = T.LinearFilter;
  plaat.colorSpace = T.NoColorSpace;
  stof = patch(
    new T.MeshStandardMaterial({ roughness: 0.5, transparent: true, depthWrite: false, vertexColors: true }),
    {
      key: 'zaaknaam',
      snow: '0.',
      uniforms: { tN: { value: plaat } },
      fHead: 'uniform sampler2D tN;',
      fColor: 'diffuseColor.a=smoothstep(.2,.7,texture2D(tN,vUv).r); if(diffuseColor.a<.02)discard;',
      fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*.9;',
    }
  );
}
/** tekent een naam op een strook en geeft hoe breed hij werd */
function schrijf(nr, naam) {
  hulp ??= Object.assign(document.createElement('canvas'), { width: B, height: H });
  const g = hulp.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000';
  g.fillRect(0, 0, B, H);
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  let m = 36;
  g.font = `700 ${m}px Overpass,Arial,sans-serif`;
  const w = g.measureText(naam).width;
  if (w > B - 12) g.font = `700 ${(m = Math.floor((m * (B - 12)) / w))}px Overpass,Arial,sans-serif`;
  g.fillText(naam, 5, H / 2 + 3);
  const br = Math.min(B, g.measureText(naam).width + 10),
    x = (nr % (W / B)) * B,
    y = Math.floor(nr / (W / B)) * H;
  plaat.image.getContext('2d').drawImage(hulp, x, y); // voor als de plaat nog in zijn geheel moet
  const lap = new T.DataTexture(new Uint8Array(g.getImageData(0, 0, B, H).data.buffer), B, H);
  lap.colorSpace = T.NoColorSpace;
  lap.needsUpdate = true;
  lapPlaat(lap, plaat, x, y);
  return [br, x, y];
}
/** de namen van een groep zaken als één net; L: [{ naam, op(d, v, o) -> wereld, N: normaal, d0, d1, v0, v1, o, kl }]. Geeft { m, weg } of null */
export function namen(L) {
  if (!L.length) return null;
  if (!plaat) begin();
  const p = [],
    n = [],
    u = [],
    c = [],
    ix = [],
    mijn = [];
  for (const q of L) {
    const nr = vrij.pop();
    if (nr === undefined) break; // alle stroken bezet: deze zaak blijft zonder naam
    mijn.push(nr);
    const [br, x, y] = schrijf(nr, q.naam),
      h = Math.min((q.v1 - q.v0) * 0.8, ((q.d1 - q.d0) * 0.94 * H) / br),
      w = (h * br) / H,
      mid = (q.d0 + q.d1) / 2,
      v = (q.v0 + q.v1) / 2,
      o = p.length / 3;
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      p.push(...q.op(mid + (a * w) / 2, v + (b * h) / 2, q.o));
      n.push(...q.N);
      c.push(...q.kl);
      u.push((x + (a > 0 ? br : 0)) / W, (y + (b < 0 ? H - 1 : 1)) / plaat.image.height);
    }
    ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  if (!ix.length) return null;
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  g.setIndex(ix);
  const m = new T.Mesh(g, stof);
  m.matrixAutoUpdate = false;
  m.receiveShadow = true;
  m.renderOrder = 1;
  return { m, weg: () => vrij.push(...mijn) };
}
