// Shaderbron voor de kleine tekenaar: maakt van de GLSL-stukken van een materiaal (patch en Vrij in mat.js) één gewoon WebGL 2-programma.
// Alles wat niet gebruikt wordt gaat eruit, want een shader vertalen is op een langzaam toestel het duurste van het laden.

const HULP = /* glsl */ `
vec3 agx_(vec3 c){ c=mat3(.6274,.0691,.0164,.3293,.9195,.0880,.0433,.0113,.8956)*(c*uLicht_);
 c=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859)*c;
 c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.); vec3 x2=c*c,x4=x2*x2; c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
 c=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405)*c;
 c=pow(max(c,vec3(0.)),vec3(2.2)); return clamp(mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187)*c,0.,1.); }
vec3 beeld_(vec3 c){ vec3 v=pow(agx_(c),vec3(.4545)),o=1.-v; v-=v*o*o*.2*uKrom_; v-=smoothstep(.72,1.,v)*.025*uKrom_; v=max(mix(vec3(dot(v,vec3(.2126,.7152,.0722))),v,1.+uKrom_*.06),0.); return mix(v,v*v*(3.-2.*v),.28); }
`,
  EIGEN =
    'uniform float uLicht_,uKrom_,uSterk_,uEnv_,uAlfa_,uDek_; uniform vec3 uKleur_,uGloei_,uZon_,uZonK_,uBoven_,uOnder_; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; uniform vec3 cameraPosition;';

