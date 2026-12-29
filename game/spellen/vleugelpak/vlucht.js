// Zweven en de parachute: eenvoudige natuurkunde op een punt. Neus omlaag geeft vaart, optrekken zet die vaart om in hoogte, nooit andersom gratis.
import { clamp, lerp, rand } from '../../engine/kern/core.js';
import { top, dichtbij } from './hoogte.js';

const GR = Math.PI / 180,
  G9 = 9.81;
/** luchtweerstand: bij 21,8 graden omlaag (2,5 m vooruit per meter dalen) blijft de vaart op 170 km/u */
export const K = 0.00165,
  GLIJ = -21.8 * GR;
/** met te weinig vaart kan de neus niet omhoog */
const hoogst = V => (V < 24 ? -48 * GR : lerp(-48, 24, clamp((V - 24) / 20, 0, 1)) * GR);
/** van buiten de kaart draai je vanzelf terug */
function terugDraaien(s, dt) {
  if (rand(s.x, s.z) > -150) return;
  const a = Math.atan2(s.z, -s.x);
  s.psi += clamp(Math.atan2(Math.sin(a - s.psi), Math.cos(a - s.psi)), -1, 1) * dt * 1.6;
}

/** s: { x, y, z, psi, gam, V, rol, stuw, af }; in: x = opzij, neus = +1 optrekken. Geeft wat je onderweg raakte ('dak', 'boom', 'grond') of null */
export function zweef(s, dt, x, neus) {
  s.rol = lerp(s.rol, x * 0.95, 1 - Math.exp(-dt * 5));
  const wil = neus < 0 ? lerp(GLIJ, -68 * GR, -neus) : lerp(GLIJ, 24 * GR, neus),
    doel = Math.min(wil, hoogst(s.V)),
    draai = clamp((doel - s.gam) * 3, -1.3, 1.1);
  s.gam += draai * dt;
  // vlak boven daken en grond draagt de lucht beter: zo blijf je even rakelings hangen
  const weer = K * s.V * s.V * (1 + 0.35 * Math.abs(s.rol) + Math.max(0, draai) * 0.5) * (s.af < 14 ? 0.6 : 1);
  s.V += (-G9 * Math.sin(s.gam) - weer) * dt;
  if (s.stuw > 0) {
    s.stuw -= dt;
    s.V += 24 * dt;
  }
  s.V = clamp(s.V, 12, 80);
  s.psi -= ((G9 * Math.tan(s.rol) * 1.7) / Math.max(28, s.V)) * dt;
  terugDraaien(s, dt);
  const c = Math.cos(s.gam),
    vx = Math.cos(s.psi) * c * s.V,
    vy = Math.sin(s.gam) * s.V,
    vz = -Math.sin(s.psi) * c * s.V,
    n = Math.max(1, Math.ceil((s.V * dt) / 1.2));
  for (let i = 0; i < n; i++) {
    s.x += (vx * dt) / n;
    s.y += (vy * dt) / n;
    s.z += (vz * dt) / n;
    const t = top(s.x, s.z);
    if (s.y - t < 0.35) {
      const q = dichtbij(s.x, s.y, s.z);
      s.y = Math.max(s.y, t + 0.35);
      return q.raak || 'grond';
    }
  }
  return null;
}

/** onder het scherm: rustig sturen, omhoog = remmen, omlaag = sneller zakken. s krijgt vh en vy */
export function hang(s, dt, x, neus) {
  const rem = Math.max(0, neus),
    snel = Math.max(0, -neus),
    wilH = 10 - 6 * rem + 6 * snel,
    wilY = -(5 - 2.2 * rem + 6 * snel);
  s.vh = lerp(s.vh, wilH, 1 - Math.exp(-dt / 0.55));
  s.vy = lerp(s.vy, wilY, 1 - Math.exp(-dt / 0.45));
  s.psi -= x * 0.9 * dt;
  s.rol = lerp(s.rol, x * 0.3, 1 - Math.exp(-dt * 2.5));
  terugDraaien(s, dt);
  s.x += Math.cos(s.psi) * s.vh * dt;
  s.z -= Math.sin(s.psi) * s.vh * dt;
  s.y += s.vy * dt;
  s.V = Math.hypot(s.vh, s.vy);
}
