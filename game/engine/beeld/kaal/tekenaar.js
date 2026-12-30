// Een kleine eigen tekenaar voor een toestel met één trage rekenkern (de Switch). Hij tekent dezelfde wereld met dezelfde modellen, platen en kleuren,
// maar zonder de algemene motor van three ertussen: één programma per soort materiaal en per ding alleen wat er veranderd is.
// Platen, de luchtkubus en de lampenkaart maakt three nog wel; daarom gaat na elk beeld de stand van de videokaart terug naar onbekend.
import * as T from 'three';
import { G, U, inVak } from '../../kern/staat.js';
import { PLAT } from '../bollucht.js';
import { maakGewoon, maakPatch, maakVrij } from './bron.js';

/** vaste waarde voor gegevens die een model niet heeft */
const VAST = {
  iM0: [1, 0, 0, 0],
  iM1: [0, 1, 0, 0],
  iM2: [0, 0, 1, 0],
  iM3: [0, 0, 0, 1],
  iKl: [1, 1, 1, 1],
  color: [1, 1, 1, 1],
  normal: [0, 1, 0, 0],
  uv: [0, 0, 0, 1],
};
const HEEL = /INT|BOOL/,
  M4 = new T.Matrix4(),
  VP = new T.Matrix4(),
  FR = new T.Frustum(),
  BOL = new T.Sphere(),
  EEN = new T.Vector3(),
  ZON = new T.Vector3(),
  BOVEN = new T.Color(),
  ONDER = new T.Color();

export class Tekenaar {
  constructor(r, stukken) {
    this.r = r;
    this.gl = r.backend.gl;
    this.C = { ...stukken, vak: inVak('vW.xz'), bol: PLAT };
    this.prog = new Map(); // sleutel -> programma
    this.bufs = new WeakMap(); // gegevensrij -> { b, v }
    this.vaos = new WeakMap(); // model -> Map(programma -> vao)
    this.wie = new WeakMap(); // materiaal -> Map(vorm -> programma)
    this.platen = new WeakMap(); // plaat -> versie
    this.soorten = {};
    this.wacht = new Set();
    this.vuil = false;
    this.deel(r);
    this.perBron = new Map(); // zelfde tekst is hetzelfde programma
    this.fouten = [];
    this.nr = 0;
    this.maat = [0, 0];
    this.schaal = 1;
    this.telling = { drie: 0, keer: 0 };
    const gl = this.gl;
    for (const k of Object.getOwnPropertyNames(Object.getPrototypeOf(gl))) if (/^(FLOAT|INT|UNSIGNED_INT|BOOL|SAMPLER|UNSIGNED_INT_SAMPLER|INT_SAMPLER)(_|$)/.test(k)) this.soorten[gl[k]] = k; // prettier-ignore
    // ruimOp (geheugen.js) kijkt hier of een rij al op de videokaart staat
    // vaste plekken voor wat elk programma kent, zodat de vaste waarden maar één keer gezet hoeven te worden
    this.plek = Object.fromEntries(['position', ...Object.keys(VAST)].map((n, i) => [n, i]));
    const mij = this;
    G.opKaart = {
      has: a => mij.bufs.has(a),
      get: a => ({ version: mij.bufs.get(a)?.v }),
    };
  }

