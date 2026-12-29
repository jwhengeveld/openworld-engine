// Met mensen: iemand thuisbrengen, een toerist de weg wijzen, een foto maken, een optocht leiden en de markt opbouwen.
import { ground } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { navigate, streetAt, nearest } from '../../engine/wereld/net.js';
import { adres, vrij, kanStaan, langs, afst, kies, hussel, bekend, winkels, windstreek, meters } from './plaatsen.js';
import { persoon, kijk, loop, Spoor, zeg, vraag, flits } from './beeld.js';
import { klaar, mislukt, dicht, ver, bij, knop, heen } from './basis.js';

const PRAAT = [
  'Vroeger was dit allemaal weiland. Zegt mijn opa, die nooit vroeger wil zeggen.',
  'Ik ben niet verdwaald. Ik was op een langere route.',
  'Weet jij waarom de stoeptegels altijd net wiebelen als het geregend heeft?',
  'Als we een bankje zien, wil ik er niet op. Ik wil alleen weten dat het er is.',
  'Ik had vanmorgen één sok aan. Nu twee. Een goede dag.',
  'Kijk, daar woont iemand met drie vogelhuisjes. Ambitieus.',
  'Mijn boodschappen heb ik thuis. Ik hoop dat ze daar nog zijn.',
];
export const thuis = {
  id: 'thuis',
  titel: 'Even thuisbrengen',
  waar: 'huis',
  wie: ['Oma Riet', 'Meneer Van Dalen', 'Een jongetje met een rugzak'],
  keten: 'bezorg',
  act: 'zwaai',
  knop: 'Iemand thuisbrengen',
  wat: 'Loop samen op. Niet te ver vooruit, en onderweg even luisteren.',
  maak(o) {
    const huis = adres(o.x, o.z, 90, 200 + o.n * 40);
    return { huis, plu: Math.random() < 0.4, intro: `Wil je met me mee lopen naar ${huis.naam}? Alleen is zo stil.` };
  },
  begin(j) {
    j.man = persoon(j.d.x, j.d.z, { fig: j.d.wie === 'Een jongetje met een rugzak' ? 'mk01' : undefined, sp: 3.4 });
    j.spoor = new Spoor(j.man.x, j.man.z);
    j.f = 0;
    j.doel = j.d.huis;
    j.zin = 6;
    j.gewacht = 0;
    j.praat = hussel([...PRAAT]);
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
        zeg(k, pl.mode !== 'walk' ? 'Ik loop liever. Stap je uit?' : 'Wacht eens even, ik heb korte benen!', 3);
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
      zeg(k, `Mijn paraplu! Die ligt nog bij ${j.terug.naam}.`, 6);
      sfx.tick();
    }
    if (j.f === 1 && bij(j.doel, 4) && afst(k, j.doel) < 8) {
      j.f = 2;
      j.doel = j.d.huis;
      zeg(k, 'Daar is hij. Nu naar huis, voor het droog blijft.', 4);
      sfx.ok();
    }
    if (j.f !== 1 && bij(j.d.huis, 5) && afst(k, j.d.huis) < 8)
      klaar(
        j,
        40 + afst(j.d, j.d.huis) * 0.2 + (j.gewacht ? 0 : 30),
        j.gewacht
          ? 'Thuis! De volgende keer neem ik skeelers mee.'
          : 'Thuis! En je bent geen moment weggelopen. Koekje?'
      );
  },
  hud(j) {
    return {
      d: j.f === 1 ? `Eerst de paraplu: ${j.doel.naam}` : `Samen naar ${j.doel.naam}`,
      s: pl.mode !== 'walk' ? 'Te voet' : ver(j.man) > 17 ? 'Wacht' : '',
      low: ver(j.man) > 17,
      dist: ver(j.doel),
    };
  },
  teken(j, pen) {
    pen.mens(j.man);
  },
};

