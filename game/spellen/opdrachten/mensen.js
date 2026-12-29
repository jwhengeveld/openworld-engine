// Met mensen: iemand thuisbrengen, een toerist de weg wijzen, een foto maken, een optocht leiden en de markt opbouwen.
import { ground } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { navigate, streetAt, nearest } from '../../engine/wereld/net.js';
import {
  adres,
  vrij,
  kanStaan,
  langs,
  afst,
  kies,
  hussel,
  bekend,
  winkels,
  WIND,
  windNaam,
  wind,
  windstreek,
  meters,
} from './plaatsen.js';
import { persoon, kijk, loop, Spoor, zeg, vraag, flits } from './beeld.js';
import { maakSoort, klaar, mislukt, dicht, ver, bij, knop, heen } from './basis.js';
import { t as tekst } from './taal/index.js';

export const thuis = maakSoort({
  id: 'thuis',
  waar: 'huis',
  keten: 'bezorg',
  act: 'zwaai',
  maak(o) {
    const huis = adres(o.x, o.z, 90, 200 + o.n * 40);
    return { huis, plu: Math.random() < 0.4, intro: tekst('thuis.intro', { naam: huis.naam }) };
  },
  begin(j) {
    j.man = persoon(j.d.x, j.d.z, { fig: j.d.wieNr === 2 ? 'mk01' : undefined, sp: 3.4 });
    j.spoor = new Spoor(j.man.x, j.man.z);
    j.f = 0;
    j.doel = j.d.huis;
    j.zin = 6;
    j.gewacht = 0;
    j.praat = hussel(tekst.lijst('thuis.praat').slice());
    heen(j.doel);
  },
  stap(j, dt, T_) {
    const k = j.man,
      a = ver(k);
    heen(j.doel);
    T_.push([j.doel.x, j.doel.z, 2.2, 1, 2]);
    if (pl.mode === 'walk') j.spoor.stap(pl.x, pl.z);
    if (pl.mode !== 'walk' || a > 17) {
      k.v = 0;
      k.pose = 2;
      kijk(k, pl.x, pl.z);
      if ((j.roep = (j.roep || 0) - dt) < 0) {
        j.roep = 5;
        zeg(k, tekst(pl.mode !== 'walk' ? 'thuis.stapUit' : 'thuis.wacht'), 3);
        j.gewacht++;
      }
    } else if (a > 1.8) {
      const q = j.spoor.terug(1.6);
      loop(k, q.x, q.z, dt, Math.min(3.4, a));
    } else {
      k.v = 0;
      kijk(k, pl.x, pl.z);
    }
    j.zin -= dt * (k.v > 0.5 ? 1 : 0.2);
    if (j.zin < 0 && j.praat.length) {
      j.zin = 13;
      zeg(k, j.praat.pop(), 5);
    }
    if (j.d.plu && j.f === 0 && afst(k, j.doel) < afst(j.d, j.d.huis) * 0.55) {
      j.f = 1;
      j.terug = adres(k.x, k.z, 35, 80, [j.d.huis]);
      j.doel = j.terug;
      zeg(k, tekst('thuis.paraplu', { naam: j.terug.naam }), 6);
      sfx.tick();
    }
    if (j.f === 1 && bij(j.doel, 4) && afst(k, j.doel) < 8) {
      j.f = 2;
      j.doel = j.d.huis;
      zeg(k, tekst('thuis.daar'), 4);
      sfx.ok();
    }
    if (j.f !== 1 && bij(j.d.huis, 5) && afst(k, j.d.huis) < 8)
      klaar(
        j,
        40 + afst(j.d, j.d.huis) * 0.2 + (j.gewacht ? 0 : 30),
        tekst(j.gewacht ? 'thuis.klaarWacht' : 'thuis.klaar')
      );
  },
  hud(j) {
    return {
      d: tekst(j.f === 1 ? 'thuis.hud.plu' : 'thuis.hud.samen', { naam: j.doel.naam }),
      s: pl.mode !== 'walk' ? tekst('thuis.hud.voet') : ver(j.man) > 17 ? tekst('thuis.hud.wacht') : '',
      low: ver(j.man) > 17,
      dist: ver(j.doel),
    };
  },
  teken(j, pen) {
    pen.mens(j.man);
  },
});

