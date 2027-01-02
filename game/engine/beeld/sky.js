// De lucht: zon, maan, sterren, wolken en het licht dat daarbij hoort.
import { STAD } from '../kern/stad.js';
import * as T from 'three';
import * as Q from 'three/tsl';
import { SkyMesh } from 'three/addons/objects/SkyMesh.js';
import { clamp, lerp, U, G, smooth } from '../kern/staat.js';
import { hemelKleur, WK, WOLK_F, maakWolken } from './hemel.js';
import { bouwWolkdek, stapWolkdek } from './wolkdek.js';
import { sea, W, omgeving, tgt } from './weer.js';
import { PLAT, bolLucht } from './bollucht.js';
export { W, DROOG, omgeving, WEATHERS, SEASONS, season, setSeason, setWeather } from './weer.js';
export { daken, droogte, buildRain, updateRain } from './regen.js';

let uurOud = 0,
  mist,
  glow,
  glowE,
  nacht,
  sky,
  pm,
  envScene,
  envSky,
  stars,
  envRT;
const S = new T.Vector3(),
  ZD = new T.Vector3(),
  HZ = new T.Color(),
  C = new T.Color();
/** de atmosfeer komt van SkyMesh; wolken, zonnegloed en maan zijn van onszelf (hemel.js). Recht omhoog blijft een gesloten dek iets lichter dan aan de rand */
const zacht = m => {
  const n = m.skyNode;
  m.material.colorNode = Q.Fn(() =>
    Q.vec4(hemelKleur(Q.vec3(n.rgb).toVar(), Q.normalize(Q.positionWorld.sub(Q.cameraPosition)).toVar()), 1)
  )();
  m.rayleigh.value = 1.15;
  m.mieCoefficient.value = 0.0035;
  m.mieDirectionalG.value = 0.79;
  m.cloudCoverage.value = 0;
};
// de kleuren van de wolken naar de hoogte van de zon: nacht, blauw uur, zonsondergang, gouden uur, dag
const STAND = [-0.16, -0.07, 0.005, 0.09, 0.36],
  KLEUR = {
    wkL: [
      [0.04, 0.05, 0.075],
      [0.11, 0.11, 0.19],
      [1.0, 0.42, 0.25],
      [1.25, 0.8, 0.48],
      [1.12, 1.11, 1.1],
    ],
    wkS: [
      [0.011, 0.013, 0.022],
      [0.04, 0.048, 0.098],
      [0.17, 0.13, 0.23],
      [0.3, 0.27, 0.36],
      [0.34, 0.42, 0.56],
    ],
    wkR: [
      [0.035, 0.045, 0.07],
      [0.07, 0.05, 0.08],
      [1.3, 0.48, 0.16],
      [1.7, 1.0, 0.46],
      [0.9, 0.86, 0.78],
    ],
    wkH: [
      [0.022, 0.028, 0.046],
      [0.19, 0.13, 0.24],
      [0.95, 0.42, 0.36],
      [1.05, 0.72, 0.55],
      [0.82, 0.86, 0.94],
    ],
    wkG: [
      [0, 0, 0],
      [0.1, 0.032, 0.012],
      [0.6, 0.19, 0.035],
      [0.34, 0.17, 0.04],
      [0, 0, 0],
    ],
    wkP: [
      [0, 0, 0],
      [0.025, 0.012, 0.04],
      [0.13, 0.045, 0.085],
      [0.05, 0.025, 0.03],
      [0, 0, 0],
    ],
    wkZ: [
      [0, 0, 0],
      [0, 0, 0],
      [1.2, 0.45, 0.12],
      [1.6, 1.0, 0.45],
      [1.0, 0.94, 0.82],
    ],
  };
function wolkKleuren(e) {
  let i = 0;
  while (i < STAND.length - 2 && e > STAND[i + 1]) i++;
  const f = clamp((e - STAND[i]) / (STAND[i + 1] - STAND[i]), 0, 1);
  for (const k in KLEUR) {
    const a = KLEUR[k][i],
      b = KLEUR[k][i + 1];
    WK[k].value.setRGB(lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f));
  }
}
// ---- telefoonstand: de lucht met zijn wolken wordt af en toe in een kubus getekend. Het beeld leest daaruit de lucht, het licht van de hemel en de spiegeling in ruiten en lak; dat scheelt per beeldpunt een heel lange som
/* twee kubussen: er wordt in de achterste getekend en pas als alle zes kanten met hun verkleiningen af zijn wisselen ze. Het beeld leest zo nooit een half ververste lucht; op tablets flikkerde de lucht daardoor */
let kubus = null,
  voor = null,
  kc = null,
  kant = -1,
  rust = 0,
  nogEens = false;
