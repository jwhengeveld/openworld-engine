// Brengen en halen: warm eten, een boodschappenlijstje, de krantenwijk, een verjaardagstaart en een verhuizing.
import { pl } from '../../engine/speler/player.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { setWeather, W } from '../../engine/beeld/sky.js';
import { live } from '../../engine/kern/live.js';
import { net } from '../../engine/wereld/net.js';
import { adres, winkels, vrij, afst, kies, hussel } from './plaatsen.js';
import { persoon, kijk, zeg } from './beeld.js';
import { niveau, klaar, mislukt, dicht, ver, bij, knop, heen, schok } from './basis.js';

const WAREN = {
  bakker: ['een warm roggebrood', 'een zak verse krentenbollen', 'twaalf saucijzenbroodjes'],
  eten: ['een pan tomatensoep', 'drie porties friet', "een doos loempia's"],
  cafe: ['vier koppen koffie', 'een appeltaart uit de oven', 'een kan warme chocolademelk'],
};
const DEUR = [
  'Precies op tijd. Mijn maag begon al te vergaderen.',
  'Heerlijk. Ik zeg tegen niemand dat ik het zelf niet gebakken heb.',
  'Dank je. De kat had al een servetje om.',
  'O, wat ruikt dat goed. Jij mag blijven bellen.',
];
const KOUD = ['Lauw. Maar het gebaar is warm.', 'Koud geworden. Dan noemen we het een salade.'];

/** iemand in de deur die het aanneemt: tekent zichzelf tot hij vertrekt */
const klant = p => {
  const s = vrij(p.x, p.z, 0.5, 8);
  return persoon(s.x, s.z, {});
};

export const bezorg = {
  id: 'bezorg',
  titel: 'Warm bezorgd',
  waar: 'winkel',
  zaken: ['bakker', 'eten', 'cafe'],
  wie: ['De bakkersjongen', 'De kok', 'Mevrouw van de toonbank'],
  keten: 'taart',
  knop: 'Iets warms bezorgen',
  wat: 'Breng het warm aan de deur. Hoe warmer, hoe meer fooi.',
  maak(o) {
    const doel = adres(o.x, o.z, 100 + o.n * 40, 260 + o.n * 80);
    const wat = kies(WAREN[o.kind] || WAREN.eten);
    return {
      doel,
      wat,
      intro: `${wat[0].toUpperCase() + wat.slice(1)} voor ${doel.naam}. Breng het voor het koud is!`,
    };
  },
  begin(j) {
    const d = j.d;
    j.doel = d.doel;
    j.t0 = Math.max(55, afst(d, j.doel) / 2.4 + 30);
    j.warm = 1;
    j.man = klant(j.doel);
    j.verhuisd = niveau('bezorg') > 1 ? Math.random() < 0.45 : Math.random() < 0.25;
    j.bui = !live.aan && Math.random() < 0.2;
    heen(j.doel);
  },
  stap(j, dt, T_) {
    if (j.bui && j.t > 14) {
      j.bui = false;
      j.weer = W.name;
      setWeather('regen', false);
      j.koud = 1.25;
      ui.toast('Het begint te regenen. Je jas eromheen!', 'bui');
    }
    j.warm -= (dt / j.t0) * (j.koud || 1);
    if (j.warm <= 0) return mislukt(j, `Steenkoud. ${j.doel.naam} heeft inmiddels boterhammen met kaas.`);
    T_.push([j.doel.x, j.doel.z, 2.4, 1, 1]);
    kijk(j.man, pl.x, pl.z);
    if (!bij(j.doel, 5)) return;
    if (j.verhuisd) {
      j.verhuisd = false;
      const n = adres(j.doel.x, j.doel.z, 70, 190, [j.d, j.doel]);
      zeg(j.man, 'Die woont hier niet meer!', 4);
      ui.toast(`Verhuisd! Nu naar ${n.naam}`, 'verhuisd');
      j.doel = n;
      j.man = klant(n);
      j.warm = Math.min(1, j.warm + afst(n, { x: pl.x, z: pl.z }) / 2.4 / j.t0);
      heen(n);
      sfx.tick();
      return;
    }
    const zin = kies(j.warm > 0.35 ? DEUR : KOUD),
      d = afst(j.d, j.doel);
    klaar(j, 30 + d * 0.12 + j.warm * 60, zin);
  },
  hud(j) {
    const p = Math.max(0, Math.round(j.warm * 100));
    return {
      d: `Naar ${j.doel.naam}, ${p > 60 ? 'dampend' : p > 30 ? 'nog warm' : 'koelt af'}`,
      s: `${p}%`,
      low: p < 25,
      dist: ver(j.doel),
    };
  },
  teken(j, pen) {
    pen.mens(j.man);
  },
  eind(j) {
    if (j.weer) setWeather(j.weer, false);
  },
};

