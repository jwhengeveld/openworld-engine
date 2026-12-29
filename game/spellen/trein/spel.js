// Trein: zelf rijden of als reiziger mee, over het echte spoor tussen twee stations. Het land langs de lijn haalt de browser van de speler zelf op.
import { G, clamp } from '../../engine/kern/core.js';
import { haak } from '../../engine/kern/haken.js';
import { input } from '../../engine/kern/input.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { c3, setView } from '../../engine/beeld/view.js';
import { Rit, klok, zichtNaam, ZICHT } from '../../engine/spoor/rit.js';
import { SOORT, TYPE } from '../../engine/spoor/soorten.js';
import { toonUitslag, sluitUitslag } from '../uitslag.js';
import { kaart, laadKaart, hier, beginpunten, bestemmingen, ritVan, treintypes, vertrek } from './reizen.js';
import { tekenNet } from './netkaart.js';
import '../../engine/spoor/stad.js';
import { aangekomen, gaNaar, kanNaar, vooruit } from './overstap.js';
import { bouwScherm, toonScherm } from './scherm.js';
import { getal } from '../../engine/kern/taal/taal.js';
import { t as motor } from '../../engine/taal/index.js';
import { t as tekst } from './taal/index.js';

let rit = null,
  nu = null,
  kies = null,
  klaarT = 0;
/** wat er nu gereden wordt, voor tests en andere spellen */
export const treinState = { get rit() { return rit; }, get nu() { return nu; } }; // prettier-ignore
const vraag = () => G.kiesSpel('trein', () => ui.toast(tekst('spel.kiesJeRit'), 'trein')),
  km = m => getal(m / 1000, m < 9500 ? 1 : 0),
  ver = d => (d > 1500 ? tekst('spel.kmHiervandaan', { km: Math.round(d / 1000) }) : tekst('spel.hier'));
/** soorten treinen die van `van` naar `naar` rijden */
const soorten = w => ['sprinter', 'intercity'].filter(s => bestemmingen(w.van, s).some(b => b.i === w.naar));
/** vanaf welke minuut van de dag je wilt vertrekken */
const minuut = w => (Number.isFinite(w.uur) ? w.uur : G.hour) * 60;
const weg = w =>
  w.van == null || w.naar == null || w.naar === '' ? null : ritVan(w.van, w.naar, w.soort || undefined, minuut(w));

/** net uitgestapt in een andere stad: zonder titelscherm het perron op */
const net = aangekomen();
if (net) {
  const t = setInterval(() => {
    if (!window.ready || !window.NG) return;
    clearInterval(t);
    const s = kaart?.stations.find(q => q.c === net.c);
    window.NG.selectMode('vrij');
    window.NG.start();
    setTimeout(() => {
      setView('3d', true);
      /* pas nu: bij het begin zet het spel de klok zelf */ G.hour = net.uur ?? G.hour;
      if (s) G.stationPlek(s.i, true);
      ui.toast(tekst('spel.welkomIn', { stad: net.n }), 'aan');
    }, 400);
  }, 200);
  laadKaart().catch(() => {});
}
/** staan op een perron en instappen: de stad vraagt dit aan het spel dat loopt */
G.treinReis = station => {
  kies = { van: station, rol: 'reiziger' };
  G.kiesSpel('trein', () => (kies = null));
};
haak('toets', k => {
  if (!rit?.open || ui.open) return false;
  if (k === 'KeyV') {
    rit.anderZicht();
    return true;
  }
  if (k === 'KeyN' && !nu.zelf) return (door(), true);
  if (k === 'KeyH') {
    sfx.horn?.(0.7);
    return true;
  }
  if (k === 'KeyR') {
    rit.hendel = 0;
    return true;
  }
  return false;
});
haak('stap', dt => rit?.stap(dt, c3));
haak('pret', dt => rit?.klank(dt));

