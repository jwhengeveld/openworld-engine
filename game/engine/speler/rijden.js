// Voertuigfysica (puur JS, zonder Three.js — direct unit-testbaar).
// Bevat arcade rijden (palermo-drive, MIT), realistisch Fiala-bandenmodel (OpenStreetDrive, MIT),
// veer-demper carrosserie (vehicle-suspension-stijl) en slipstream.

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * Arcade voertuigstap (geïnspireerd op EBonura/palermo-drive, MIT).
 * Gebruikt begrensde zijgrip, een gecontroleerde drift-modus, spin-begrenzer (`grens`),
 * energie-overdracht bij remmen/insturen en een achteras-draaipunt (`pivot`) voor grote voertuigen.
 * @returns {{ vf: number, vs: number, yr: number, steer: number, accel: number, skid: number, slip: number }}
 */
export function stapRijden(pl, t, hd, inp, dt, cond = {}) {
  const { off = false, wet = 0, snow = 0, slope = 0, bus = false, van = false, sport = false, wantsNitro = false } = cond;
  const th = inp.th || 0, steerIn = inp.x || 0, hb = !!inp.hb;
  const drv = hd.drive || 'awd';
  const lek = (pl.lekBand || 0) > 0 ? 1 : 0;

  let vf = cond.vf ?? 0;
  let vs = cond.vs ?? 0;

  const launchK = drv === 'awd' ? 1.12 : drv === 'rwd' ? 1.03 : .94;
  const offPen = drv === 'awd' ? .85 : drv === 'fwd' ? 1.05 : 1.25;
  const pw = (bus ? 2.4 : van ? 3.4 : sport ? 5.6 : 4.7) * hd.power * launchK * (wantsNitro ? 1.75 : 1) * (lek ? .62 : 1);
  const vm = (off ? 14 / offPen + 2 : van ? 36 : sport ? 50 : 44) * hd.topSpeed * (wantsNitro ? 1.32 : 1) * (lek ? .68 : 1);

  let a = 0;
  if (th > 0) a = vf < -.5 ? 9.5 : pw * (1 - Math.min(1, vf / vm)) * th * (vf < 5 ? 1.25 : 1);
  else if (th < 0) a = vf > .6 ? (bus ? 1.3 + 2.6 * (pl.remB || 0) : 10) * th * (wet > .5 ? .78 : 1) : vf > -7 ? 3.2 * th : 0;

  a -= vf * (.048 + .0014 * Math.abs(vf)) + (Math.abs(th) < .05 ? clamp(vf, -1, 1) * .7 : 0);
  if (off) a -= clamp(vf, -1, 1) * 1.4 * offPen;
  if (hb) a -= clamp(vf, -1, 1) * 4.2;
  if (lek) a -= clamp(vf, -1, 1) * 1.1;
  // Slipstream geeft extra trekkracht op hoge snelheid
  if ((pl.slipStream || 0) > .05 && th > 0 && vf > 12) a += pl.slipStream * 2.1;
  a -= clamp(slope / 2, -.25, .25) * 7;

  if (th === 0 && Math.abs(vf) < .35) { a = 0; vf *= .8; }
  vf += a * dt;

  const spAbs = Math.abs(vf);
  const ms = lerp(.62, .11, smooth(3, 36, spAbs));
  // Lekke band trekt licht naar rechts
  const lekTrek = lek ? .045 * Math.min(1, spAbs / 8) : 0;
  const steer = lerp(pl.steer || 0, -steerIn * ms - lekTrek, 1 - Math.exp(-dt * (Math.abs(steerIn) > .05 ? 5.5 : 8.5)));

  const wheelBase = Math.max(1.2, (t?.ax?.[0] ?? 1.3) - (t?.ax?.[1] ?? -1.3));
  let yr = vf / wheelBase * Math.tan(steer);

  // Grote voertuigen (bus/vrachtwagen): draaien rustiger rond de achteras (`pivot`)
  const big = !!t?.big;
  const rwdKick = drv === 'rwd' && th > .1 && spAbs > 5 ? 1.18 : drv === 'fwd' ? .90 : 1.0;
  const surfMu = snow > .4 ? .62 : wet > .5 ? .72 : off ? .68 : 1;
  const driftOn = hb && spAbs > 4.5;
  const grip = (off ? 5.0 : 8.8) * hd.grip * surfMu * (driftOn ? .58 : 1) * (lek ? .72 : 1);
  const lim = grip / Math.max(2, spAbs);
  const slip = Math.max(0, Math.abs(yr) - lim);

  // Begrensde giersnelheid (`grens`) voorkomt oncontroleerbaar spinnen
  const grens = big ? 1.15 : driftOn ? 2.55 * clamp(hd.drift, .6, 1.8) : 2.15;
  yr = clamp(yr, -lim * 1.22, lim * 1.22);
  let targetYr = yr * rwdKick * (driftOn ? 1.55 * hd.drift : 1);
  if (driftOn && Math.abs(vs) > 2.2) targetYr += clamp(-Math.sign(vs) * .18, -.3, .3); // tegenstuur-hulp
  targetYr = clamp(targetYr, -grens, grens);

  const newYr = lerp(pl.yr || 0, targetYr, 1 - Math.exp(-dt * (big ? 6.0 : 8.5)));

  // Energie-overdracht: scherp insturen of driften zet een klein deel zijwaartse snelheid om
  if (driftOn && spAbs > 6) {
    const loss = Math.min(1.8, Math.abs(newYr) * .45) * dt;
    vf = Math.max(0, vf - loss);
  }
  const latDrag = (driftOn ? 1.85 / Math.max(.5, hd.drift) : off ? 4.0 : (7.2 - 2.0 * wet - 2.2 * snow) * (drv === 'rwd' ? .88 : 1)) * (lek ? .78 : 1);
  vs *= Math.exp(-dt * latDrag);

  // Beperk maximale sliphoek zodat de auto bestuurbaar blijft
  const maxSlipV = Math.max(2.5, spAbs * (driftOn ? .82 : .42));
  vs = clamp(vs, -maxSlipV, maxSlipV);

  const skid = clamp((Math.abs(vs) - 1.2) / 3 + (hb && spAbs > 3 ? .5 : 0) + slip * .5 + (lek && spAbs > 5 ? .25 : 0), 0, 1) * (off ? .35 : 1);
  return { vf, vs, yr: newYr, steer, accel: a, skid, slip };
}

