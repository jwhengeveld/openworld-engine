// Kleine vertaler: zet de shaderstukken van dit spel (een deel van GLSL) om in TSL-knopen van three.js.
// Daardoor draait dezelfde bron zowel op WebGPU (WGSL) als op WebGL 2 (GLSL).
import * as T from 'three';
import * as S from 'three/tsl';
import { PLAT, bolPlek } from './bollucht.js';

// ---- lezen
const TYPES = new Set(
  'void bool int uint float vec2 vec3 vec4 ivec2 ivec3 ivec4 uvec2 uvec3 uvec4 bvec2 bvec3 bvec4 mat2 mat3 mat4 sampler2D sampler2DArray sampler3D samplerCube'.split(
    ' '
  )
);
const QUAL = new Set('const in out inout uniform varying attribute flat highp mediump lowp precision'.split(' '));
const LEX =
  /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|((?:\d+\.\d*|\.\d+)(?:[eE][+-]?\d+)?f?|\d+[eE][+-]?\d+)|(0x[0-9a-fA-F]+u?|\d+u?)|([A-Za-z_]\w*)|(\+\+|--|<<=|>>=|\+=|-=|\*=|\/=|%=|<=|>=|==|!=|&&|\|\||\^\^|<<|>>|&=|\|=|[-+*\/%<>=!&|^~?:;,.(){}\[\]])/y;
function lex(src) {
  const o = [];
  let i = 0;
  while (i < src.length) {
    LEX.lastIndex = i;
    const m = LEX.exec(src);
    if (!m) throw new Error('glsl: onbekend teken ' + JSON.stringify(src.slice(i, i + 30)));
    i = LEX.lastIndex;
    if (m[1]) o.push({ t: 'f', v: parseFloat(m[1]) });
    else if (m[2]) o.push({ t: /u$/.test(m[2]) ? 'u' : 'i', v: parseInt(m[2]) });
    else if (m[3]) o.push({ t: 'id', v: m[3] });
    else if (m[4]) o.push({ t: 'op', v: m[4] });
  }
  return o;
}
const PREC = {
    '||': 1,
    '^^': 2,
    '&&': 3,
    '|': 4,
    '^': 5,
    '&': 6,
    '==': 7,
    '!=': 7,
    '<': 8,
    '>': 8,
    '<=': 8,
    '>=': 8,
    '<<': 9,
    '>>': 9,
    '+': 10,
    '-': 10,
    '*': 11,
    '/': 11,
    '%': 11,
  },
  ASG = new Set(['=', '+=', '-=', '*=', '/=', '%=']);
