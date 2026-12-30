// Getallen, datums, meervoud, landnamen en sorteren op de Switch. De V8 in Brewser heeft geen taaltabellen: Intl mist er de helft, localeCompare en
// normalize doen er niets. Dit vult aan wat het spel gebruikt, in het Nederlands, Engels, Duits en Frans. Is alles er al, dan verandert er niets.
// De tabellen (landnamen en letters met accenten) maakt webversie.mjs op de computer.

const MAAND = {
    nl: 'januari februari maart april mei juni juli augustus september oktober november december'.split(' '),
    en: 'January February March April May June July August September October November December'.split(' '),
    de: 'Januar Februar März April Mai Juni Juli August September Oktober November Dezember'.split(' '),
    fr: 'janvier février mars avril mai juin juillet août septembre octobre novembre décembre'.split(' '),
  },
  DAG = {
    nl: 'zondag maandag dinsdag woensdag donderdag vrijdag zaterdag'.split(' '),
    en: 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' '),
    de: 'Sonntag Montag Dienstag Mittwoch Donnerstag Freitag Samstag'.split(' '),
    fr: 'dimanche lundi mardi mercredi jeudi vendredi samedi'.split(' '),
  },
  EN = { nl: ['en', 'of'], en: ['and', 'or'], de: ['und', 'oder'], fr: ['et', 'ou'] },
  // uren voor op UTC in de winter; zomertijd volgt de Europese regel
  ZONE = { 'Europe/Lisbon': 0, 'Europe/London': 0, 'Europe/Dublin': 0, 'Europe/Helsinki': 2, 'Europe/Athens': 2, 'Europe/Bucharest': 2, 'Europe/Sofia': 2, 'Europe/Kyiv': 2 }, // prettier-ignore
  MIDDEN = /^Europe\/(Amsterdam|Brussels|Berlin|Paris|Luxembourg|Zurich|Vienna|Madrid|Rome|Copenhagen|Oslo|Stockholm|Prague|Warsaw|Budapest)$/,
  twee = n => String(n).padStart(2, '0');
const kiesTaal = l => {
  const t = String((Array.isArray(l) ? l[0] : l) || 'nl').slice(0, 2).toLowerCase(); // prettier-ignore
  return MAAND[t] ? t : 'en';
};