/**
 * Realistisch banden- en gewichtsverplaatsingsmodel (geïnspireerd op BrendanH18/OpenStreetDrive, MIT).
 * Fiala-geïnspireerde laterale kracht, dynamische asbelasting, wrijvingscirkel en oppervlakte-mu.
 */
export function stapRealistisch(pl, t, hd, inp, dt, cond = {}) {
  const { off = false, wet = 0, snow = 0, slope = 0, bus = false, van = false, sport = false, wantsNitro = false } = cond;
  const th = inp.th || 0, steerIn = inp.x || 0, hb = !!inp.hb;
  const lek = (pl.lekBand || 0) > 0 ? 1 : 0;

  let vf = cond.vf ?? 0;
  // het bandenmodel rekent met links als positief (net als het stuur), de rest van het spel met rechts
  let vs = -(cond.vs ?? 0);
  let yr = pl.yr || 0;

  const mass = bus ? 11500 : van ? 2800 : sport ? 1420 : 1380;
  const g = 9.81;
  const L = Math.max(1.8, (t?.ax?.[0] ?? 1.3) - (t?.ax?.[1] ?? -1.3));
  const lf = L * .48, lr = L * .52;
  const hCg = bus ? 1.15 : van ? .82 : .54;
  const mu = clamp((off ? .58 : 1.02) * (1 - .28 * wet) * (1 - .42 * snow) * hd.grip * (lek ? .70 : 1), .32, 1.45);

  // Langskracht & lucht-/rolweerstand
  const maxDriveF = (bus ? 26000 : van ? 11000 : sport ? 9400 : 7200) * hd.power * (wantsNitro ? 1.55 : 1) * (lek ? .65 : 1);
  const maxBrakeF = mass * g * mu * 1.15;
  const vm = (off ? 18 : van ? 36 : sport ? 52 : 44) * hd.topSpeed * (wantsNitro ? 1.25 : 1) * (lek ? .68 : 1);
  let fx = 0;
  if (th > 0) fx = vf < -.4 ? maxBrakeF * th : maxDriveF * th * clamp(1 - Math.max(0, vf) / vm, 0, 1);
  else if (th < 0) fx = vf > .4 ? maxBrakeF * th : -maxDriveF * .45 * (-th) * (vf > -8 ? 1 : 0);
  if (hb) fx -= Math.sign(vf || 1) * mass * g * mu * .45;

  const dragF = .42 * vf * Math.abs(vf) + mass * g * (off ? .045 : .015) * Math.sign(vf);
  const slopeF = mass * g * clamp(slope / 2, -.25, .25);
  const slipBoost = (pl.slipStream || 0) > .05 && th > 0 && vf > 12 ? pl.slipStream * 1.9 * mass : 0;
  const accelEst = clamp((fx - dragF - slopeF + slipBoost) / mass, -14, 12);

  // Dynamische gewichtsverplaatsing tussen voor- en achteras
  const dF = mass * accelEst * hCg / L;
  const Fzf = clamp(mass * g * (lr / L) - dF, mass * g * .18, mass * g * .85);
  const Fzr = clamp(mass * g * (lf / L) + dF, mass * g * .18, mass * g * .85);

  const spAbs = Math.abs(vf);
  const ms = lerp(.55, .10, smooth(4, 38, spAbs));
  const lekTrek = lek ? .05 * Math.min(1, spAbs / 8) : 0;
  const steer = lerp(pl.steer || 0, -steerIn * ms - lekTrek, 1 - Math.exp(-dt * 6.5));

  // Fiala-geïnspireerde sliphoeken (bij lage snelheid zacht gedempt)
  const vxEff = Math.max(2.5, spAbs);
  const signV = vf >= -.2 ? 1 : -1;
  const alphaF = clamp(signV * steer - Math.atan2(vs + lf * yr, vxEff), -.6, .6);
  const alphaR = clamp(-Math.atan2(vs - lr * yr, vxEff), -.6, .6);

  const fiala = (alpha, Fz, cAlpha, muAx) => {
    const tanA = Math.tan(alpha);
    const maxF = muAx * Fz;
    const z = clamp(cAlpha * Math.abs(tanA) / Math.max(1, 3 * maxF), 0, 1);
    return Math.sign(tanA) * maxF * (3 * z - 3 * z * z + z * z * z);
  };

  const muF = mu;
  const muR = mu * (hb ? .42 : 1);
  let fyF = fiala(alphaF, Fzf, 10.5 * Fzf, muF);
  let fyR = fiala(alphaR, Fzr, 13 * Fzr, muR);

  // Wrijvingscirkel: hard remmen of optrekken snoept laterale grip af
  const circle = (fy, fxAx, Fz, muAx) => {
    const lim = muAx * Fz;
    const avail = Math.sqrt(Math.max(0, lim * lim - Math.min(lim * .92, Math.abs(fxAx)) ** 2));
    return clamp(fy, -avail, avail);
  };
  const drv = hd.drive || 'awd';
  const fxF = th < 0 ? fx * .65 : drv === 'fwd' ? fx : drv === 'awd' ? fx * .45 : 0;
  const fxR = th < 0 ? fx * .35 : drv === 'rwd' ? fx : drv === 'awd' ? fx * .55 : 0;
  fyF = circle(fyF, fxF, Fzf, muF);
  fyR = circle(fyR, fxR, Fzr, muR);

  const Iz = mass * (L * L * .26);
  const yawAcc = (lf * fyF * Math.cos(steer) - lr * fyR) / Iz;
  const latAcc = (fyF * Math.cos(steer) + fyR) / mass;

  if (spAbs < 1.2 && Math.abs(th) < .05) {
    vf *= Math.exp(-dt * 6);
    vs *= Math.exp(-dt * 10);
    yr *= Math.exp(-dt * 10);
  } else {
    vf += accelEst * dt;
    vs += (latAcc - yr * vf) * dt;
    yr += yawAcc * dt;
    yr = clamp(yr, -2.2, 2.2);
    // Lichte stabilisatiedemping bij lage snelheid
    if (spAbs < 4.5) {
      const dmp = Math.exp(-dt * (4.5 - spAbs) * 1.4);
      vs *= dmp;
      yr *= Math.max(.2, dmp);
    }
  }

  const slip = clamp(Math.max(Math.abs(alphaF), Math.abs(alphaR)) / .25 - .25, 0, 1);
  const skid = clamp(slip * .9 + (hb && spAbs > 3 ? .55 : 0) + (lek && spAbs > 5 ? .25 : 0), 0, 1) * (off ? .4 : 1);
  return { vf, vs: -vs, yr, steer, accel: accelEst, skid, slip };
}