class Lezer {
  constructor(src) {
    this.k = lex(src);
    this.i = 0;
    this.src = src;
  }
  is(v, d = 0) {
    const k = this.k[this.i + d];
    return k && k.t !== 'f' && k.t !== 'i' && k.v === v;
  }
  op(v) {
    if (this.is(v)) {
      this.i++;
      return true;
    }
    return false;
  }
  eis(v) {
    if (!this.op(v))
      throw new Error(
        `glsl: '${v}' verwacht bij ${this.k
          .slice(Math.max(0, this.i - 8), this.i + 6)
          .map(k => k.v)
          .join(' ')}`
      );
  }
  naam() {
    const k = this.k[this.i++];
    if (k?.t !== 'id') throw new Error('glsl: naam verwacht, kreeg ' + k?.v);
    return k.v;
  }
  type() {
    const k = this.k[this.i];
    return k?.t === 'id' && (TYPES.has(k.v) || QUAL.has(k.v));
  }
  // bovenste niveau: declaraties en functies
  bestand() {
    const o = [];
    while (this.i < this.k.length) {
      if (this.op(';')) continue;
      const q = new Set();
      while (QUAL.has(this.k[this.i].v)) q.add(this.k[this.i++].v);
      const t = this.naam(),
        n = this.naam();
      if (this.is('(')) {
        this.i++;
        const p = [];
        if (this.is('void')) this.i++;
        while (!this.op(')')) {
          const pq = new Set();
          while (QUAL.has(this.k[this.i].v)) pq.add(this.k[this.i++].v);
          const pt = this.naam(),
            pn = this.naam();
          p.push({ t: pt, n: pn, uit: pq.has('out') || pq.has('inout') });
          this.op(',');
        }
        o.push({ k: 'fn', t, n, p, b: this.blok() });
        continue;
      }
      const d = [];
      let nm = n;
      for (;;) {
        let len = null,
          init = null;
        if (this.op('[')) {
          len = this.expr();
          this.eis(']');
        }
        if (this.op('=')) init = this.toek();
        d.push({ n: nm, len, init });
        if (!this.op(',')) break;
        nm = this.naam();
      }
      this.eis(';');
      o.push({ k: 'decl', q, t, d });
    }
    return o;
  }
  opdrachten() {
    const o = [];
    while (this.i < this.k.length) o.push(this.opdracht());
    return o;
  }
  blok() {
    this.eis('{');
    const o = [];
    while (!this.op('}')) o.push(this.opdracht());
    return o;
  }
  opdracht() {
    if (this.is('{')) return { k: 'blok', b: this.blok() };
    if (this.op(';')) return { k: 'leeg' };
    if (this.op('if')) {
      this.eis('(');
      const c = this.expr();
      this.eis(')');
      const a = this.lijf();
      let b = null;
      if (this.op('else')) b = this.lijf();
      return { k: 'if', c, a, b };
    }
    if (this.op('for')) {
      this.eis('(');
      const i = this.is(';') ? (this.i++, null) : this.eenvoudig();
      const c = this.expr();
      this.eis(';');
      const s = this.is(')') ? null : this.expr();
      this.eis(')');
      return { k: 'for', i, c, s, b: this.lijf() };
    }
    if (this.op('return')) {
      const e = this.is(';') ? null : this.expr();
      this.eis(';');
      return { k: 'return', e };
    }
    for (const w of ['discard', 'break', 'continue'])
      if (this.op(w)) {
        this.eis(';');
        return { k: w };
      }
    return this.eenvoudig();
  }
  lijf() {
    return this.is('{') ? this.blok() : [this.opdracht()];
  }
  eenvoudig() {
    if (this.type() && !this.is('(', 1)) {
      while (QUAL.has(this.k[this.i].v)) this.i++;
      const t = this.naam(),
        d = [];
      do {
        const n = this.naam();
        let len = null,
          init = null;
        if (this.op('[')) {
          len = this.expr();
          this.eis(']');
        }
        if (this.op('=')) init = this.toek();
        d.push({ n, len, init });
      } while (this.op(','));
      this.eis(';');
      return { k: 'var', t, d };
    }
    const e = this.expr();
    this.eis(';');
    return { k: 'expr', e };
  }
  expr() {
    let e = this.toek();
    while (this.op(',')) e = { k: 'komma', a: e, b: this.toek() };
    return e;
  }
  toek() {
    const l = this.keus(),
      k = this.k[this.i];
    if (k?.t === 'op' && ASG.has(k.v)) {
      this.i++;
      return { k: 'as', o: k.v, l, r: this.toek() };
    }
    return l;
  }
  keus() {
    const c = this.bin(0);
    if (this.op('?')) {
      const a = this.toek();
      this.eis(':');
      return { k: 'sel', c, a, b: this.toek() };
    }
    return c;
  }
  bin(m) {
    let l = this.unair();
    for (;;) {
      const k = this.k[this.i],
        p = k?.t === 'op' ? PREC[k.v] : 0;
      if (!p || p <= m) return l;
      this.i++;
      l = { k: 'bin', o: k.v, l, r: this.bin(p) };
    }
  }
  unair() {
    const k = this.k[this.i];
    if (k?.t === 'op' && (k.v === '-' || k.v === '!' || k.v === '+' || k.v === '~')) {
      this.i++;
      const e = this.unair();
      if (k.v === '-' && (e.k === 'f' || e.k === 'i')) return { k: e.k, v: -e.v };
      return k.v === '+' ? e : { k: 'un', o: k.v, e };
    }
    if (k?.v === '++' || k?.v === '--') {
      this.i++;
      return { k: 'as', o: k.v[0] + '=', l: this.unair(), r: { k: 'een' } };
    }
    return this.na(this.basis());
  }
  basis() {
    const k = this.k[this.i++];
    if (!k) throw new Error('glsl: onverwacht einde');
    if (k.t === 'f' || k.t === 'i' || k.t === 'u') return { k: k.t, v: k.v };
    if (k.v === '(') {
      const e = this.expr();
      this.eis(')');
      return e;
    }
    if (k.t !== 'id')
      throw new Error(
        `glsl: '${k.v}' niet verwacht bij ${this.k
          .slice(Math.max(0, this.i - 8), this.i + 6)
          .map(q => q.v)
          .join(' ')}`
      );
    if (k.v === 'true' || k.v === 'false') return { k: 'b', v: k.v === 'true' };
    if (this.op('(')) {
      const a = [];
      while (!this.op(')')) {
        a.push(this.toek());
        this.op(',');
      }
      return { k: 'roep', n: k.v, a };
    }
    return { k: 'id', n: k.v };
  }
  na(e) {
    for (;;) {
      if (this.op('.')) e = { k: 'lid', e, n: this.naam() };
      else if (this.op('[')) {
        const i = this.expr();
        this.eis(']');
        e = { k: 'idx', e, i };
      } else if (this.is('++') || this.is('--')) {
        const o = this.k[this.i++].v;
        e = { k: 'as', o: o[0] + '=', l: e, r: { k: 'een' } };
      } else return e;
    }
  }
}
const cache = new Map(),
  lees = (src, m) => {
    const k = m + src;
    let a = cache.get(k);
    if (!a) {
      a = new Lezer(src)[m]();
      cache.set(k, a);
    }
    return a;
  };

