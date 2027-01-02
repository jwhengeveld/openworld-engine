// Motoren op straat: schuin door de bocht, op de standaard als ze stilstaan, en de rijder in het zadel met een helm op.
import * as T from 'three';
import { G, clamp, lerp, angDiff } from '../kern/core.js';
import { zetMens } from './mensen.js';
import { zetOpsmuk } from './opsmuk.js';

const STANDAARD = -0.16;
let helm = null;
/** de helm zit in hetzelfde bestand als de motor (wagens.js geeft hem door); hier krijgt hij de gegevens van de losse spullen */
export function zetHelm(g) {
  const n = g.attributes.position.count,
    c = g.attributes.aC,
    k = g.attributes.aK,
    kleur = new Float32Array(n * 3),
    rm = new Float32Array(n * 3),
    h = new T.BufferGeometry();
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 3; j++) kleur[i * 3 + j] = c.getComponent(i, j) ** 2;
    rm[i * 3] = c.getW(i);
    rm[i * 3 + 1] = k.getZ(i) / 255;
  }
  h.setAttribute('position', g.attributes.position.clone());
  h.setAttribute(
    'normal',
    new T.BufferAttribute(
      Float32Array.from({ length: n * 3 }, (_, i) => g.attributes.normal.getComponent((i / 3) | 0, i % 3)),
      3
    )
  );
  h.setAttribute('color', new T.BufferAttribute(kleur, 3));
  h.setAttribute('aRM', new T.BufferAttribute(rm, 3));
  h.setAttribute('aP', new T.BufferAttribute(new Float32Array(n), 1));
  h.setIndex(g.index);
  helm = [{ geo: h, bot: 'hoofd', plek: [0.012, 0.0, 0] }];
}
/** hoe schuin de motor van een ander staat: uit zijn eigen bocht, want het verkeer houdt dat niet bij */
export function helling(c, los, v = c.v || 0) {
  const dt = G.time - (c.helT ?? G.time);
  if (los) c.hel = STANDAARD;
  else if (dt > 0.3 || c.helH === undefined) c.hel = 0;
  else if (dt > 0) {
    const g = angDiff(c.helH, c.h) / dt;
    c.hel = lerp(c.hel || 0, clamp((-g * Math.abs(v)) / 9.8, -0.7, 0.7), 1 - Math.exp(-dt * 5));
  }
  c.helT = G.time;
  c.helH = c.h;
  return c.hel;
}
/** hoe schuin de speler hangt bij giersnelheid gier en snelheid v */
export const schuin = (gier, v) => clamp(Math.atan((gier * v) / 9.8) * -1.05, -0.85, 0.85);
/** tekent rijder d op motor c */
export function zetRijder(d, c, schaal) {
  zetMens(d, c.x, c.y, c.z, c.h, 1, c.v || 0, schaal, {
    fiets: 'motor',
    dist: 0,
    stuur: clamp(c.steer || 0, -0.5, 0.5),
    helling: c.roll || 0,
    pitch: c.pitch || 0,
  });
  if (helm) zetOpsmuk(d, helm);
}
