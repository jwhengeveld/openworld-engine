// Hoe auto's sturen, remmen en glijden: de kant-en-klare instellingen en wat de speler nu gekozen heeft.
import { clamp } from '../kern/core.js';

export const HANDLING_PRESETS = {
  standaard: { naam: 'Standaard', power: 1.0, topSpeed: 1.0, grip: 1.0, drift: 1.0, suspension: 1.0, drive: 'awd' },
  drift: { naam: 'Drift King', power: 1.22, topSpeed: 1.08, grip: 0.72, drift: 1.55, suspension: 0.85, drive: 'rwd' },
  supercar: { naam: 'Supercar', power: 1.48, topSpeed: 1.38, grip: 1.28, drift: 0.92, suspension: 0.72, drive: 'awd' },
  rally: { naam: 'Rally / Park', power: 1.18, topSpeed: 1.05, grip: 1.12, drift: 1.25, suspension: 1.45, drive: 'awd' },
  realistisch: {
    naam: 'Realistisch',
    model: 'realistisch',
    power: 0.82,
    topSpeed: 0.88,
    grip: 0.96,
    drift: 0.78,
    suspension: 1.15,
    drive: 'fwd',
  },
};
export const handling = { ...HANDLING_PRESETS.standaard };
try {
  Object.assign(
    handling,
    JSON.parse(localStorage.getItem('opencity-handling') || localStorage.getItem('nieuwegein-handling') || '{}')
  );
} catch {}
/** past het rijgedrag aan, houdt waarden binnen grenzen en bewaart ze */
export function setHandling(patch = {}) {
  Object.assign(handling, patch);
  handling.power = clamp(+handling.power || 1, 0.4, 2.2);
  handling.topSpeed = clamp(+handling.topSpeed || 1, 0.5, 1.8);
  handling.grip = clamp(+handling.grip || 1, 0.4, 1.8);
  handling.drift = clamp(+handling.drift || 1, 0.4, 2.0);
  handling.suspension = clamp(+handling.suspension || 1, 0.4, 2.0);
  if (!['awd', 'rwd', 'fwd'].includes(handling.drive)) handling.drive = 'awd';
  try {
    localStorage.setItem('opencity-handling', JSON.stringify(handling));
  } catch {}
  return handling;
}
/** kiest een kant-en-klare rijinstelling op naam, of geeft null */
export function applyHandlingPreset(name) {
  const p = HANDLING_PRESETS[name];
  if (!p) return null;
  return setHandling({ ...p });
}