// ---- bouwen
const SW = { r: 'x', g: 'y', b: 'z', a: 'w', s: 'x', t: 'y', p: 'z', q: 'w' };
const zw = n => (/^[xyzw]+$/.test(n) ? n : [...n].map(c => SW[c] || c).join(''));
const BIN = {
  '+': 'add',
  '-': 'sub',
  '*': 'mul',
  '/': 'div',
  '%': 'mod',
  '<': 'lessThan',
  '>': 'greaterThan',
  '<=': 'lessThanEqual',
  '>=': 'greaterThanEqual',
  '==': 'equal',
  '!=': 'notEqual',
  '&&': 'and',
  '||': 'or',
  '^^': 'xor',
  '&': 'bitAnd',
  '|': 'bitOr',
  '^': 'bitXor',
  '<<': 'shiftLeft',
  '>>': 'shiftRight',
};
const FN = Object.fromEntries(
  'abs sin cos tan asin acos atan floor ceil fract sqrt exp exp2 log log2 pow min max clamp mix step smoothstep length distance dot cross normalize reflect refract sign mod dFdx dFdy fwidth transpose inverse determinant radians degrees trunc round any all not sinh cosh tanh'
    .split(' ')
    .map(n => [n, (...a) => S[n](...a)])
);
FN.inversesqrt = x => S.inverseSqrt(x);
for (const [g, t] of [
  ['lessThan', 'lessThan'],
  ['greaterThan', 'greaterThan'],
  ['lessThanEqual', 'lessThanEqual'],
  ['greaterThanEqual', 'greaterThanEqual'],
  ['equal', 'equal'],
  ['notEqual', 'notEqual'],
])
  FN[g] = (a, b) => a[t](b);
// textuur lezen: s = TextureNode, bij een stapel (array) is uv.z de laag
const tex = (s, uv) =>
  s.value?.isDataArrayTexture || s.value?.isArrayTexture ? s.sample(uv.xy).depth(S.int(uv.z.add(0.5))) : s.sample(uv);
FN.texture = FN.texture2D = FN.textureCube = (s, uv, b) => (b === undefined ? tex(s, uv) : tex(s, uv).bias(b));
FN.textureLod = FN.texture2DLodEXT = (s, uv, l) => tex(s, s.bol ? bolPlek(uv) : uv).level(l);
FN.textureGrad = (s, uv, x, y) => tex(s, uv).grad(x, y);
FN.texelFetch = (s, p, l) => S.textureLoad(s, p, l);
FN.textureSize = (s, l) => S.textureSize(s, l);
const nul = { bool: () => S.bool(false), int: () => S.int(0), uint: () => S.uint(0), float: () => S.float(0) },
  leeg = t => nul[t]?.() ?? S[t](0);
