// Tegen de klok: een rit langs poortjes, winkelwagens die ervandoor gaan, tuinkabouters die iemand mist en de ijsronde.
import { pl } from '../../engine/speler/player.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { navigate } from '../../engine/wereld/net.js';
import { adres, vrij, langs, afst, kies } from './plaatsen.js';
import { persoon, kijk, zeg } from './beeld.js';
import { klaar, mislukt, dicht, ver, bij, knop, heen, tijd } from './basis.js';

/** een lijn over de paden van hier via een paar adressen, en terug in de buurt */
function rondje(o, n, min, max) {
  let van = o,
    pad = [];
  const via = [o];
  for (let i = 0; i < n; i++) {
    const p = i === n - 1 && n > 1 ? o : adres(van.x, van.z, min, max, via);
    const r = navigate(van.x, van.z, p.x, p.z, k => k >= 3);
    if (!r) return null;
    pad.push(...r);
    via.push(p);
    van = p;
  }
  return pad;
}
const MEDAILLE = [
  ['Goud', 120],
  ['Zilver', 80],
  ['Brons', 50],
];
export const tijdrit = {
  id: 'tijdrit',
  titel: 'Rondje op tijd',
  waar: 'huis',
  wie: ['De trainer', 'De vrouw met de stopwatch', 'De wielerclub'],
  keten: 'winkelwagen',
  fig: 'fa09',
  knop: 'Een rondje op tijd fietsen',
  wat: 'Door alle poortjes, zo snel als je kunt. Goud, zilver of brons. Alleen de auto mag niet.',
  maak(o) {
    let P = null;
    for (let t = 0; t < 6 && !P; t++) {
      const pad = rondje(o, t < 4 ? 2 + (o.n > 1) : 2, 60, 120 + o.n * 30),
        L = pad && langs(pad, 45);
      if (L && L.length >= (t < 4 ? 7 : 4) && L.length <= 28) P = L;
    }
    if (!P) return null;
    const len = P.length * 45;
    return {
      P,
      len,
      intro: `Een rondje van ${len} meter. Te voet of op de fiets, de klok begint bij het eerste poortje.`,
    };
  },
  begin(j) {
    j.i = 0;
    j.klok = 0;
    j.T = null;
    heen(j.d.P[0]);
  },
  stap(j, dt, T_) {
    const P = j.d.P,
      p = P[j.i];
    if (j.i) j.klok += dt;
    heen(p);
    T_.push([p.x, p.z, 2.6, 1, 1]);
    if (P[j.i + 1]) T_.push([P[j.i + 1].x, P[j.i + 1].z, 1.6, 0.35, 1]);
    if (!j.T && j.i > 0) {
      const b = pl.mode === 'bike';
      j.T = [j.d.len / (b ? 6.5 : 5) + 4, j.d.len / (b ? 5 : 3.8) + 8, j.d.len / (b ? 3.5 : 2.4) + 20];
    }
    if (dicht(p, 6)) {
      if (pl.mode === 'car') ui.toast('Uitstappen: met de auto telt het niet', 'auto');
      else {
        j.i++;
        sfx.checkpoint?.();
        if (j.i >= P.length) {
          const m = j.T.findIndex(t => j.klok <= t);
          if (m < 0) return mislukt(j, `${tijd(j.klok)}. Netjes gereden, maar de stopwatch was al naar huis.`);
          return klaar(
            j,
            MEDAILLE[m][1] + j.d.len * 0.06,
            `${MEDAILLE[m][0]} in ${tijd(j.klok)}. ${['De trainer moest even gaan zitten.', 'Nog een boterham en het is goud.', 'Brons is ook een metaal.'][m]}`
          );
        }
      }
    }
    if (j.T && j.klok > j.T[2] + 20) mislukt(j, 'De trainer is koffie gaan drinken. Kom nog eens terug.');
  },
  hud(j) {
    const P = j.d.P,
      m = j.T ? j.T.findIndex(t => j.klok <= t) : 0;
    return {
      d: `Poortje ${j.i + 1} van ${P.length}${!j.T ? ', de klok start bij het eerste' : m < 0 ? '' : `, ${MEDAILLE[m][0].toLowerCase()} tot ${tijd(j.T[m])}`}`,
      time: j.T ? j.klok : null,
      s: '',
      dist: ver(P[j.i]),
    };
  },
};

