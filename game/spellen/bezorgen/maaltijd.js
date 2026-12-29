// Maaltijden: 's avonds op de scooter. Bestellingen komen binnen terwijl je rijdt, elk met een eigen klok: aannemen, ophalen en warm brengen.
import { pl } from '../../engine/speler/player.js';
import { input } from '../../engine/kern/input.js';
import { ui } from '../../engine/kern/melding.js';
import { speel } from '../../engine/geluid/klank.js';
import { sfx } from '../../engine/geluid/audio.js';
import { goTo, setWay } from '../game.js';
import { klok, ver } from '../deel.js';
import { B, opFiets, opWeg, duw, goed, fout, reeksErbij, reken, kort, getallen } from './basis.js';
import { buurten, adressen, zaken, laad, afst } from './adressen.js';
import { klant, zetRing, zetPijl, zetDoos } from './beeld.js';
import { zetAanbod, zetKnop } from './scherm.js';
import { zin, GERECHT } from './teksten.js';
import { t as tekst } from './taal/index.js';

/** hoeveel bestellingen de avond telt */
const N = { kort: 4, gewoon: 6, lang: 9 },
  MAX = 2,
  AANBOD = 3,
  BEDENKTIJD = 30;
/** R: { keukens, pool: adressen, bestel: aangenomen, aanbod, klaar: bezorgd, koud, warm: som, volgt: seconden tot de volgende } */
let R = null;
const gerecht = () => GERECHT()[(Math.random() * GERECHT().length) | 0];

function nieuw() {
  const bezet = [...R.bestel, ...R.aanbod].map(o => o.doel);
  const vrij = R.pool.filter(a => !bezet.includes(a) && a !== R.laatste);
  if (!vrij.length) return;
  // liever uit een keuken waar je toch al heen moet: dan kun je twee adressen op een rit meenemen
  const haal = R.bestel.find(o => !o.mee),
    keuken = haal && Math.random() < 0.65 ? haal.keuken : R.keukens[(Math.random() * R.keukens.length) | 0];
  const doel = vrij[(Math.random() * vrij.length) | 0],
    d = afst(keuken, doel);
  R.aanbod.push({
    keuken,
    doel,
    wat: gerecht(),
    d,
    t: BEDENKTIJD,
    warm: 1,
    duur: Math.round(d / 3.5 + 40),
    prijs: Math.round(3 + d / 90),
    mee: false,
  });
  speel('tel', 0.6);
}