const AFSTANDEN = [
  [120, 'wijzen.dichtbij'],
  [320, 'wijzen.eindje'],
  [1e9, 'wijzen.ver'],
];
export const wijzen = maakSoort({
  id: 'wijzen',
  waar: 'huis',
  keten: 'foto',
  act: 'zwaai',
  maak(o) {
    const P = [...bekend(o.x, o.z, 90, 900).slice(0, 4), ...winkels(o.x, o.z, 90, 700).slice(0, 4)];
    while (P.length < 3) {
      const a = adres(o.x, o.z, 90, 600, P);
      P.push(a);
    }
    return { P: hussel(P).slice(0, 3), intro: tekst('wijzen.intro') };
  },
  begin(j) {
    j.i = 0;
    j.goed = 0;
    j.v = 0;
    j.man = persoon(j.d.x, j.d.z);
    this.stel(j);
  },
  stel(j) {
    const d = j.d,
      p = d.P[j.i],
      dist = Math.hypot(p.x - d.x, p.z - d.z),
      richting = wind(p.x - d.x, p.z - d.z);
    if (j.v === 0) {
      const i = WIND.indexOf(richting),
        opt = hussel([richting, WIND[(i + 3) % 8], WIND[(i + 5) % 8]]);
      vraag(
        d.wie,
        tekst('wijzen.kant', { naam: p.naam }),
        opt.map(w => tekst('wijzen.naar', { w: windNaam(w) })),
        k => this.antwoord(j, opt[k] === richting, tekst('wijzen.misKant', { w: windNaam(richting) }))
      );
    } else {
      const goed = AFSTANDEN.findIndex(a => dist < (a[0] === 120 ? 180 : a[0] === 320 ? 420 : 1e9));
      vraag(
        d.wie,
        tekst('wijzen.hoeVer'),
        AFSTANDEN.map(([, sleutel]) => tekst(sleutel)),
        k => this.antwoord(j, k === goed, tekst('wijzen.misVer', { d: meters(dist) }))
      );
    }
  },
  antwoord(j, goed, mis) {
    if (goed) {
      j.goed++;
      sfx.ok();
      zeg(j.man, kies(tekst.lijst('wijzen.goed')), 3);
    } else {
      sfx.tick();
      zeg(j.man, mis, 4);
    }
    j.v ^= 1;
    if (!j.v) j.i++;
    j.pauze = 1.6;
  },
  stap(j, dt, T_) {
    kijk(j.man, pl.x, pl.z);
    T_.push([j.d.x, j.d.z, 1.4, 0.6, 1]);
    if (!dicht(j.d, 14)) return mislukt(j, tekst('wijzen.weg'));
    if (j.pauze > 0 && (j.pauze -= dt) <= 0) {
      if (j.i < j.d.P.length) this.stel(j);
      else if (j.goed >= 4)
        klaar(j, 30 + j.goed * 20, j.goed === 6 ? tekst('wijzen.alles') : tekst('wijzen.klaar', { n: j.goed }));
      else mislukt(j, tekst('wijzen.mis', { n: j.goed }));
    }
  },
  hud(j) {
    return { d: tekst('wijzen.hud', { n: Math.min(6, j.i * 2 + j.v + 1) }), s: tekst('wijzen.stand', { n: j.goed }) };
  },
  teken(j, pen) {
    pen.mens(j.man);
  },
});