export const winkelwagen = {
  id: 'winkelwagen',
  titel: 'Weggerold',
  waar: 'winkel',
  zaken: ['super', 'drogist', 'wonen', 'bakker'],
  wie: ['De vakkenvuller', 'De bedrijfsleider', 'De karrenjongen'],
  keten: 'kabouter',
  knop: 'De winkelwagens vangen',
  wat: 'Ze rollen. Niemand weet waarom. Haal ze in en pak ze vast.',
  maak(o) {
    const n = Math.min(3, o.n);
    return {
      n,
      intro:
        n > 1
          ? `${n} winkelwagens zijn tegelijk vertrokken. Dat is geen ongeluk meer, dat is een plan.`
          : 'Een winkelwagen is ervandoor, met een euro erin. Vang hem!',
    };
  },
  begin(j) {
    j.i = 0;
    j.gevangen = 0;
    j.T = 75 + j.d.n * 30;
    j.tijd = j.T;
    this.nieuw(j, j.d);
  },
  /** de volgende kar vertrekt: een route van je af */
  nieuw(j, van) {
    let pad = null;
    for (let t = 0; t < 8 && !pad; t++) {
      const d = adres(van.x, van.z, 140, 320);
      if (t < 6 && (d.x - van.x) * (van.x - pl.x) + (d.z - van.z) * (van.z - pl.z) < 0) continue;
      pad = navigate(van.x, van.z, d.x, d.z, () => true);
    }
    pad ||= [
      [van.x, van.z],
      [van.x + 80, van.z],
    ];
    const P = langs(pad, 2);
    const k = Math.min(P.length - 2, 13);
    j.kar = { x: P[k].x, z: P[k].z, h: 0, P, k, f: 0, moe: 0 }; /* al een stukje op weg */
  },
  stap(j, dt, T_) {
    const c = j.kar,
      a = ver(c);
    j.tijd -= dt;
    if (j.tijd <= 0) return mislukt(j, 'De kar is de horizon overgestoken. Ooit stuurt hij een kaartje.');
    c.moe += dt;
    const sp = (a < 18 ? 5.9 : 3.6) * (c.moe > 16 ? 0.66 : 1) * Math.min(1, c.moe / 2);
    c.f += (sp * dt) / 2;
    while (c.f >= 1 && c.k < c.P.length - 2) {
      c.f--;
      c.k++;
    }
    if (c.k >= c.P.length - 2 && c.f >= 1) {
      c.f = 0;
      const van = { x: c.x, z: c.z },
        moe = c.moe;
      this.nieuw(j, van);
      j.kar.moe = moe;
      return;
    }
    const p = c.P[c.k],
      q = c.P[c.k + 1] || p,
      f = Math.min(1, c.f);
    c.x = p.x + (q.x - p.x) * f;
    c.z = p.z + (q.z - p.z) * f;
    if (q !== p) c.h = Math.atan2(-(q.z - p.z), q.x - p.x);
    heen(c);
    T_.push([c.x, c.z, 1.4, 1]);
    if ((j.rol = (j.rol || 0) - dt) < 0 && a < 25) {
      j.rol = 1.1;
      sfx.blikje?.();
    }
    if (j.t > 1 && ver(c) < 2.3) {
      j.gevangen++;
      sfx.ok();
      if (j.gevangen >= j.d.n)
        return klaar(
          j,
          40 + j.d.n * 35 + j.tijd,
          j.d.n > 1
            ? "Alle karren terug. Je mag de euro's houden, zei niemand."
            : 'Gevangen! Hij doet alsof er niets gebeurd is.'
        );
      ui.toast(`Gevangen. Nog ${j.d.n - j.gevangen}`, 'kar');
      this.nieuw(j, { x: c.x, z: c.z });
    }
  },
  hud(j) {
    return { d: 'Vang de winkelwagen', time: j.tijd, low: j.tijd < 20, s: '', dist: ver(j.kar) };
  },
  teken(j, pen) {
    const c = j.kar;
    pen.ding('kar', c.x, c.z, c.h, Math.abs(Math.sin(c.moe * 17)) * 0.02);
  },
};

