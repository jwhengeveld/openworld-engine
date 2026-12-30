// Een tussenlaag voor apparaten waarvan de videodriver twee dingen van WebGL 2 niet goed kan (de Switch, met Mesa/Nouveau):
// blokken met uniforms (UBO's) en texelFetch in het hoekpuntdeel. Alles wordt vertaald voordat het bij de driver komt; het spel merkt er niets van.
// Een blok wordt een gewone rij vec4's: `uniform blok { vec3 a; uint b; }` wordt `uniform vec4 blok_p[1]` met `a` = blok_p[0].xyz en `b` = uint(blok_p[0].w).

const MAAT = { float: [4, 4], int: [4, 4], uint: [4, 4], bool: [4, 4], vec2: [8, 8], ivec2: [8, 8], uvec2: [8, 8], vec3: [16, 12], ivec3: [16, 12], uvec3: [16, 12], vec4: [16, 16], ivec4: [16, 16], uvec4: [16, 16], mat3: [16, 48], mat4: [16, 64] }, // prettier-ignore
  LETTER = 'xyzw',
  op = (n, m) => Math.ceil(n / m) * m;

/** zet de blokken in een shader om. Geeft { tekst, blokken: { naam: { rijen, heel } } }; `heel` zijn de plekken van gehele getallen: [plek, met teken] */
export function platBlok(tekst) {
  const blokken = {};
  tekst = tekst.replace(/(?:layout\s*\(\s*std140\s*\)\s*)?\buniform\s+(\w+)\s*\{([^}]*)\}\s*;/g, (_, blok, inhoud) => {
    let o = 0;
    const regels = [],
      heel = [],
      p = blok + '_p';
    for (const m of inhoud.matchAll(/(?:(?:highp|mediump|lowp)\s+)?(\w+)\s+(\w+)\s*(?:\[\s*(\d+)\s*\])?\s*;/g)) {
      const [, soort, naam, rij] = m;
      if (!MAAT[soort]) throw new Error(`platgl: ${soort} in blok ${blok} is niet bekend`);
      const [lijn, groot] = MAAT[soort],
        k = parseInt(soort.slice(-1), 10) || 1,
        basis = soort.startsWith('mat') ? 'mat' : /^u/.test(soort) ? 'uint' : /^i/.test(soort) ? 'int' : soort === 'bool' ? 'bool' : 'float'; // prettier-ignore
      o = op(o, rij ? 16 : lijn);
      const r = o >> 4,
        c = (o >> 2) & 3;
      if (basis !== 'float' && basis !== 'mat')
        for (let i = 0; i < (rij ? +rij : 1); i++) for (let j = 0; j < k; j++) heel.push([(o >> 2) + i * 4 + j, basis === 'int']); // prettier-ignore
      const uit = i => {
        if (basis === 'mat')
          return `${soort}(${[...Array(k)].map((_, j) => `${p}[${i}+${j}]${k === 3 ? '.xyz' : ''}`).join(',')})`;
        const v = `${p}[${i}]${k === 4 ? '' : '.' + LETTER.slice(c, c + k)}`;
        return basis === 'float' ? v : `${soort}(${v})`;
      };
      const stap = basis === 'mat' ? k : 1;
      // een rij krijgt een macro met een teller; de haken in de rest van de shader gaan straks om
      regels.push(rij ? `#define ${naam}_r(i_) ${uit(`${r}+(${stap === 1 ? '' : stap + '*'}int(i_))`)}` : `#define ${naam} ${uit(r)}`); // prettier-ignore
      if (rij) (blokken[blok] ||= { rijen: 0, heel, namen: [] }).namen.push(naam);
      o += rij ? +rij * op(groot, 16) : groot;
    }
    const b = (blokken[blok] ||= { rijen: 0, heel, namen: [] });
    b.rijen = Math.max(1, op(o, 16) >> 4);
    return `uniform highp vec4 ${p}[${b.rijen}];\n${regels.join('\n')}\n`;
  });
  for (const b of Object.values(blokken)) for (const n of b.namen) tekst = haken(tekst, n);
  return { tekst, blokken };
}
/** `naam[ … ]` wordt `naam_r( … )`, ook met haken binnenin */
function haken(t, naam) {
  const r = new RegExp(`\\b${naam}\\s*\\[`, 'g');
  let uit = '',
    vorig = 0;
  for (let m; (m = r.exec(t));) {
    let d = 1,
      i = r.lastIndex;
    while (d && i < t.length) (d += t[i] === '[' ? 1 : t[i] === ']' ? -1 : 0), i++; // prettier-ignore
    uit += t.slice(vorig, m.index) + `${naam}_r(${haken(t.slice(r.lastIndex, i - 1), naam)})`;
    vorig = r.lastIndex = i;
  }
  return uit + t.slice(vorig);
}
/** texelFetch in het hoekpuntdeel wordt een gewone opvraging midden in het beeldpunt */
export function platHaal(t) {
  if (!/\btexelFetch\b/.test(t)) return t;
  const na = t.lastIndexOf('precision '),
    i = t.indexOf('\n', na < 0 ? 0 : na) + 1;
  return (
    t.slice(0, i) +
    'vec4 haalPunt_(highp sampler2D s,ivec2 p,int l){ return textureLod(s,(vec2(p)+.5)/vec2(textureSize(s,l)),float(l)); }\n' +
    t.slice(i).replace(/\btexelFetch\b/g, 'haalPunt_')
  );
}

