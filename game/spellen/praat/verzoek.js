// Kleine verzoeken: binnen een minuut te doen, geen klok, geen straf als je het laat zitten. Hooguit één tegelijk.
// Iemand die iets vraagt staat soms op je pad ('Pardon!'); een vaste figuur kan het ook vragen (m.verzoek in gesprekken.js).
import { G, ground, collide } from '../../engine/kern/core.js';
import { STAD_ID } from '../../engine/kern/stad.js';
import { ui } from '../../engine/kern/melding.js';
import { S, save, addMoney } from '../../engine/kern/voortgang.js';
import { pl } from '../../engine/speler/player.js';
import { say } from '../../engine/leven/actors.js';
import { things } from '../../engine/leven/life.js';
import { shops, inside } from '../../engine/wereld/shops.js';
import { streetAt } from '../../engine/wereld/net.js';
import { sfx } from '../../engine/geluid/audio.js';
import { puff } from '../../engine/effect/fx.js';
import { goTo } from '../game.js';
import { praat, actief, mem, bewaar, tik, bezig, metWie, kiezend } from './praat.js';
import { figuren, maakFiguur, stapFiguur, willekeurig, stoep, waterkant, kijk, inUren } from './figuren.js';

const pick = a => a[(Math.random() * a.length) | 0],
  schud = a =>
    a
      .map(v => [Math.random(), v])
      .sort((p, q) => p[0] - q[0])
      .map(v => v[1]);
let taak = null,
  vrager = null,
  el = null,
  volgende = 40;
/** de figuur die even verschijnt om iets te vragen */
export const voorbijganger = { f: null, zoek: (a, b) => willekeurig(a, b) };
export const taakRegel = t => {
  if (el) {
    if (el.textContent !== t) el.textContent = t;
    el.hidden = !t;
  }
};

export function bouwVerzoek() {
  el = document.createElement('div');
  el.id = 'praat-taak';
  el.hidden = true;
  (document.getElementById('links') || document.getElementById('hud') || document.body).append(el);
  const f = (vrager = maakFiguur('vraag', 40, { naam: 'iemand', uren: [7, 23] }));
  f.los = true;
  f.weg = true;
  figuren.push(f);
  voorbijganger.f = f;
  f.wie = { h: f.h, naam: 'Voorbijganger' };
  things.push({
    get x() {
      return f.h.x;
    },
    get z() {
      return f.h.z;
    },
    r: 2,
    on: () => actief() && !f.weg && !kiezend(f.wie) && Math.abs(f.h.y - pl.y) < 1.8,
    txt: () => (metWie() === f.wie ? 'Verder' : 'Praat met de voorbijganger'),
    go: () => vraagHet(f),
  });
  things.push({
    get x() {
      return taak?.p?.x ?? 1e9;
    },
    get z() {
      return taak?.p?.z ?? 1e9;
    },
    r: 2.4,
    on: () => actief() && taak?.soort === 'sleutels' && !taak.gevonden,
    txt: () => 'Sleutels oprapen',
    go: raap,
  });
}
export function stopVerzoek() {
  taak = null;
  if (vrager) vrager.weg = true;
}

/** klaar: een bedankje, wat geld, en de rest van de stad mag het weten */
function klaar(naam, bedrag, woord) {
  taak = null;
  taakRegel('');
  addMoney(bedrag);
  mem.opgelost++;
  S.praatjes = (S.praatjes || 0) + 1;
  save();
  bewaar();
  sfx.win?.();
  ui.toast(`${woord || 'Dank je!'} +€ ${bedrag}`, 'praatklaar' + mem.opgelost);
  dispatchEvent(
    new CustomEvent('ng-gedaan', { detail: { soort: 'praatje', id: naam, punten: bedrag, stad: STAD_ID } })
  );
}