  // ---- gegevens naar de videokaart
  buffer(a, doel) {
    const gl = this.gl,
      d = a.isInterleavedBufferAttribute ? a.data : a;
    let q = this.bufs.get(d);
    if (!q) {
      this.bufs.set(d, (q = { b: gl.createBuffer(), v: -1, n: 0 }));
    }
    if (q.v !== d.version) {
      if (!d.array.length && q.v >= 0) {
        q.v = d.version;
        return q.b;
      }
      gl.bindBuffer(doel, q.b);
      const R = d.updateRanges;
      if (q.n === d.array.byteLength && R?.length) {
        const b = d.array.BYTES_PER_ELEMENT;
        for (const s of R) if (s.count > 0) gl.bufferSubData(doel, s.start * b, d.array, s.start, s.count);
        d.clearUpdateRanges();
      } else if (q.n === d.array.byteLength) gl.bufferSubData(doel, 0, d.array);
      else {
        gl.bufferData(
          doel,
          d.array,
          q.n || d.isInstancedInterleavedBuffer || d.isInstancedBufferAttribute ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW
        );
        q.n = d.array.byteLength;
      }
      q.v = d.version;
      d.onUploadCallback?.();
    }
    return q.b;
  }
  /** wat elk beeld kan veranderen (de plekken van auto's en mensen) opnieuw opsturen */
  vers(g, L) {
    for (const a of L) {
      const d = a.isInterleavedBufferAttribute ? a.data : a,
        q = this.bufs.get(d);
      if (q && q.v !== d.version) this.buffer(a, this.gl.ARRAY_BUFFER);
    }
  }
  vao(o, p) {
    const gl = this.gl,
      g = o.geometry;
    let W = this.vaos.get(g);
    if (!W) {
      this.vaos.set(g, (W = new Map()));
      g.addEventListener('dispose', () => {
        for (const v of W.values()) gl.deleteVertexArray(v.v);
        this.vaos.delete(g);
      });
    }
    let v = W.get(p);
    if (v && v.ix === g.index) return v;
    if (v) gl.deleteVertexArray(v.v);
    W.set(p, (v = { v: gl.createVertexArray(), ix: g.index, L: [] }));
    gl.bindVertexArray(v.v);
    this.nuVao = v.v;
    for (const [naam, plek, heel] of p.A) {
      let a = g.attributes[naam],
        los = 0;
      if (o.isInstancedMesh) {
        if (naam.startsWith('iM')) ((a = o.instanceMatrix), (los = 1 + +naam[2]));
        else if (naam === 'iKl') a = o.instanceColor;
      }
      if (naam === 'color' && !(o.material.vertexColors ?? o.material[0]?.vertexColors) && !o.material.bron) a = null;
      if (!a) {
        /* een vaste waarde hoort bij de context, niet bij dit model: tekenaar zet ze aan het begin van elk beeld */ continue;
      }
      const d = a.isInterleavedBufferAttribute ? a.data : a,
        b = d.array.BYTES_PER_ELEMENT,
        n = los ? 4 : a.itemSize,
        st = a.isInterleavedBufferAttribute ? d.stride * b : los ? 64 : 0,
        van = los ? (los - 1) * 16 : (a.offset || 0) * b,
        soort = { Float32Array: gl.FLOAT, Uint32Array: gl.UNSIGNED_INT, Int32Array: gl.INT, Uint16Array: gl.UNSIGNED_SHORT, Int16Array: gl.SHORT, Uint8Array: gl.UNSIGNED_BYTE, Int8Array: gl.BYTE, Uint8ClampedArray: gl.UNSIGNED_BYTE }[d.array.constructor.name]; // prettier-ignore
      this.buffer(a, gl.ARRAY_BUFFER);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bufs.get(d).b);
      gl.enableVertexAttribArray(plek);
      if (heel) gl.vertexAttribIPointer(plek, n, soort, st, van);
      else gl.vertexAttribPointer(plek, n, soort, !!a.normalized, st, van);
      const per = los || a.isInstancedBufferAttribute || d.isInstancedInterleavedBuffer;
      if (per) gl.vertexAttribDivisor(plek, a.meshPerAttribute || d.meshPerAttribute || 1);
      if (per || a.usage === T.DynamicDrawUsage || !v.L.length) v.L.push(a);
    }
    if (g.index) {
      this.buffer(g.index, gl.ELEMENT_ARRAY_BUFFER);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bufs.get(g.index).b);
    }
    return v;
  }

  // ---- programma's
  programma(o, m) {
    const A = o.geometry.attributes,
      f = a => (a && !(a.data?.array || a.array).constructor.name.startsWith('Uint32') ? a.itemSize : 0),
      w = {
        /* wat een model niet meebrengt krijgt een vaste waarde (VAST): zo delen losse dingen en groepen één programma */ plek: !!f(
          A.position
        ),
        normal: !!f(A.position),
        uv: true,
        inst: !!f(A.position) && !(m.bron && !A.iM0 && !o.isInstancedMesh),
        kleurI: !!f(A.position) && !m.bron ? true : !!(A.iKl || o.instanceColor),
        /* een patch met een plaat: three neemt die altijd mee in de kleur */ plaat: !!(m.ng && m.map),
        kleurV: m.bron ? f(A.color) : f(A.position) ? 3 : 0,
      },
      vorm = JSON.stringify(w);
    let W = this.wie.get(m);
    if (!W) this.wie.set(m, (W = new Map()));
    if (W.has(vorm)) return W.get(vorm);
    const ng = m.ng?.bron,
      door = !!m.transparent,
      vrij = m.bron,
      licht = !(m.isMeshBasicMaterial || m.isLineBasicMaterial || m.isPointsMaterial),
      sleutel = `${ng ? m.ng.id : vrij ? m.sleutel : 'gewoon' + licht}|${door}|${vorm}`;
    let p = this.prog.get(sleutel);
    if (p === undefined) {
      const t0 = performance.now();
      const probeer = (naam, f) => {
        try {
          const b = f(),
            k = b.vs + b.fs;
          if (!this.perBron.has(k)) this.perBron.set(k, this.vertaal(b, naam));
          return this.perBron.get(k);
        } catch (e) {
          this.fouten.push(naam + ': ' + String(e.message || e).slice(0, 300));
          return null;
        }
      };
      p =
        (ng && probeer(sleutel, () => maakPatch({ ...ng, door }, w, this.C))) ||
        (vrij && probeer(sleutel, () => maakVrij({ ...vrij, door }, w, this.C))) ||
        (vrij ? null : probeer(sleutel + ' gewoon', () => maakGewoon({ door, licht, plaat: true }, w, this.C)));
      if (p) {
        /* hetzelfde programma kan bij materialen met andere waarden horen */ if (p.sleutel)
          p = { ...p, vast: null, beeld: 0 };
        p.sleutel = sleutel;
        p.nr = this.prog.size;
        p.eigen = ng?.uniforms || vrij?.uniforms || {};
        p.ms = performance.now() - t0;
        this.vertaalMs = (this.vertaalMs || 0) + p.ms;
      }
      this.prog.set(sleutel, p);
    }
    W.set(vorm, p);
    return p;
  }
  vertaal({ vs, fs }, naam) {
    const gl = this.gl,
      p = gl.createProgram(),
      L = [
        [gl.VERTEX_SHADER, vs],
        [gl.FRAGMENT_SHADER, fs],
      ].map(([s, t]) => {
        const q = gl.createShader(s);
        gl.shaderSource(q, t);
        gl.compileShader(q);
        gl.attachShader(p, q);
        return q;
      });
    for (const n in this.plek) if (new RegExp(`\\bin \\w+ ${n};`).test(vs)) gl.bindAttribLocation(p, this.plek[n], n);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const f = L.map(q => gl.getShaderInfoLog(q) || '').join(' ') || gl.getProgramInfoLog(p);
      if (globalThis.NGV?.test || globalThis.TOONBRON) (globalThis.BRON ||= {})[naam] = { vs, fs, f };
      gl.deleteProgram(p);
      throw new Error(f);
    }
    for (const q of L) gl.deleteShader(q);
    const A = [],
      Un = [];
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i < n; i++) {
      const a = gl.getActiveAttrib(p, i),
        plek = gl.getAttribLocation(p, a.name);
      if (plek >= 0) A.push([a.name, plek, /INT/.test(this.soorten[a.type] || '')]);
    }
    let vak = 0;
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const u = gl.getActiveUniform(p, i),
        s = this.soorten[u.type] || '',
        q = { naam: u.name.replace(/\[0\]$/, ''), loc: gl.getUniformLocation(p, u.name), s, vorig: null };
      if (s.includes('SAMPLER')) {
        q.vak = vak++;
        q.doel = s === 'SAMPLER_CUBE' ? gl.TEXTURE_CUBE_MAP : /2D_ARRAY/.test(s) ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
      }
      Un.push(q);
    }
    return { p, A, U: Un, vast: null, stof: null, deler: {} };
  }

  // ---- waarden doorgeven, alleen wat anders is dan de vorige keer
  zet(q, v) {
    const gl = this.gl;
    if (v == null) return;
    if (q.vak !== undefined) {
      if (q.zit !== q.vak) gl.uniform1i(q.loc, (q.zit = q.vak));
      const t = this.plaat(v);
      if (this.vast[q.vak] !== t) {
        gl.activeTexture(gl.TEXTURE0 + q.vak);
        gl.bindTexture(q.doel, t);
        this.vast[q.vak] = t;
      }
      return;
    }
    if (typeof v === 'number' || typeof v === 'boolean') {
      if (q.vorig === +v) return;
      q.vorig = +v;
      if (HEEL.test(q.s)) gl.uniform1i(q.loc, +v);
      else gl.uniform1f(q.loc, +v);
      return;
    }
    const b = (q.b ||= new Float32Array(
        { FLOAT_VEC2: 2, FLOAT_VEC3: 3, FLOAT_VEC4: 4, FLOAT_MAT3: 9, FLOAT_MAT4: 16 }[q.s] || v.length || 1
      )),
      o = q.oud;
    if (v.elements) b.set(v.elements);
    else if (v.isColor) ((b[0] = v.r), (b[1] = v.g), (b[2] = v.b));
    else if (v.toArray) v.toArray(b);
    else if (typeof v[0] === 'object')
      for (let i = 0, n = v[0].toArray([]).length; i < v.length; i++)
        v[i].toArray((q.r ||= new Float32Array(v.length * n)), i * n);
    else b.set(v);
    const w = q.r || b;
    if (o) {
      let i = 0;
      while (i < w.length && o[i] === w[i]) i++;
      if (i === w.length) return;
      o.set(w);
    } else q.oud = w.slice();
    if (q.s === 'FLOAT_MAT4') gl.uniformMatrix4fv(q.loc, false, w);
    else if (q.s === 'FLOAT_MAT3') gl.uniformMatrix3fv(q.loc, false, w);
    else if (q.s === 'FLOAT_VEC2') gl.uniform2fv(q.loc, w);
    else if (q.s === 'FLOAT_VEC3') gl.uniform3fv(q.loc, w);
    else if (q.s === 'FLOAT_VEC4') gl.uniform4fv(q.loc, w);
    else gl.uniform1fv(q.loc, w);
  }
  /** three zet de plaat klaar (met zijn eigen trappen en krimpen). Midden in een beeld kan dat niet, want het verandert de stand van de videokaart: dan komt hij in de wachtrij */
  plaat(t) {
    if (!t.isRenderTargetTexture && !t.renderTarget && this.platen.get(t) !== t.version) this.wacht.add(t);
    return this.r.backend.get(t).textureGPU || null;
  }
  laadPlaten() {
    for (const t of this.wacht) {
      this.r.initTexture(t);
      this.platen.set(t, t.version);
    }
    this.wacht.clear();
  }
  /** tekent three zelf iets (de lucht, een lampenkaart, een nieuwe plaat), dan moet hij eerst vergeten wat hij over de videokaart onthield */
  deel(r) {
    for (const n of [
      'render',
      'initTexture',
      'clear',
      'copyFramebufferToTexture',
      'copyTextureToTexture',
      'readRenderTargetPixelsAsync',
    ]) {
      const f = r[n],
        mij = this;
      if (f)
        r[n] = function (...a) {
          if (mij.vuil) {
            mij.vuil = false;
            r.backend.state.reset();
          }
          return f.apply(this, a);
        };
    }
  }

  // ---- het beeld
  doel(w, h) {
    const gl = this.gl;
    if (this.fb && this.maat[0] === w && this.maat[1] === h) return;
    if (this.fb) (gl.deleteTexture(this.kl), gl.deleteRenderbuffer(this.dp));
    else {
      this.fb = gl.createFramebuffer();
      this.leeg = gl.createVertexArray();
      this.op = this.vertaal(
        {
          vs: '#version 300 es\nout vec2 u; void main(){ u=vec2(float(gl_VertexID==1)*2.,float(gl_VertexID==2)*2.); gl_Position=vec4(u*2.-1.,0.,1.); }',
          fs: '#version 300 es\nprecision highp float; in vec2 u; uniform sampler2D b; uniform float hit; out vec4 uit; void main(){ vec3 c=textureLod(b,u,0.).rgb; vec2 d=u-.5; float l=dot(d,d); c*=1.-smoothstep(.25,.95,l*2.2)*.07; uit=vec4(mix(c,vec3(.4,.02,0.),hit*l*1.4),1.); }',
        },
        'op het scherm'
      );
    }
    this.maat = [w, h];
    this.kl = gl.createTexture();
    this.dp = gl.createRenderbuffer();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.kl);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    for (const k of ['MIN', 'MAG']) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}_FILTER`], gl.LINEAR);
    for (const k of ['S', 'T']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_WRAP_' + k], gl.CLAMP_TO_EDGE);
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.dp);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.kl, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.dp);
  }
  /** alles wat te zien is in twee rijen zetten; onderweg de plaats uitrekenen van wat bewoog */
  loop(o, moet, cam) {
    if (!o.visible) return;
    if (o.matrixAutoUpdate) {
      const a = (o.wasHier ||= new Float64Array(10)),
        p = o.position,
        q = o.quaternion,
        s = o.scale;
      if (
        a[0] !== p.x ||
        a[1] !== p.y ||
        a[2] !== p.z ||
        a[3] !== q._x ||
        a[4] !== q._y ||
        a[5] !== q._z ||
        a[6] !== q._w ||
        a[7] !== s.x ||
        a[8] !== s.y ||
        a[9] !== s.z
      ) {
        ((a[0] = p.x),
          (a[1] = p.y),
          (a[2] = p.z),
          (a[3] = q._x),
          (a[4] = q._y),
          (a[5] = q._z),
          (a[6] = q._w),
          (a[7] = s.x),
          (a[8] = s.y),
          (a[9] = s.z));
        o.updateMatrix();
      }
    }
    if (o.matrixWorldNeedsUpdate || moet) {
      if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
      else o.matrixWorld.copy(o.matrix);
      o.matrixWorldNeedsUpdate = false;
      moet = true;
    }
    if ((o.isMesh || o.isLine || o.isPoints) && o.layers.mask & cam.layers.mask) this.doeMee(o);
    const K = o.children;
    for (let i = 0; i < K.length; i++) this.loop(K[i], moet, cam);
  }
  doeMee(o) {
    const g = o.geometry,
      m = o.material;
    if (!m || (o.isVeel && !g.instanceCount) || (o.isInstancedMesh && !o.count) || g.drawRange.count === 0) return;
    if (o.frustumCulled) {
      if (!g.boundingSphere) g.computeBoundingSphere();
      if (!FR.intersectsSphere(BOL.copy(g.boundingSphere).applyMatrix4(o.matrixWorld))) return;
    }
    const L = Array.isArray(m) ? m : null;
    if (L) for (const q of g.groups) this.rij(o, L[q.materialIndex], q);
    else this.rij(o, m, null);
  }
  rij(o, m, groep) {
    if (!m || !m.visible) return;
    const p = this.programma(o, m);
    if (!p) return;
    const n = this.n++,
      q = (this.R[n] ||= {});
    q.o = o;
    q.m = m;
    q.p = p;
    q.g = groep;
    q.d = m.transparent ? 1 : 0;
    q.z = q.d ? -EEN.setFromMatrixPosition(o.matrixWorld).distanceToSquared(this.oog) : p.nr;
  }
  teken(scene, cam) {
    const t0 = performance.now();
    this.scene = scene;
    this.beeld(scene, cam);
    for (let i = 0; i < 3 && this.wacht.size; i++) {
      this.laadPlaten();
      this.beeld(scene, cam);
    }
    /* voor het meetverslag */ this.ms = performance.now() - t0;
  }
  beeld(scene, cam) {
    const gl = this.gl,
      r = this.r;
    cam.updateMatrixWorld();
    VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    FR.setFromProjectionMatrix(VP, cam.coordinateSystem);
    this.oog = (this.oog_ ||= new T.Vector3()).setFromMatrixPosition(cam.matrixWorld);
    this.R ||= [];
    this.n = 0;
    this.loop(scene, false, cam);
    const L = (this.L = this.R.slice(0, this.n));
    L.sort((a, b) => a.d - b.d || a.o.renderOrder - b.o.renderOrder || a.z - b.z);
    this.vuil = true;
    this.vast = [];
    this.nuVao = null;
    gl.bindVertexArray(null);
    const W = r.domElement.width,
      H = r.domElement.height,
      w = Math.max(1, Math.round(W * this.schaal)),
      h = Math.max(1, Math.round(H * this.schaal));
    this.doel(w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.STENCIL_TEST);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.colorMask(true, true, true, true);
    gl.depthFunc(gl.LEQUAL);
    gl.frontFace(gl.CCW);
    gl.clearColor(0.5, 0.6, 0.7, 1);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.nr++;
    for (const n in VAST) gl.vertexAttrib4f(this.plek[n], ...VAST[n]);
    this.watVeranderde(cam);
    this.st = { kant: -1, meng: -1, diep: 1, schrijf: 1, off: 0, cw: 0 };
    this.telling.drie = this.telling.keer = 0;
    let p = null;
    for (const q of L) {
      if (q.p !== p) {
        p = q.p;
        gl.useProgram(p.p);
        if (p.beeld !== this.nr || p.deler.nu !== p) this.perBeeld(p, cam);
      }
      this.ding(q, p, cam);
    }
    // op het scherm
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.op.p);
    gl.bindVertexArray((this.nuVao = this.leeg));
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.kl);
    for (const u of this.op.U) if (u.naam === 'hit') this.zet(u, this.hit?.value || 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray((this.nuVao = null));
    gl.useProgram(null);
    r.info.render.triangles = this.telling.drie;
    r.info.render.drawCalls = this.telling.keer;
  }
  /** één keer per beeld nagaan welke gedeelde waarden anders zijn; een programma neemt alleen die over */
  watVeranderde(cam) {
    const D = (this.gedeeld ||= new Map());
    if (!D.size) {
      const zelf = { projectionMatrix: () => cam.projectionMatrix, viewMatrix: () => cam.matrixWorldInverse, cameraPosition: () => this.oog, uZon_: () => ZON, uZonK_: () => G.zon.kleur, uSterk_: () => G.kA, uKrom_: () => this.krom.value, uLicht_: () => this.r.toneMappingExposure, uEnv_: () => this.scene.environmentIntensity, uBoven_: () => BOVEN, uOnder_: () => ONDER }; // prettier-ignore
      for (const n in U) D.set(n, { lees: () => U[n].value, v: 1, oud: [] });
      for (const n in zelf) D.set(n, { lees: zelf[n], v: 1, oud: [] });
    }
    ZON.copy(G.zon.licht.position).normalize();
    /* het zachte licht van stad en schemering, naar boven en naar beneden gekeerd */ const n = G.nachtLicht;
    BOVEN.copy(n.color).multiplyScalar(n.intensity);
    ONDER.copy(n.groundColor).multiplyScalar(n.intensity);
    for (const q of D.values()) {
      const w = (q.w = q.lees()),
        o = q.oud;
      if (w == null) continue;
      let anders = false;
      if (typeof w === 'number') {
        if (o[0] !== w) ((o[0] = w), (anders = true));
      } else if (w.isTexture)
        anders = o[0] !== w || o[1] !== w.version ? ((o[0] = w), (o[1] = w.version), true) : false;
      else {
        const e = w.elements;
        if (e) {
          for (let i = 0; i < e.length; i++) if (o[i] !== e[i]) ((o[i] = e[i]), (anders = true));
        } else if (w.isColor) {
          if (o[0] !== w.r || o[1] !== w.g || o[2] !== w.b) ((o[0] = w.r), (o[1] = w.g), (o[2] = w.b), (anders = true));
        } else if (w.x !== undefined) {
          if (o[0] !== w.x || o[1] !== w.y || o[2] !== w.z || o[3] !== w.w)
            ((o[0] = w.x), (o[1] = w.y), (o[2] = w.z), (o[3] = w.w), (anders = true));
        } else anders = true;
      }
      if (anders) q.v = this.nr;
    }
  }
  perBeeld(p) {
    p.beeld = this.nr;
    p.deler.nu = p;
    if (!p.vast) {
      const stof = { uKleur_: m => m.color || (this.wit ||= new T.Color(1, 1, 1)), uGloei_: m => (m.emissive && m.emissiveIntensity ? (this.gloei ||= new T.Color()).copy(m.emissive).multiplyScalar(m.emissiveIntensity) : (this.zwart ||= new T.Color(0, 0, 0))), uAlfa_: m => m.opacity, uDek_: m => m.alphaTest || 0, map: m => m.map || this.leegPlaat(), }; // prettier-ignore
      p.vast = [];
      p.perStof = [];
      p.perDing = [];
      p.alle = [];
      p.platen = [];
      for (const u of p.U) {
        const e = p.eigen[u.naam],
          d = this.gedeeld.get(u.naam);
        if (u.naam === 'modelMatrix') p.M = u;
        else if (stof[u.naam]) p.perStof.push([u, stof[u.naam]]);
        else if (e?.vanDing) p.perDing.push([u, e.vanDing]);
        else if (e) p.vast.push([u, e]);
        else if (d) (u.vak !== undefined ? p.platen : p.alle).push([u, d]);
      }
    }
    for (let i = 0; i < p.alle.length; i++) {
      const [u, d] = p.alle[i];
      if ((u.nr || 0) <= d.v || u.van !== d) this.zet(u, d.w);
      u.nr = this.nr;
      u.van = d;
    }
    for (let i = 0; i < p.platen.length; i++) this.zet(p.platen[i][0], p.platen[i][1].w);
    for (let i = 0; i < p.vast.length; i++) this.zet(p.vast[i][0], p.vast[i][1].value);
    p.stof = null;
  }
  /** een wit plaatje voor materialen zonder plaat */
  leegPlaat() {
    if (!this.wit1) {
      this.wit1 = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
      this.wit1.needsUpdate = true;
    }
    return this.wit1;
  }
  ding({ o, m, g: groep }, p) {
    const gl = this.gl,
      g = o.geometry,
      st = this.st;
    if (Object.hasOwn(o, 'onBeforeRender')) o.onBeforeRender(this.r, o.parent, G.R.cam, g, m, groep);
    if (p.stof !== m) {
      p.stof = m;
      for (let i = 0; i < p.perStof.length; i++) this.zet(p.perStof[i][0], p.perStof[i][1](m));
      const kant = m.side === T.DoubleSide ? 0 : m.side === T.BackSide ? 2 : 1,
        meng = !m.transparent
          ? 0
          : m.blending === T.AdditiveBlending
            ? 2
            : m.blending === T.CustomBlending && m.blendSrc === T.OneFactor
              ? 3
              : 1,
        diep = m.depthTest === false ? 0 : 1,
        schrijf = m.depthWrite === false ? 0 : 1,
        off = m.polygonOffset ? m.polygonOffsetFactor * 100 + m.polygonOffsetUnits : 0;
      if (st.kant !== kant) {
        if (!kant) gl.disable(gl.CULL_FACE);
        else (gl.enable(gl.CULL_FACE), gl.cullFace(kant === 2 ? gl.FRONT : gl.BACK));
        st.kant = kant;
      }
      if (st.meng !== meng) {
        if (!meng) gl.disable(gl.BLEND);
        else
          (gl.enable(gl.BLEND),
            gl.blendEquation(gl.FUNC_ADD),
            gl.blendFunc(meng === 3 ? gl.ONE : gl.SRC_ALPHA, meng === 2 ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA));
        st.meng = meng;
      }
      if (st.diep !== diep) (st.diep = diep) ? gl.enable(gl.DEPTH_TEST) : gl.disable(gl.DEPTH_TEST);
      if (st.schrijf !== schrijf) gl.depthMask(!!(st.schrijf = schrijf));
      if (st.off !== off) {
        if (off) (gl.enable(gl.POLYGON_OFFSET_FILL), gl.polygonOffset(m.polygonOffsetFactor, m.polygonOffsetUnits));
        else gl.disable(gl.POLYGON_OFFSET_FILL);
        st.off = off;
      }
    }
    for (let i = 0; i < p.perDing.length; i++) this.zet(p.perDing[i][0], p.perDing[i][1]({ object: o, material: m }));
    if (p.M) this.zet(p.M, o.matrixWorld);
    const cw = o.matrixWorld.determinant() < 0 ? 1 : 0;
    if (st.cw !== cw) gl.frontFace((st.cw = cw) ? gl.CW : gl.CCW);
    const v = this.vao(o, p);
    if (this.nuVao !== v.v) gl.bindVertexArray((this.nuVao = v.v));
    if (v.L.length) this.vers(g, v.L);
    const ix = g.index,
      dr = g.drawRange,
      alle = ix ? ix.count : g.attributes.position.count,
      van = Math.max(dr.start, groep ? groep.start : 0),
      tot = Math.min(alle, dr.start + dr.count, groep ? groep.start + groep.count : Infinity),
      n = tot - van,
      k = o.isInstancedMesh
        ? o.count
        : g.isInstancedBufferGeometry
          ? Number.isFinite(g.instanceCount)
            ? g.instanceCount
            : (g._maxInstanceCount ?? 0)
          : 0,
      vorm = o.isLineSegments ? gl.LINES : o.isLine ? gl.LINE_STRIP : o.isPoints ? gl.POINTS : gl.TRIANGLES;
    if (!(n > 0) || (g.isInstancedBufferGeometry && !k)) return;
    if (ix) {
      const s = ix.array.BYTES_PER_ELEMENT,
        soort = s === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
      if (k) gl.drawElementsInstanced(vorm, n, soort, van * s, k);
      else gl.drawElements(vorm, n, soort, van * s);
    } else if (k) gl.drawArraysInstanced(vorm, van, n, k);
    else gl.drawArrays(vorm, van, n);
    this.telling.keer++;
    this.telling.drie += (n / 3) * (k || 1);
  }
}
