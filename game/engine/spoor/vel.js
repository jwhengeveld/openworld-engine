// Een stapel driehoeken in wording: plek, normaal, kleur en soort per hoekpunt. Zonder three.js, zodat ook de hulpdraad ermee kan bouwen.
// De soort zegt het materiaal (stof.js) wat het moet tekenen; de twee getallen erachter zijn meters langs het vlak.

export const S = {
  effen: 0,
  gras: 1,
  akker: 2,
  water: 3,
  bed: 4,
  weg: 5,
  gevel: 6,
  dak: 7,
  perron: 8,
  glas: 9,
  metaal: 10,
  licht: 11,
};
export class Vel {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.s = [];
    this.i = [];
    this.kl = [0.5, 0.5, 0.5];
    this.k = 0;
  }
  kleur(c, k = this.k) {
    this.kl = c;
    this.k = k;
    return this;
  }
  get aantal() {
    return this.p.length / 3;
  }
  punt(x, y, z, nx, ny, nz, u = x, v = z) {
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.c.push(this.kl[0], this.kl[1], this.kl[2]);
    this.s.push(this.k, u, v);
    return this.p.length / 3 - 1;
  }
  /** vier hoeken, tegen de klok in gezien van buiten; uv per hoek [u, v] of niets */
  vier(a, b, c, d, uv) {
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = d[0] - a[0],
      vy = d[1] - a[1],
      vz = d[2] - a[2];
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    if (Math.abs(nx) + Math.abs(ny) + Math.abs(nz) < 1e-9) {
      /* a en b vallen samen: dan ligt het vlak tussen a, c en d */ const wx = c[0] - a[0],
        wy = c[1] - a[1],
        wz = c[2] - a[2];
      nx = wy * vz - wz * vy;
      ny = wz * vx - wx * vz;
      nz = wx * vy - wy * vx;
    }
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const o = this.aantal;
    [a, b, c, d].forEach((q, i) => this.punt(q[0], q[1], q[2], nx, ny, nz, uv ? uv[i][0] : q[0], uv ? uv[i][1] : q[2]));
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    return this;
  }
  drie(a, b, c) {
    this.vier(a, b, c, c);
    this.i.length -= 3;
    return this;
  }
  /** blok met het midden van de onderkant op x, y, z; h draait om de as omhoog. zonder: laat de onderkant weg */
  doos(x, y, z, l, hg, b, h = 0, onder = false) {
    const c = Math.cos(h),
      s = Math.sin(h),
      P = (u, v, w) => [x + u * c + w * s, y + v, z - u * s + w * c],
      a = l / 2,
      d = b / 2;
    this.vier(P(-a, 0, d), P(a, 0, d), P(a, hg, d), P(-a, hg, d), [[0, 0], [l, 0], [l, hg], [0, hg]]); // prettier-ignore
    this.vier(P(a, 0, -d), P(-a, 0, -d), P(-a, hg, -d), P(a, hg, -d), [[0, 0], [l, 0], [l, hg], [0, hg]]); // prettier-ignore
    this.vier(P(a, 0, d), P(a, 0, -d), P(a, hg, -d), P(a, hg, d), [[0, 0], [b, 0], [b, hg], [0, hg]]); // prettier-ignore
    this.vier(P(-a, 0, -d), P(-a, 0, d), P(-a, hg, d), P(-a, hg, -d), [[0, 0], [b, 0], [b, hg], [0, hg]]); // prettier-ignore
    this.vier(P(-a, hg, d), P(a, hg, d), P(a, hg, -d), P(-a, hg, -d));
    if (onder) this.vier(P(-a, 0, -d), P(a, 0, -d), P(a, 0, d), P(-a, 0, d));
    return this;
  }
  /** staaf van a naar b, vierkant van doorsnee */
  staaf(a, b, r) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      l = Math.hypot(...d) || 1,
      t = d.map(q => q / l),
      up = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0],
      u = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]],
      m = Math.hypot(...u);
    for (let i = 0; i < 3; i++) u[i] /= m;
    const v = [u[1] * t[2] - u[2] * t[1], u[2] * t[0] - u[0] * t[2], u[0] * t[1] - u[1] * t[0]],
      Q = (o, i, j) => [0, 1, 2].map(k => o[k] + (u[k] * i + v[k] * j) * r),
      H = [[1, 1], [-1, 1], [-1, -1], [1, -1]]; // prettier-ignore
    for (let i = 0; i < 4; i++) {
      const [p, q] = [H[i], H[(i + 1) % 4]];
      this.vier(Q(a, ...q), Q(a, ...p), Q(b, ...p), Q(b, ...q));
    }
    return this;
  }
  /** plat vlak uit driehoeken ({ p: x,y…, d }) op hoogte y; de y van de kaart wijst naar het noorden, dus z = -y */
  plat({ p, d }, y, uv) {
    const o = this.aantal;
    for (let i = 0; i < p.length; i += 2) {
      const [u, v] = uv ? uv(p[i], p[i + 1]) : [p[i], p[i + 1]];
      this.punt(p[i], y, -p[i + 1], 0, 1, 0, u, v);
    }
    for (const k of d) this.i.push(k + o);
    return this;
  }
  /** alles van een ander vel erbij, gedraaid om de as omhoog en verplaatst */
  erbij(o, x = 0, y = 0, z = 0, h = 0) {
    const c = Math.cos(h),
      s = Math.sin(h),
      b = this.aantal;
    for (let i = 0; i < o.p.length; i += 3) {
      const u = o.p[i],
        w = o.p[i + 2],
        nu = o.n[i],
        nw = o.n[i + 2];
      this.p.push(x + u * c + w * s, y + o.p[i + 1], z - u * s + w * c);
      this.n.push(nu * c + nw * s, o.n[i + 1], -nu * s + nw * c);
      this.c.push(o.c[i], o.c[i + 1], o.c[i + 2]);
      this.s.push(o.s[i], o.s[i + 1], o.s[i + 2]);
    }
    for (const k of o.i) this.i.push(k + b);
    return this;
  }
  /** als getallenrijen, klaar voor de videokaart of om door te sturen */
  klaar() {
    return {
      p: new Float32Array(this.p),
      n: new Float32Array(this.n),
      c: new Float32Array(this.c),
      s: new Float32Array(this.s),
      i: new Uint32Array(this.i),
    };
  }
}