// ---- de weg wijzen
const ZAKEN = [
  ['bakker', 'de bakker'],
  ['super', 'een supermarkt'],
  ['drogist', 'de drogist'],
  ['bloemen', 'een bloemenwinkel'],
  ['kapper', 'een kapper'],
  ['boeken', 'een boekwinkel'],
  ['cafe', 'een café'],
  ['optiek', 'een opticien'],
];
const dichtstbij = k => {
  let b = null,
    bd = 1e9;
  for (const s of shops)
    if (s.kind === k) {
      const d = Math.hypot(s.x - pl.x, s.z - pl.z);
      if (d < bd) {
        bd = d;
        b = s;
      }
    }
  return b && bd < 900 ? b : null;
};
function andereStraten(niet) {
  const L = new Set();
  for (let i = 0; i < 24 && L.size < 2; i++) {
    const a = i * 0.9,
      r = 90 + i * 14,
      s = streetAt(pl.x + Math.cos(a) * r, pl.z + Math.sin(a) * r);
    if (s && s !== niet) L.add(s);
  }
  return [...L];
}
const WINDSTREKEN = ['het noorden', 'het oosten', 'het zuiden', 'het westen'];
/** in welke richting ligt (x, z)? z is min noord */
const streek = (x, z) => {
  const dx = x - pl.x,
    dn = -(z - pl.z);
  return Math.abs(dx) > Math.abs(dn) ? WINDSTREKEN[dx > 0 ? 1 : 3] : WINDSTREKEN[dn > 0 ? 0 : 2];
};
function wegVraag(f) {
  const kan = schud(ZAKEN.filter(([k]) => dichtstbij(k)));
  let vraag, goed, fout, doel, waar;
  for (const [k, woord] of kan) {
    const s = dichtstbij(k),
      st = streetAt(s.x + s.nx * 3, s.z + s.nz * 3),
      L = st ? andereStraten(st) : [];
    if (L.length) {
      vraag = `Pardon, weet jij waar ${woord} is? De dichtstbijzijnde.`;
      goed = st;
      fout = L;
      doel = s;
      waar = woord;
      break;
    }
  }
  if (!goed) {
    const w = waterkant();
    const s = kan.length ? dichtstbij(kan[0][0]) : w;
    if (!s) return null;
    waar = kan.length ? kan[0][1] : 'water';
    vraag = `Pardon, welke kant moet ik op voor ${waar}?`;
    goed = streek(s.x, s.z);
    fout = schud(WINDSTREKEN.filter(q => q !== goed)).slice(0, 2);
    doel = s;
  }
  const juist = () => klaar('weg', 8, 'Dat is precies wat ik zocht!'),
    mis = () => {
      taak = null;
    };
  const optie = (t, ok) => [t[0].toUpperCase() + t.slice(1), ok ? 'goed' : 'fout', m => (ok ? juist() : mis())];
  const L = schud([optie(goed, true), ...fout.map(t => optie(t, false))]);
  return {
    k: {
      a: [vraag, ...L],
      goed: ['Daar loop ik nu heen. Jij kent de stad als je eigen broekzak.', ['Graag gedaan', null]],
      fout: ['Dan loop ik die kant op en zie ik wel. Een stukje wandelen kan geen kwaad.', ['Succes', null]],
    },
  };
}
// ---- sleutels zoeken: ze liggen vlakbij, met een duif erbovenop
function sleutelVraag(f) {
  let p = null;
  for (let i = 0; i < 12 && !p; i++) {
    const a = Math.random() * 6.283,
      r = 9 + Math.random() * 12,
      q = stoep(f.h.x + Math.cos(a) * r, f.h.z + Math.sin(a) * r, 14);
    if (q && !collide({ x: q.x, z: q.z }, 0.4, ground(q.x, q.z).h)) p = q;
  }
  if (!p) return null;
  return {
    k: {
      a: [
        'Ik ben mijn sleutels kwijt. Ze liggen vast hier in de buurt. Er zit een sleutelhanger aan in de vorm van een kaasje.',
        [
          'Ik kijk even',
          null,
          () => {
            taak = { soort: 'sleutels', p, wie: f };
            taakRegel('Zoek de sleutels in de buurt. Kijk naar de duif');
          },
        ],
        [
          'Nu niet, sorry',
          null,
          () => {
            taak = null;
          },
        ],
      ],
    },
  };
}
function raap() {
  if (taak?.soort !== 'sleutels') return;
  taak.gevonden = true;
  taak.p = { x: taak.p.x, z: taak.p.z };
  sfx.ok?.();
  tik();
  ui.toast('Sleutels gevonden! Met kaasje en al', 'sleutels');
  taakRegel('Breng de sleutels terug');
}
// ---- op de duif passen
function duifVraag(f) {
  return {
    k: {
      a: [
        'Wil je even op mijn duif passen? Hij heet Gerrit en hij loopt graag weg. Ik ben zo terug.',
        ['Ik pas op Gerrit', null, () => startDuif(f)],
        ['Liever niet', null],
      ],
    },
  };
}
function startDuif(f) {
  taak = { soort: 'duif', wie: f, t: 25, weg: 0, x: f.h.x + 1.2, z: f.h.z + 0.8, y: f.h.y, h: 0, over: 0 };
  taak.cx = taak.x;
  taak.cz = taak.z;
  if (f.los) taak.verstop = true;
  taakRegel('Blijf bij Gerrit');
}