export const foto = maakSoort({
  id: 'foto',
  waar: 'huis',
  keten: 'wijzen',
  maak(o) {
    let p = bekend(o.x, o.z, 90, 400 + o.n * 200)[0];
    if (p) p.soort = 'plek';
    else {
      p = adres(o.x, o.z, 100, 400);
      p.soort = 'huis';
    }
    const s = streetAt(p.x, p.z) || p.straat || '',
      met = {
        d: meters(Math.hypot(p.x - o.x, p.z - o.z)),
        w: windstreek(p.x - o.x, p.z - o.z),
        letter: s && s[0].toUpperCase(),
      };
    return {
      p,
      straat: s,
      raad: tekst(s ? 'foto.raadStraat' : 'foto.raad', met),
      zoek: tekst(s ? 'foto.zoekStraat' : 'foto.zoek', met),
      intro: tekst('foto.intro'),
    };
  },
  begin(j) {
    j.tips = 0;
    heen(null);
    ui.toast(j.d.raad, 'raad');
  },
  stap(j, dt, T_) {
    const d = j.d,
      p = d.p,
      r = Math.max(14, (p.straal || 0) * 0.8);
    if (j.tips === 0 && j.t > 45 && d.straat) {
      j.tips = 1;
      ui.toast(tekst('foto.tip', { straat: d.straat }), 'tip1');
      sfx.tick();
    }
    if (j.tips < 2 && j.t > 95) {
      j.tips = 2;
      ui.toast(tekst('foto.laatsteTip', { naam: p.naam }), 'tip2');
      sfx.tick();
    }
    if (j.tips >= 2) {
      heen(p);
      T_.push([p.x, p.z, 3, 0.7, 1]);
    }
    if (dicht(p, r) && (pl.mode === 'walk' || Math.abs(pl.v) < 4))
      knop(j, tekst('foto.maak'), () => {
        flits();
        sfx.tick();
        klaar(j, 160 - j.tips * 50 + afst(d, p) * 0.05, tekst(j.tips ? 'foto.klaarTip' : 'foto.klaar'));
      });
  },
  hud(j) {
    return { d: j.d.zoek, s: '' };
  },
});