export const kabouter = {
  id: 'kabouter',
  titel: 'Kabouters kwijt',
  waar: 'huis',
  wie: ['De tuinliefhebber', 'Meneer met de schoffel', 'Mevrouw van de voortuin'],
  keten: 'foto',
  knop: 'De tuinkabouters zoeken',
  wat: 'Ze zijn op pad. Loop ze tegemoet en raap ze op. Eentje werkt niet mee.',
  maak(o) {
    const n = 3 + o.n * 2;
    return {
      n,
      intro: `Mijn ${n} kabouters zijn vannacht vertrokken. Ver kunnen ze niet zijn, ze hebben korte beentjes.`,
    };
  },
  begin(j) {
    const d = j.d;
    j.L = [];
    for (let t = 0; t < 60 && j.L.length < d.n; t++) {
      const a = Math.random() * 6.28,
        r = 18 + Math.random() * 62,
        p = vrij(d.x + Math.cos(a) * r, d.z + Math.sin(a) * r, 0.45, 8);
      if (!j.L.some(q => afst(q, p) < 14)) j.L.push({ x: p.x, z: p.z, h: Math.random() * 6 });
    }
    j.n = j.L.length;
    j.hup = 1;
    heen(null);
  },
  stap(j, dt, T_) {
    let b = null;
    for (const k of j.L) if (!b || ver(k) < ver(b)) b = k;
    if (!b) {
      heen(j.d);
      T_.push([j.d.x, j.d.z, 2.2, 1, 2]);
      if (bij(j.d, 6))
        klaar(
          j,
          30 + j.n * 18 + Math.max(0, 90 - j.t / 2),
          'Allemaal terug. Ze zeggen niets, maar je ziet dat ze genoten hebben.'
        );
      return;
    }
    j.b = b;
    if (ver(b) < 25) T_.push([b.x, b.z, 0.7, 0.8, 1]);
    if (ver(b) < 3.2 && j.hup && j.L.length < j.n) {
      j.hup = 0;
      const p = vrij(b.x + (b.x - pl.x) * 3, b.z + (b.z - pl.z) * 3, 0.45, 10);
      zeg(b, 'Nee hoor!', 2.5);
      b.x = p.x;
      b.z = p.z;
      sfx.plop?.();
      ui.toast('Die ene springt weg. Natuurlijk', 'hup');
      return;
    }
    if (ver(b) < 1.7) {
      j.L.splice(j.L.indexOf(b), 1);
      sfx.ok();
      ui.toast(
        j.L.length ? `Kabouter in je tas. Nog ${j.L.length}` : 'Dat was de laatste. Breng ze thuis',
        'kab' + j.L.length
      );
    }
  },
  hud(j) {
    return j.L.length
      ? { d: `Nog ${j.L.length} van ${j.n} kabouters, dichtstbij`, s: j.b ? `${Math.round(ver(j.b))} m` : '' }
      : { d: 'Breng ze naar huis', s: 'Allemaal gevonden', dist: ver(j.d) };
  },
  teken(j, pen) {
    for (const k of j.L) pen.ding('kabouter', k.x, k.z, k.h);
  },
};