export function verzoek(soort, f) {
  if (taak) return;
  if (soort === 'duif') startDuif(f);
}

function vraagHet(f) {
  if (bezig()) return;
  if (taak?.soort === 'sleutels' && taak.wie === f) {
    if (taak.gevonden)
      return praat(
        f.wie,
        {
          k: {
            a: ['Mijn kaasje! En mijn sleutels! Jij bent goud waard. Hier, voor de moeite.', ['Graag gedaan', null]],
          },
        },
        {},
        () => {
          klaar('sleutels', 10, 'Dank je wel!');
          vertrek();
        }
      );
    return praat(
      f.wie,
      {
        k: {
          a: [
            'Nog niet gevonden? Geen haast. Ik sta hier en bedenk waar ik ze het laatst zag. Daar dus.',
            ['Ik zoek verder', null],
          ],
        },
      },
      {}
    );
  }
  if (f.gesteld) return praat(f.wie, { k: { a: ['Nog een fijne dag, hè?', ['Jij ook', null]] } }, {}, vertrek);
  const keus = schud([wegVraag, wegVraag, sleutelVraag, duifVraag, groetVraag]);
  let g = null;
  for (const m of keus) if ((g = m(f))) break;
  if (!g) return;
  f.gesteld = true;
  praat(f.wie, g, {}, () => {
    if (!taak || taak.wie !== f) vertrek(6);
  });
}
let wegNa = 0;
const vertrek = (s = 4) => {
  wegNa = G.time + s;
};
function verschijn() {
  const q = willekeurig(9, 22);
  if (!q) return false;
  if (Math.hypot(q.x - pl.x, q.z - pl.z) < 6 || Math.abs(ground(q.x, q.z, pl.y + 0.5).h - pl.y) > 2) return false;
  const f = vrager;
  f.q = { x: q.x, z: q.z, h: kijk(q.x, q.z, pl.x, pl.z) };
  Object.assign(f.h, { x: q.x, z: q.z, y: ground(q.x, q.z, pl.y + 0.5).h, h: f.q.h, mn: null, fig: undefined });
  f.gezet = true;
  f.weg = false;
  f.gesteld = false;
  f.groet = false;
  wegNa = 0;
  return true;
}

/** figuren die een groet van iemand anders moeten krijgen */
export function groetVoor(f) {
  if (taak?.soort !== 'groet' || taak.voor !== f.id) return null;
  return {
    k: { a: [`Groeten van ${taak.van}? Wat lief. Doe de groeten terug, en dit voor het lopen.`, ['Doe ik', null]] },
  };
}
export function groetKlaar() {
  if (taak?.soort === 'groet') klaar('groet', 9, 'Groet bezorgd!');
}
function groetVraag(f) {
  const kan = figuren.filter(
    o =>
      !o.los &&
      !o.def.vogel &&
      !o.weg &&
      o.q &&
      inUren(o.def, G.hour % 24) &&
      Math.hypot(o.h.x - pl.x, o.h.z - pl.z) < 320 &&
      Math.hypot(o.h.x - pl.x, o.h.z - pl.z) > 25
  );
  const o = pick(kan);
  if (!o) return null;
  return {
    k: {
      a: [
        `Zou jij ${o.def.naam} de groeten willen doen? Ik durf zelf niet, ik heb nog een schaal te leen.`,
        [
          'Doe ik',
          null,
          () => {
            taak = { soort: 'groet', voor: o.id, van: 'je buurman', wie: f };
            goTo(o.h.x, o.h.z, o.def.naam);
            taakRegel(`Doe ${o.def.naam} de groeten`);
          },
        ],
        ['Een andere keer', null],
      ],
    },
  };
}