export class NumberFormat {
  constructor(taal, o = {}) {
    const procent = o.style === 'percent';
    this.t = kiesTaal(taal);
    this.min = o.minimumFractionDigits ?? 0;
    this.max = Math.max(this.min, o.maximumFractionDigits ?? (procent ? 0 : 3));
    this.groep = o.useGrouping !== false;
    this.procent = procent;
  }
  format(w) {
    const n = +w * (this.procent ? 100 : 1);
    if (!Number.isFinite(n)) return Number.isNaN(n) ? 'NaN' : n < 0 ? '-∞' : '∞';
    let [heel, deel = ''] = Math.abs(n).toFixed(this.max).split('.');
    while (deel.length > this.min && deel.endsWith('0')) deel = deel.slice(0, -1);
    if (this.groep) heel = heel.replace(/\B(?=(\d{3})+$)/g, { nl: '.', de: '.', en: ',', fr: '\u202f' }[this.t]);
    const uit = heel + (deel && (this.t === 'en' ? '.' : ',') + deel) + (this.procent ? '%' : '');
    return n < 0 || Object.is(n, -0) ? '-' + uit : uit;
  }
}
export class PluralRules {
  constructor(taal, o = {}) {
    this.t = kiesTaal(taal);
    this.rang = o.type === 'ordinal';
  }
  select(w) {
    const n = Math.abs(+w);
    if (!this.rang) return this.t === 'fr' ? (n < 2 ? 'one' : 'other') : n === 1 ? 'one' : 'other';
    if (this.t === 'fr') return n === 1 ? 'one' : 'other';
    if (this.t !== 'en' || (n % 100 > 10 && n % 100 < 14)) return 'other';
    return { 1: 'one', 2: 'two', 3: 'few' }[n % 10] || 'other';
  }
}
export class ListFormat {
  constructor(taal, o = {}) {
    this.t = kiesTaal(taal);
    this.woord = EN[this.t][o.type === 'disjunction' ? 1 : 0];
  }
  format(L) {
    const A = [...L];
    if (A.length < 2) return A.join('');
    // de Engelse opsomming hoort hier bij en-GB: geen komma voor het laatste woord
    return `${A.slice(0, -1).join(', ')} ${this.woord} ${A.at(-1)}`;
  }
}
/** minuten die een tijdzone voorloopt op UTC; zonder zone die van het toestel */
function voor(zone, ms) {
  if (!zone) return -new Date(ms).getTimezoneOffset();
  if (/^(UTC|GMT|Etc\/UTC)$/.test(zone)) return 0;
  const winter = MIDDEN.test(zone) ? 1 : ZONE[zone];
  if (winter === undefined) throw new RangeError(`tijdzone ${zone} kent de Switch niet`);
  const j = new Date(ms).getUTCFullYear(),
    wissel = m => Date.UTC(j, m, 31 - new Date(Date.UTC(j, m, 31)).getUTCDay(), 1); // de laatste zondag, 01:00 UTC
  return (winter + (ms >= wissel(2) && ms < wissel(9) ? 1 : 0)) * 60;
}
export class DateTimeFormat {
  constructor(taal, o = {}) {
    this.t = kiesTaal(taal);
    this.o = 'weekday year month day hour minute second'.split(' ').some(k => o[k]) ? o : { ...o, year: 'numeric', month: 'numeric', day: 'numeric' }; // prettier-ignore
    voor(o.timeZone, 0); // een onbekende zone geeft hier al een fout, net als in een browser
  }
  delen(w) {
    const ms = +(w ?? Date.now()),
      d = new Date(ms + voor(this.o.timeZone, ms) * 6e4),
      { t, o } = this,
      kort = (s, n) => (n === 'short' ? s.slice(0, 3) : s),
      cijfer = (n, soort) => (soort === '2-digit' ? twee(n % 100) : String(n)),
      m = d.getUTCMonth(),
      uit = {};
    if (o.weekday) uit.weekday = kort(DAG[t][d.getUTCDay()], o.weekday);
    if (o.day) uit.day = cijfer(d.getUTCDate(), o.day);
    if (o.month) uit.month = /digit|numeric/.test(o.month) ? cijfer(m + 1, o.month) : kort(MAAND[t][m], o.month);
    if (o.year) uit.year = cijfer(d.getUTCFullYear(), o.year);
    if (o.hour) uit.hour = twee(d.getUTCHours());
    if (o.minute) uit.minute = twee(d.getUTCMinutes());
    if (o.second) uit.second = twee(d.getUTCSeconds());
    return uit;
  }
  formatToParts(w) {
    return Object.entries(this.delen(w)).map(([type, value]) => ({ type, value }));
  }
  format(w) {
    const { weekday, day, month, year, hour, minute, second } = this.delen(w),
      { t, o } = this,
      woord = o.month && !/digit|numeric/.test(o.month),
      dag = woord
        ? [day && day + (t === 'de' ? '.' : ''), month, year].filter(Boolean).join(' ')
        : [day, month, year].filter(Boolean).join({ nl: '-', de: '.' }[t] || '/'),
      tijd = [hour, minute, second].filter(Boolean).join(':');
    return [[weekday, dag].filter(Boolean).join(t === 'de' ? ', ' : ' '), tijd].filter(Boolean).join(', ');
  }
}
export class DisplayNames {
  constructor(taal, o = {}) {
    this.L = (o.type === 'region' && globalThis.NG_LANDEN?.[kiesTaal(taal)]) || {};
  }
  of(code) {
    return this.L[code] || code;
  }
}
/** letters met een accent los van hun accent, en terug; tabel = { 'é': 'e\u0301', … } */
export function maakNormalize(tabel) {
  const terug = new Map(Object.entries(tabel).map(([a, b]) => [b, a]));
  return function normalize(vorm = 'NFC') {
    let s = String(this);
    if (/^NFK?D$/.test(vorm)) return s.replace(/[\u00c0-\u1eff]/g, c => tabel[c] ?? c);
    // van achter naar voren samenvoegen, langste stuk eerst (een letter kan twee accenten hebben)
    for (let n = 0; n < 2; n++) s = s.replace(/[^\u0300-\u036f][\u0300-\u036f]+/g, d => {
      for (let i = d.length; i > 1; i--) if (terug.has(d.slice(0, i))) return terug.get(d.slice(0, i)) + d.slice(i);
      return d;
    }); // prettier-ignore
    return s;
  };
}
const los = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); // prettier-ignore
/** op volgorde van het alfabet, zonder op hoofdletters of accenten te letten; met numeric telt 9 voor 10 */
export function vergelijk(a, b, o = {}) {
  const deel = s => (o.numeric ? los(s).split(/(\d+)/) : [los(s)]),
    A = deel(a),
    B = deel(b);
  for (let i = 0; i < Math.min(A.length, B.length); i++) {
    if (A[i] === B[i]) continue;
    if (i % 2 && +A[i] !== +B[i]) return +A[i] - +B[i];
    return A[i] < B[i] ? -1 : 1;
  }
  const x = String(a).normalize('NFD').toLowerCase(),
    y = String(b).normalize('NFD').toLowerCase();
  // verder gelijk: zonder accent voor met accent, kleine letter voor hoofdletter
  return A.length - B.length || (x === y ? (a === b ? 0 : a > b ? -1 : 1) : x < y ? -1 : 1);
}
export function vulAan(g = globalThis) {
  if (g.Intl?.PluralRules && g.Intl?.ListFormat) return false;
  class Collator {
    constructor(_, o) {
      this.compare = (a, b) => vergelijk(a, b, o);
    }
  }
  g.Intl = { NumberFormat, PluralRules, ListFormat, DateTimeFormat, DisplayNames, Collator, getCanonicalLocales: l => [l].flat().filter(Boolean) }; // prettier-ignore
  const zet = (P, naam, value) => Object.defineProperty(P, naam, { value, writable: true, configurable: true });
  zet(String.prototype, 'normalize', maakNormalize(g.NG_ACCENTEN || {}));
  zet(String.prototype, 'localeCompare', function (b, _, o) { return vergelijk(this, b, o); }); // prettier-ignore
  zet(Number.prototype, 'toLocaleString', function (l, o) { return new NumberFormat(l, o).format(this); }); // prettier-ignore
  zet(Date.prototype, 'toLocaleDateString', function (l, o) { return new DateTimeFormat(l, o).format(this); }); // prettier-ignore
  zet(Date.prototype, 'toLocaleTimeString', function (l, o) { return new DateTimeFormat(l, { hour: '2-digit', minute: '2-digit', ...o }).format(this); }); // prettier-ignore
  return true;
}
// alleen in het spel; op de computer (de tests) blijft alles zoals het is
if (globalThis.NG_SWITCH) vulAan();

/** voor webversie.mjs: de tabellen, uit een V8 die alles wél kent */
export function maakTabellen() {
  const landen = {},
    accenten = {};
  for (const t of Object.keys(MAAND)) {
    const D = new Intl.DisplayNames([t], { type: 'region', fallback: 'none' });
    landen[t] = {};
    for (let a = 65; a < 91; a++)
      for (let b = 65; b < 91; b++) {
        const c = String.fromCharCode(a, b),
          n = D.of(c);
        if (n) landen[t][c] = n;
      }
  }
  for (let n = 0xc0; n < 0x1f00; n++) {
    const c = String.fromCharCode(n),
      d = c.normalize('NFD');
    if (d !== c && /^[^\u0300-\u036f][\u0300-\u036f]+$/.test(d)) accenten[c] = d;
  }
  return { landen, accenten };
}
