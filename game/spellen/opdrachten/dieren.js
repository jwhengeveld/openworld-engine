// Dieren: een weggelopen hond die je met aanwijzingen vindt, een kat die zich verstopt (warm of koud) en eenden die overgezet willen worden.
import { pl } from '../../engine/speler/player.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { navigate } from '../../engine/wereld/net.js';
import { adres, vrij, waterBij, afst, kies, windstreek } from './plaatsen.js';
import { persoon, kijk, loop, Spoor, zeg } from './beeld.js';
import { klaar, mislukt, dicht, ver, bij, knop, heen, niveau } from './basis.js';

const HONDEN = [
  ['Bobbie', [0.32, 0.2, 0.08]],
  ['Kroket', [0.55, 0.35, 0.12]],
  ['Saartje', [0.06, 0.05, 0.05]],
  ['Vlok', [0.7, 0.68, 0.62]],
  ['Snuf', [0.4, 0.4, 0.42]],
];
const KATTEN = [
  ['Minoes', [0.6, 0.3, 0.06]],
  ['Pluis', [0.62, 0.6, 0.58]],
  ['Mevrouw Snor', [0.07, 0.07, 0.08]],
  ['Tijger', [0.3, 0.2, 0.12]],
];
const GEZIEN = [
  'Ik zag hem richting {w} rennen, met een worst in zijn bek.',
  'Een hond? Ja! Hij groette me nog. Daarna naar {w}.',
  'Hij bleef even bij de prullenbak en ging toen naar {w}.',
  'Hij rende naar {w}, achter een blaadje aan. Een heel interessant blaadje.',
];
/** een vrij hoekje een eindje van een adres: daar zit het dier */
const hoekje = (p, d = 9) => vrij(p.x + (Math.random() - 0.5) * d * 2, p.z + (Math.random() - 0.5) * d * 2, 0.5, 20);