export function stapVerzoek(dt) {
  const f = vrager;
  if (!taak && f.weg && G.time > volgende) {
    volgende = G.time + 30;
    if (
      pl.mode === 'walk' &&
      !inside.on &&
      inUren(f.def, G.hour % 24) &&
      Math.hypot(pl.vx || 0, pl.vz || 0) < 6 &&
      verschijn()
    ) {
      volgende = G.time + 190 + Math.random() * 120;
      say(f.h, pick(['Pardon!', 'Heb je heel even?', 'Hé, mag ik iets vragen?', 'Joehoe!']), 4);
      tik();
    }
  }
  if (!f.weg) {
    const d = Math.hypot(f.h.x - pl.x, f.h.z - pl.z);
    stapFiguur(f, dt, !(taak?.verstop && taak.wie === f));
    const bij = taak?.wie === f;
    if (!bij && ((wegNa && G.time > wegNa && d > 3 && !bezig()) || d > 70)) f.weg = true;
    if (bij && d > 260) {
      taak = null;
      taakRegel('');
      f.weg = true;
    }
  }
  if (!taak) return;
  if (taak.soort === 'sleutels') {
    const p = taak.p;
    if (!taak.gevonden) {
      if (Math.random() < dt * 2.5 && Math.hypot(p.x - pl.x, p.z - pl.z) < 40)
        puff(2, p.x, ground(p.x, p.z).h + 0.1, p.z, 0, 0.5, 0, 0.06, 0.5, [6, 5, 2], 1);
      if (Math.hypot(p.x - pl.x, p.z - pl.z) < 1.1) raap();
    }
  }
  if (taak.soort === 'duif') {
    if (taak.klaar) return;
    taak.t -= dt;
    const a = G.time * 0.55;
    const nx = taak.cx + Math.cos(a) * 1.3,
      nz = taak.cz + Math.sin(a * 1.6) * 0.9;
    taak.h = Math.atan2(-(nz - taak.z), nx - taak.x);
    taak.x = nx;
    taak.z = nz;
    taak.y = ground(nx, nz, taak.y + 0.5).h;
    const d = Math.hypot(taak.cx - pl.x, taak.cz - pl.z);
    taak.weg = d > 9 ? taak.weg + dt : 0;
    taakRegel(d > 9 ? 'Gerrit mist je' : `Blijf bij Gerrit (nog ${Math.max(0, Math.ceil(taak.t))} tellen)`);
    if (taak.weg > 6) {
      taak = null;
      taakRegel('');
      ui.toast('Gerrit heeft zichzelf opgepast. Hij redt zich wel', 'gerrit');
      if (vrager.gesteld) vertrek(0);
      return;
    }
    if (taak.t <= 0 && !taak.klaar) {
      taak.klaar = true;
      /* één keer: anders elk beeld een nieuw praatje en dubbel loon */ const w = taak.wie;
      taak.verstop = false;
      praat(
        w.wie,
        {
          k: {
            a: [
              'Daar ben ik weer. En Gerrit is er nog! Dat is meer dan ik meestal haal. Dank je wel.',
              ['Lieve duif', null],
            ],
          },
        },
        {},
        () => {
          klaar('duif', 12, 'Goed opgepast!');
          if (w.los) vertrek();
        }
      );
    }
  }
}
export function verzoekTeken(vogel) {
  if (taak?.soort === 'duif') vogel('duif', taak.x, taak.y, taak.z, taak.h, G.time * 5, 0.95);
  if (taak?.soort === 'sleutels' && !taak.gevonden) {
    const p = taak.p;
    vogel('duif', p.x, ground(p.x, p.z).h, p.z, p.h || 0, G.time * 0.7, 0.9);
  }
}
