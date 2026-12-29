// Een rit rekenen: waar de trein is, hoe hard hij rijdt, waar hij stopt en of hij op tijd is. Zonder beeld, dus los te proeven.
import { Dienst } from '../ov/rijmodel.js';
import { TYPE, typesVan, lengte } from './soorten.js';
import { t as tekst } from '../taal/index.js';

/** gewoon remmen voor een station, en hoe hard een machinist hoogstens kan */
const REM = 0.55,
  REM_VOL = 1.05,
  REM_NOOD = 2.1,
  ZACHT = 0.95;
const klem = (x, a, b) => Math.max(a, Math.min(b, x));

export class Loop {
  /** baan: Baan; stations: de lijst uit strook.js (s, half, naam) in de volgorde van baan.stations; zelf: de speler rijdt; stel: { type, n } uit soorten.js */
  constructor(baan, stations, soort, zelf = false, stel = null) {
    const type = stel?.type || typesVan(soort)[0],
      n = stel?.n || TYPE[type].n[0];
    this.baan = baan;
    this.stel = { type, n };
    this.soort = TYPE[type];
    this.naam = soort;
    this.zelf = zelf;
    this.lang = lengte(type, n);
    /** waar de kop moet staan: het midden van de trein bij het midden van het perron, bij een kopstation voor het stootblok */
    this.haltes = [];
    baan.stations.forEach((q, i) => {
      const keer = baan.keer.find(k => Math.abs(k - q.s) < 60);
      if (!q.stop && !keer) return;
      let kop = q.s + this.lang / 2;
      if (keer != null) kop = Math.min(kop, keer - 1);
      this.haltes.push({
        i,
        st: q.i,
        naam: q.naam,
        s: q.s,
        half: stations[i].half,
        kop,
        keer: keer ?? null,
        stop: q.stop,
      });
    });
    this.s = this.haltes[0].kop;
    this.v = this.a = 0;
    this.t = 0;
    this.bij = 0;
    this.deuren = 1;
    this.open = true;
    this.trek = this.rem = 0;
    this.nood = false;
    this.klaar = false;
    this.volg = 1;
    this.plan();
    this.dienst = new Dienst(this.haltes.map(h => ({ n: h.naam, aan: h.aan, af: h.af })));
    this.dienst.meet = () => Math.abs(this.s - this.haltes[this.bij].kop);
    this.gebeurt = [];
  }
  /** de rijtijden: zo snel als de lijn toestaat, met zes procent speling, en op hele seconden */
  plan() {
    const H = this.haltes;
    let t = 0;
    H.forEach((h, j) => {
      h.aan = Math.round(t);
      h.af = h.aan + (j ? (h.keer != null ? 50 : 32) : 14);
      t = h.af;
      const n = H[j + 1];
      if (!n) return;
      const van = h.keer != null ? h.keer + this.lang : h.kop;
      t += this.rijtijd(van, n.kop) * 1.06 + 8;
    });
  }
  rijtijd(a, b) {
    const D = 40,
      n = Math.max(2, Math.ceil((b - a) / D)),
      d = (b - a) / n,
      V = new Float64Array(n + 1);
    for (let i = 0; i <= n; i++) V[i] = Math.min(this.soort.top / 3.6, this.magKop(a + i * d));
    V[0] = V[n] = 0;
    for (let i = 1; i <= n; i++)
      V[i] = Math.min(V[i], Math.sqrt(V[i - 1] ** 2 + 2 * d * Math.min(this.soort.trek, 14 / Math.max(6, V[i - 1]))));
    for (let i = n - 1; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 2 * d * REM));
    let t = 0;
    for (let i = 1; i <= n; i++) t += d / Math.max(1, (V[i] + V[i - 1]) / 2);
    return t;
  }
  /** wat de kop mag: ook de staart moet het lage bord nog voorbij */
  magKop(s) {
    let v = this.soort.top / 3.6;
    for (let d = 0; d <= this.lang; d += 40) if (s - d > 0) v = Math.min(v, this.baan.mag(s - d));
    return v;
  }
  get mag() {
    return this.magKop(this.s);
  }
  /** de eerste lagere snelheid die eraan komt: { v, d } of null */
  straks(ver = 1800) {
    const nu = this.mag;
    for (let d = 50; d < ver; d += 50) {
      const v = this.baan.mag(this.s + d);
      if (v < nu - 1) return { v, d };
    }
    return null;
  }
  get volgende() {
    return this.haltes[this.volg] || null;
  }
  /** staat het vertreksein op groen? */
  get groen() {
    return this.bij < 0 || (this.t >= this.haltes[this.bij].af - 4 && this.bij < this.haltes.length - 1);
  }
  /** de snelheid die een geoefende machinist nu zou rijden */
  doel() {
    let v = this.mag;
    const vol = this.volgende,
      rest = vol ? vol.kop - this.s : 1e9;
    for (let d = 20; d < 1900; d += 30) {
      const q = this.baan.mag(this.s + d);
      if (q < v) v = Math.min(v, Math.sqrt(q * q + 2 * REM * Math.max(0, d - 15)));
    }
    if (rest < 3000) v = Math.min(v, rest <= 0.15 ? 0 : Math.sqrt(2 * REM * 0.92 * Math.max(0, rest)) + 0.12);
    return v;
  }
  meld(wat, o = {}) {
    this.gebeurt.push({ wat, ...o });
  }
  /** deuren open of dicht; geeft een zin terug als het nu niet kan */
  deur() {
    if (this.v > 0.1) return tekst('rit.stil');
    if (this.open) {
      if (!this.groen) return this.bij === this.haltes.length - 1 ? tekst('rit.eindpunt') : tekst('rit.seinRood');
      this.open = false;
      this.meld('dicht');
      return '';
    }
    const j = this.haltes.findIndex(h => Math.abs(this.s - h.s) < h.half + this.lang / 2 - 20 && h.keer == null),
      k = j < 0 ? this.haltes.findIndex(h => Math.abs(this.s - h.kop) < 30) : j;
    if (k < 0 || k < this.volg - 1) return tekst('rit.geenPerron');
    this.kom(k);
    return '';
  }
  kom(j) {
    this.bij = j;
    this.volg = j + 1;
    this.open = true;
    this.t0 = this.t;
    this.meld('aan', { j, eind: j === this.haltes.length - 1 });
  }
  /** hendel: -1 vol remmen, 0 uitrollen, 1 vol gas */
  stap(dt, { hendel = 0, nood = false, nat = 0 } = {}) {
    if (this.klaar) return;
    this.t += dt;
    this.deuren = klem(this.deuren + (this.open ? dt : -dt) / 1.6, 0, 1);
    const { baan, v } = this;
    let trek = 0,
      rem = 0;
    if (this.zelf) {
      trek = Math.max(0, hendel);
      rem = Math.max(0, -hendel);
      if (nood) this.nood = true;
      if (this.nood && v < 0.05 && !nood) this.nood = false;
      if (this.deuren > 0.02) trek = 0;
    } else if (this.bij >= 0) {
      /* automatisch: wachten tot de vertrektijd, deuren dicht, rijden */ rem = 1;
      if (
        this.open &&
        this.bij < this.haltes.length - 1 &&
        this.t >= this.haltes[this.bij].af &&
        this.t - (this.t0 ?? 0) > 12
      )
        this.deur();
      if (!this.open && this.deuren < 0.01) rem = 0;
    }
    if (!this.zelf && this.deuren < 0.01 && !this.open) {
      const d = this.doel();
      if (v < d - 0.35) trek = klem((d - v) * 0.6, 0.1, 1);
      else if (v > d) rem = klem((v - d) * 1.6 + 0.35, 0, 1);
    }
    if (this.bij >= 0 && this.v < 0.05 && trek > 0 && this.deuren < 0.02 && !this.open) this.weg();
    const kracht = trek * Math.min(this.soort.trek, 14 / Math.max(6, v)),
      stop = this.nood ? REM_NOOD * (nat ? 0.8 : 1) : rem * REM_VOL,
      rol = v > 0.05 ? 0.012 + 0.000055 * v * v : 0,
      hel = 9.81 * baan.helling(this.s) * (v > 0.05 ? 0.7 : 0);
    let a = kracht - (v > 0 ? stop + rol : 0) - hel;
    if (v <= 0.02 && trek <= 0) a = 0;
    this.a += (a - this.a) * Math.min(1, dt * 2.2);
    if (v <= 0.02 && a <= 0) this.a = 0;
    this.v = Math.max(0, v + this.a * dt);
    if (!trek && this.v < 0.06 && (rem > 0 || this.nood)) this.v = this.a = 0;
    this.s += this.v * dt;
    this.trek = trek;
    this.rem = this.nood ? 1 : rem;
    const vol = this.volgende;
    if (vol) {
      const rest = vol.kop - this.s;
      if (!this.zelf && ((rest < 0.6 && this.v < 0.6) || rest < 0)) {
        this.s = Math.min(this.s, vol.kop);
        this.v = this.a = 0;
        this.kom(this.volg);
      } else if (this.zelf) {
        const eind = vol.keer != null || this.volg === this.haltes.length - 1;
        /* aan het eind van het spoor staat een stootblok: verder kan niet */ if (eind && this.s > vol.kop + 40) {
          this.s = vol.kop + 40;
          if (this.v > 1) this.meld('stoot', { v: this.v });
          this.v = this.a = 0;
          this.kom(this.volg);
        } else if (this.s - this.lang > vol.s + vol.half + 30) {
          this.meld('voorbij', { j: this.volg });
          this.volg++;
        }
      }
    }
    const h = this.haltes[this.bij];
    if (this.zelf)
      this.dienst.zie(dt, this.t, {
        vast: false,
        ruw: -this.a > ZACHT,
        v: this.v,
        hard: this.v > this.mag + 1.6,
        slip: false,
        halte: h ? this.bij : this.haltes.length,
        deuren: this.open && this.v < 0.1,
      });
  }
  /** vertrekken; op een kopstation rijdt de trein met de andere kant voorop verder */
  weg() {
    const h = this.haltes[this.bij];
    if (h.keer != null) this.s = h.keer + Math.max(1, h.keer - this.s) + this.lang;
    this.meld('weg', { j: this.bij, keer: h.keer != null });
    this.bij = -1;
  }
  /** zoveel seconden te laat (positief) of te vroeg */
  get laat() {
    if (this.bij >= 0) return Math.max(0, this.t - this.haltes[this.bij].af);
    const v = this.volgende;
    if (!v) return 0;
    /* de rijtijd is vanuit stilstand; wie al rijdt wint ongeveer de helft van het optrekken */ const deel =
      this.rijtijd(this.s, v.kop) - this.v * 0.8;
    return Math.max(0, this.t + deel - v.aan);
  }
  /** meteen naar vlak voor de volgende halte; `j`: naar die halte */
  door(j = this.volg) {
    const h = this.haltes[j];
    if (!h) return false;
    const voor = Math.max(
      (this.haltes[j - 1]?.keer ?? -1e9) + (this.haltes[j - 1]?.keer != null ? this.lang : 0),
      h.kop - 750
    );
    if (voor > this.s) this.s = voor;
    this.bij = -1;
    this.volg = j;
    this.open = false;
    this.deuren = 0;
    this.v = Math.min(this.doel(), 28);
    this.a = 0;
    this.t = Math.max(this.t, h.aan - 45);
    return true;
  }
}