const AFSTANDEN = [
  [120, 'Twee minuten: nog geen 150 meter'],
  [320, 'Een flink eindje: rond de 300 meter'],
  [1e9, 'Ver: meer dan 450 meter'],
];
export const wijzen = {
  id: 'wijzen',
  titel: 'De weg wijzen',
  waar: 'huis',
  wie: ['Een toerist', 'Een meneer met een papieren kaart', 'Een verdwaalde bezorger'],
  keten: 'foto',
  act: 'zwaai',
  knop: 'De weg wijzen',
  wat: 'Drie vragen over waar iets is. Kijk op de kaart als je wilt: dat doet iedereen.',
  maak(o) {
    const P = [...bekend(o.x, o.z, 90, 900).slice(0, 4), ...winkels(o.x, o.z, 90, 700).slice(0, 4)];
    while (P.length < 3) {
      const a = adres(o.x, o.z, 90, 600, P);
      P.push(a);
    }
    return { P: hussel(P).slice(0, 3), intro: 'Pardon, ik ben hier nieuw. Weet jij de weg? Ik heb drie vragen.' };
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
      richting = windstreek(p.x - d.x, p.z - d.z);
    if (j.v === 0) {
      const R = [
          'het noorden',
          'het noordoosten',
          'het oosten',
          'het zuidoosten',
          'het zuiden',
          'het zuidwesten',
          'het westen',
          'het noordwesten',
        ],
        i = R.indexOf(richting),
        opt = hussel([richting, R[(i + 3) % 8], R[(i + 5) % 8]]);
      vraag(
        d.wie,
        `Welke kant is ${p.naam} op, vanaf hier?`,
        opt.map(t => t.replace('het ', 'Naar het ')),
        k => this.antwoord(j, opt[k] === richting, `Het is naar ${richting}.`)
      );
    } else {
      const goed = AFSTANDEN.findIndex(a => dist < (a[0] === 120 ? 180 : a[0] === 320 ? 420 : 1e9));
      vraag(
        d.wie,
        `En hoe ver is dat ongeveer?`,
        AFSTANDEN.map(a => a[1]),
        k => this.antwoord(j, k === goed, `Het is ${meters(dist)}.`)
      );
    }
  },
  antwoord(j, goed, hoe) {
    if (goed) {
      j.goed++;
      sfx.ok();
      zeg(j.man, kies(['Dank je!', 'Wat handig, een mens die het weet.', 'Ik noteer het.']), 3);
    } else {
      sfx.tick();
      zeg(j.man, `Hm. ${hoe} Dat zag ik op de achterkant van mijn kaart.`, 4);
    }
    j.v ^= 1;
    if (!j.v) j.i++;
    j.pauze = 1.6;
  },
  stap(j, dt, T_) {
    kijk(j.man, pl.x, pl.z);
    T_.push([j.d.x, j.d.z, 1.4, 0.6, 1]);
    if (!dicht(j.d, 14)) return mislukt(j, 'De toerist is inmiddels zelf op pad gegaan. Dat wordt nog wat.');
    if (j.pauze > 0 && (j.pauze -= dt) <= 0) {
      if (j.i < j.d.P.length) this.stel(j);
      else if (j.goed >= 4)
        klaar(
          j,
          30 + j.goed * 20,
          j.goed === 6
            ? 'Alle zes goed! Ben jij soms de stadsplattegrond?'
            : `${j.goed} van de 6 goed. Ik kom er wel, via een mooie omweg.`
        );
      else mislukt(j, `${j.goed} van de 6 goed. De toerist gaat toch maar naar de tramhalte vragen.`);
    }
  },
  hud(j) {
    return { d: `Vraag ${Math.min(6, j.i * 2 + j.v + 1)} van 6`, s: `${j.goed} goed` };
  },
  teken(j, pen) {
    pen.mens(j.man);
  },
};

