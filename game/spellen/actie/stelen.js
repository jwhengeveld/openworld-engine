// Auto's stelen in de geheime modus: wat er op de knop staat, de bestuurder die eruit moet, en de melding bij de politie.
// Het spel geeft dit door aan de engine als `regels.autos` (zie engine/kern/spelregels.js); in elk ander spel stap je gewoon in een geparkeerde auto.
import { G, ground, clamp } from '../../engine/kern/core.js';
import { STAD } from '../../engine/kern/stad.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { moving, people, outfit, maakAgent, loopVerder, say } from '../../engine/leven/actors.js';
import { dress } from '../../engine/leven/life.js';
import { heatUp, neemPolitieAuto } from './politie.js';

const DIEF_ROEP = [
  'HÉ! MIJN AUTO!',
  'STOP DE DIEF! Ik bel 112!',
  'Mijn leasebak! En mijn broodtrommel ligt er nog in!',
  'Hallo?! Ik moet nog boodschappen doen!',
  'DIEFSTAL! Ik heb je kenteken!',
];
const AGENT_ROEP = [
  'POLITIE! STAP ONMIDDELLIJK UIT!',
  'MEVROUW/MENEER, dat is een dienstauto!',
  'Meldkamer, mijn eigen wagen is gekaapt!',
];
const kies = a => a[(Math.random() * a.length) | 0];
const vanPolitie = c => c.state === 'cop' || c.bel === 9 || c.kit === 'balk';
/** heeft iemand op straat het gezien? */
const getuige = (x, z, r) => people.some(h => Math.hypot(h.x - x, h.z - z) < r);

/** haalt de bestuurder uit een rijdende auto of politieauto; hij loopt boos verder */
function zetEruit(c, agent = false) {
  const i = moving.indexOf(c);
  if (i >= 0) moving.splice(i, 1);
  c.R = null;
  if (c.rit) {
    c.rit.car = null;
    c.rit = null;
  }
  c.wait = 0;
  const sx = -Math.sin(c.h),
    sz = -Math.cos(c.h),
    x = c.x + sx * 1.65,
    z = c.z + sz * 1.65;
  const wie = c.drv || (agent ? maakAgent() : outfit());
  if (agent) {
    wie.rol = 'boa';
    wie.politie = true;
    wie.t1 = [0.008, 0.022, 0.068, 0.96];
    wie.t2 = [0.007, 0.016, 0.045, 0.96];
  }
  c.drv = null;
  c.pax = null;
  const h = dress(
    Object.assign(wie, {
      x,
      z,
      y: ground(x, z, c.y + 1).h,
      h: c.h + Math.PI / 2,
      ph: 0,
      v: 2.2,
      vis: 2.2,
      sp: 2.4,
      jog: true,
      scare: 4.5,
      dx: 0,
      dz: 0,
      pose: 0,
    })
  );
  loopVerder(h, sx, sz);
  say(h, kies(agent ? AGENT_ROEP : DIEF_ROEP), 4.5);
}

export const stelen = {
  /** ook rijdende auto's, politieauto's en wrakken */
  mag: c => ['park', 'ai', 'cop', 'wreck'].includes(c.state),
  tekst(c) {
    const politie = vanPolitie(c);
    if (c.state === 'ai') return politie ? 'Politieauto kapen!' : 'Auto stelen (bestuurder eruit)';
    if (c.state === 'cop') return 'Politieauto kapen!';
    if (c.state === 'park' && !c.gestolen) return politie ? 'Politieauto stelen!' : 'Auto openbreken & stelen';
    return 'Instappen';
  },
  /** de speler stapt in; geeft de snelheid terug waarmee de auto nog doorrolt */
  pak(c) {
    const politie = vanPolitie(c),
      rol = clamp((c.v || 0) * 0.3, 0, 3);
    if (c.state === 'ai') {
      zetEruit(c);
      sfx.alarm?.();
      heatUp(politie ? 1.5 : 0.85, politie ? 'Politieauto gekaapt op straat!' : `Autodiefstal gemeld in ${STAD.naam}!`);
      G.nieuws?.(
        politie
          ? `BREKEND: Politieauto gekaapt midden in ${STAD.naam}!`
          : 'Melding van carjacking: bestuurder op straat achtergelaten.'
      );
      G.egg?.('dief');
      return rol;
    }
    if (c.state === 'cop') {
      neemPolitieAuto(c);
      zetEruit(c, true);
      sfx.alarm?.();
      heatUp(1.6, 'Politieauto gekaapt! Alle eenheden uitgerukt!');
      G.nieuws?.('BREKEND: Dienstauto van de politie gestolen!');
      G.egg?.('dief');
      return rol;
    }
    if (c.state !== 'park' || c.gestolen) return 0;
    if (politie) {
      sfx.alarm?.();
      heatUp(1.2, 'Politieauto gestolen!');
      return 0;
    }
    if (Math.random() < 0.35) sfx.alarm?.();
    if (getuige(c.x, c.z, 35)) heatUp(0.35, 'Geparkeerde auto opengebroken!');
    else ui.toast('Auto gestolen. Trap het gas in', 'dief');
    return 0;
  },
};