export const optocht = maakSoort({
  id: 'optocht',
  waar: 'huis',
  keten: 'markt',
  act: 'zwaai',
  maak(o) {
    let eind = null,
      pad = null;
    for (let t = 0; t < 6 && !pad; t++) {
      eind = adres(o.x, o.z, 110, 240 + o.n * 50);
      const r = navigate(o.x, o.z, eind.x, eind.z, () => true);
      if (r && r.len > 90 && r.len < 650) pad = r;
    }
    if (!pad) return null;
    return {
      eind,
      P: langs(pad, 18),
      len: pad.len,
      intro: tekst('optocht.intro', { naam: eind.naam }),
    };
  },
  begin(j) {
    j.i = 0;
    j.stem = 100;
    j.spoor = new Spoor(j.d.x, j.d.z);
    j.L = Array.from({ length: 7 }, (_, i) => persoon(j.d.x - (i + 1) * 0.9, j.d.z, { act: i % 3 ? null : 'zwaai' }));
    j.eend = j.d.len > 120 && Math.random() < 0.55 ? Math.floor(j.d.P.length / 2) : -1;
    j.stil = 0;
    heen(j.d.P[0]);
  },
  stap(j, dt, T_) {
    const P = j.d.P,
      p = P[j.i],
      v = Math.abs(pl.v);
    j.spoor.stap(pl.x, pl.z);
    heen(p);
    T_.push([p.x, p.z, 2, 1, 1]);
    if (P[j.i + 1]) T_.push([P[j.i + 1].x, P[j.i + 1].z, 1.4, 0.4, 1]);
    let buiten = '';
    if (j.wacht > 0) {
      j.wacht -= dt;
      if (v > 0.5) buiten = tekst('optocht.stil');
      if (j.wacht <= 0) ui.toast(tekst('optocht.over'), 'eendweg');
    } else if (pl.mode !== 'walk') buiten = tekst('optocht.stapUit');
    else if (v > 4) buiten = tekst('optocht.snel');
    else if (v < 0.6) {
      j.stil += dt;
      if (j.stil > 3) buiten = tekst('optocht.langzaam');
    } else j.stil = 0;
    const verWeg = ver(j.L[0]) > 16;
    if (verWeg && !buiten) buiten = tekst('optocht.kwijt');
    j.klacht = buiten;
    if (j.t > 3) j.stem = Math.max(0, Math.min(100, j.stem + (buiten ? -9 : 3) * dt));
    if (buiten && (j.roep = (j.roep || 0) - dt) < 0) {
      j.roep = 5;
      zeg(j.L[0], buiten, 3);
    }
    if (!buiten && !(j.wacht > 0) && (j.hoorn = (j.hoorn || 0) - dt) < 0) {
      j.hoorn = 6 + Math.random() * 4;
      zeg(j.L[2 + ((Math.random() * 4) | 0)], kies(tekst.lijst('optocht.roep')), 2);
    }
    if (j.wacht > 0)
      for (const k of j.L) {
        k.v = 0;
        k.pose = 2;
      }
    else
      j.L.forEach((k, i) => {
        const q = j.spoor.terug(2.4 + i * 1.5),
          d = Math.hypot(q.x - k.x, q.z - k.z);
        if (d > 0.2) loop(k, q.x, q.z, dt, Math.min(4.2, d * 2));
        else {
          k.v = 0;
          k.pose = 2;
        }
      });
    if (dicht(p, 6)) {
      j.i++;
      sfx.tick();
      if (j.i === j.eend) {
        j.wacht = 4.5;
        sfx.kwak?.();
        ui.toast(tekst('optocht.eend'), 'eend');
      }
      if (j.i >= P.length)
        return klaar(j, 40 + j.d.len * 0.2 + j.stem * 0.8, tekst(j.stem > 80 ? 'optocht.klaar' : 'optocht.klaarLaat'));
    }
    if (j.stem <= 0) mislukt(j, tekst('optocht.mis'));
  },
  hud(j) {
    return {
      d: j.klacht || tekst('optocht.hud', { naam: j.d.eind.naam }),
      s: `${Math.round(j.stem)}%`,
      low: j.stem < 40,
      dist: ver(j.d.eind),
    };
  },
  teken(j, pen, bird) {
    for (const k of j.L) pen.mens(k);
    if (j.wacht > 0 && j.d.P[j.i]) {
      const q = j.d.P[j.i];
      pen.vogel(bird, (j.eb ||= { x: q.x - 3, z: q.z, v: 1, h: 0 }), 1.3);
      j.eb.x += 0.012;
    } else j.eb = null;
  },
});

const KRAMEN = ['kaas', 'bloemen', 'vis', 'wafels'],
  waar = id => tekst('kraam.' + id);