export const hond = {
  id: 'hond',
  titel: 'Hond kwijt',
  waar: 'huis',
  wie: ['Het baasje', 'Een bezorgde meneer', 'Mevrouw met een lege riem'],
  keten: 'kat',
  act: 'zwaai',
  knop: 'Helpen de hond te zoeken',
  wat: 'Vraag rond wie hem zag. Ren niet op hem af, anders denkt hij dat het tikkertje is.',
  maak(o) {
    const [naam, c] = kies(HONDEN),
      sporen = [];
    let van = o;
    for (let i = 0; i < 2 + (o.n > 2); i++) {
      const p = adres(van.x, van.z, 70, 150, [o, ...sporen]);
      sporen.push(p);
      van = p;
    }
    const eind = adres(van.x, van.z, 60, 130, [o, ...sporen]);
    return {
      naam,
      c,
      sporen,
      eind,
      intro: `${naam} is weg! De deur stond open en hij heeft een vrije middag genomen. Vraag bij ${sporen[0].naam}.`,
    };
  },
  begin(j) {
    const d = j.d;
    j.f = 0;
    j.i = 0;
    j.weg = 0;
    j.getuigen = d.sporen.map(p => {
      const s = vrij(p.x, p.z, 0.5, 8);
      return persoon(s.x, s.z);
    });
    heen(d.sporen[0]);
  },
  stap(j, dt, T_) {
    const d = j.d;
    if (j.f === 0) {
      const p = j.getuigen[j.i];
      kijk(p, pl.x, pl.z);
      heen(d.sporen[j.i]);
      T_.push([p.x, p.z, 1.6, 1, 1]);
      if (bij(p, 4))
        knop(j, 'Heb je een hond gezien?', () => {
          const n = d.sporen[j.i + 1] || d.eind,
            z = kies(GEZIEN).replace('{w}', windstreek(n.x - p.x, n.z - p.z));
          zeg(p, z, 6);
          ui.toast(
            j.i + 1 < d.sporen.length ? `Vraag verder bij ${n.naam}` : `Zoek rond ${n.naam}. Luister naar geblaf`,
            'spoor' + j.i
          );
          sfx.tick();
          if (++j.i >= d.sporen.length) {
            j.f = 1;
            const s = hoekje(d.eind);
            j.dier = { x: s.x, z: s.z, c: d.c, h: Math.random() * 6, v: 0 };
            heen(d.eind);
          }
        });
      return;
    }
    const h = j.dier,
      dist = ver(h);
    if (j.f === 1) {
      if (dist > 10) {
        T_.push([d.eind.x, d.eind.z, 7, 0.5, 1]);
        if (dist < 40 && (j.blaf = (j.blaf || 0) - dt) < 0) {
          j.blaf = 4.5;
          zeg(h, 'Woef!', 2);
          sfx.tick();
        }
      } else {
        heen(null);
        j.f = 2;
        zeg(h, 'Woef?', 2);
        ui.toast(`Daar is ${d.naam}! Rustig lopen, niet rennen`, 'daar');
      }
    } else if (j.f === 2) {
      heen(null);
      if (j.naar) {
        if (loop(h, j.naar.x, j.naar.z, dt, 6) < 0.3) j.naar = null;
      } else if (dist < 7 && Math.abs(pl.v) > 3.4 && j.weg < 3) {
        j.weg++;
        j.naar = vrij(
          h.x + ((h.x - pl.x) / dist) * 16 + (Math.random() - 0.5) * 8,
          h.z + ((h.z - pl.z) / dist) * 16 + (Math.random() - 0.5) * 8,
          0.5,
          20
        );
        zeg(h, 'Woef woef!', 2);
        ui.toast(
          j.weg < 3 ? `${d.naam} denkt dat het een spelletje is. Lopen!` : 'Nog een keer en hij is moe. Lopen!',
          'ren' + j.weg
        );
      } else {
        h.v = 0;
        kijk(h, pl.x, pl.z);
        if (dist < 2.2 && (pl.mode === 'walk' || Math.abs(pl.v) < 2)) {
          j.f = 3;
          j.spoor = new Spoor(h.x, h.z);
          zeg(h, 'Woef!', 2);
          sfx.win?.();
          ui.toast(`${d.naam} gaat met je mee. Breng hem naar huis`, 'mee');
        }
      }
    } else {
      j.spoor.stap(pl.x, pl.z);
      const q = j.spoor.terug(pl.mode === 'walk' ? 1.6 : 4);
      loop(h, q.x, q.z, dt, pl.mode === 'walk' ? 7.5 : 11);
      heen(d);
      T_.push([d.x, d.z, 2.2, 1, 2]);
      if (bij(d, 6) && ver(h) < 8)
        klaar(
          j,
          70 + d.sporen.length * 30 - j.weg * 8,
          j.weg
            ? `${d.naam}! Je bent helemaal buiten adem. Jullie allebei.`
            : `${d.naam} is thuis. Hij doet alsof hij nooit weg is geweest.`
        );
    }
  },
  hud(j) {
    const d = j.d;
    return j.f === 0
      ? { d: `Vraag bij ${d.sporen[j.i].naam}`, s: `${j.i + 1}/${d.sporen.length}`, dist: ver(j.getuigen[j.i]) }
      : j.f === 1
        ? { d: `Zoek rond ${d.eind.naam}`, s: 'Woef?' }
        : j.f === 2
          ? { d: `Loop rustig naar ${d.naam}`, s: '', dist: ver(j.dier) }
          : { d: `Breng ${d.naam} naar huis`, s: '', dist: ver(d) };
  },
  teken(j, pen) {
    if (j.f === 0) j.getuigen.slice(j.i).forEach(p => pen.mens(p));
    if (j.dier) pen.dier(j.dier);
  },
};