const LIJST = {
  bakker: ['een half bruin', 'krentenbollen'],
  super: ['hagelslag', 'een pak melk', 'wc-papier'],
  drogist: ['pleisters', 'tandpasta'],
  eten: ['een bakje mayonaise', 'twee kroketten'],
  slager: ['gehakt'],
  bloemen: ['een bosje tulpen'],
  boeken: ['een puzzelboekje'],
  dier: ['een zak vogelzaad'],
  kleding: ['een paar sokken'],
  wonen: ['gloeilampjes'],
  sport: ['een tennisbal'],
  cafe: ['een zakje koffiebonen'],
  kapper: ['een potje gel'],
};
export const boodschappen = {
  id: 'boodschappen',
  titel: 'Het boodschappenlijstje',
  waar: 'huis',
  wie: ['De buurvrouw', 'Opa van nummer 3', 'De buurman'],
  keten: 'markt',
  act: 'zwaai',
  knop: 'Boodschappen doen voor de buurt',
  wat: 'Langs drie winkels in de volgorde die jij handig vindt, en dan terug.',
  maak(o) {
    const n = o.n > 2 ? 4 : 3,
      L = [],
      soorten = new Set();
    for (const w of winkels(o.x, o.z, 15, 380)) {
      if (L.length >= n) break;
      if (!LIJST[w.kind] || soorten.has(w.kind) || L.some(q => afst(q, w) < 25)) continue;
      soorten.add(w.kind);
      L.push({ x: w.x, z: w.z, naam: w.naam, kind: w.kind, wat: kies(LIJST[w.kind]) });
    }
    while (L.length < n) {
      const a = adres(o.x, o.z, 70, 260, L);
      if (L.some(q => afst(q, a) < 30) && L.length) break;
      L.push({
        x: a.x,
        z: a.z,
        naam: a.naam,
        kind: 'huis',
        wat: kies(['een ei (lenen)', 'een kopje suiker', 'de grote pan']),
      });
    }
    return L.length < 2
      ? null
      : { L, intro: `Mijn lijstje: ${L.map(q => q.wat).join(', ')}. De volgorde mag je zelf weten.` };
  },
  begin(j) {
    j.L = j.d.L.map(q => ({ ...q }));
    j.op = Math.random() < 0.4;
    j.terug = false;
    j.len = j.L.reduce((s, q, i) => s + afst(i ? j.L[i - 1] : j.d, q), 0);
  },
  stap(j, dt, T_) {
    const rest = j.L.filter(q => !q.ok);
    if (!rest.length) {
      heen(j.d);
      T_.push([j.d.x, j.d.z, 2.2, 1, 2]);
      if (bij(j.d, 5))
        klaar(
          j,
          40 + j.len * 0.08 + (j.t < j.len / 3 + 40 ? 30 : 0),
          j.op
            ? 'Alles er, zelfs met die omweg. Jij mag de volgende keer weer.'
            : 'Alles er! En geen enkele zak chips extra. Knap.'
        );
      return;
    }
    let n = rest[0];
    for (const q of rest) if (ver(q) < ver(n)) n = q;
    heen(n);
    j.n = n;
    for (const q of rest) T_.push([q.x, q.z, 1.6, q === n ? 1 : 0.5, 1]);
    for (const q of rest)
      if (bij(q, 5))
        return knop(j, q.kind === 'huis' ? `Vragen om ${q.wat}` : `Kopen: ${q.wat}`, () => {
          if (j.op && j.L.some(x => x.ok)) {
            j.op = false;
            const w =
              winkels(q.x, q.z, 30, 400, [q.kind]).find(w => !j.L.some(x => afst(x, w) < 25)) ||
              adres(q.x, q.z, 60, 220, j.L);
            ui.toast(`${q.wat[0].toUpperCase() + q.wat.slice(1)} is op. Probeer ${w.naam}`, 'op');
            Object.assign(q, { x: w.x, z: w.z, naam: w.naam });
            sfx.tick();
            return;
          }
          q.ok = true;
          sfx.kassa?.();
        });
  },
  hud(j) {
    const rest = j.L.filter(q => !q.ok);
    return rest.length
      ? {
          d: `${j.n?.wat || ''}: ${j.n?.naam || ''}`,
          s: `${j.L.length - rest.length}/${j.L.length}`,
          dist: ver(j.n || j.d),
        }
      : { d: 'Breng de tas terug', s: '', dist: ver(j.d) };
  },
};

