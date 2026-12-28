// De speurtocht van het vrije spel: gouden sterren die verspreid door de stad staan.
import { STAD } from '../../engine/kern/stad.js';
import * as T from 'three';
import { G, ground } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { addMoney } from '../../engine/kern/voortgang.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { sparks } from '../../engine/effect/fx.js';

const STAR_COORDS = STAD.sterren || [];

export const vrijState = { active: false, found: 0, total: STAR_COORDS.length };
const starMeshes = [];

let scene = null;
export function buildSterren(sc) {
  scene = sc;
  const geo = new T.OctahedronGeometry(0.68, 0);
  const mat = new T.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffaa00, emissiveIntensity: 1.5, roughness: 0.2, metalness: 0.85 });
  for (const [x, z] of STAR_COORDS) {
    const m = new T.Mesh(geo, mat);
    m.visible = false;
    scene.add(m);
    starMeshes.push({ x, z, y: 0, mesh: m, taken: false });
  }
}

export function startVrijStars() {
  vrijState.active = true;
  vrijState.found = 0;
  for (const s of starMeshes) {
    s.taken = false;
    s.y = ground(s.x, s.z, 2.5).h + 1.15;
    s.mesh.position.set(s.x, s.y, s.z);
    s.mesh.visible = true;
  }
}

export function stopVrijStars() {
  vrijState.active = false;
  for (const s of starMeshes) s.mesh.visible = false;
}

export function updateVrijStars(dt) {
  if (!vrijState.active) return;
  for (const s of starMeshes) {
    if (s.taken) continue;
    s.mesh.rotation.y += dt * 2.2;
    s.mesh.position.y = s.y + Math.sin(G.time * 3.5 + s.x) * 0.22;
    if (Math.hypot(s.x - pl.x, s.z - pl.z) < 3.0) {
      s.taken = true;
      s.mesh.visible = false;
      vrijState.found++;
      addMoney(20);
      sfx.ring?.();
      sparks(s.x, s.y, s.z, 18);
      if (vrijState.found >= vrijState.total) {
        addMoney(200);
        sfx.win?.();
        ui.toast('Je hebt alle tien de sterren gevonden. € 200 erbij', 'starwin');
        startVrijStars();
      } else {
        ui.toast(`Ster ${vrijState.found} van ${vrijState.total} gevonden. € 20 erbij`, 'star');
      }
    }
  }
}

export function vrijMarkers() {
  if (!vrijState.active) return [];
  return starMeshes.filter(s => !s.taken).map(s => ({ x: s.x, z: s.z, r: 6.5, c: '#ffd24a', s: '#78350f', tx: '★' }));
}
