// Rijden op rails en de score van een dienst. Overgenomen en aangepast uit Ratikka van Emilia (github.com/emiliarepo/ratikka: drive.ts en driver-shift.ts).
import { getal } from '../kern/taal/taal.js';
import { t as tekst } from '../taal/index.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  naar = (v, d, s) => (v < d ? Math.min(d, v + s) : Math.max(d, v - s));
/** hoe lang het zand droog spoor geeft, in seconden */
const ZAND = 8;
/** grip van staal op staal: 1 is droog, minder bij regen, blad en sneeuw */
export const railGrip = (nat, sneeuw, herfst) =>
  clamp(1 - 0.16 * nat - 0.28 * sneeuw - (herfst ? 0.05 + 0.06 * nat : 0), 0.6, 1);
/** wat een rollende tram op vlak spoor afremt, in m/s² */
export const weerstand = (v, bocht) => 0.012 + 0.0004 * v + 0.000115 * v * v + Math.min(0.1, 0.92 * Math.abs(bocht));
/** geeft een verse rijtoestand met versnelling, tractie, rem en grip */
export const maakRij = () => ({ a: 0, trek: 0, rem: 0, nood: false, slip: 0, zand: 0, grip: 1, vast: true });
/** een stap: r = rijstand, v = snelheid (m/s), i = { kracht, rem, nood } van 0 tot 1. Geeft de nieuwe snelheid terug */
export function stapRij(r, v, dt, i, { bocht = 0, helling = 0, dicht = true, snel = 1 } = {}) {
  const grip = r.zand > 0 ? 1 : clamp(r.grip, 0.55, 1);
  r.zand = Math.max(0, r.zand - dt);
  r.nood = !!i.nood;
  r.rem = r.nood ? 1 : clamp(i.rem || 0, 0, 1);
  r.trek = !dicht || r.rem > 0 ? 0 : clamp(i.kracht || 0, 0, 1);
  if (r.trek > 0) r.vast = false;
  if ((!dicht || r.rem > 0) && v <= 0.035) r.vast = true;
  if (r.vast) {
    r.a = r.slip = 0;
    return 0;
  }
  const trek = Math.min(1.22, 10.6 / Math.max(v, 1)) * r.trek * grip * snel,
    rem = r.rem * (r.nood ? 2.45 * (0.85 + 0.15 * grip) : 1.35 * grip),
    vraag = Math.max(r.trek, r.rem);
  r.slip =
    grip < 0.99 && !r.nood && v > 0.4 && vraag > grip * 0.85
      ? clamp((vraag - grip * 0.85) / (1 - grip * 0.85), 0, 1)
      : 0;
  r.a = naar(
    r.a,
    trek - rem - weerstand(v, bocht) - 9.80665 * helling,
    dt * (r.nood ? 5.8 : r.rem > 0 && r.a > 0 ? 3 : 1.35)
  );
  const n = clamp(v + r.a * dt, 0, 22.2 * snel);
  if (!n && (r.rem > 0 || !r.trek)) r.vast = true;
  return n;
}
/** zand strooien heeft alleen zin op glad spoor en als je rijdt */
export function strooi(r, v) {
  if (r.grip >= 0.99 || v < 0.3 || r.zand > ZAND - 1) return false;
  r.zand = ZAND;
  return true;
}

/** een halve minuut te vroeg of twee minuten te laat telt nog als op tijd */
const VROEG = 30,
  LAAT = 120;
const deel = (a, b) => (b ? a / b : 0);
/** Een dienst langs haltes [{ n, aan, af }] met tijden in seconden vanaf het begin. zie() kijkt elk beeld mee. */
export class Dienst {
  constructor(haltes) {
    this.h = haltes;
    Object.assign(this, {
      volg: 0,
      bij: -1,
      weg: -1,
      open: false,
      gedaan: 0,
      voorbij: 0,
      gemeten: 0,
      optijd: 0,
      ruw: 0,
      remt: false,
      rijd: 0,
      hard: 0,
      slip: 0,
      buiten: 0,
      laat: 0,
      klaar: false,
      laatst: 0,
      naast: [],
      sein: 0,
      meet: null,
    });
  }
  /** vertrokken terwijl het sein nog op stop stond */ rood() {
    this.sein++;
  }
  oordeel(t, plan, vanaf) {
    const na = t - plan;
    this.buiten = clamp(this.buiten, 0, Math.max(0, na));
    this.laat = na - this.buiten;
    this.gemeten++;
    if (this.laat >= vanaf && this.laat <= LAAT) this.optijd++;
  }
  /** halte zonder in- of uitstappers: voorbijrijden mag */
  sla(i) {
    if (i >= this.volg) this.volg = i + 1;
  }
  zie(dt, t, k) {
    if (this.klaar) return;
    const n = this.h.length;
    if (k.vast) this.buiten += dt;
    if (k.ruw && !this.remt && !k.vast && k.v > 0.2) this.ruw++;
    this.remt = k.ruw;
    if (k.v > 0.2) {
      this.rijd += dt;
      if (k.hard) this.hard += dt;
      if (k.slip) this.slip += dt;
    }
    const bij = k.halte < n ? k.halte : -1;
    if (bij !== this.bij) {
      if (this.open && this.bij > this.weg && this.bij < n - 1) {
        this.oordeel(t, this.h[this.bij].af, -VROEG);
        this.weg = this.bij;
      }
      this.bij = bij;
      this.open = false;
    }
    if (bij < 0 || this.open || !k.deuren) return;
    this.open = true;
    if (bij < this.volg) return;
    this.voorbij += bij - this.volg;
    this.volg = bij + 1;
    this.gedaan++;
    const m = this.meet?.();
    if (m != null) this.naast.push(m);
    /* hoe ver van de streep */ if (bij !== n - 1) return;
    this.oordeel(t, this.h[bij].aan, -Infinity);
    this.klaar = true;
  }
  /** hoeveel seconden achter op de dienstregeling, nu */
  achter(t) {
    const h = this.h[Math.min(this.bij >= 0 ? this.bij : this.volg, this.h.length - 1)];
    return this.bij >= 0 ? Math.max(0, t - h.af) || Math.min(0, t - h.aan) : t - h.aan;
  }
  uitslag() {
    const st = this.gedaan + this.voorbij,
      op = deel(this.optijd, this.gemeten),
      de = deel(this.gedaan, st),
      zacht = st ? clamp(1 - (this.ruw * 1.5 + this.slip * 0.2) / st, 0, 1) : 0,
      snel = this.rijd ? clamp(1 - (2 * this.hard) / this.rijd, 0, 1) : 0,
      n = this.naast.length,
      gem = deel(
        this.naast.reduce((a, b) => a + b, 0),
        n
      ),
      net = n ? clamp(1 - (gem - 0.8) / 5, 0, 1) : 0;
    return {
      meer: [
        ...(n ? [[tekst('ov.naast'), tekst('ov.gemiddeld', { m: getal(gem, 1) })]] : []),
        ...(this.sein ? [[tekst('ov.sein'), tekst('ov.keer', { n: this.sein })]] : []),
      ],
      score: Math.round(clamp(35 * op + 20 * zacht + 15 * de + 10 * snel + 20 * net - 5 * this.sein, 0, 100)),
      optijd: [this.optijd, this.gemeten],
      haltes: [this.gedaan, st],
      zacht: Math.round(100 * zacht),
      snel: Math.round(100 * snel),
    };
  }
}
