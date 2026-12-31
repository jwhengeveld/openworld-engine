// Getallen, teksten en rijen achter elkaar in één stuk, zoals switch/source/pak.c ze leest: alles op vier bytes, kleinste byte eerst.
export class Schrijf {
  constructor() {
    this.b = Buffer.alloc(1 << 16);
    this.n = 0;
  }
  ruim(n) {
    if (this.n + n <= this.b.length) return;
    const b = Buffer.alloc(Math.max(this.b.length * 2, this.n + n));
    this.b.copy(b, 0, 0, this.n);
    this.b = b;
  }
  u32(...L) {
    this.ruim(L.length * 4);
    for (const v of L) this.n = this.b.writeUInt32LE(v >>> 0, this.n);
    return this;
  }
  i32(...L) {
    this.ruim(L.length * 4);
    for (const v of L) this.n = this.b.writeInt32LE(v | 0, this.n);
    return this;
  }
  f32(...L) {
    this.ruim(L.length * 4);
    for (const v of L) this.n = this.b.writeFloatLE(v, this.n);
    return this;
  }
  /** met een nul erachter, zodat C hem zo kan gebruiken */
  tekst(t) {
    const b = Buffer.from(t + '\0'),
      n = (b.length + 3) & ~3;
    this.u32(b.length - 1);
    this.ruim(n);
    b.copy(this.b, this.n);
    this.b.fill(0, this.n + b.length, this.n + n);
    this.n += n;
    return this;
  }
  /** gegevens in stukken van `stap` bytes. Eerst alle eerste bytes, dan alle tweede: dat pakt veel kleiner in */
  rij(a, stap) {
    const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength),
      k = u.length / stap,
      n = (u.length + 3) & ~3;
    this.u32(k, stap);
    this.ruim(n);
    const d = this.b;
    let o = this.n;
    for (let s = 0; s < stap; s++) for (let i = 0, j = s; i < k; i++, j += stap) d[o++] = u[j];
    d.fill(0, o, this.n + n);
    this.n += n;
    return this;
  }
  klaar() {
    return this.b.subarray(0, this.n);
  }
}
