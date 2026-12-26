// De bezoekers van Cityplaza: winkelen, kijken, zitten, eten, de roltrap en de lift.
import { G } from './core.js'; import { bouwHal, bouwNet, deuren } from './hal.js';
let net = 0, deurT = 0;
export function updateGasten(dt, pl) { if (!net) { if (!bouwHal()) return; net = 1; bouwNet(); } if ((deurT -= dt) < 0) { deurT = .5; deuren(); } }
export function drawGasten() {}