/** zo veel beelden ligt een verse kubus stil voordat hij in gebruik gaat: op tablets is de laatst getekende kant in hetzelfde beeld nog zwart */
const RUST = 4;
function luchtKubus(r) {
  const n = 512,
    mk = () =>
      new T.CubeRenderTarget(n, {
        type: T.HalfFloatType,
        generateMipmaps: true,
        minFilter: T.LinearMipmapLinearFilter,
        magFilter: T.LinearFilter,
      });
  kubus = PLAT ? bolLucht(n) : mk();
  voor = PLAT ? bolLucht(n) : mk();
  kc = new T.CubeCamera(0.4, 2600, PLAT ? null : kubus);
  kc.coordinateSystem = r.coordinateSystem;
  kc.updateCoordinateSystem();
  U.uRef.value = kubus.texture;
  U.uRefP.value.w = 1;
  sky.geometry = new T.SphereGeometry(1, 16, 12);
  sky.material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    vertexShader:
      'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w*.999999; }',
    fragmentShader:
      'varying vec3 d; uniform samplerCube uRef; uniform vec3 uSun; uniform float uNight; void main(){ vec3 n=normalize(d); vec3 c=textureLod(uRef,vec3(n.x,max(n.y,.02),n.z),0.).rgb; gl_FragColor=vec4(c+vec3(1.,.92,.75)*(pow(max(0.,dot(n,uSun)),1800.)*9.*(1.-uNight)),1.); }',
  });
}
/** de verse kubus gaat in gebruik, de oude wordt de volgende om in te tekenen */
function wissel() {
  envRT = kubus;
  U.uRef.value = kubus.texture;
  [voor, kubus] = [kubus, voor];
}
/** een kant per beeld, de eerste keer alles tegelijk */
function tekenKubus(r) {
  if (rust && !--rust) wissel();
  if (kant < 0) return;
  const o = r.getRenderTarget(),
    alles = !envRT,
    los = G.bouwLos;
  /* altijd op de shader wachten: een kant die overgeslagen wordt blijft zwart tot de volgende verversing */ G.bouwLos = false;
  do {
    if (PLAT) kubus.teken(r, envScene, kant);
    else {
      kubus.texture.generateMipmaps = kant === 5;
      r.setRenderTarget(kubus, kant);
      r.render(envScene, kc.children[kant]);
    }
    if (++kant === 6) {
      kant = -1;
      if (alles) wissel();
      else rust = RUST;
    }
  } while (alles && kant >= 0);
  G.bouwLos = los;
  r.setRenderTarget(o);
}
const DEK = new T.Color(),
  MAAN = new T.Vector3();
