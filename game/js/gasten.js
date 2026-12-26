// De bezoekers van Cityplaza: winkelen, kijken, zitten, eten, de roltrap en de lift.
import { G } from './core.js'; import { bouwHal, bouwNet, deuren } from './hal.js'; import { bouwLift, stapLift } from './lift.js'; import { updateOmroep } from './omroep.js';
let net = 0, deurT = 0;
export function updateGasten(dt, pl, scene) { if (!net) { if (!bouwHal()) return; net = 1; bouwNet(); bouwLift(scene); } if ((deurT -= dt) < 0) { deurT = .5; deuren(); } G.halOpen = G.hour > 7 && G.hour < 22.5 ? 1 : 0; stapLift(dt, pl); updateOmroep(dt, pl); }
export function drawGasten() {}
