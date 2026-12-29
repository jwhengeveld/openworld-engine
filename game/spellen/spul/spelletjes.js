// Kleine spelletjes die vanzelf uit losse voorwerpen volgen: een doelpunt, raak in de prullenbak, kliko's, en hoe ver je een bal trapt.
import { G, hash2 } from '../../engine/kern/core.js';
import { haak, roep } from '../../engine/kern/haken.js';
import { sleutel } from '../../engine/kern/stad.js';
import { elk, Hash } from '../../engine/kern/core.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { say } from '../../engine/leven/actors.js';
import { raster, wakker, verdwijn, omhoog } from '../../engine/leven/spul/spul.js';

const BALLEN = new Set(['voetbal', 'basketbal', 'strandbal', 'tennisbal', 'pompoen', 'kool']),
  AFVAL = new Set(['blikje', 'fles', 'tennisbal', 'badeend', 'schep', 'laars', 'ballon', 'kool', 'frisbee']),
  kies = L => L[(Math.random() * L.length) | 0];
const T = {
  doel: ['Doelpunt.', 'Hij zit.', 'Doelpunt. De keeper was er niet.', 'Raak.'],
  poort: ['Tussen de pionnen. Dat telt.', 'Doelpunt, tussen twee pionnen.', 'Netjes ertussendoor.'],
  bak: ['In de bak.', 'Opgeruimd.', 'Raak, in de prullenbak.'],
  mens: ['Hé!', 'Die is niet van mij.', 'Oei.', 'Mag dat?', 'Bijna gevangen.', 'Uit!'],
};

/** de records van dit apparaat, per stad */
const KEY = sleutel('spul'),
  R = { ver: 0, doel: 0, bak: 0 };
try {
  Object.assign(R, JSON.parse(localStorage.getItem(KEY) || '{}'));
} catch {}
const bewaar = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(R));
  } catch {}
};

const bakken = new Hash(10);
/** ging het lijntje van (px, pz) naar (x, z) door het stuk van a naar b? */
function kruist(o, ax, az, bx, bz) {
  const dx = o.x - o.px,
    dz = o.z - o.pz,
    ex = bx - ax,
    ez = bz - az,
    n = dx * ez - dz * ex;
  if (Math.abs(n) < 1e-9) return false;
  const t = ((ax - o.px) * ez - (az - o.pz) * ex) / n,
    u = ((ax - o.px) * dz - (az - o.pz) * dx) / n;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}
/** een bal in een doeltje: door de opening, van voren, onder de lat */
function doel(o) {
  let raak = false;
  raster.near(o.x, o.z, 3, d => {
    if (raak || d.s.id !== 'doeltje') return;
    const h = d.thuis[3],
      c = Math.cos(h),
      s = -Math.sin(h),
      mx = d.x + c * 0.4,
      mz = d.z + s * 0.4;
    if ((o.x - o.px) * c + (o.z - o.pz) * s >= 0 || o.y > d.thuis[1] + 0.75) return;
    raak = kruist(o, mx - s * 1.17, mz + c * 1.17, mx + s * 1.17, mz - c * 1.17);
  });
  if (!raak) return false;
  // het net vangt hem
  o.vx *= 0.04;
  o.vz *= 0.04;
  R.doel++;
  bewaar();
  sfx.ok?.();
  ui.toast(kies(T.doel), 'spul-doel');
  return true;
}
/** tussen twee pionnen die overeind staan, een tot vijf meter uit elkaar */
function poort(o) {
  const P = [];
  raster.near(o.x, o.z, 3, p => {
    if (p.s.id === 'pion' && !p.weg && !p.vast && p.slaapt && omhoog(p, 1) > 0.8) P.push(p);
  });
  for (let i = 0; i < P.length; i++)
    for (let j = i + 1; j < P.length; j++) {
      const a = P[i],
        b = P[j],
        d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d < 0.9 || d > 5 || o.y > a.y + 1 || !kruist(o, a.x, a.z, b.x, b.z)) continue;
      ui.toast(kies(T.poort), 'spul-doel');
      sfx.ok?.();
      return true;
    }
  return false;
}
/** iets kleins dat bij een prullenbak neerkomt, gaat erin */
function bak(o) {
  let b = null;
  bakken.near(o.x, o.z, 0.6, q => {
    const h = o.y - q.y;
    if (h > 0.35 && h < 1.6 && Math.hypot(q.x - o.x, q.z - o.z) < 0.52) b = q;
  });
  if (!b) return false;
  verdwijn(o);
  R.bak++;
  bewaar();
  sfx.blikje?.(1);
  sfx.klots?.(0.6);
  ui.toast(kies(T.bak), 'spul-bak');
  return true;
}
function stap() {
  for (const o of wakker) {
    const v = o.vlucht;
    if (!v || o.weg || o.vast || o.px === undefined || v.hoe === 'geraakt') continue;
    if (BALLEN.has(o.s.id) && !v.doel) {
      const wat = doel(o) ? 'doel' : v.hoe !== 'wagen' && poort(o) ? 'poort' : null;
      if (wat) {
        v.doel = 1;
        roep('spul', o.s.id, wat, o, Math.hypot(o.x - v.x, o.z - v.z));
      }
    }
    if (AFVAL.has(o.s.id) && v.hoe !== 'wagen' && o.vy < 1) {
      const d = Math.hypot(o.x - v.x, o.z - v.z);
      if (bak(o)) roep('spul', o.s.id, 'bak', o, d);
    }
  }
}
let omT = -99,
  omN = 0;
function gebeurt(id, wat, o, getal, extra) {
  if (wat === 'ligt' && extra === 'schop' && BALLEN.has(id) && getal > 12) {
    const m = Math.round(getal * 10) / 10,
      t = String(m).replace('.', ',');
    if (m > R.ver) {
      ui.toast(R.ver ? `${t} meter. Zo ver kwam je nog niet` : `${t} meter ver`, 'spul-ver');
      roep('spul', id, 'record', o, m);
      R.ver = m;
      bewaar();
    } else if (m > 18) ui.toast(`${t} meter. Je record is ${String(R.ver).replace('.', ',')}`, 'spul-ver');
  } else if (wat === 'mens' && extra && hash2(extra.x | 0, G.time | 0) < 0.8) say(extra, kies(T.mens), 1.8);
  else if (id === 'kliko' && wat === 'recht') {
    sfx.ok?.();
    ui.toast(getal > 4 ? 'Hij staat weer. Alleen niet bij hetzelfde huis' : 'Hij staat weer. Netjes', 'spul-kliko');
  } else if (id === 'kliko' && wat === 'om') {
    omN = G.time - omT < 12 ? omN + 1 : 1;
    omT = G.time;
    if (omN === 3) {
      ui.toast('Drie kliko’s om. Het is vast oefening voor iets', 'spul-kliko');
      roep('spul', id, 'reeks', o, omN);
    }
  }
}
export function startSpelletjes() {
  elk('prullenbak', (x, y, z) => bakken.add({ x, y, z }));
  haak('spul', gebeurt);
  haak('stap', stap);
}