export const foto = {
  id: 'foto',
  titel: 'De fotowedstrijd',
  waar: 'huis',
  wie: ['De fotoclub', 'De redacteur van de wijkkrant'],
  keten: 'wijzen',
  knop: 'Meedoen met de fotowedstrijd',
  wat: 'Een raadsel, geen route. Vind de plek en druk af. Hoe minder hulp, hoe mooier de prijs.',
  maak(o) {
    let p = bekend(o.x, o.z, 90, 400 + o.n * 200)[0];
    if (p) p.soort = 'plek';
    else {
      p = adres(o.x, o.z, 100, 400);
      p.soort = 'huis';
    }
    const s = streetAt(p.x, p.z) || p.straat || '',
      d = Math.hypot(p.x - o.x, p.z - o.z);
    return {
      p,
      straat: s,
      raad: `De foto moet ${meters(d)} richting ${windstreek(p.x - o.x, p.z - o.z)} genomen worden${s ? `, in een straat die met een ${s[0].toUpperCase()} begint` : ''}.`,
      intro: 'Wij zoeken de mooiste foto. Waar? Dat is de wedstrijd. Luister goed naar het raadsel.',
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
      ui.toast(`Tip: het is aan de ${d.straat}`, 'tip1');
      sfx.tick();
    }
    if (j.tips < 2 && j.t > 95) {
      j.tips = 2;
      ui.toast(`Laatste tip: ${p.naam}. De weg staat op je kaart`, 'tip2');
      sfx.tick();
    }
    if (j.tips >= 2) {
      heen(p);
      T_.push([p.x, p.z, 3, 0.7, 1]);
    }
    if (dicht(p, r) && (pl.mode === 'walk' || Math.abs(pl.v) < 4))
      knop(j, 'Foto maken', () => {
        flits();
        sfx.tick();
        klaar(
          j,
          160 - j.tips * 50 + afst(d, p) * 0.05,
          j.tips
            ? 'Mooie foto. De jury vond de tip op je lens wel zichtbaar.'
            : 'Zonder één tip! De jury is stil, en die zijn nooit stil.'
        );
      });
  },
  hud(j) {
    return { d: j.d.raad.replace('De foto moet ', 'Zoek de plek: ').replace(' genomen worden', ''), s: '' };
  },
};