const GRAAD = [
  [8, 'Gloeiend heet'],
  [20, 'Heet'],
  [38, 'Warm'],
  [70, 'Lauw'],
  [1e9, 'Koud'],
];
export const kat = {
  id: 'kat',
  titel: 'De kat zoeken',
  waar: 'huis',
  wie: ['Het kattenbaasje', 'Een buurjongen', 'Mevrouw in pantoffels'],
  keten: 'eenden',
  act: 'zwaai',
  knop: 'De kat gaan zoeken',
  wat: 'Geen aanwijzingen, wel warm en koud. Ergens in de buurt zit ze heel tevreden te zijn.',
  maak(o) {
    const [naam, c] = kies(KATTEN);
    return {
      naam,
      c,
      mis: Math.random() < 0.4,
      intro: `${naam} is al sinds het ontbijt zoek. Ze zit nooit verder dan een paar straten. Volg je gevoel: warm of koud.`,
    };
  },
  begin(j) {
    const d = j.d;
    j.doelen = [];
    const plek = () => {
      const a = adres(d.x, d.z, 60, 100 + niveau('kat') * 35, j.doelen);
      const s = hoekje(a, 7);
      j.doelen.push(a);
      return { x: s.x, z: s.z, h: Math.random() * 6, v: 0, s: 0.55, c: d.c };
    };
    j.plek = plek;
    j.dier = plek();
    j.oud = 1e9;
    j.trend = '';
    j.gevonden = false;
    heen(null);
  },
  stap(j, dt, T_) {
    const d = j.d;
    if (j.gevonden) {
      heen(d);
      T_.push([d.x, d.z, 2.2, 1, 2]);
      if (bij(d, 6))
        klaar(
          j,
          90 + afst(d, j.dier) * 0.2 - Math.min(30, j.t / 10),
          `${d.naam}! Ze kijkt alsof wíj al die tijd zoek waren.`
        );
      return;
    }
    const h = j.dier,
      a = ver(h);
    if ((j.meet = (j.meet || 0) - dt) < 0) {
      j.meet = 1.2;
      j.trend = a < j.oud - 1.5 ? 'warmer' : a > j.oud + 1.5 ? 'kouder' : j.trend;
      j.oud = a;
    }
    if (a < 24 && (j.miauw = (j.miauw || 0) - dt) < 0) {
      j.miauw = 3.5;
      zeg(h, a < 10 ? 'Miauw!' : 'Miauw?', 1.8);
      sfx.tick();
    }
    if (bij(h, 2.6))
      knop(j, 'De kat optillen', () => {
        if (d.mis) {
          d.mis = false;
          zeg(h, 'Miauw. (Ik ben Sjors.)', 4);
          ui.toast(`Dit is Sjors van de buren. ${d.naam} heeft een andere snuit. Verder zoeken`, 'sjors');
          j.sjors = h;
          j.dier = j.plek();
          j.oud = 1e9;
          j.trend = '';
          return;
        }
        j.gevonden = true;
        sfx.win?.();
        ui.toast(`Gevonden! ${d.naam} mag in je armen. Terug naar huis`, 'gevonden');
      });
  },
  hud(j) {
    if (j.gevonden) return { d: `Breng ${j.d.naam} thuis`, s: '', dist: ver(j.d) };
    const a = ver(j.dier),
      g = GRAAD.find(q => a < q[0])[1];
    return { d: j.trend ? `Zoek ${j.d.naam}, je wordt ${j.trend}` : `Zoek ${j.d.naam}`, s: g, low: false };
  },
  teken(j, pen) {
    if (j.sjors) pen.dier(j.sjors);
    if (j.gevonden) {
      const a = pl.h;
      pen.dier(
        Object.assign((j.arm ||= { s: 0.5, c: j.d.c, v: 0 }), {
          x: pl.x + Math.cos(a) * 0.35,
          z: pl.z - Math.sin(a) * 0.35,
          y: pl.y + 0.75,
          h: a,
        })
      );
    } else pen.dier(j.dier);
  },
};