/** de hendel blijft staan waar je hem zet; toetsen en de knoppen op het scherm schuiven hem */
function hendel(dt) {
  const y = clamp(input.y, -1, 1);
  if (Math.abs(y) > 0.15) rit.hendel = clamp((rit.hendel || 0) + y * dt * 0.95, -1, 1);
  else if (Math.abs(rit.hendel || 0) < 0.07) rit.hendel = 0;
}
function door() {
  const L = rit.loop;
  if (nu.zelf || L.bij === L.haltes.length - 1) return;
  if (L.volgende.kop - L.s < 900 && L.bij < 0) return ui.toast(tekst('spel.weZijnEr'), 'door');
  L.door();
  rit.gereed = false;
  rit.wachtT = 0;
}
function aankomst() {
  const L = rit.loop,
    h = L.haltes[L.bij],
    s = kaart.stations[h.st];
  if (nu.zelf) {
    const u = L.dienst.uitslag();
    G.losMuis?.();
    toonUitslag({
      kop:
        u.score > 84
          ? tekst('spel.keurigGereden')
          : u.score > 60
            ? tekst('spel.aangekomen')
            : tekst('spel.hobbeligMaarWe'),
      baan: tekst('spel.km', { van: nu.vanNaam, naar: h.naam, km: km(nu.weg.m) }),
      rijen: [
        { naam: tekst('spel.opTijd'), tijd: tekst('spel.van', { n: u.optijd[0], tot: u.optijd[1] }) },
        {
          naam: tekst('spel.netjesBijHet'),
          tijd: u.meer.find(q => q[0] === motor('ov.naast'))?.[1] || tekst('spel.nietGemeten'),
        },
        { naam: tekst('spel.zachtGeremd'), tijd: `${u.zacht}%` },
        { naam: tekst('spel.aanDeSnelheid'), tijd: `${u.snel}%` },
        { naam: tekst('spel.stationsBediend'), tijd: tekst('spel.van', { n: u.haltes[0], tot: u.haltes[1] }) },
        ...(u.meer.find(q => q[0] === motor('ov.sein'))
          ? [{ naam: tekst('spel.roodSein'), tijd: u.meer.find(q => q[0] === motor('ov.sein'))[1] }]
          : []),
        { naam: tekst('spel.score'), tijd: String(u.score), ik: true },
      ],
      tekst: u.zacht < 60 ? tekst('spel.beginEerderMet') : tekst('spel.deReizigersHebben'),
      knoppen: [
        [tekst('spel.volgendeRit'), () => vraag()],
        [tekst('spel.nogEenKeer'), () => begin(nu.keus)],
        ...(kanNaar(s) ? [[tekst('spel.uitstappenIn', { station: h.naam }), () => uit(s)]] : []),
      ],
      meta: { spel: 'trein', score: u.score },
    });
    try {
      const k = 'trein-' + nu.sleutel;
      if (u.score > +(localStorage.getItem(k) || 0)) localStorage.setItem(k, u.score);
    } catch {}
  } else ui.toast(tekst('spel.jeBentIn', { station: h.naam }), 'aan');
}
/** uitstappen: de stad rond dit station laden en op het perron neerzetten */
function uit(s) {
  const van = nu?.keus?.van;
  sfx.door?.();
  if (hier(0, 0, 1e6)?.s.i === s.i && G.stationPlek?.(s.i)) {
    einde();
    G.stationPlek(s.i, true);
    G.switchMode('vrij');
    return;
  }
  gaNaar(s, kaart.stations[van]);
}
function begin(w) {
  const r = weg(w);
  if (!r) {
    ui.toast(tekst('spel.naarDitStation'), 'trein');
    return vraag();
  }
  const m = vertrek(r, minuut(w));
  nu = {
    keus: { ...w, uur: undefined },
    zelf: w.rol !== 'reiziger',
    weg: r.weg,
    vanNaam: kaart.stations[w.van].n,
    naarNaam: kaart.stations[w.naar].n,
    sleutel: `${kaart.stations[w.van].c}-${kaart.stations[w.naar].c}`,
  };
  setView('3d', true); /* eerst, want dit zet ook de blik */
  /* een ander type dan op deze lijn rijdt: dan de korte uitvoering */ const stel =
    TYPE[w.type] && w.type !== r.stel.type ? { type: w.type, n: TYPE[w.type].n[0] } : r.stel;
  rit.begin({ ...r, stel, zit: w.zit, zelf: nu.zelf, minuut: m, eind: nu.naarNaam });
  klaarT = 0;
  const L = rit.loop;
  ui.toast(
    nu.zelf ? tekst('spel.wachtOpGroen') : tekst('spel.gaLekkerZitten', { naar: nu.naarNaam, km: km(r.weg.m) }),
    'trein'
  );
  nu.tot = L.haltes.at(-1).aan;
}
function einde() {
  rit?.einde();
  nu = null;
  sluitUitslag();
  toonScherm(null);
}
/** de deurknop: machinist doet de deuren, reiziger stapt uit */
function actie() {
  if (!rit?.open) return false;
  if (!rit.gereed) return true;
  const L = rit.loop;
  if (nu.zelf) {
    const f = L.deur();
    if (f) {
      ui.toast(f, 'deur');
      sfx.bad?.();
    } else sfx.doorT?.(0.8);
    return true;
  }
  if (L.bij >= 0 && L.open) {
    const s = kaart.stations[L.haltes[L.bij].st];
    if (L.bij === 0) ui.toast(tekst('spel.weGaanZo'), 'deur');
    else if (kanNaar(s)) uit(s);
  }
  return true; /* anders zou E je midden op het spoor uit de trein zetten */
}