/** maakt van een WebGL 2-context er een die geen blokken meer nodig heeft */
export function maakPlat(gl) {
  globalThis.NG_VIDEO?.(gl); // een schil mag de verse context eerst zelf klaarzetten (de Switch: tools/switch/groepen.js)
  const UB = gl.UNIFORM_BUFFER,
    echt = {},
    neem = (n, f) => ((echt[n] = gl[n].bind(gl)), (gl[n] = f)),
    bufs = new WeakMap(), // buffer -> { f, u, i, v }: de inhoud als getallen en een teller die bij elke wijziging oploopt
    schetsen = new WeakMap(), // shader -> blokken
    prog = new WeakMap(), // programma -> [{ naam, rijen, heel, punt, loc, buf, van, v }]
    punten = []; // aansluitpunt -> { b, van }
  let nu = null,
    open = null;
  const zet = (b, bytes) => {
    const a = new ArrayBuffer(op(bytes, 16));
    bufs.set(b, {
      f: new Float32Array(a),
      u: new Uint32Array(a),
      i: new Int32Array(a),
      b: new Uint8Array(a),
      v: (bufs.get(b)?.v || 0) + 1,
    });
  };
  neem('shaderSource', (s, t) => {
    let { tekst, blokken } = platBlok(t);
    // Brewser leest een kubusplaat uit een platte plaat, met een hulpfunctie die nog de oude naam texture2D gebruikt
    if (globalThis.NG_SWITCH && tekst.includes('samplerCube'))
      tekst = tekst.replace(/^(#version[^\n]*\n)/, '$1#define texture2D texture\n');
    schetsen.set(s, blokken);
    echt.shaderSource(s, gl.getShaderParameter(s, gl.SHADER_TYPE) === gl.VERTEX_SHADER ? platHaal(tekst) : tekst);
  });
  neem('attachShader', (p, s) => {
    const L = prog.get(p) || [];
    for (const [naam, b] of Object.entries(schetsen.get(s) || {})) {
      const o = L.find(q => q.naam === naam);
      // hoekpunt- en kleurdeel mogen elk een ander stuk van hetzelfde blok gebruiken
      if (o) ((o.rijen = Math.max(o.rijen, b.rijen)), (o.heel = [...o.heel, ...b.heel]));
      else L.push({ naam, rijen: b.rijen, heel: [...b.heel], punt: 0, loc: undefined, buf: null, van: 0, v: 0 });
    }
    prog.set(p, L);
    echt.attachShader(p, s);
  });
  neem('getUniformBlockIndex', (p, naam) => {
    const i = (prog.get(p) || []).findIndex(b => b.naam === naam);
    return i < 0 ? gl.INVALID_INDEX : i;
  });
  neem('uniformBlockBinding', (p, i, punt) => {
    const b = prog.get(p)?.[i];
    if (b) b.punt = punt;
  });
  neem('bindBuffer', (d, b) => (d === UB ? (open = b) : echt.bindBuffer(d, b)));
  neem('bufferData', (d, a, ...r) => {
    if (d !== UB) return echt.bufferData(d, a, ...r);
    zet(open, typeof a === 'number' ? a : a.byteLength);
    if (typeof a !== 'number') gl.bufferSubData(d, 0, a);
  });
  neem('bufferSubData', (d, plek, a, van = 0, lang = 0) => {
    if (d !== UB) return echt.bufferSubData(d, plek, a, van, lang);
    const m = a.BYTES_PER_ELEMENT || 1,
      s = a.buffer ? new Uint8Array(a.buffer, a.byteOffset + van * m, lang ? lang * m : a.byteLength - van * m) : new Uint8Array(a), // prettier-ignore
      q = bufs.get(open);
    q.b.set(s, plek);
    q.v++;
  });
  const sluitAan = (punt, b, van) => {
    const q = (punten[punt] ||= { b: null, van: 0 });
    ((q.b = b), (q.van = van), (open = b));
  };
  neem('bindBufferBase', (d, punt, b) => (d === UB ? sluitAan(punt, b, 0) : echt.bindBufferBase(d, punt, b)));
  neem('bindBufferRange', (d, punt, b, van, n) => (d === UB ? sluitAan(punt, b, van) : echt.bindBufferRange(d, punt, b, van, n))); // prettier-ignore
  neem('deleteBuffer', b => {
    for (const q of punten) if (q?.b === b) q.b = null;
    echt.deleteBuffer(b);
  });
  neem('useProgram', p => {
    nu = p ? prog.get(p) || null : null;
    if (nu) nu.p = p;
    echt.useProgram(p);
  });
  // gehele getallen gaan als kommagetal mee (tot 16 miljoen precies): zo kan alles in één keer worden doorgegeven
  let kladf = new Float32Array(1024);
  const vul = () => {
    if (!nu) return;
    for (let k = 0; k < nu.length; k++) {
      const b = nu[k],
        a = punten[b.punt],
        q = a?.b && bufs.get(a.b);
      if (!q || (b.buf === a.b && b.v === q.v && b.van === a.van)) continue;
      if (b.loc === undefined) b.loc = gl.getUniformLocation(nu.p, b.naam + '_p[0]');
      ((b.buf = a.b), (b.v = q.v), (b.van = a.van));
      if (!b.loc) continue;
      const o = a.van >> 2,
        n = Math.min(b.rijen * 4, q.f.length - o);
      if (!b.heel.length) {
        gl.uniform4fv(b.loc, q.f, o, n);
        continue;
      }
      if (kladf.length < n) kladf = new Float32Array(n * 2);
      kladf.set(q.f.subarray(o, o + n));
      for (let i = 0; i < b.heel.length; i++) {
        const [w, teken] = b.heel[i];
        if (w < n) kladf[w] = teken ? q.i[o + w] : q.u[o + w];
      }
      gl.uniform4fv(b.loc, kladf, 0, n);
    }
  };
  for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements'])
    neem(n, (...a) => (vul(), echt[n](...a)));
  return gl;
}