/** huizen langs een straat met een naam: om de achttien meter, om en om links en rechts */
function wijk(x, z, n) {
  const straten = new Map();
  for (const e of net.E) {
    if (!e || !e.n || e.k < 2 || e.k === 7) continue;
    const m = e.p[0];
    if (Math.hypot(m[0] - x, m[2] - z) > 350) continue;
    const s = net.names[e.n];
    if (!s) continue;
    const q = straten.get(s) || straten.set(s, { L: 0, E: [] }).get(s);
    q.L += e.L;
    q.E.push(e);
  }
  const kan = hussel([...straten].filter(([, q]) => q.L > n * 14));
  for (const [naam, q] of kan) {
    const P = [];
    let kant = 1,
      rest = 6;
    for (const e of q.E)
      for (let i = 1; i < e.p.length; i++) {
        const a = e.p[i - 1],
          b = e.p[i],
          l = Math.hypot(b[0] - a[0], b[2] - a[2]);
        while (rest <= l) {
          const f = rest / l,
            dx = (b[0] - a[0]) / l,
            dz = (b[2] - a[2]) / l,
            o = (e.k <= 6 ? 5.5 : 3.5) * (kant = -kant);
          const p = { x: a[0] + (b[0] - a[0]) * f - dz * o, z: a[2] + (b[2] - a[2]) * f + dx * o };
          if (!P.some(h => afst(h, p) < 10)) P.push(p);
          rest += 18;
        }
        rest -= l;
      }
    if (P.length >= n) {
      const s = P.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a));
      return { naam, L: P.sort((a, b) => afst(a, s) - afst(b, s)).slice(0, n) };
    }
  }
  return null;
}
export const krant = {
  id: 'krant',
  titel: 'De krantenwijk',
  waar: 'huis',
  wie: ['De krantenbaas', 'De wijkverdeler'],
  keten: 'tijdrit',
  fig: 'ma12',
  knop: 'Een krantenwijk lopen',
  wat: 'Een straat vol brievenbussen en een klok. Je hoeft niet te stoppen: erlangs is genoeg.',
  maak(o) {
    const w = wijk(o.x, o.z, 6 + o.n * 3);
    return (
      w && {
        ...w,
        intro: `${w.L.length} kranten voor de ${w.naam}. Erlangs lopen of fietsen is genoeg, de bus doet de rest.`,
      }
    );
  },
  begin(j) {
    j.L = j.d.L.map(q => ({ ...q }));
    j.T = j.L.length * 9 + 25 + Math.hypot(j.L[0].x - pl.x, j.L[0].z - pl.z) / 3;
    j.tijd = j.T;
    j.vlucht = [];
    j.hond = Math.random() < 0.5 ? { x: j.L[3].x, z: j.L[3].z, c: [0.35, 0.2, 0.07], h: 0, v: 0 } : null;
  },
  stap(j, dt, T_) {
    j.tijd -= dt;
    const rest = j.L.filter(q => !q.ok),
      n = j.L.length - rest.length;
    for (const q of rest)
      if (dicht(q, 7.5)) {
        q.ok = true;
        j.vlucht.push({ x: pl.x, z: pl.z, naar: q, t: 0 });
        sfx.plop?.();
        break;
      }
    if (rest.length) {
      let b = rest[0];
      for (const q of rest) if (ver(q) < ver(b)) b = q;
      heen(b);
      j.n = b;
      for (const q of rest.slice(0, 4)) T_.push([q.x, q.z, 1.4, q === b ? 1 : 0.45, 1]);
    }
    if (j.hond && n >= 3) {
      const h = j.hond,
        d = ver(h);
      if (d > 2.6) {
        const s = Math.min(3.6, d) * dt;
        h.v = 3.6;
        h.h = Math.atan2(-(pl.z - h.z), pl.x - h.x);
        h.x += ((pl.x - h.x) / d) * s;
        h.z += ((pl.z - h.z) / d) * s;
        h.y = undefined;
      } else h.v = 0;
      if (!j.blaf) {
        j.blaf = 1;
        zeg({ x: h.x, z: h.z }, 'Woef!', 3);
        ui.toast('Deze hond vindt de krant ook interessant', 'hond');
      }
    }
    if (!rest.length)
      return klaar(
        j,
        40 + j.L.length * 8 + j.tijd,
        j.hond
          ? 'Alle kranten bezorgd, en de hond heeft de sportpagina gelezen.'
          : 'Alle kranten in de bus, en niet één in de heg. Meestal.'
      );
    if (j.tijd <= 0) {
      if (n >= j.L.length * 0.7)
        return klaar(j, 20 + n * 6, `${n} van de ${j.L.length}. De rest krijgt morgen twee kranten.`);
      return mislukt(j, `Maar ${n} van de ${j.L.length} bezorgd. De telefoon van de krant staat roodgloeiend.`);
    }
  },
  hud(j) {
    return {
      d: `${j.L.filter(q => q.ok).length} van ${j.L.length} kranten, ${j.d.naam}`,
      time: j.tijd,
      low: j.tijd < 20,
      dist: j.n && ver(j.n),
    };
  },
  teken(j, pen) {
    for (const v of j.vlucht) {
      v.t += 0.045;
      const f = Math.min(1, v.t);
      pen.ding(
        'krant',
        v.x + (v.naar.x - v.x) * f,
        v.z + (v.naar.z - v.z) * f,
        v.t * 9,
        f < 1 ? 0.5 + Math.sin(f * Math.PI) * 1.6 : 0.04
      );
    }
    if (j.vlucht.length > 2) j.vlucht.shift();
    if (j.hond) pen.dier(j.hond);
  },
};