const SMAKEN = ['aardbei', 'vanille', 'chocola'];
export const ijs = {
  id: 'ijs',
  titel: 'De ijsronde',
  waar: 'huis',
  wie: ['De ijsman', 'De ijsmevrouw'],
  keten: 'winkelwagen',
  knop: 'IJsjes rondbrengen',
  wat: 'Haal een ijsje bij de kar en breng het voor het smelt. Zoveel mogelijk in twee minuten.',
  maak() {
    return { intro: 'Warm weer, veel klanten, maar ik kan de kar niet verlaten. Jij wel. Kies de goede smaak!' };
  },
  begin(j) {
    j.klanten = [];
    j.tijd = 120;
    j.n = 0;
    j.hand = null;
    j.doel = 6;
    const p = vrij(j.d.x + 2.5, j.d.z + 1, 1, 10);
    j.kar = p;
    for (let i = 0; i < 3; i++) this.erbij(j);
    heen(null);
  },
  erbij(j) {
    for (let t = 0; t < 30; t++) {
      const a = Math.random() * 6.28,
        r = 16 + Math.random() * 40,
        p = vrij(j.d.x + Math.cos(a) * r, j.d.z + Math.sin(a) * r, 0.5, 8);
      if (j.klanten.some(q => afst(q, p) < 12) || afst(p, j.kar) < 12) continue;
      j.klanten.push(
        Object.assign(persoon(p.x, p.z, { fig: kies(['fk01', 'mk01', 'mk01', 'fk01', 'fa14']), act: 'zwaai' }), {
          smaak: kies(SMAKEN),
          wacht: 45,
        })
      );
      return;
    }
  },
  stap(j, dt, T_) {
    j.tijd -= dt;
    const h = j.hand;
    if (h) {
      h.t -= dt;
      if (h.t <= 0) {
        j.hand = null;
        sfx.bad?.();
        ui.toast('Gesmolten. Het was mooi zolang het duurde', 'smelt');
      }
    }
    for (const k of j.klanten) {
      kijk(k, pl.x, pl.z);
      k.wacht -= dt;
      if ((k.zegt = (k.zegt || 0) - dt) < 0 && ver(k) < 30) {
        k.zegt = 5;
        zeg(k, `${k.smaak[0].toUpperCase() + k.smaak.slice(1)}!`, 2.5);
      }
      T_.push([k.x, k.z, 1.2, h && h.smaak === k.smaak ? 1 : 0.4, 1]);
    }
    const weg = j.klanten.findIndex(k => k.wacht <= 0);
    if (weg >= 0) {
      j.klanten.splice(weg, 1);
      this.erbij(j);
    }
    T_.push([j.kar.x, j.kar.z, 2, h ? 0.4 : 1, 2]);
    if (bij(j.kar, 3.5)) {
      const i = h ? (SMAKEN.indexOf(h.smaak) + 1) % 3 : SMAKEN.indexOf(j.klanten[0]?.smaak ?? SMAKEN[0]);
      knop(j, h ? `Ruilen voor ${SMAKEN[i]}` : `IJsje scheppen: ${SMAKEN[i]}`, () => {
        j.hand = { smaak: SMAKEN[i], t: 30 };
        sfx.plop?.();
      });
    } else if (h) {
      const k = j.klanten.find(k => bij(k, 2.8));
      if (k)
        knop(j, 'IJsje geven', () => {
          if (k.smaak !== h.smaak) {
            zeg(k, `Ik zei ${k.smaak}!`, 3);
            return;
          }
          j.klanten.splice(j.klanten.indexOf(k), 1);
          j.hand = null;
          j.n++;
          sfx.kassa?.();
          this.erbij(j);
          ui.toast(`${j.n} van de ${j.doel} ijsjes`, 'ijs' + j.n);
        });
    }
    if (j.n >= j.doel)
      return klaar(j, 80 + j.n * 15 + j.tijd / 2, `${j.n} blije klanten en nul plakkerige stoepen. Nou ja, één.`);
    if (j.tijd <= 0)
      return j.n >= 3
        ? klaar(j, j.n * 20, `${j.n} ijsjes verkocht. De rest van de voorraad eet ik zelf wel op.`)
        : mislukt(j, 'Bijna alles is gesmolten. De kar ruikt nu heerlijk.');
  },
  hud(j) {
    return {
      d: j.hand
        ? `${j.hand.smaak}: smelt over ${Math.ceil(j.hand.t)} s. ${j.n} van ${j.doel} klanten`
        : `Haal een ijsje bij de kar. ${j.n} van ${j.doel} klanten`,
      time: j.tijd,
      low: j.hand?.t < 8 || j.tijd < 20,
    };
  },
  teken(j, pen) {
    pen.ding('ijskar', j.kar.x, j.kar.z, 0);
    for (const k of j.klanten) pen.mens(k);
    if (j.hand && pl.mode === 'walk')
      pen.ding('ijsje', pl.x + Math.cos(pl.h) * 0.3, pl.z - Math.sin(pl.h) * 0.3, 0, 1.15);
  },
};