/**
 * Veer-demper carrosserie-model voor duiken, overhellen en verticale stuiter.
 */
export function veerCarrosserie(pl, accel, latAcc, bmp, dt, sk = 1) {
  const k = 46 / clamp(sk, .5, 1.8);
  const c = 7.6;
  const v = (pl.suspV || 0) + (-(pl.suspY || 0) * k - (pl.suspV || 0) * c + bmp * 14) * dt;
  const y = clamp((pl.suspY || 0) + v * dt, -.14, .14);
  pl.suspV = v;
  pl.suspY = y;

  const pitchDoel = clamp(accel, -9, 6) * .0054 * sk + y * .25;
  const rollDoel = clamp(latAcc, -11, 11) * .0080 * sk;
  return { heave: y * .45 * sk, pitch: pitchDoel, roll: rollDoel };
}

/**
 * Voeg een landingsklap toe aan de vering (bijv. na een sprong over een drempel of schans).
 */
export function landKlop(pl, vy) {
  if (vy >= -.5) return 0;
  const impuls = clamp(vy * .28, -3.2, 0);
  pl.suspV = (pl.suspV || 0) + impuls;
  return -impuls;
}

/**
 * Slipstream achter voorliggers (4–22 m achter, <1.6 m opzij, >18 m/s).
 * Schrijft `pl.slipStream` (0..1) en geeft die waarde terug.
 */
export function stapSlipstream(pl, autoLijst, dt) {
  const v = pl.v || 0;
  let doel = 0;
  if (v > 18 && autoLijst) {
    const fx = Math.cos(pl.h), fz = -Math.sin(pl.h);
    const sx = -fz, sz = fx;
    for (let i = 0; i < autoLijst.length; i++) {
      const o = autoLijst[i];
      if (!o || o === pl.car || o.hide) continue;
      if (Math.abs((o.y ?? pl.y) - pl.y) > 2.2) continue;
      const dx = o.x - pl.x, dz = o.z - pl.z;
      const voor = dx * fx + dz * fz;
      if (voor < 4 || voor > 22) continue;
      const zij = Math.abs(dx * sx + dz * sz);
      if (zij > 1.6) continue;
      const f = (1 - (voor - 4) / 18) * (1 - zij / 1.6);
      if (f > doel) doel = f;
    }
  }
  const k = 1 - Math.exp(-dt * (doel > (pl.slipStream || 0) ? 3.5 : 1.8));
  pl.slipStream = clamp(lerp(pl.slipStream || 0, doel, k), 0, 1);
  return pl.slipStream;
}