export const eenden = {
  id: 'eenden',
  titel: 'Eenden overzetten',
  waar: 'water',
  wie: ['De eendenfluisteraar', 'Een meisje met brood', 'De man van het park'],
  keten: 'hond',
  knop: 'De eenden naar het water brengen',
  wat: 'Loop rustig voorop, dan volgen ze. Ren je, dan blijven ze verbaasd staan.',
  maak(o) {
    /* eerst water zoeken, dan de eenden daar een stukje vandaan neerzetten */
    const w = waterBij(o.x, o.z, 20, 300) || waterBij(o.x, o.z, 300, 900);
    if (!w) return null;
    let start = null,
      pad = null;
    for (let t = 0; t < 5 && !pad; t++) {
      start = adres(w.x, w.z, 60, 170);
      const r = navigate(start.x, start.z, w.x, w.z, () => true);
      if (r && r.len > 45 && r.len < 420) pad = r;
    }
    if (!pad) return null;
    const n = 3 + o.n;
    return {
      water: w,
      start,
      n,
      len: pad.len,
      intro: `Moeder eend wil met ${n} kuikens naar ${w.naam}. Ze volgt iedereen die rustig loopt. Jou dus, als je rustig loopt.`,
    };
  },
  begin(j) {
    const s = vrij(j.d.start.x, j.d.start.z, 0.5, 8);
    j.ma = { x: s.x, z: s.z, h: 0, v: 0 };
    j.kuikens = Array.from({ length: j.d.n }, (_, i) => ({ x: s.x - 0.5 * (i + 1), z: s.z, h: 0, v: 0 }));
    j.spoor = new Spoor(s.x, s.z);
    j.f = 0;
    j.schrik = 0;
    j.kwijt = 0;
    heen(j.ma);
  },
  stap(j, dt, T_) {
    const ma = j.ma,
      a = ver(ma),
      snel = Math.abs(pl.v);
    if (j.f === 0) {
      T_.push([ma.x, ma.z, 2, 1, 1]);
      if (a < 5) {
        j.f = 1;
        j.spoor = new Spoor(ma.x, ma.z);
        zeg(ma, 'Kwak.', 2);
        sfx.kwak?.();
        ui.toast('Ze kijken je aan. Loop rustig naar het water', 'kwak');
        heen(j.d.water);
      }
      return;
    }
    j.spoor.stap(pl.x, pl.z);
    heen(j.d.water);
    T_.push([j.d.water.x, j.d.water.z, 3, 1, 1]);
    if (snel > 4.2 && a < 14) {
      if (j.schrik <= 0) {
        zeg(ma, 'KWAK!', 2);
        sfx.kwak?.();
        ui.toast('Te snel! Moeder eend houdt niet van haast', 'kwak2');
        j.kwijt++;
      }
      j.schrik = 2.5;
    }
    j.schrik -= dt;
    ma.v = 0;
    if (j.schrik <= 0 && a > 2 && a < 16) {
      const q = j.spoor.terug(2);
      loop(ma, q.x, q.z, dt, Math.min(2.6, a));
    } else if (a >= 16 && (j.roep = (j.roep || 0) - dt) < 0) {
      j.roep = 4;
      zeg(ma, 'Kwak?', 2);
      sfx.kwak?.();
    }
    let voor = ma;
    for (const k of j.kuikens) {
      const d = Math.hypot(voor.x - k.x, voor.z - k.z);
      k.v = 0;
      if (d > 0.55) loop(k, voor.x, voor.z, dt, Math.min(3.4, (d - 0.45) * 3));
      voor = k;
    }
    if (Math.hypot(ma.x - j.d.water.x, ma.z - j.d.water.z) < 7) {
      sfx.kwak?.();
      klaar(
        j,
        60 + j.d.n * 10 + j.d.len * 0.1 + (j.kwijt ? 0 : 30),
        j.kwijt
          ? 'Ze zijn er. Moeder eend geeft je een zes, met een toelichting.'
          : 'Alle kuikens in het water. Moeder eend knikt naar je. Dat doet ze niet vaak.'
      );
    }
  },
  hud(j) {
    return j.f === 0
      ? { d: 'Ga naar de eenden', s: `${j.d.n} kuikens`, dist: ver(j.ma) }
      : {
          d: `Loop voorop naar ${j.d.water.naam}`,
          s: j.schrik > 0 ? 'Wacht' : ver(j.ma) > 16 ? 'Terug' : '',
          low: j.schrik > 0 || ver(j.ma) > 16,
          dist: Math.hypot(j.d.water.x - pl.x, j.d.water.z - pl.z),
        };
  },
  teken(j, pen, bird) {
    pen.vogel(bird, j.ma, 1.3);
    for (const k of j.kuikens) pen.vogel(bird, k, 0.55);
  },
};
