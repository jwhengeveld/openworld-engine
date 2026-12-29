// Losse lampen (zwaailicht, vuur, mondingsvuur, zaklamp): een vaste set echte lampen voor het hele spel.
// Komt er een lamp bij of gaat er een van de lijst, dan bouwt three.js alle materialen opnieuw op: secondenlang stilstand. En elke echte lamp kost rekenwerk per beeldpunt.
// Daarom vraagt een onderdeel hier een plek aan (Lamp); elk beeld krijgen de felste en dichtstbijzijnde plekken een echte lamp.
import * as T from 'three';
import { G } from '../kern/staat.js';
const AANTAL = { punt: 3, spot: 2 },
  plekken = [],
  echt = { punt: [], spot: [] },
  P = new T.Vector3(),
  Q = new T.Vector3();
class Lamp extends T.Object3D {
  constructor(soort, kleur, afstand, verval, hoek = 0.5, rand = 0.5) {
    super();
    this.soort = soort;
    this.color = new T.Color(kleur);
    this.intensity = 0;
    this.distance = afstand;
    this.decay = verval;
    this.angle = hoek;
    this.penumbra = rand;
    this.target = new T.Object3D();
    this.score = 0;
    plekken.push(this);
  }
}
/** maakt een nieuwe puntlamp met kleur, bereik en verval van het licht */
export const puntLamp = (kleur, afstand, verval) => new Lamp('punt', kleur, afstand, verval),
  /** maakt een nieuwe spotlamp met kleur, bereik, openingshoek, zachte rand en verval */
  spotLamp = (kleur, afstand, hoek, rand, verval) => new Lamp('spot', kleur, afstand, verval, hoek, rand);
/** zet de vaste set echte punt- en spotlampen klaar in de scène, minder op telefoons */
export function buildLicht(scene) {
  if (G.q.simpel) {
    AANTAL.punt = G.q.kaal ? 0 : 1; /* zuinig: ook die ene lamp kost per beeldpunt te veel */
    AANTAL.spot = 0;
  }
  /* telefoonstand: elke lamp maakt alle shaders langer; een zaklamp wordt een lichtplek voor je uit */ for (const s in AANTAL)
    for (let i = 0; i < AANTAL[s]; i++) {
      const l = s === 'punt' ? new T.PointLight(0xffffff, 0, 10, 1.5) : new T.SpotLight(0xffffff, 0, 10, 0.5, 0.5, 1.5);
      l.castShadow = false;
      l.layers.enable(1);
      l.layers.enable(3);
      scene.add(l);
      if (l.target) scene.add(l.target);
      echt[s].push(l);
    }
}
const aan = o => {
  for (let q = o; q; q = q.parent) if (!q.visible) return false;
  return !!o.parent;
};
/** één keer per beeld, vlak voor het tekenen */
export function updateLicht(oog) {
  const samen = G.q.simpel;
  for (const s in echt) {
    if (!echt[s].length) continue;
    const L = [];
    for (const q of plekken)
      if ((samen || q.soort === s) && q.intensity > 0 && aan(q)) {
        q.updateWorldMatrix(true, false);
        q.score =
          (q.intensity * q.distance) /
          (q.distance * q.distance + P.setFromMatrixPosition(q.matrixWorld).distanceToSquared(oog));
        L.push(q);
      }
    L.sort((a, b) => b.score - a.score);
    echt[s].forEach((l, i) => {
      const q = L[i];
      if (!q) {
        l.intensity = 0;
        return;
      }
      l.color.copy(q.color);
      l.intensity = q.intensity;
      l.distance = q.distance;
      l.decay = q.decay;
      l.position.setFromMatrixPosition(q.matrixWorld);
      if (samen && q.soort === 'spot') {
        q.target.updateWorldMatrix(true, false);
        l.position.lerp(
          Q.setFromMatrixPosition(q.target.matrixWorld),
          Math.min(1, 5 / Math.max(1, Q.distanceTo(l.position)))
        );
        l.intensity *= 0.35;
      }
      l.updateMatrixWorld();
      if (s === 'spot') {
        l.angle = q.angle;
        l.penumbra = q.penumbra;
        if (q.target.parent) q.target.updateWorldMatrix(true, false);
        else q.target.updateMatrixWorld();
        l.target.position.copy(Q.setFromMatrixPosition(q.target.matrixWorld));
        l.target.updateMatrixWorld();
      }
    });
  }
}