/** haalt alle uniform-regels eruit en geeft { tekst, U: Map(naam -> soort) } */
function uniforms(t) {
  const U = new Map();
  t = t.replace(/\buniform\s+(?:(?:highp|mediump|lowp)\s+)?(\w+)\s+([^;]+);/g, (_, soort, namen) => {
    for (const n of namen.split(',')) {
      const [, naam, rij = ''] = /^\s*(\w+)\s*(\[[^\]]*\])?/.exec(n);
      U.set(naam, [soort, rij]);
    }
    return '';
  });
  return { tekst: t, U };
}
/** knipt bron in losse stukken op het hoogste niveau: functies apart, de rest apart */
function stukken(t) {
  const L = [];
  let d = 0,
    van = 0;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === '#' && !d && !t.slice(van, i).trim()) {
      const e = t.indexOf('\n', i);
      L.push(t.slice(i, (i = e < 0 ? t.length : e) + 1));
      van = i + 1;
    } else if (c === '{') d++;
    else if (c === '}') {
      if (!--d && /^\s*[\w\s]*?\w+\s+\w+\s*\(/.test(t.slice(van, i))) {
        L.push(t.slice(van, i + 1));
        van = i + 1;
      }
    } else if (c === ';' && !d) {
      L.push(t.slice(van, i + 1));
      van = i + 1;
    }
  }
  return L.map(s => s.trim()).filter(s => s && s !== ';');
}
/** alleen wat vanuit main bereikt wordt */
function schud(kop, main) {
  const L = stukken(kop).map(s => {
      const f = /^(?:(?:highp|mediump|lowp)\s+)?\w+\s+(\w+)\s*\(/.exec(s);
      if (f && s.endsWith('}')) return { s, namen: [f[1]] };
      if (s.startsWith('#') || /^precision/.test(s)) return { s, namen: null };
      const v = s.replace(/=[^,;]*(\([^;]*\))?/g, '').replace(/\[[^\]]*\]/g, '');
      return { s, namen: [...v.matchAll(/(\w+)\s*(?=[,;])/g)].map(m => m[1]) };
    }),
    nodig = new Set(),
    lees = t => {
      for (const [w] of t.matchAll(/[A-Za-z_]\w*/g)) nodig.add(w);
    };
  lees(main);
  for (let meer = true; meer;) {
    meer = false;
    for (const q of L)
      if (!q.in && (!q.namen || q.namen.some(n => nodig.has(n)))) {
        q.in = meer = true;
        lees(q.s);
      }
  }
  return L.filter(q => q.in)
    .map(q => q.s)
    .filter((s, i, alle) => s.startsWith('#') || alle.indexOf(s) === i)
    .join('\n');
}
const nieuw = t =>
  t
    .replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '')
    .replace(/\btexture2D\s*\(/g, 'texture(')
    .replace(/#include\s*<[^>]*>/g, '')
    .replace(/precision [^;]*;/g, '');
/** de namen in varying-regels: Map(naam -> [flat of niet, soort]) */
function vary(t) {
  const V = new Map(),
    rest = t.replace(/\b(flat\s+(?:in|out)|varying)\s+(\w+)\s+([^;(]+);/g, (_, q, soort, namen) => {
      for (const n of namen.split(',')) V.set(n.trim(), [q[0] === 'f' ? 'flat ' : '', soort]);
      return '';
    });
  return { rest, V };
}
const attr = t => {
  const A = new Map(),
    rest = t.replace(/\battribute\s+(\w+)\s+([^;]+);/g, (_, soort, namen) => {
      for (const n of namen.split(',')) A.set(n.trim(), soort);
      return '';
    });
  return { rest, A };
};
/** zet alles in elkaar tot een hoekpunt- en een kleurdeel */
function bouw({ kopV, kopF, mainV, mainF, A, V, bol }) {
  const maak = (kop, main, in_) => {
    if (bol) [kop, main] = [plat(kop, 'uRef', 'bolPlek_'), plat(main, 'uRef', 'bolPlek_')];
    [kop, main] = [plat(kop, 'uZonH', 'om_'), plat(main, 'uZonH', 'om_')];
    const u = uniforms(kop + '\n' + EIGEN + HULP),
      t = schud(u.tekst, main);
    const alles = t + main;
    let U = '';
    for (const [n, [soort, rij]] of u.U)
      if (new RegExp(`\\b${n}\\b`).test(alles)) {
        U += `uniform ${soort === 'samplerCube' && bol ? 'sampler2D' : soort} ${n}${rij};\n`;
      }
    const uit = `${U}${in_(alles)}${t}\n${main}`;
    return `#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;\n${uit}`;
  };
  const gebruikt = new Set([...V.keys()].filter(n => new RegExp(`\\b${n}\\b`).test(kopF + mainF)));
  const vs = maak(
    kopV,
    mainV,
    t =>
      [...A]
        .filter(([n]) => new RegExp(`\\b${n}\\b`).test(t))
        .map(([n, s]) => `in ${s} ${n};\n`)
        .join('') + [...V].map(([n, [f, s]]) => (gebruikt.has(n) ? `${f}out ${s} ${n};\n` : `${s} ${n};\n`)).join('')
  );
  const fs = maak(
    kopF,
    mainF,
    () =>
      [...V]
        .filter(([n]) => gebruikt.has(n))
        .map(([n, [f, s]]) => `${f}in ${s} ${n};\n`)
        .join('') + 'out vec4 uit_;\n'
  );
  return { vs, fs };
}
/** textureLod(uRef, richting, trap) uit een platte plaat lezen in plaats van uit een kubus */
function plat(t, naam, som) {
  const r = new RegExp(`textureLod\\(\\s*${naam}\\s*,`, 'g');
  let uit = '',
    van = 0;
  for (let m; (m = r.exec(t));) {
    let d = 1,
      i = r.lastIndex;
    while (i < t.length && !(d === 1 && t[i] === ',')) {
      if (t[i] === '(') d++;
      else if (t[i] === ')') d--;
      i++;
    }
    uit += `${t.slice(van, m.index)}textureLod(${naam},${som}(${t.slice(r.lastIndex, i)})`;
    van = r.lastIndex = i;
  }
  return uit + t.slice(van);
}
/* een plaat die three zelf tekende staat voor de videokaart op zijn kop: three draait dat stilletjes om, wij doen het in de som (vandaar + en geen -) */
const BOL = /* glsl */ `vec2 bolPlek_(vec3 r){ vec3 n=normalize(r); return vec2(atan(n.z,n.x)/6.2831853+.5,.5+asin(clamp(n.y,-1.,1.))/3.14159265); }\nvec2 om_(vec2 u){ return vec2(u.x,1.-u.y); }\n`;

/** programma voor een materiaal uit patch(); w = { inst, kleurI, kleurV, uv, normal, plaat, grens }: wat het model meebrengt */
export function maakPatch(h, w, C) {
  const v = vary(h.vHead),
    a = attr(v.rest),
    f = vary(h.fHead),
    V = new Map([...v.V, ...f.V]);
  V.set('vW', ['', 'vec3'])
    .set('vUv', ['', 'vec2'])
    .set('vN_', ['', 'vec3'])
    .set('vK_', ['', 'vec4'])
    .set('vI_', ['', 'vec3'])
    .set('vZ_', ['', 'float']);
  const A = new Map(a.A);
  if (w.plek) A.set('position', 'vec3');
  if (w.normal) A.set('normal', 'vec3');
  if (w.uv) A.set('uv', 'vec2');
  if (w.kleurI) A.set('iKl', 'vec3');
  if (w.kleurV) A.set('color', w.kleurV === 4 ? 'vec4' : 'vec3');
  if (w.inst) for (let i = 0; i < 4; i++) A.set('iM' + i, 'vec4');
  const M = w.inst ? 'mat4 instanceMatrix=mat4(iM0,iM1,iM2,iM3);' : '',
    mainV = `void main(){ ${M} vec3 transformed=${w.plek ? 'position' : 'vec3(0.)'}, objectNormal=${w.normal ? 'normal' : 'vec3(0.,1.,0.)'};
 ${nieuw(h.vNormal)} ${nieuw(h.vBegin)}
 ${w.inst ? '/* in de vierde rij van de matrix staat soms een soort of kleur: alleen xyz telt */ vec3 k0_=iM0.xyz,k1_=iM1.xyz,k2_=iM2.xyz,q_=objectNormal/max(vec3(dot(k0_,k0_),dot(k1_,k1_),dot(k2_,k2_)),1e-12); transformed=k0_*transformed.x+k1_*transformed.y+k2_*transformed.z+iM3.xyz; objectNormal=k0_*q_.x+k1_*q_.y+k2_*q_.z;' : ''}
 vec4 wp_=modelMatrix*vec4(transformed,1.); vW=wp_.xyz; vN_=normalize(mat3(modelMatrix)*objectNormal);
 vUv=${w.uv ? 'uv' : 'vec2(0.)'}; vK_=vec4(${w.kleurV ? 'color' + (w.kleurV === 4 ? '.rgb' : '') : 'vec3(1.)'}${w.kleurI ? '*iKl' : ''},1.);
 vec3 r6_=textureLod(uRef,vN_,6.).rgb; vI_=mix(vec3(lum(r6_)),r6_,.3)*mix(vec3(.20,.175,.15),vec3(1.),zicht(vW,vN_))*uSterk_;
 vZ_=dot(vN_,uZon_)*smoothstep(1.2,-.3,textureLod(uZonH,${C.vak},0.).r-vW.y);
 gl_Position=projectionMatrix*viewMatrix*wp_; }`,
    glans = h.refl
      ? `{ vec3 V_=normalize(vW-cameraPosition); float f_=1.-clamp(dot(nw_,-V_),0.,1.); f_*=f_; totalEmissiveRadiance+=textureLod(uRef,reflect(V_,nw_),2.).rgb*(f_*f_*.6+.05)*clamp(${h.refl},0.,1.)*uEnv_*vD_; }`
      : '',
    mainF = `void main(){ vec4 vColor=vec4(uKleur_*vK_.rgb,1.),diffuseColor=vec4(vColor.rgb,uAlfa_); float roughnessFactor=.8,metalnessFactor=0.,ka_=gl_FrontFacing?1.:-1.; vec3 totalEmissiveRadiance=uGloei_,nw_=normalize(vN_)*ka_,normal=mat3(viewMatrix)*nw_; vNormal=normal; float vD_=clamp(vI_.g*2.,.25,1.); vec2 vMapUv=vUv;
 ${w.plaat ? 'diffuseColor*=texture(map,vUv);' : ''} ${h.cut ? C.cut : ''} ${nieuw(h.fColor)} if(diffuseColor.a<uDek_)discard; ${nieuw(h.fRough)} ${h.snow === '0.' ? '' : nieuw(C.snow(h.snow))} ${nieuw(h.fEmis)} ${glans}
 vec3 outgoingLight=diffuseColor.rgb*.31831*(vI_*uEnv_+mix(uOnder_,uBoven_,nw_.y*.5+.5)+uZonK_*max(0.,vZ_*ka_))+totalEmissiveRadiance; ${nieuw(h.fEnd)}
 uit_=vec4(beeld_(outgoingLight),${h.door ? 'diffuseColor.a' : '1.'}); }`;
  // waarden die in three als knoop meekomen: de plek gezien vanuit de camera, en kleuren per voorwerp
  const X = (h.extra || []).map(n => (n === 'vPV' ? 'vec3 vPV;' : `uniform vec3 ${n};`)).join('');
  return bouw({
    kopV: BOL + nieuw(C.gemeen + X + a.rest),
    kopF: BOL + nieuw(C.gemeen + 'uniform sampler2D map; vec3 vNormal;' + X + a.rest + f.rest),
    mainV,
    mainF: h.extra?.includes('vPV') ? mainF.replace('{', '{ vPV=(viewMatrix*vec4(vW,1.)).xyz;') : mainF,
    A,
    V,
    bol: C.bol,
  });
}
/** gewoon materiaal zonder eigen stukken: kleur, plaat en licht (of alleen kleur) */
export const maakGewoon = (o, w, C) =>
  maakPatch(
    {
      vHead: '',
      vBegin: '',
      vNormal: '',
      fHead: '',
      fRough: '',
      fEmis: '',
      snow: '0.',
      cut: false,
      refl: '',
      door: o.door,
      fColor: o.plaat ? 'diffuseColor*=texture(map,vUv);' : '',
      fEnd: o.licht ? '' : 'outgoingLight=diffuseColor.rgb;',
    },
    w,
    C
  );
/** programma voor een Vrij-materiaal: eigen main in beide delen */
export function maakVrij(h, w, C) {
  // een eigen shader die zelf al iets met deze namen doet, laat die met rust
  const v = vary(h.vs),
    a = attr(v.rest),
    f = vary(h.fs),
    V = new Map([...v.V, ...f.V]),
    A = new Map(a.A);
  if (w.plek) A.set('position', 'vec3');
  if (w.normal) A.set('normal', 'vec3');
  if (w.uv) A.set('uv', 'vec2');
  if (w.kleurI) A.set('iKl', 'vec3');
  if (w.kleurV && !A.has('color')) A.set('color', w.kleurV === 4 ? 'vec4' : 'vec3');
  if (w.inst) for (let i = 0; i < 4; i++) A.set('iM' + i, 'vec4');
  const deel = (t, naam) => {
      const i = t.search(/\bvoid\s+main\s*\(\s*(void)?\s*\)\s*\{/);
      let d = 0,
        e = t.indexOf('{', i);
      const b = e;
      do d += t[e] === '{' ? 1 : t[e] === '}' ? -1 : 0;
      while (++e < t.length && d);
      return [
        t.slice(0, i) + t.slice(e),
        t.slice(b + 1, e - 1).replace(new RegExp(naam, 'g'), naam === 'gl_FragColor' ? 'kleur_' : naam),
      ];
    },
    [kv, mv] = deel(nieuw(a.rest), 'gl_Position'),
    [kf, mf] = deel(nieuw(f.rest), 'gl_FragColor'),
    zelf = w.normal ? '' : 'const vec3 normal=vec3(0.,1.,0.);';
  return bouw({
    kopV: BOL + nieuw(C.gemeen) + kv + (w.uv ? '' : 'const vec2 uv=vec2(0.);') + zelf,
    kopF: BOL + nieuw(C.gemeen) + kf,
    mainV: `void main(){ ${w.inst ? 'mat4 instanceMatrix=mat4(iM0,iM1,iM2,iM3);' : ''} mat4 modelViewMatrix=viewMatrix*modelMatrix; ${mv.replace(/\breturn\s*;/g, '{ return; }')} }`,
    mainF: `vec4 kleur_; void verf_(){ ${mf} } void main(){ verf_(); uit_=vec4(beeld_(kleur_.rgb),${h.door ? 'kleur_.a' : '1.'}); }`,
    A,
    V,
    bol: C.bol,
  });
}