export const taart = {
  id: 'taart',
  titel: 'De verjaardagstaart',
  waar: 'winkel',
  zaken: ['bakker', 'super'],
  wie: ['De banketbakker', 'De taartenmevrouw'],
  keten: 'optocht',
  knop: 'Een taart heel overbrengen',
  wat: 'Niet rennen, niet hard remmen, niet tegen paaltjes. Binnen de tijd én heel.',
  maak(o) {
    const doel = adres(o.x, o.z, 140 + o.n * 30, 320 + o.n * 60);
    const jaar = 6 + ((Math.random() * 85) | 0);
    return {
      doel,
      jaar,
      intro: `Een taart met drie lagen voor ${doel.naam}: ${jaar} kaarsjes, nou ja, eentje. Rustig aan!`,
    };
  },
  begin(j) {
    j.doel = j.d.doel;
    j.heel = 100;
    j.tijd = Math.max(80, afst(j.d, j.doel) / 1.7 + 30);
    j.man = klant(j.doel);
    j.wissel = niveau('taart') > 1 && Math.random() < 0.5;
    heen(j.doel);
  },
  stap(j, dt, T_) {
    const g = schok(j, dt),
      v = Math.abs(pl.v);
    j.tijd -= dt;
    if (j.t > 1.5) {
      if (pl.mode !== 'walk' && g > 3.2) j.heel -= (g - 3.2) * dt * 5;
      if (pl.mode === 'walk' && v > 4) {
        j.heel -= (v - 4) * dt * 2.4;
        if (!j.ren) {
          j.ren = 1;
          ui.toast('Niet rennen met taart!', 'ren');
        }
      }
    }
    if (j.heel < 40) return mislukt(j, 'Het is nu een toetje. Een heel groot toetje, in een doos.');
    if (j.tijd <= 0) return mislukt(j, 'Het feest is voorbij. Ze hebben met een eierkoek gezongen.');
    T_.push([j.doel.x, j.doel.z, 2.4, 1, 1]);
    kijk(j.man, pl.x, pl.z);
    if (j.wissel && ver(j.doel) < afst(j.d, j.doel) * 0.5) {
      j.wissel = false;
      const n = adres(j.doel.x, j.doel.z, 60, 160, [j.d, j.doel]);
      ui.toast(`Berichtje: het feest is bij de overburen, ${n.naam}`, 'wissel');
      j.doel = n;
      j.man = klant(n);
      j.tijd += afst({ x: pl.x, z: pl.z }, n) / 2;
      heen(n);
      sfx.ring?.();
    }
    if (bij(j.doel, 5))
      klaar(
        j,
        50 + afst(j.d, j.doel) * 0.1 + (j.heel - 40) * 1.2,
        j.heel > 90
          ? 'Geen kreukje! Jij mag volgend jaar weer, dan is het een toren.'
          : 'Een beetje scheef, maar dat was de taart van vorig jaar ook.'
      );
  },
  bots(j, v) {
    if (v > 2) {
      j.heel -= v * 2.5;
      ui.toast('Au, de slagroom!', 'au');
    }
  },
  hud(j) {
    return {
      d: `Taart naar ${j.doel.naam}, ${Math.round(j.heel)}% heel`,
      time: j.tijd,
      low: j.heel < 60 || j.tijd < 20,
      dist: ver(j.doel),
    };
  },
  teken(j, pen) {
    pen.mens(j.man);
    const a = pl.h,
      h = pl.mode === 'car' ? 1.6 : 1.02,
      f = pl.mode === 'walk' ? 0.38 : pl.mode === 'bike' ? 0.6 : -0.2;
    pen.ding('taart', pl.x + Math.cos(a) * f, pl.z - Math.sin(a) * f, a, h, pl.mode === 'walk' ? 0.75 : 1);
  },
};