export const optocht = {
  id: 'optocht',
  titel: 'De optocht',
  waar: 'huis',
  wie: ['De voorzitter van de optocht', 'De tamboer-maître'],
  keten: 'markt',
  act: 'zwaai',
  knop: 'De optocht voorgaan',
  wat: 'Jij loopt voorop. Niet te snel en niet te langzaam, en de hele route volgen.',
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
      intro: `De hele buurt staat klaar en niemand weet de weg. Loop jij voorop naar ${eind.naam}? Rustig tempo, we hebben een tuba.`,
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
      if (v > 0.5) buiten = 'Stil staan! De eend steekt over';
      if (j.wacht <= 0) ui.toast('De eend is over. Verder!', 'eendweg');
    } else if (pl.mode !== 'walk') buiten = 'Een optocht loopt. Stap uit';
    else if (v > 4) buiten = 'Te snel! De tuba kan dit niet bijhouden';
    else if (v < 0.6) {
      j.stil += dt;
      if (j.stil > 3) buiten = 'Te langzaam: de voorste begint aan zijn boterham';
    } else j.stil = 0;
    const verWeg = ver(j.L[0]) > 16;
    if (verWeg && !buiten) buiten = 'De optocht is je kwijt';
    j.klacht = buiten;
    if (j.t > 3) j.stem = Math.max(0, Math.min(100, j.stem + (buiten ? -9 : 3) * dt));
    if (buiten && (j.roep = (j.roep || 0) - dt) < 0) {
      j.roep = 5;
      zeg(j.L[0], buiten, 3);
    }
    if (!buiten && !(j.wacht > 0) && (j.hoorn = (j.hoorn || 0) - dt) < 0) {
      j.hoorn = 6 + Math.random() * 4;
      zeg(
        j.L[2 + ((Math.random() * 4) | 0)],
        kies(['Toet!', 'Boem!', 'Tadaa!', 'Waar is de koek?', 'Leve de voorste!']),
        2
      );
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
        ui.toast('Stop! Er steekt een eend over', 'eend');
      }
      if (j.i >= P.length)
        return klaar(
          j,
          40 + j.d.len * 0.2 + j.stem * 0.8,
          j.stem > 80
            ? 'Wat een optocht! Er staat morgen een foto van jou in het krantje, onscherp.'
            : 'We zijn er. De tuba is er ook, iets later.'
        );
    }
    if (j.stem <= 0) mislukt(j, 'De optocht is uiteengevallen bij de snackbar. Volgend jaar beter.');
  },
  hud(j) {
    return {
      d: j.klacht || `Voorop naar ${j.d.eind.naam}`,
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
};

const KRAMEN = [
  ['kaas', 'Kaas'],
  ['bloemen', 'Bloemen'],
  ['vis', 'Haring'],
  ['wafels', 'Stroopwafels'],
];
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
export const markt = {
  id: 'markt',
  titel: 'De markt opbouwen',
  waar: 'huis',
  wie: ['De marktmeester', 'De kaasboer'],
  keten: 'ijs',
  knop: 'De markt helpen opbouwen',
  wat: 'Elke kist hoort bij zijn kraam. Kijk goed wat er op de toonbank staat. Rennen met kisten eindigt op de grond.',
  maak(o) {
    const p = plein(o);
    return (
      p && {
        ...p,
        n: 6 + o.n * 2,
        intro: 'De kramen staan, de spullen niet. Elke kist naar de goede kraam, en loop ermee, ren niet.',
      }
    );
  },
  begin(j) {
    j.kramen = hussel([...KRAMEN]).map((k, i) => ({ ...j.d.L[i], id: k[0], naam: k[1], n: 1 }));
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
      ui.toast(`Kist ${h[1].toLowerCase()} gevallen! Hij ligt weer op de stapel`, 'val');
      return;
    }
    if (!h) {
      heen(s);
      T_.push([s.x, s.z, 1.6, 1, 1]);
      if (bij(s, 3.5) && j.kist.length)
        knop(j, `Kist pakken: ${j.kist.at(-1)[1].toLowerCase()}`, () => {
          j.hand = j.kist.pop();
          sfx.schuif?.();
          zeg(j.man, kies(['Voorzichtig!', 'Die is zwaar van de verwachtingen.', 'Niet schudden.']), 2.5);
        });
      return;
    }
    heen(null);
    for (const k of j.kramen) T_.push([k.x, k.z, 1, 0.5, 1]);
    let k = j.kramen[0];
    for (const q of j.kramen) if (ver(q) < ver(k)) k = q;
    if (!bij(k, 2.4)) return;
    knop(j, 'Kist neerzetten', () => {
      if (k.id !== h[0]) {
        j.fout++;
        sfx.bad?.();
        ui.toast(`Dat is de kraam met ${k.naam.toLowerCase()}. Jij hebt ${h[1].toLowerCase()}`, 'fout' + j.fout);
        return;
      }
      j.hand = null;
      k.n++;
      j.gedaan++;
      sfx.ok();
      if (j.gedaan >= j.d.n)
        klaar(
          j,
          40 + j.d.n * 12 + Math.max(0, 60 - j.fout * 20),
          j.fout
            ? 'De markt staat. Er ligt nog één haring tussen de tulpen, dat merkt niemand.'
            : 'Alles op zijn plek. Je mag een stroopwafel proeven. Eén.'
        );
    });
  },
  hud(j) {
    return {
      d: j.hand ? `Breng de kist ${j.hand[1].toLowerCase()} naar de goede kraam` : 'Pak een kist van de stapel',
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
    if (j.hand) pen.ding(j.hand[0], pl.x + Math.cos(pl.h) * 0.42, pl.z - Math.sin(pl.h) * 0.42, pl.h, 1, 0.7);
    pen.mens(j.man);
  },
};