/** bouwt de lucht met wolken, omgevingslucht en nachtlicht in de scène */
export function buildSky(scene, renderer) {
  maakWolken();
  if (!G.q.simpel) bouwWolkdek({ laag: 768, middel: 1024 }[G.qn] || 1280, G.qn === 'laag' ? 32 : 56, WK.wkT);
  sky = new SkyMesh();
  zacht(sky);
  sky.scale.setScalar(5000);
  sky.renderOrder = 50;
  sky.frustumCulled = false;
  scene.add(sky);
  G.sky = sky;
  if (G.q.simpel) luchtKubus(renderer);
  envSky = new SkyMesh();
  zacht(envSky);
  envSky.scale.setScalar(500);
  envSky.showSunDisc.value = 0;
  envScene = new T.Scene();
  envScene.add(envSky);
  const gd = new T.Mesh(
    new T.CircleGeometry(480, 24).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x3b3a33 })
  );
  gd.position.y = -6;
  envScene.add(gd);
  G.envGround = gd;
  if (!kubus) pm = new T.PMREMGenerator(renderer);
  mist = {
    k: [0, 1, 2, 3].map(() => Q.uniform(new T.Color()).setGroup(Q.renderGroup)),
    s: Q.uniform(new T.Vector2(1, 0)).setGroup(Q.renderGroup),
    d: Q.uniform(0.0003).setGroup(Q.renderGroup),
    laag: Q.uniform(0).setGroup(Q.renderGroup),
  };
  // nevel met diepte + hoogte-integraal (H = 340 m) + lage grondmistlaag (top ~55 m) bij W.name === 'mist'
  scene.fogNode = kubus
    ? Q.Fn(() => {
        /* telefoonstand: alleen een dun waas, in een kleur */ const d = Q.positionView.length().mul(mist.d),
          f = Q.smoothstep(0.0, 3.2, d.add(Q.positionView.length().mul(mist.laag).mul(0.006))).toVar();
        return Q.vec4(Q.mix(Q.output.rgb, Q.mix(mist.k[1], mist.k[2], 0.5), f), Q.output.a);
      })()
    : Q.Fn(() => {
        const p = Q.positionWorld,
          cp = Q.cameraPosition;
        const d = Q.positionView.length().toVar();
        const ya = Q.max(0, Q.min(cp.y, p.y)),
          yb = Q.max(0, Q.max(cp.y, p.y));
        const H = Q.float(340.0);
        const dy = Q.max(0.01, yb.sub(ya));
        const gem = Q.exp(ya.negate().div(H))
          .sub(Q.exp(yb.negate().div(H)))
          .mul(H)
          .div(dy);
        const opt = mist.d
          .mul(d)
          .mul(Q.mix(0.35, 1.0, gem))
          .toVar();
        // lage grondmistlaag (alleen zichtbaar wanneer mist.laag > 0)
        const topL = Q.float(55.0);
        const overlap = Q.max(0.0, Q.min(yb, topL).sub(Q.min(ya, topL)));
        const fracL = overlap.div(dy);
        const dLaag = d.mul(fracL).mul(mist.laag).mul(0.0085);
        // een dun randje bij de horizon, waar de kaart ophoudt
        const totOpt = opt
          .add(dLaag)
          .add(Q.smoothstep(3600, 6400, d).mul(1.5))
          .toVar();
        const f = Q.exp(totOpt.negate().sub(totOpt.mul(totOpt).mul(0.35)))
          .oneMinus()
          .toVar();
        const [k0, k1, k2, k3] = mist.k,
          c = Q.dot(Q.normalize(p.xz.sub(cp.xz).add(1e-4)), mist.s).toVar(),
          k = Q.mix(
            Q.mix(Q.mix(k0, k1, Q.smoothstep(-1, 0, c)), k2, Q.smoothstep(0, 0.72, c)),
            k3,
            Q.smoothstep(0.72, 1, c)
          );
        return Q.vec4(Q.mix(Q.output.rgb, k.mul(Q.mix(0.42, 1, Q.smoothstep(0.1, 0.85, f))), f), Q.output.a);
      })();
  const N = 2200,
    P = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    const a = Math.random() * 6.283,
      y = Math.random(),
      r = Math.sqrt(1 - y * y);
    P.set([Math.cos(a) * r * 4000, y * 4000 + 60, Math.sin(a) * r * 4000, 0.22 + 0.78 * Math.random() ** 5], i * 4);
  }
  stars = kwads(P, 4, {
    uniforms: { o: { value: 0 }, t: U.uTime, wkT: WK.wkT, wkD: WK.wkD, wkC: WK.wkC },
    blending: T.AdditiveBlending,
    vertexShader:
      WOLK_F +
      'attribute vec4 aP; uniform vec2 uPx; uniform float t; varying vec2 q; varying float b; void main(){ q=position.xy; b=aP.w*smoothstep(.03,.42,aP.y*.00025)*(.82+.18*sin(t*(2.+aP.w*3.)+aP.x)); vec3 d=normalize(aP.xyz); b*=1.-max(wkC.y,smoothstep(wkC.x-.02,wkC.x+.12,wkF(d.xz/(max(d.y,0.)+.12)*.2+wkD,0.))); gl_Position=projectionMatrix*modelViewMatrix*vec4(aP.xyz,1.); gl_Position.xy+=position.xy*uPx*(.62+.62*aP.w)*gl_Position.w; }',
    fragmentShader:
      'uniform float o; varying vec2 q; varying float b; void main(){ gl_FragColor=vec4(vec3(b,b,b*1.1)*o*smoothstep(1.,.2,length(q)),1.); }',
  });
  stars.renderOrder = 60;
  scene.add(stars);
  const gloed = () =>
    new T.ShaderMaterial({
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { n: { value: 0 }, o: { value: 0 }, b: { value: 0 }, zon: { value: new T.Vector2(1, 0) } },
      vertexShader:
        'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec3 d;uniform float n,o,b;uniform vec2 zon;void main(){float y=max(d.y,0.);vec3 c=vec3(.006,.009,.020)+vec3(.050,.030,.018)*exp(-y*5.)*(1.+1.6*o)+vec3(.030,.020,.013)*o;float kant=dot(normalize(d.xz+vec2(1e-4)),zon)*.5+.5;vec3 blauw=mix(vec3(.085,.115,.205),vec3(.030,.060,.150),smoothstep(0.,.62,y))+vec3(.34,.150,.040)*kant*kant*kant*exp(-y*7.);blauw=mix(blauw,vec3(.075,.088,.118),o);gl_FragColor=vec4(c*n+blauw*b,1.);}',
    });
  glow = new T.Mesh(new T.SphereGeometry(4300, 24, 16), gloed());
  glow.renderOrder = 61;
  glow.frustumCulled = false;
  scene.add(glow);
  glowE = new T.Mesh(glow.geometry, gloed());
  glowE.scale.setScalar(0.1);
  glowE.frustumCulled = false;
  envScene.add(glowE);
  /* het blauwe uur ook in de spiegelingen en het omgevingslicht */ nacht = new T.HemisphereLight(
    0x94a2c8,
    0x8a6f52,
    0
  );
  G.nachtLicht = nacht;
  scene.add(nacht); // stadsgloed: ook buiten de lantaarns blijft de nacht leesbaar
}
/** losse vlakjes die naar de camera kijken (sterren, sneeuw, lampjes): P = gegevens per stuk, k getallen elk */
export function kwads(P, k, mat, extra = {}) {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aP', new T.InstancedBufferAttribute(P, k));
  for (const n in extra) g.setAttribute(n, new T.InstancedBufferAttribute(extra[n], extra[n].length / (P.length / k)));
  g.instanceCount = P.length / k;
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, ...mat }));
  m.frustumCulled = false;
  return m;
}
function sunDir(h, out) {
  const dec = sea.dec,
    lat = (STAD.plek[0] * Math.PI) / 180,
    H = ((h - sea.noon) / 24) * Math.PI * 2;
  const sy = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H),
    e = -Math.cos(dec) * Math.sin(H),
    n = Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(H);
  return out.set(e, sy, -n).normalize();
}
const BR = [5.8045e-6, 1.35629e-5, 3.02659e-5],
  MK = [0.451084, 0.681483, 1],
  OZ = [0.3125, 1, 0.04375],
  BLAUW = [0.75, 0.87, 1.02];