const wijzigt = (b, n) => {
  let j = false;
  const f = a => {
    if (j || !a || typeof a !== 'object') return;
    if (Array.isArray(a)) {
      a.forEach(f);
      return;
    }
    if (a.k === 'as') {
      let l = a.l;
      while (l.k === 'lid' || l.k === 'idx') l = l.e;
      if (l.k === 'id' && l.n === n) {
        j = true;
        return;
      }
    }
    if (a.k === 'roep' && a.a.some(x => x.k === 'id' && x.n === n)) {
      j = j || a.uit;
    }
    for (const k in a) if (typeof a[k] === 'object') f(a[k]);
  };
  f(b);
  return j;
};
const keert = b =>
    b.some(
      s => s.k === 'return' || (s.k === 'if' && (keert(s.a) || (s.b && keert(s.b)))) || (s.k === 'blok' && keert(s.b))
    ),
  sluit = b => {
    const s = b[b.length - 1];
    return (
      !!s &&
      (s.k === 'return' ||
        s.k === 'discard' ||
        (s.k === 'if' && s.b && sluit(s.a) && sluit(s.b)) ||
        (s.k === 'blok' && sluit(s.b)))
    );
  };

/** Omgeving: namen -> knopen. Functies en globale waarden komen uit de kop, plaatselijke namen uit het lijf. */
export class Env {
  constructor(ouder = null) {
    this.o = ouder;
    this.m = new Map();
    this.f = ouder ? null : new Map();
  }
  zet(n, v) {
    this.m.set(n, v);
    return this;
  }
  pak(n) {
    for (let e = this; e; e = e.o) if (e.m.has(n)) return e.m.get(n);
    return undefined;
  }
  fn(n) {
    for (let e = this; e; e = e.o) if (e.f?.has(n)) return e.f.get(n);
    return undefined;
  }
  kind() {
    return new Env(this);
  }
  lid(pad) {
    return this.pak(pad);
  }
}
/** zet een ontlede uitdrukking a om in een TSL-knoop, met namen uit env */
export function expr(a, env) {
  switch (a.k) {
    case 'f':
      return S.float(a.v);
    case 'i':
      return S.int(a.v);
    case 'u':
      return S.uint(a.v);
    case 'b':
      return S.bool(a.v);
    case 'id': {
      const v = env.pak(a.n);
      if (v === undefined) throw new Error('glsl: onbekende naam ' + a.n);
      return typeof v === 'function' ? v() : v;
    }
    case 'lid': {
      if (a.e.k === 'id') {
        const v = env.pak(a.e.n + '.' + a.n);
        if (v !== undefined) return v;
      }
      return expr(a.e, env)[zw(a.n)];
    }
    case 'idx':
      return expr(a.e, env).element(expr(a.i, env));
    case 'un': {
      const e = expr(a.e, env);
      return a.o === '-' ? e.negate() : a.o === '!' ? e.not() : e.bitNot();
    }
    case 'bin':
      return expr(a.l, env)[BIN[a.o]](expr(a.r, env));
    case 'sel':
      return S.select(expr(a.c, env), expr(a.a, env), expr(a.b, env));
    case 'komma':
      expr(a.a, env);
      return expr(a.b, env);
    case 'as':
      return wijs(a, env);
    case 'roep':
      return roep(a, env);
  }
  throw new Error('glsl: uitdrukking ' + a.k);
}
function wijs(a, env) {
  const l = expr(a.l, env);
  if (a.r.k === 'een') {
    l.assign(a.o === '+=' ? l.add(1) : l.sub(1));
    return l;
  }
  const r = expr(a.r, env);
  l.assign(a.o === '=' ? r : l[BIN[a.o[0]]](r));
  return l;
}
const getal = a => (a.k === 'f' || a.k === 'i' ? a.v : null);
function roep(a, env) {
  if (TYPES.has(a.n)) {
    const c = S[a.n];
    if (a.a.every(x => getal(x) !== null)) return a.a.length === 1 ? c(getal(a.a[0])) : c(...a.a.map(getal));
    const r = c(
      ...a.a.map(x => {
        const g = getal(x);
        return g !== null && a.a.length > 1 ? S.float(g) : expr(x, env);
      })
    );
    if (globalThis.SPOOR) r.bron = a;
    return r;
  }
  const f = env.fn(a.n);
  if (f) return f(a.a, env);
  const b = FN[a.n];
  if (!b) throw new Error('glsl: onbekende functie ' + a.n);
  return b(...a.a.map(x => expr(x, env)));
}
/** opdrachten uitvoeren; uit = variabele voor de teruggegeven waarde */
function doe(L, env, uit = null) {
  for (let i = 0; i < L.length; i++) {
    const s = L[i];
    switch (s.k) {
      case 'leeg':
        break;
      case 'blok':
        doe(s.b, env.kind(), uit);
        break;
      case 'expr': {
        const e = expr(s.e, env);
        if (s.e.k === 'roep' && e?.toStack) e.toStack();
        break;
      }
      case 'var':
        for (const d of s.d) {
          if (d.len) throw new Error('glsl: lijst ' + d.n);
          env.zet(d.n, (d.init ? naar(s.t, expr(d.init, env)) : leeg(s.t)).toVar());
        }
        break;
      case 'if': {
        const c = expr(s.c, env);
        let b = s.b,
          rest = null;
        if (uit && keert([s]) && i < L.length - 1) {
          rest = L.slice(i + 1);
          if (!sluit(s.a) && !(b && sluit(b))) {
            /* een return diep in een tak: de rest staat dan in beide takken */ const p = [...s.a, ...rest],
              q = [...(b || []), ...rest];
            S.If(c, () => {
              doe(p, env.kind(), uit);
            }).Else(() => {
              doe(q, env.kind(), uit);
            });
            return;
          }
          if (sluit(s.a)) b = [...(b || []), ...rest];
          else {
            const q = [...s.a, ...rest];
            const k = S.If(c, () => {
              doe(q, env.kind(), uit);
            });
            k.Else(() => {
              doe(b, env.kind(), uit);
            });
            return;
          }
        }
        const k = S.If(c, () => {
          doe(s.a, env.kind(), uit);
        });
        if (b) {
          if (b.length === 1 && b[0].k === 'if' && !rest)
            k.Else(() => {
              doe(b, env.kind(), uit);
            });
          else
            k.Else(() => {
              doe(b, env.kind(), uit);
            });
        }
        if (rest) return;
        break;
      }
      case 'for': {
        const v = s.i?.d?.[0],
          c = s.c;
        if (!v || c.k !== 'bin' || c.l.k !== 'id' || c.l.n !== v.n || s.s?.k !== 'as' || s.s.l.n !== v.n)
          throw new Error('glsl: vorm van for');
        const e2 = env.kind();
        S.Loop(
          {
            start: expr(v.init, env),
            end: expr(c.r, env),
            type: s.i.t,
            condition: c.o,
            update: s.s.r.k === 'een' ? undefined : expr(s.s.r, env),
            name: undefined,
          },
          ({ i: k }) => {
            e2.zet(v.n, k);
            doe(s.b, e2.kind(), null);
          }
        );
        break;
      }
      case 'return':
        if (s.e) {
          if (!uit) throw new Error('glsl: return zonder functie');
          uit.assign(expr(s.e, env));
        }
        return;
      case 'discard':
        S.Discard();
        break;
      case 'break':
        S.Break();
        break;
      case 'continue':
        S.Continue();
        break;
      default:
        throw new Error('glsl: opdracht ' + s.k);
    }
  }
}
const naar = (t, e) => (t === 'float' || t === 'int' || t === 'uint' || t === 'bool' ? S[t](e) : S[t](e));
let fnr = 0;
const NIETS = {
  assign() {
    throw new Error('glsl: waarde uit een void-functie');
  },
};
/** functie toevoegen aan een omgeving. Zonder uit-parameters wordt het een echte shaderfunctie, anders wordt hij ter plekke ingevuld. */
function functie(d, env) {
  if (d.p.some(p => p.uit) || d.t === 'void' || d.p.some(p => p.t.startsWith('sampler')))
    return (args, e0) => {
      const e = new Env(env);
      d.p.forEach((p, i) => {
        if (p.uit || p.t.startsWith('sampler')) e.zet(p.n, expr(args[i], e0));
        else e.zet(p.n, naar(p.t, expr(args[i], e0)).toVar());
      });
      const uit = d.t === 'void' ? NIETS : leeg(d.t).toVar();
      doe(d.b, e, uit);
      return uit === NIETS ? S.float(0) : uit;
    };
  let F = null;
  const nm = d.n + '_' + fnr++,
    wz = d.p.map(p => wijzigt(d.b, p.n));
  return (args, e0) => {
    F ||= S.Fn(ps0 => {
      const ps = [...ps0],
        e = new Env(env);
      d.p.forEach((p, i) => {
        const q = ps[i];
        e.zet(p.n, wz[i] ? q.toVar() : q);
      });
      const l = d.b;
      if (l.length === 1 && l[0].k === 'return') return naar(d.t, expr(l[0].e, e));
      if (!keert(l.slice(0, -1)) && l[l.length - 1].k === 'return') {
        doe(l.slice(0, -1), e);
        return naar(d.t, expr(l[l.length - 1].e, e));
      }
      const uit = leeg(d.t).toVar();
      doe(l, e, uit);
      return uit;
    }).setLayout({ name: nm, type: d.t, inputs: d.p.map(p => ({ name: p.n, type: p.t })) });
    return F(...args.map((x, i) => naar(d.p[i].t, expr(x, e0))));
  };
}
class VlakkeProp extends T.PropertyNode {
  static get type() {
    return 'VlakkeProp';
  }
  generate(b) {
    const v = b.getVaryingFromNode(this, this.name, this.getNodeType(b), 'flat', 'either');
    v.needsInterpolation = true;
    return b.getPropertyName(v);
  }
}
let pnr = 0;
/** Kop lezen: uniforms, attributen, doorgegeven waarden, globale variabelen en functies. U = naam -> knoop of {value}. */
export function kop(src, env, { U = {}, vary = new Map(), frag = false } = {}) {
  env.f ||= new Map();
  for (const d of lees(src, 'bestand')) {
    if (d.k === 'fn') {
      const nm = d.n;
      env.f.set(nm, functie(d, env));
      continue;
    }
    for (const v of d.d) {
      if (d.q.has('uniform')) {
        const u = U[v.n];
        if (!u) throw new Error('glsl: uniform ontbreekt ' + v.n);
        env.zet(v.n, u.isNode ? u : (u.knoop ||= uniform(u, d.t)));
      } else if (d.q.has('attribute')) env.zet(v.n, S.attribute(v.n, d.t));
      else if (d.q.has('varying') || (d.q.has('flat') && (d.q.has('out') || d.q.has('in')))) {
        let p = vary.get(v.n);
        if (!p) {
          p = d.q.has('flat') ? new VlakkeProp(d.t, v.n, true) : S.varyingProperty(d.t, v.n);
          vary.set(v.n, p);
        }
        env.zet(v.n, p);
      } else if (v.init) {
        let k = null;
        env.zet(v.n, () => (k ||= naar(d.t, expr(v.init, env))));
      } // vaste waarde
      else env.zet(v.n, S.property(d.t, v.n + '_' + pnr++));
    }
  }
  return env;
}
/** uniform van een {value}-object dat van buitenaf wordt bijgewerkt */
export function uniform(u, t) {
  const x = u.value;
  if (x?.isTexture || x === null || x === undefined) {
    if (PLAT && t === 'samplerCube') {
      // de lucht rondom staat dan in een platte plaat (bollucht.js)
      const b = S.texture(x || leegTex);
      b.bol = true;
      koppel(u, b);
      return b;
    }
    const k =
      x?.isCubeTexture || t === 'samplerCube'
        ? x
          ? S.cubeTexture(x)
          : S.cubeTexture()
        : x?.isData3DTexture
          ? S.texture3D(x)
          : S.texture(x || leegTex);
    koppel(u, k);
    return k;
  }
  const k = (x.isColor ? S.uniform(x) : S.uniform(x, t)).setGroup(S.renderGroup);
  koppel(u, k);
  return k;
}
function koppel(u, k) {
  Object.defineProperty(u, 'value', {
    get: () => k.value,
    set: v => {
      if (v !== null && v !== undefined) {
        if (v.isTexture && v !== k.value && !u.stil) globalThis.NGV.e++;
        /* stil: wordt alleen in de nabewerking gelezen */ k.value = v;
      }
    },
    configurable: true,
    enumerable: true,
  });
}
const leegTex = new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
leegTex.needsUpdate = true;
/** opdrachten (een haakje van patch) uitvoeren in de huidige Fn */
export const voer = (src, env) => {
  if (src) doe(lees(src, 'opdrachten'), env);
};
/** ontleedt de brontekst van een uitdrukking en geeft de TSL-knoop terug */
export const reken = (src, env) => expr(new Lezer(src).expr(), env);
