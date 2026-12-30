// De lucht rondom in één platte plaat: 360 graden breed en 180 hoog. Voor een driver die een zelf getekende kubusplaat niet kan lezen (?plat, zoals op de Switch).
// De zes kanten gaan elk in een eigen plaat; samen worden ze daarna de platte plaat, met verkleiningen voor het zachte licht.
import * as T from 'three';
import * as S from 'three/tsl';

/** een driver zonder uniform-blokken en zonder zelf getekende kubusplaten, zoals op de Switch */
export const PLAT = new URLSearchParams(globalThis.location?.search || '').has('plat');
/** de plek op de platte plaat bij een kijkrichting */
export const bolPlek = S.Fn(([r]) => {
  const n = S.normalize(r);
  return S.vec2(
    S.atan(n.z, n.x)
      .div(Math.PI * 2)
      .add(0.5),
    S.float(0.5).sub(S.asin(S.clamp(n.y, -1, 1)).div(Math.PI))
  );
});
const KANT = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];
const zacht = { type: T.HalfFloatType, magFilter: T.LinearFilter, depthBuffer: false };
let zes = null;
/** de zes kanten en hun camera's, gedeeld door alle platen */
function maakZes(n) {
  zes = KANT.map(k => {
    const cam = new T.PerspectiveCamera(90, 1, 0.4, 2600);
    if (k[1]) cam.up.set(0, 0, 1);
    cam.lookAt(...k);
    cam.updateMatrixWorld();
    const as = [0, 1, 2].map(i => new T.Vector3().setFromMatrixColumn(cam.matrixWorld, i));
    return { cam, as, doel: new T.RenderTarget(n, n, { ...zacht, minFilter: T.LinearFilter }) };
  });
}
/** een lucht die je kant voor kant tekent; `texture` is de platte plaat */
export function bolLucht(n) {
  if (!zes) maakZes(n);
  const doel = new T.RenderTarget(n * 4, n * 2, { ...zacht, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, wrapS: T.RepeatWrapping }); // prettier-ignore
  const m = new T.NodeMaterial();
  m.depthTest = m.depthWrite = false;
  m.fragmentNode = S.Fn(() => {
    const u = S.uv(),
      h = S.float(0.5).sub(u.y).mul(Math.PI),
      b = u.x.sub(0.5).mul(Math.PI * 2),
      r = S.vec3(S.cos(h).mul(S.cos(b)), S.sin(h), S.cos(h).mul(S.sin(b))).toVar(),
      a = S.abs(r).toVar(),
      uit = S.vec3(0).toVar();
    zes.forEach(({ as, doel: d }, i) => {
      const [x, y, z] = ['x', 'y', 'z'].map(k => a[k]),
        eigen = [x, y, z][i >> 1],
        [p, q] = [x, y, z].filter((_, j) => j !== i >> 1),
        kant = r[['x', 'y', 'z'][i >> 1]].mul(i % 2 ? -1 : 1);
      S.If(kant.greaterThan(0).and(eigen.greaterThanEqual(p)).and(eigen.greaterThanEqual(q)), () => {
        const ver = S.dot(r, S.vec3(...as[2])).negate(),
          plek = S.vec2(S.dot(r, S.vec3(...as[0])), S.dot(r, S.vec3(...as[1])).negate())
            .div(ver)
            .mul(0.5)
            .add(0.5);
        uit.assign(S.texture(d.texture, plek).level(0).rgb);
      });
    });
    return S.vec4(uit, 1);
  })();
  const quad = new T.QuadMesh(m);
  return {
    texture: doel.texture,
    /** tekent één kant; bij de laatste wordt de platte plaat gemaakt */
    teken(r, scene, kant) {
      r.setRenderTarget(zes[kant].doel);
      r.render(scene, zes[kant].cam);
      if (kant < 5) return;
      r.setRenderTarget(doel);
      quad.render(r);
    },
  };
}