export const maaltijd = {
  async begin(mijn) {
    let pool = [],
      keukens = [],
      s = null;
    for (const c of buurten(8, 300).slice(0, 4)) {
      const k = zaken(c.x, c.z, 220, ['eten', 'cafe', 'bakker'], 3),
        p = opWeg(k[0].x, k[0].z, q => q >= 3);
      opFiets(p.x, p.z, p.h);
      await laad(p.x, p.z);
      if (mijn !== B.beurt) return false;
      const A = adressen(k[0].x, k[0].z, 90, B.lengte === 'kort' ? 340 : 480, 16, 45);
      if (A.length > pool.length) {
        pool = A;
        keukens = k;
        s = p;
      }
      if (pool.length >= 10) break;
    }
    if (pool.length < 3) return tekst('maaltijd.hierZijnTe');
    opFiets(s.x, s.z, s.h);
    await laad(s.x, s.z);
    if (mijn !== B.beurt) return false;
    const n = N[B.lengte];
    R = { keukens, pool, n, bestel: [], aanbod: [], klaar: 0, koud: 0, warm: 0, volgt: 9, dubbel: 0 };
    B.T = n * 65 + 70;
    nieuw();
    nieuw();
    ui.toast(tekst('maaltijd.deEersteBestellingen'), 'bz-start');
    return true;
  },
  /** de keukens en adressen van deze avond, wat er besteld en aangeboden is, en waar je rijdt */
  bewaar() {
    if (!R || pl.swim) return null;
    const b = o => [
      R.keukens.indexOf(o.keuken),
      R.pool.indexOf(o.doel),
      o.wat,
      ...[o.d, o.t, o.warm].map(kort),
      o.duur,
      o.prijs,
      o.mee ? 1 : 0,
    ];
    return {
      keukens: R.keukens.map(k => [kort(k.x), kort(k.z), k.naam]),
      pool: R.pool.map(a => [kort(a.x), kort(a.z), a.straat, a.naam]),
      bestel: R.bestel.map(b),
      aanbod: R.aanbod.map(b),
      klaar: R.klaar,
      koud: R.koud,
      warm: kort(R.warm),
      dubbel: R.dubbel,
      volgt: kort(R.volgt),
      laatst: R.pool.indexOf(R.laatste),
      plek: [pl.x, pl.z, pl.h].map(kort),
    };
  },
  async hervat(o, mijn) {
    const punten = L => Array.isArray(L) && L.length && L.every(a => getallen(a, 2)),
      goedB = L =>
        Array.isArray(L) &&
        L.every(b => Array.isArray(b) && o.keukens[b[0]] && o.pool[b[1]] && b.slice(3, 8).every(Number.isFinite));
    if (!getallen(o.plek, 3) || !punten(o.keukens) || !punten(o.pool) || !goedB(o.bestel) || !goedB(o.aanbod))
      return false;
    const [x, z, h] = o.plek;
    opFiets(x, z, h);
    await laad(x, z);
    if (mijn !== B.beurt) return true; // intussen gestopt
    opFiets(x, z, h);
    const keukens = o.keukens.map(([x, z, naam]) => ({ x, z, naam })),
      pool = o.pool.map(([x, z, straat, naam]) => ({ x, z, straat, naam })),
      b = ([k, i, wat, d, t, warm, duur, prijs, mee]) => ({
        keuken: keukens[k],
        doel: pool[i],
        wat,
        d,
        t,
        warm,
        duur,
        prijs,
        mee: !!mee,
      });
    R = {
      keukens,
      pool,
      n: N[B.lengte],
      bestel: o.bestel.map(b),
      aanbod: o.aanbod.map(b),
      klaar: o.klaar | 0,
      koud: o.koud | 0,
      warm: Number.isFinite(o.warm) ? o.warm : 0,
      dubbel: o.dubbel | 0,
      volgt: Number.isFinite(o.volgt) ? o.volgt : 9,
      laatste: pool[o.laatst],
    };
    this.wijs();
    return true;
  },
  neem(i) {
    const o = R?.aanbod[i];
    if (!o || B.fase !== 'rit') return;
    if (R.bestel.length >= MAX) {
      ui.toast(tekst('maaltijd.tweeTegelijkIs'), 'bz-vol');
      speel('fout', 0.3);
      return;
    }
    R.aanbod.splice(i, 1);
    R.bestel.push(o);
    speel('kies', 0.8);
    if (R.volgt > 10) R.volgt = 10;
    this.wijs();
  },
  /** waar je nu heen moet: eerst wat koud dreigt te worden, anders de dichtstbijzijnde keuken */
  doel() {
    if (!R) return null;
    const mee = R.bestel.filter(o => o.mee),
      haal = R.bestel.filter(o => !o.mee),
      dichtst = L => L.reduce((a, b) => (afst(a, pl) <= afst(b, pl) ? a : b));
    const p = [...haal.map(o => o.keuken), ...mee.map(o => o.doel)];
    return p.length ? dichtst(p) : null;
  },
  wijs() {
    const d = this.doel();
    if (R) R.weg = d;
    if (d) goTo(d.x, d.z, 1);
    else setWay(null);
  },
  stap(dt) {
    if (!R || B.fase !== 'rit') return;
    duw(dt, input.y);
    const totaal = R.klaar + R.koud + R.bestel.length + R.aanbod.length;
    // bestellingen druppelen binnen; staat er niets klaar en heb je niets bij je, dan niet te lang wachten
    if ((R.volgt -= dt) <= 0 || (!R.bestel.length && !R.aanbod.length && R.volgt > 2)) {
      if (R.volgt > 0) R.volgt = 2;
      else {
        R.volgt = 16 + Math.random() * 12;
        if (R.aanbod.length < AANBOD && totaal < R.n + AANBOD) nieuw();
      }
    }
    for (let i = R.aanbod.length - 1; i >= 0; i--) if ((R.aanbod[i].t -= dt) <= 0) R.aanbod.splice(i, 1);
    const v = Math.abs(pl.v);
    for (let i = R.bestel.length - 1; i >= 0; i--) {
      const o = R.bestel[i];
      if (!o.mee) {
        if (afst(o.keuken, pl) < 8) {
          o.mee = true;
          speel('klik', 0.9);
          ui.toast(tekst('maaltijd.inDeTas', { wat: o.wat, naam: o.doel.naam }), 'bz-tas' + o.doel.naam);
          this.wijs();
        }
        continue;
      }
      o.warm -= dt / o.duur;
      if (o.warm <= 0) {
        R.bestel.splice(i, 1);
        R.koud++;
        B.reeks = 0;
        fout();
        ui.toast(tekst('maaltijd.teKoudGeworden', { naam: o.doel.naam }), 'bz-koud' + R.koud);
        this.wijs();
        continue;
      }
      const d = afst(o.doel, pl);
      if (d < 7 && v < 3.5) this.geef(o);
      if (!R || B.fase !== 'rit') return;
    }
    let dicht = null;
    for (const o of R.bestel)
      if (o.mee) {
        const d = afst(o.doel, pl);
        if (d < 90 && !o.man) o.man = klant(o.doel);
        if (o.man) o.man.h = Math.atan2(-(pl.z - o.man.z), pl.x - o.man.x);
        if (!dicht || d < dicht.d) dicht = { o, d };
      }
    R.bij = dicht && dicht.d < 10 ? dicht.o : null;
    const doel = this.doel();
    if (doel && doel !== R.weg) this.wijs();
    zetRing(doel, R.bij ? 'groen' : 'wit', 2.2);
    zetPijl(0, doel, 2.8);
    zetDoos(
      R.bestel.some(o => o.mee)
        ? { x: pl.x - Math.cos(pl.h) * 0.62, z: pl.z + Math.sin(pl.h) * 0.62, y: pl.y + 1.02, h: pl.h }
        : null
    );
    zetKnop(R.bij ? tekst('maaltijd.afgeven') : null, 'E');
    zetAanbod(
      [
        ...R.aanbod.map(o => ({
          kop: `${o.wat[0].toUpperCase()}${o.wat.slice(1)}`,
          sub: tekst('maaltijd.van', { naam: o.doel.naam, keuken: o.keuken.naam }),
          info: tekst('maaltijd.enFooiNog', { d: ver(afst(pl, o.keuken) + o.d), e: o.prijs, s: Math.ceil(o.t) }),
          p: o.t / BEDENKTIJD,
        })),
        ...R.bestel.map(o => ({
          aan: true,
          kop: o.mee ? tekst('maaltijd.warm', { p: Math.round(o.warm * 100) }) : tekst('maaltijd.ophalen'),
          sub: o.mee ? o.doel.naam : o.keuken.naam,
          info: o.mee
            ? `${ver(afst(pl, o.doel))}, ${o.wat}`
            : tekst('maaltijd.voor', { d: ver(afst(pl, o.keuken)), naam: o.doel.naam }),
          p: o.mee ? o.warm : 1,
        })),
      ],
      i => this.neem(i)
    );
    if (R.klaar >= R.n || B.t >= B.T) this.klaar(R.klaar >= R.n);
  },
  geef(o) {
    const i = R.bestel.indexOf(o);
    if (i < 0) return;
    R.bestel.splice(i, 1);
    R.klaar++;
    R.warm += o.warm;
    R.laatste = o.doel;
    const dubbel = R.bestel.some(q => q.mee);
    if (dubbel) R.dubbel++;
    const fooi = Math.round(o.warm * o.warm * 6) + (dubbel ? 2 : 0),
      extra = o.warm > 0.5 ? reeksErbij() : (B.reeks = 0);
    B.verdiend += o.prijs + fooi + extra;
    goed();
    speel('munt', 0.7);
    sfx.bell();
    if (o.man) o.man.act = 'zwaai';
    ui.toast(
      `${zin(o.warm > 0.6 ? 'heet' : o.warm > 0.3 ? 'lauw' : 'koud')} ${tekst('maaltijd.fooi', { e: fooi })}`,
      'bz-gaf' + R.klaar
    );
    this.wijs();
  },
  klaar(alles) {
    const gem = R.klaar ? R.warm / R.klaar : 0,
      st = R.klaar >= R.n ? (gem >= 0.6 ? 3 : gem >= 0.4 ? 2 : 1) : R.klaar >= R.n / 2 ? 1 : 0;
    if (alles) B.verdiend += Math.max(0, B.T - B.t) * 0.05;
    zetAanbod();
    zetKnop();
    zetRing();
    zetPijl(0);
    zetDoos();
    setWay(null);
    reken({
      sterren: st,
      klaar: alles,
      rijen: [
        [tekst('maaltijd.bezorgd'), tekst('krant.van', { k: R.klaar, n: R.n })],
        [tekst('maaltijd.gemiddeldWarm'), `${Math.round(gem * 100)}%`],
        [tekst('maaltijd.tweeOpEen'), `${R.dubbel}`],
        [tekst('maaltijd.koudGeworden'), `${R.koud}`],
      ],
      tekst: !alles
        ? tekst('maaltijd.deKeukenGaat')
        : st === 3
          ? tekst('maaltijd.heelDeBuurt')
          : tekst('maaltijd.iedereenHeeftGegeten'),
      tellers: { bez_warm_avond: alles && st === 3 && !R.koud ? 1 : 0 },
      opnieuw: B.opnieuw,
    });
  },
  toets(k) {
    const m = k.match(/^(?:Digit|Numpad)([1-5])$/);
    if (m && R && B.fase === 'rit') {
      if (+m[1] <= R.aanbod.length) this.neem(+m[1] - 1);
      return true;
    }
    return false;
  },
  actie() {
    if (B.fase !== 'rit' || !R) return false;
    if (R.bij) this.geef(R.bij);
    return true;
  },
  knop() {
    this.actie();
  },
  stand() {
    if (!R) return null;
    const over = Math.max(0, B.T - B.t);
    return {
      groot: `${R.klaar}/${R.n}`,
      eenheid: tekst('maaltijd.bezorgd2'),
      t: tekst('maaltijd.maaltijden'),
      s: tekst('maaltijd.stand', { e: Math.round(B.verdiend), n: B.reeks }),
      balk: { naam: tekst('krant.nog', { tijd: klok(over) }), p: over / B.T, kl: over < 30 ? '#e0662a' : '#3ddc84' },
    };
  },
  markers: () =>
    R
      ? [
          ...R.aanbod.map(o => ({ x: o.doel.x, z: o.doel.z, r: 6, c: '#5b6880', s: '#fff', tx: '?' })),
          ...R.bestel.map(o =>
            o.mee
              ? { x: o.doel.x, z: o.doel.z, r: 10, c: '#c8561a', s: '#fff', tx: '\u25CF' }
              : { x: o.keuken.x, z: o.keuken.z, r: 10, c: '#0c2448', s: '#fff', tx: 'K' }
          ),
        ]
      : [],
  hulp: () => [
    [tekst('maaltijd.bestellingAannemen'), '1 2 3'],
    [tekst('maaltijd.harder'), 'Shift'],
    [tekst('maaltijd.afgeven'), 'E'],
    [tekst('krant.kaart'), 'M'],
  ],
  eind() {
    if (R) setWay(null);
    R = null;
    zetAanbod();
  },
};
