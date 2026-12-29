// Een wachtrij voor praatjes: regels komen netjes na elkaar, nooit twee tegelijk, wat te oud is vervalt en niets herhaalt zich snel.
// Weet niets van tijd, beeld of geluid: wie hem gebruikt roept stap(dt) aan en zegt met `toon` hoe een regel eruitziet.

/** hoe lang een regel blijft staan om hem rustig te lezen, in seconden */
export const leestijd = t => 2.4 + t.length * 0.06;

/**
 * toon(tekst, seconden, regel) laat een regel zien of horen; geeft hij false, dan kon het nu niet en telt het niet als gezegd.
 * pauze: stilte tussen twee regels; max: zoveel regels wachten er hooguit.
 */
export class Praatrij {
  constructor({ toon, pauze = 1.5, max = 6, toeval = Math.random } = {}) {
    Object.assign(this, { toon, pauze, max, toeval });
    this.t = 0;
    this.nu = null;
    this.rust = 0;
    this.rij = [];
    this.klaarOp = new Map();
    this.zakken = new Map();
    this.nr = 0;
  }
  /**
   * soort: waar het over gaat, daarop geldt de afkoeltijd; tekst: een regel of een lijst varianten; belang: hoger gaat voor;
   * houdbaar: seconden tot hij vervalt; koel: seconden stilte over deze soort; geldt(): klopt het nog als hij aan de beurt is?;
   * voorrang: breekt een regel van minder belang af. Al het andere (wie, waar) komt terug in toon. Geeft true als hij in de rij staat.
   */
  zeg({ soort, tekst, belang = 1, houdbaar = 8, koel = 45, voorrang = false, geldt, ...rest }) {
    const T = Array.isArray(tekst) ? tekst : [tekst];
    if (!T.length || !T[0] || this.koelt(soort) || this.nu?.soort === soort || this.rij.some(r => r.soort === soort))
      return false;
    const r = { ...rest, soort, T, belang, koel, geldt, tot: this.t + houdbaar, nr: this.nr++ };
    if (this.rij.length >= this.max) {
      const w = this.rij.reduce((a, b) => (this.gaatVoor(a, b) ? b : a));
      if (!this.gaatVoor(r, w)) return false;
      this.rij.splice(this.rij.indexOf(w), 1);
    }
    this.rij.push(r);
    if (voorrang && this.nu && this.nu.belang < belang) {
      this.nu = null;
      this.rust = 0;
    }
    return true;
  }
  gaatVoor(a, b) {
    return a.belang !== b.belang ? a.belang > b.belang : a.nr < b.nr;
  }
  /** is er over deze soort net nog iets gezegd? */
  koelt(soort) {
    return (this.klaarOp.get(soort) ?? -1) > this.t;
  }
  /** houd s seconden je mond: er klinkt al iets anders, zoals de omroep */
  zwijg(s) {
    this.rust = Math.max(this.rust, s);
  }
  /** alles weg, ook de regel die er nu staat; afkoeltijden en gezegde varianten blijven gelden */
  stil() {
    this.rij.length = 0;
    this.nu = null;
  }
  get bezig() {
    return !!this.nu;
  }
  /** de volgende variant: eerst komen ze allemaal langs, en nooit dezelfde twee keer achter elkaar */
  variant(r) {
    let z = this.zakken.get(r.soort);
    if (!z) this.zakken.set(r.soort, (z = { over: [], laatst: null }));
    // andere varianten dan vorige keer (het weer is veranderd): alleen wat nu mag telt mee
    let L = z.over.filter(t => r.T.includes(t));
    if (!L.length) L = r.T.slice();
    const K = L.length > 1 ? L.filter(t => t !== z.laatst) : L,
      t = K[Math.min(K.length - 1, Math.floor(this.toeval() * K.length))];
    return { t, gebruik: () => ((z.over = L.filter(q => q !== t)), (z.laatst = t)) };
  }
  /** elk beeld */
  stap(dt) {
    this.t += dt;
    if (this.nu && (this.nu.duur -= dt) <= 0) {
      this.nu = null;
      this.rust = Math.max(this.rust, this.pauze);
    }
    this.rij = this.rij.filter(r => r.tot >= this.t);
    if (this.nu) return;
    if (this.rust > 0) {
      this.rust -= dt;
      return;
    }
    this.rij = this.rij.filter(r => !r.geldt || r.geldt());
    if (!this.rij.length) return;
    const r = this.rij.reduce((a, b) => (this.gaatVoor(a, b) ? a : b)),
      v = this.variant(r),
      duur = r.duur || leestijd(v.t);
    this.rij.splice(this.rij.indexOf(r), 1);
    if (this.toon?.(v.t, duur, r) === false) return;
    v.gebruik();
    this.nu = { soort: r.soort, belang: r.belang, tekst: v.t, duur };
    this.klaarOp.set(r.soort, this.t + r.koel);
  }
}