/** een strook ruimte voor vier kramen naast elkaar */
function plein(o) {
  for (let t = 0; t < 40; t++) {
    const q = nearest(o.x + (Math.random() - 0.5) * 70, o.z + (Math.random() - 0.5) * 70, () => true, 40);
    if (!q) continue;
    const dx = Math.cos(q.h || 0),
      dz = -Math.sin(q.h || 0);
    for (const kant of [4, -4, 6, -6]) {
      const L = [];
      for (let i = 0; i < 4; i++) {
        const x = q.x + dx * (i - 1.5) * 3.4 - dz * kant,
          z = q.z + dz * (i - 1.5) * 3.4 + dx * kant;
        if (kanStaan(x, z, 1.3) && Math.abs(ground(x, z).h - ground(q.x, q.z).h) < 0.6)
          L.push({ x, z, h: (q.h || 0) + (kant > 0 ? Math.PI : 0) });
      }
      if (L.length === 4) return { L, stapel: vrij(q.x + dx * 9, q.z + dz * 9, 0.8, 10) };
    }
  }
  return null;
}
export const markt = maakSoort({
  id: 'markt',
  waar: 'huis',
  keten: 'ijs',
  maak(o) {
    const p = plein(o);
    return (
      p && {
        ...p,
        n: 6 + o.n * 2,
        intro: tekst('markt.intro'),
      }
    );
  },
  begin(j) {
    j.kramen = hussel([...KRAMEN]).map((k, i) => ({ ...j.d.L[i], id: k, n: 1 }));
    const L = [];
    for (let i = 0; i < j.d.n; i++) L.push(KRAMEN[i % 4]);
    j.kist = hussel(L);
    j.hand = null;
    j.gedaan = 0;
    j.fout = 0;
    j.man = persoon(j.d.stapel.x + 1.6, j.d.stapel.z, { fig: 'ma17' });
    heen(j.d.stapel);
  },
  stap(j, dt, T_) {
    const s = j.d.stapel,
      h = j.hand;
    kijk(j.man, pl.x, pl.z);
    if (h && pl.mode === 'walk' && pl.v > 4.2) {
      j.hand = null;
      j.kist.push(h);
      j.fout++;
      sfx.plof?.();
      ui.toast(tekst('markt.val', { wat: waar(h) }), 'val');
      return;
    }
    if (!h) {
      heen(s);
      T_.push([s.x, s.z, 1.6, 1, 1]);
      if (bij(s, 3.5) && j.kist.length)
        knop(j, tekst('markt.pak', { wat: waar(j.kist.at(-1)) }), () => {
          j.hand = j.kist.pop();
          sfx.schuif?.();
          zeg(j.man, kies(tekst.lijst('markt.pas')), 2.5);
        });
      return;
    }
    heen(null);
    for (const k of j.kramen) T_.push([k.x, k.z, 1, 0.5, 1]);
    let k = j.kramen[0];
    for (const q of j.kramen) if (ver(q) < ver(k)) k = q;
    if (!bij(k, 2.4)) return;
    knop(j, tekst('markt.zet'), () => {
      if (k.id !== h) {
        j.fout++;
        sfx.bad?.();
        ui.toast(tekst('markt.fout', { kraam: waar(k.id), wat: waar(h) }), 'fout' + j.fout);
        return;
      }
      j.hand = null;
      k.n++;
      j.gedaan++;
      sfx.ok();
      if (j.gedaan >= j.d.n)
        klaar(j, 40 + j.d.n * 12 + Math.max(0, 60 - j.fout * 20), tekst(j.fout ? 'markt.klaarFout' : 'markt.klaar'));
    });
  },
  hud(j) {
    return {
      d: j.hand ? tekst('markt.breng', { wat: waar(j.hand) }) : tekst('markt.haal'),
      s: `${j.gedaan}/${j.d.n}`,
      dist: j.hand ? null : ver(j.d.stapel),
    };
  },
  teken(j, pen) {
    for (const k of j.kramen) {
      pen.ding('kraam', k.x, k.z, k.h);
      for (let i = 0; i < k.n; i++)
        pen.ding(
          k.id,
          k.x + Math.cos(k.h) * ((i % 3) - 1) * 0.6,
          k.z - Math.sin(k.h) * ((i % 3) - 1) * 0.6,
          k.h,
          0.86 + ((i / 3) | 0) * 0.25
        );
    }
    const s = j.d.stapel;
    for (let i = 0; i < Math.min(8, j.kist.length); i++)
      pen.ding('doos', s.x + (i % 3) * 0.55 - 0.55, s.z, 0, ((i / 3) | 0) * 0.42);
    if (j.hand) pen.ding(j.hand, pl.x + Math.cos(pl.h) * 0.42, pl.z - Math.sin(pl.h) * 0.42, pl.h, 1, 0.7);
    pen.mens(j.man);
  },
});