/** de kleur van de lucht vlak boven de horizon, dezelfde som als in SkyNode maar dan in JS; a = hoogte van de zon, c = cosinus van de hoek met de zon. Fel licht wordt afgetopt, zodat de verte overdag blauwig blijft */
function horizon(u, a, c, day, uit) {
  const g = u.mieDirectionalG.value,
    E0 = 1000 * Math.max(0, 1 - Math.exp(-((1.61107 - Math.acos(clamp(a, -1, 1))) / 1.5))),
    lm = 1 / Math.sqrt(Math.max(0, a) ** 2 + 0.004),
    rc = Math.max(0, u.rayleigh.value - 1 + Math.min(1, Math.exp(a))),
    y = 0.012,
    inv = 1 / (y + 0.02739 / (y * (y * 26 + 18.6) + 1)),
    mt = 0.434 * 0.2 * u.turbidity.value * 1e-17 * 4.07905e14 * u.mieCoefficient.value,
    h = c * 0.5 + 0.5,
    rp = 0.0596831 * (1 + h * h),
    mp = 0.0795775 * (1 - g * g) * (1 - 2 * g * c + g * g) ** -1.5,
    h5 = clamp(1 - a, 0, 1) ** 5;
  const K = [0, 1, 2].map(i => {
      const b = BR[i] * rc,
        m = mt * MK[i],
        F = Math.exp(-(b * 8400 + m * 1250) * inv),
        E = Math.exp(-OZ[i] * 0.016 * lm) * E0,
        q = (b * rp + m * mp) / (b + m),
        L = Math.max(0, E * q * (1 - F)),
        x = L * Math.sqrt(L) * lerp(1, Math.sqrt(Math.max(0, E * q * F)), h5) * 0.04 + 0.004 * F;
      return x;
    }),
    w = WK.wkK.value,
    t = 1 / (1 + Math.max(0, 0.2126 * K[0] + 0.7152 * K[1] + 0.0722 * K[2] - 0.22) * w),
    m = Math.min(1, w / 1.25);
  /* overdag dezelfde toonkromme als de lucht zelf (hemel.js), zodat verre silhouetten er niet als vlakken tegen afsteken */ return uit.setRGB(
    ...K.map((x, i) => lerp((x / (1 + x / 0.75)) * lerp(1, BLAUW[i], day), x * t, m))
  );
}
/** laat weer en seizoen geleidelijk veranderen en werkt lucht en licht bij */
export function updateSky(dt, scene, cam, renderer) {
  const k = 1 - Math.exp(-dt / 9);
  for (const q of ['clouds', 'dens', 'wind', 'rain', 'fog']) W[q] = lerp(W[q], tgt[q], k);
  W.storm = lerp(W.storm, tgt.storm || 0, k);
  W.wet = clamp(W.wet + (W.rain > 0.3 ? dt / 25 : -dt / 90), tgt.nat || 0, 1);
  G.wet = W.wet;
  G.rain = W.rain;
  {
    const q = 1 - Math.exp(-dt / 1.6);
    for (const [a, b] of [
      ['uLeaf', 'leaf'],
      ['uAut', 'aut'],
      ['uSnow', 'snow'],
      ['uSpr', 'spr'],
    ])
      U[a].value = Math.abs(U[a].value - sea[b]) < 0.004 ? sea[b] : lerp(U[a].value, sea[b], q);
  }
  G.snow = U.uSnow.value;
  U.uWet.value = W.wet * (1 - 0.75 * G.snow);
  U.uWind.value = W.wind;
  U.uShade.value = 0.5 * smooth(0.12, 0.32, W.clouds) * (1 - smooth(0.7, 0.92, W.clouds)) * (1 - G.night);
  if (Math.abs(G.hour - uurOud) > 0.3) G.spNu = 1;
  uurOud = G.hour;
  sunDir(G.hour, S);
  const e = S.y,
    day = smooth(-0.1, 0.12, e),
    over = smooth(0.55, 1, W.clouds);
  G.night = 1 - smooth(-0.09, 0.07, e);
  const blauw = smooth(-0.17, -0.03, e) * (1 - smooth(-0.015, 0.09, e));
  /* burgerlijke schemering: de zon staat net onder de horizon */ U.uNight.value = Math.max(
    G.night,
    over * 0.12 * W.rain
  );
  U.uSun.value.copy(S);
  U.uUit.value = Math.max(smooth(20.6, 23.6, G.hour), 1 - smooth(6.6, 8.2, G.hour));
  for (const u of [sky, envSky]) {
    u.sunPosition.value.copy(S);
    u.rayleigh.value = lerp(1.15, 2.4, smooth(0.25, 0, e));
    u.mieCoefficient.value = lerp(0.0032, 0.012, over);
  }
  sky.position.copy(cam.position);
  // zonlicht: kleur en kracht naar hoogte en bewolking; 's nachts maanlicht van de andere kant
  const moon = e < -0.03,
    I = moon
      ? 0.34 * smooth(-0.03, -0.14, e) * lerp(1, 0.2, over)
      : 8.3 * smooth(-0.03, 0.22, e) * lerp(1, 0.078, over);
  C.setRGB(1, lerp(0.5, 0.955, smooth(0, 0.42, e)), lerp(0.22, 0.885, smooth(0, 0.5, e)));
  if (moon) C.setRGB(0.55, 0.68, 1);
  const D = moon ? new T.Vector3(-S.x, Math.max(0.35, -S.y), -S.z).normalize() : S;
  ZD.set(D.x, Math.max(D.y, 0.06), D.z).normalize();
  G.zonRicht = ZD;
  G.zon.set(ZD, C, I);
  {
    const l = Math.hypot(ZD.x, ZD.z) || 1;
    U.uZonV.value.set(ZD.x / l, ZD.z / l, ZD.y / l, G.csm?.maxFar || 400);
  }
  U.uSunCol.value.copy(C).multiplyScalar(I);
  WK.wkK.value = 0.85 * day * (1 - over);
  // horizonkleur voor de nevel
  const warm = smooth(0.3, 0.02, e) * (1 - over);
  HZ.setRGB(lerp(0.52, 0.85, warm), lerp(0.62, 0.56, warm), lerp(0.76, 0.42, warm))
    .lerp(C.setRGB(0.55, 0.58, 0.61), over)
    .multiplyScalar(lerp(0.03, 0.92, day) * lerp(1, 0.62, over));
  HZ.r += 0.055 * blauw;
  HZ.g += 0.075 * blauw;
  HZ.b += 0.125 * blauw;
  if (G.night > 0.01) {
    HZ.r += 0.018 * G.night;
    HZ.g += 0.008 * G.night;
  }
  {
    const l = Math.hypot(S.x, S.z) || 1;
    mist.s.value.set(S.x / l, S.z / l);
    [-1, 0, 0.72, 1].forEach((c, i) => {
      horizon(sky, e, c * l, day, C);
      if (over > 0) C.lerp(HZ, over);
      const n = G.night;
      const w = blauw * (1 - over),
        z = (c * 0.5 + 0.5) ** 3;
      mist.k[i].value.setRGB(
        C.r + 0.052 * n + (0.085 + 0.34 * z) * w,
        C.g + 0.036 * n + (0.115 + 0.15 * z) * w,
        C.b + 0.036 * n + (0.205 + 0.04 * z) * w
      );
    });
    for (const m of [glow, glowE]) {
      m.material.uniforms.b.value = blauw;
      m.material.uniforms.zon.value.set(S.x / l, S.z / l);
    }
    glowE.material.uniforms.o.value = over;
  }
  mist.d.value = 0.0003 * W.fog * Math.max(0, G.w3 * 1.15 - 0.15);
  U.uDek.value = over * over * 0.9 * day;
  // wolkendek: drijven met de wind, kleur naar de zon, bij een dicht dek grijs en bij regen dreigend donker
  wolkKleuren(e);
  {
    const q = WK.wkD.value,
      v = kubus ? 0 : dt * (0.0007 + 0.003 * W.wind);
    /* de kubus staat stil: anders springen de wolken bij elke verversing */ q.x = (q.x + v) % 100;
    q.y = (q.y + v * 0.38) % 100;
  }
  const dicht = smooth(0.66, 0.95, W.clouds);
  WK.wkC.value.set(
    lerp(0.9, 0.1, W.clouds),
    dicht,
    W.rain,
    0.4 * (1 - dicht) * (0.45 + 0.55 * smooth(0.2, 0.5, W.clouds))
  );
  if (dicht > 0) {
    const n = G.night,
      somber = 1 - 0.42 * W.rain - 0.26 * W.storm;
    DEK.setRGB(HZ.r * 1.55 + 0.02 * n, HZ.g * 1.55 + 0.013 * n, HZ.b * 1.58 + 0.011 * n).multiplyScalar(somber);
    WK.wkL.value.lerp(DEK, dicht);
    /* onder een dicht dek is de lucht bijna egaal: geen zwarte strepen naast wit */ DEK.multiplyScalar(
      0.62 + 0.06 * W.rain
    );
    WK.wkS.value.lerp(DEK, dicht);
    for (const k of ['wkR', 'wkG', 'wkP', 'wkZ']) WK[k].value.multiplyScalar(1 - 0.92 * dicht);
    /* de bliksem verlicht de wolken van binnenuit, koel en kort */ if (W.flits > 0.005) {
      const f = W.flits;
      WK.wkL.value.add(C.setRGB(0.5 * f, 0.56 * f, 0.72 * f));
      WK.wkS.value.add(C.multiplyScalar(0.55));
    }
  }
  {
    const l = e < -0.03;
    WK.wkB.value.copy(l ? MAAN : S);
    MAAN.set(-S.x, Math.max(0.35, -S.y), -S.z).normalize();
    WK.wkM.value.set(MAAN.x, MAAN.y, MAAN.z, G.night * (1 - dicht));
  }
  stapWolkdek(renderer, dt, WK.wkB.value, Math.min(W.clouds, 0.8), 4 + 14 * W.wind);
  U.uAmb.value.copy(HZ).multiplyScalar(1.0);
  stars.material.uniforms.o.value = G.night * (1 - over) * (1 - 0.93 * blauw);
  stars.visible = G.night > 0.05;
  stars.position.copy(cam.position);
  glow.position.copy(cam.position);
  glow.visible = G.night > 0.02 || blauw > 0.01;
  glow.material.uniforms.n.value = G.night;
  glow.material.uniforms.o.value = smooth(0.3, 1, W.clouds);
  mist.laag.value = lerp(mist.laag.value, W.name === 'mist' ? 1 : 0, Math.min(1, dt * 0.8));
  nacht.intensity = 0.32 * G.night * (1 + 0.35 * W.clouds + 0.5 * G.snow) + 0.95 * blauw * lerp(1, 0.7, over);
  const key = e * 40 + W.clouds * 14 + W.dens * 5;
  if (kubus) {
    U.uRefP.value.set(cam.position.x, cam.position.y, cam.position.z, 1);
    if (kant < 0 && !rust && (Math.abs(key - omgeving.stand) > 1 || !envRT || (nogEens && !G.bouwt))) {
      /* werd er bij de eerste keer nog een shader gebouwd, dan één keer opnieuw als dat klaar is. Niet vaker: onderweg wordt er bijna altijd wel iets gebouwd */ nogEens =
        !envRT && G.bouwt > 0;
      omgeving.stand = key;
      G.envGround.material.color.copy(HZ).multiplyScalar(0.33);
      kc.updateMatrixWorld(true);
      kant = 0;
    }
    tekenKubus(renderer);
  } else if (Math.abs(key - omgeving.stand) > 1 || !envRT) {
    omgeving.stand = key;
    G.envGround.material.color.copy(HZ).multiplyScalar(0.33);
    /* dit beeld blijft lang staan: hier wel op de shaders wachten, anders is het licht van de hemel zwart */ const los =
      G.bouwLos;
    G.bouwLos = false;
    if (!envRT) {
      envRT = pm.fromScene(envScene, 0.02, 1, 1000);
      G.hemel = Q.pmremTexture(envRT.texture);
    } else pm.fromScene(envScene, 0.02, 1, 1000, { renderTarget: envRT });
    G.bouwLos = los;
    if (G.bouwt) omgeving.stand = -9; /* er liep nog iets: straks nog een keer */
  }
  scene.environmentIntensity =
    lerp(lerp(1, 0.72, day), lerp(0.4, 2.6, day), over) * // een dicht wolkendek strooit het licht: de zon valt weg, het licht van de hemel hoort dat overdag op te vangen, anders is een bewolkte winterdag bijna nacht
    lerp(3.2, 1.14, day) *
    (1 +
      (2.1 * WK.wkK.value) /
        1.25); /* de zichtbare lucht is overdag dieper van toon gemaakt (wkK); het licht dat ze op de schaduwkant geeft mag daar niet mee zakken, anders worden schaduwen zwart */
  scene.environmentIntensity *= 1 + W.flits * lerp(0.7, 3.2, G.night);
  if (G.kerst) G.kerst.material.color.setRGB(1, 0.72, 0.38).multiplyScalar(1.2 + 5 * G.night);
  renderer.toneMappingExposure =
    (1 + 0.3 * (G.halIn || 0) * day) *
    (1 - 0.16 * G.snow * day) *
    lerp(1.52, 0.88, smooth(-0.14, 0.15, e)) *
    lerp(1, 1.3 + 0.12 * W.rain - 0.45 * W.storm, over * day);
}
