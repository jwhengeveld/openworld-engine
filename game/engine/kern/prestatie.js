// Zero-allocation rolling frame-time profiler (ringbuffer van Float32Array).
// Direct unit-testbaar in Node.js (geen DOM/Three.js).

/** houdt de laatste beeldtijden bij en berekent gemiddelde, uitschieters en haperingen */
export class PrestatieMeter {
  constructor(cap = 120) {
    this.cap = Math.max(16, cap | 0);
    this.buf = new Float32Array(this.cap);
    this.sorted = new Float32Array(this.cap);
    this.idx = 0;
    this.len = 0;
    this.jank = 0;
    this.sum = 0;
  }

  record(ms) {
    if (!Number.isFinite(ms) || ms <= 0 || ms > 1000) return;
    if (this.len >= this.cap) this.sum -= this.buf[this.idx];
    else this.len++;
    this.buf[this.idx] = ms;
    this.sum += ms;
    this.idx = (this.idx + 1) % this.cap;
    if (ms > 33.3) this.jank++;
  }

  reset() {
    this.buf.fill(0);
    this.idx = 0;
    this.len = 0;
    this.jank = 0;
    this.sum = 0;
  }

  get avgMs() {
    return this.len ? this.sum / this.len : 0;
  }

  get fps() {
    const a = this.avgMs;
    return a > 0 ? Math.round(1000 / a) : 0;
  }

  _percentiel(p) {
    if (!this.len) return 0;
    for (let i = 0; i < this.len; i++) this.sorted[i] = this.buf[i];
    const view = this.sorted.subarray(0, this.len);
    view.sort();
    const pos = Math.min(this.len - 1, Math.max(0, Math.ceil((this.len - 1) * p)));
    return view[pos];
  }

  get p95Ms() {
    return this._percentiel(0.95);
  }

  get p99Ms() {
    return this._percentiel(0.99);
  }

  samenvatting() {
    return {
      n: this.len,
      fps: this.fps,
      avgMs: Math.round(this.avgMs * 10) / 10,
      p95Ms: Math.round(this.p95Ms * 10) / 10,
      p99Ms: Math.round(this.p99Ms * 10) / 10,
      jank: this.jank,
    };
  }
}