const SPULLEN = [
  'de lamp van oma',
  'een doos vol sokken',
  'de cactus',
  'het aquarium (zonder vissen)',
  'drie dozen puzzels',
  'de schemerlamp',
  'een doos met opschrift DIVERSEN',
  'het verzameld serviesgoed',
];
export const verhuizen = {
  id: 'verhuizen',
  titel: 'De verhuizing',
  waar: 'huis',
  wie: ['De verhuizer', 'Meneer met de dozen', 'De nieuwe buurvrouw'],
  keten: 'boodschappen',
  knop: 'Helpen verhuizen',
  wat: 'Dozen van het ene huis naar het andere. Te voet passen er twee op je arm, op de fiets drie, in de auto vier.',
  maak(o) {
    const naar = adres(o.x, o.z, 80, 200 + o.n * 40);
    const n = 3 + o.n;
    return {
      naar,
      n,
      wat: hussel([...SPULLEN]).slice(0, n),
      intro: `${n} dozen naar ${naar.naam}. Op de fiets passen er drie tegelijk, zegt mijn schoonzus.`,
    };
  },
  begin(j) {
    j.hier = j.d.n;
    j.mee = 0;
    j.daar = 0;
    j.par = (j.d.n * afst(j.d, j.d.naar)) / 3 + 40;
  },
  stap(j, dt, T_) {
    const past = pl.mode === 'car' ? 4 : pl.mode === 'bike' ? 3 : 2,
      van = j.d,
      naar = j.d.naar,
      haal = j.hier > 0 && j.mee < past && (j.mee === 0 || bij(van, 6));
    const doel = haal ? van : naar;
    heen(doel);
    j.doel = doel;
    T_.push([doel.x, doel.z, 2.2, 1, 1]);
    if (bij(van, 6) && j.hier > 0 && j.mee < past)
      return knop(j, `Inladen: ${j.d.wat[j.d.n - j.hier]}`, () => {
        j.hier--;
        j.mee++;
        sfx.schuif?.();
      });
    if (bij(naar, 6) && j.mee > 0)
      return knop(j, `Uitladen (${j.mee})`, () => {
        j.daar += j.mee;
        j.mee = 0;
        sfx.plop?.();
        if (j.daar >= j.d.n)
          klaar(
            j,
            40 + j.d.n * 15 + (j.t < j.par ? 40 : 0),
            j.t < j.par
              ? 'Vlotter dan een echte verhuisploeg, en je dronk niet eens koffie.'
              : 'Alles staat er. Alleen de cactus kijkt wat verwijtend.'
          );
      });
  },
  hud(j) {
    return {
      d: j.doel === j.d ? 'Haal een doos op' : `Breng naar ${j.d.naar.naam}`,
      s: `${j.daar}/${j.d.n}`,
      dist: ver(j.doel || j.d),
    };
  },
  teken(j, pen) {
    const d = j.d;
    for (let i = 0; i < j.hier; i++)
      pen.ding('doos', d.x + 1.2 + (i % 3) * 0.55, d.z + 1 + ((i / 3) | 0) * 0.5, 0.2 * i, 0);
    for (let i = 0; i < j.daar; i++)
      pen.ding('doos', d.naar.x + 1.2 + (i % 3) * 0.55, d.naar.z + 1 + ((i / 3) | 0) * 0.5, 0.3 * i, 0);
    if (j.mee && pl.mode === 'walk')
      pen.ding('doos', pl.x + Math.cos(pl.h) * 0.4, pl.z - Math.sin(pl.h) * 0.4, pl.h, 0.95, 0.7);
    if (j.mee && pl.mode === 'bike')
      for (let i = 0; i < j.mee; i++)
        pen.ding('doos', pl.x + Math.cos(pl.h) * 0.95, pl.z - Math.sin(pl.h) * 0.95, pl.h, 0.55 + i * 0.34, 0.75);
  },
};