/** de tekst bij de E-toets, of null */
function tip() {
  if (!rit?.open || !rit.gereed || ui.open) return null;
  const L = rit.loop;
  if (nu.zelf) {
    if (L.v > 0.1) return null;
    return L.open
      ? L.bij === L.haltes.length - 1
        ? null
        : {
            t: L.groen ? 'ding' : 'wacht',
            txt: L.groen
              ? tekst('spel.deurenDicht')
              : tekst('scherm.vertrek', { tijd: klok(rit.minuut + L.haltes[L.bij].af / 60) }),
          }
      : L.bij < 0 || (L.deuren < 0.01 && L.volgende && Math.abs(L.volgende.kop - L.s) < 60)
        ? { t: 'ding', txt: tekst('spel.deurenOpen') }
        : null;
  }
  return L.bij > 0 && L.open ? { t: 'ding', txt: tekst('spel.uitstappenIn', { station: L.haltes[L.bij].naam }) } : null;
}
export default {
  id: 'trein',
  get naam() {
    return tekst('spel.trein');
  },
  get desc() {
    return tekst('spel.kiesTweeStations');
  },
  tekening:
    'M7 3h10a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM4 10h16M12 3v7M8 14.5h.1M16 14.5h.1M8 18l-3 4M16 18l3 4M6.5 20h11',
  css: true,
  eigenBord: true,
  get terug() {
    return tekst('spel.later');
  },
  get reizen() {
    return tekst('spel.inDeTrein');
  },
  laad: laadKaart,
  instellingen: [
    {
      sleutel: 'van',
      get naam() {
        return tekst('spel.vertrekVan');
      },
      onthoud: false,
      std: () => kies?.van ?? beginpunten()[0]?.i,
      opties: () => {
        const L = beginpunten(),
          s = kies && kaart && !L.some(q => q.i === kies.van) ? [kaart.stations[kies.van]] : [];
        return [...s, ...L].map(q => ({ w: q.i, t: q.n, sub: q.d == null ? undefined : ver(q.d) }));
      },
    },
    {
      sleutel: 'rol',
      get naam() {
        return tekst('spel.jijBent');
      },
      onthoud: false,
      std: () => kies?.rol || 'machinist',
      opties: [
        {
          w: 'machinist',
          get t() {
            return tekst('spel.machinist');
          },
          get sub() {
            return tekst('spel.zelfRijden');
          },
        },
        {
          w: 'reiziger',
          get t() {
            return tekst('spel.reiziger');
          },
          get sub() {
            return tekst('spel.bijHetRaam');
          },
        },
      ],
    },
    {
      sleutel: 'naar',
      get naam() {
        return tekst('spel.naar');
      },
      rooster: true,
      opties: w => bestemmingen(w.van).map(b => ({ w: b.i, t: b.n, sub: `${b.min} min` })),
    },
    {
      sleutel: 'soort',
      get naam() {
        return tekst('spel.trein');
      },
      toon: w => soorten(w).length > 1,
      opties: w =>
        soorten(w).map(s => ({
          w: s,
          t: SOORT[s].naam,
          sub: s === 'sprinter' ? tekst('spel.stoptOveral') : tekst('spel.slaatKleineStations'),
        })),
    },
    {
      sleutel: 'type',
      get naam() {
        return tekst('spel.welkeTrein');
      },
      onthoud: false,
      toon: w => !!weg(w),
      opties: w =>
        treintypes(weg(w)).map((t, i) => ({ w: t, t: TYPE[t].naam, sub: i ? TYPE[t].sub : tekst('spel.rijdtOpDeze') })),
    },
    {
      sleutel: 'zit',
      get naam() {
        return tekst('spel.zitten');
      },
      onthoud: false,
      toon: w => w.rol === 'reiziger' && !!TYPE[w.type]?.zit,
      opties: [
        {
          w: 'boven',
          get t() {
            return tekst('spel.boven');
          },
        },
        {
          w: 'beneden',
          get t() {
            return tekst('spel.beneden');
          },
        },
      ],
    },
  ],
  record(w) {
    const r = kaart && weg(w);
    setTimeout(() => tekenNet(kaart, w, r?.weg), 0);
    if (!kaart) return tekst('spel.deSpoorkaartWordt');
    if (!r) return '';
    let s = 0;
    try {
      s = +localStorage.getItem(`trein-${kaart.stations[w.van].c}-${kaart.stations[w.naar].c}`) || 0;
    } catch {}
    const n = r.haltes.length - 2;
    return (
      tekst(n ? 'spel.onderweg' : 'spel.zonderStop', { n, km: km(r.weg.m) }) +
      (s ? '. ' + tekst('spel.besteScore', { s }) : '')
    );
  },
  bouw(scene) {
    rit = new Rit(scene);
    bouwScherm({
      hendel: v => rit?.open && (rit.hendel = v),
      zicht: () => rit.anderZicht(),
      door,
      actie,
      nood: v => (rit.noodknop = v),
    });
  },
  start(w) {
    kies = null;
    if (w?.verder) return;
    if (!w || w.van == null || w.naar == null) return void vraag();
    if (kaart) begin(w);
    else laadKaart().then(() => G.gameMode === 'trein' && begin(w), () => ui.toast(tekst('spel.deSpoorkaartIs'), 'trein')); // prettier-ignore
  },
  stop: einde,
  stap(dt) {
    if (!rit?.open) return toonScherm(null);
    if (nu.zelf) hendel(dt);
    const L = rit.loop;
    for (const g of L.gebeurt.splice(0)) {
      if (g.wat === 'weg' && !nu.zelf) vooruit(kaart.stations[nu.keus.naar]);
      if (g.wat === 'aan') {
        sfx.doorT?.(0.8);
        if (g.eind) klaarT = 1.6;
      } else if (g.wat === 'dicht') sfx.doorT?.(0.8);
      else if (g.wat === 'weg' && g.keer && !nu.zelf) ui.toast(tekst('spel.weRijdenMet'), 'keer');
      else if (g.wat === 'voorbij') ui.toast(tekst('spel.oeiZijnWe', { station: L.haltes[g.j].naam }), 'voorbij');
      else if (g.wat === 'stoot') {
        sfx.bad?.();
        ui.toast(tekst('spel.hetStootblokHield'), 'stoot');
      }
    }
    if (klaarT > 0 && (klaarT -= dt) <= 0) aankomst();
    toonScherm(rit, nu, tip());
  },
  actieE: actie,
  prompt: tip,
  stand: () => (rit?.open ? null : { t: tekst('spel.kiesWaarJe'), toets: ['I', tekst('spel.ritten')] }),
  keuzes() {
    const k = { kop: tekst('spel.nieuweRit'), opties: [{ t: tekst('spel.stationKiezen'), f: vraag }] };
    if (!rit?.open) return [k];
    return [
      {
        kop: tekst('spel.dezeRit'),
        opties: [
          ...(nu.zelf ? [] : [{ t: tekst('spel.doorNaarHet'), f: door }]),
          { t: tekst('spel.opnieuwBeginnen'), f: () => begin(nu.keus) },
          { t: tekst('spel.stoppenEnTerug'), f: () => G.switchMode('vrij') },
        ],
      },
      {
        kop: tekst('spel.kijken'),
        opties: ZICHT.map(z => ({ t: zichtNaam(z), aan: rit.zicht === z, blijf: 1, f: () => rit.anderZicht(z) })),
      },
      k,
    ];
  },
  /* de toetsen staan op de hendel en de knoppen zelf */ hulp: () => null,
  bewaar: () => (nu && rit?.open ? { ...nu.keus, halte: rit.loop.haltes[Math.max(0, rit.loop.bij < 0 ? rit.loop.volg - 1 : rit.loop.bij)].st } : undefined), // prettier-ignore
  async hervat(o) {
    await laadKaart();
    if (G.gameMode !== 'trein' || !kaart.stations[o.naar] || !kaart.stations[o.van]) return false;
    const w = { ...o };
    /* verder vanaf het laatste station waar je was */ if (o.halte !== o.naar && ritVan(o.halte, o.naar, o.soort))
      w.van = o.halte;
    begin(w);
  },
};
