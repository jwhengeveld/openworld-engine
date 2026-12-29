// Autorijden en fietsen: motor, versnellingen, grip, botsen en schade.
import { roep } from '../kern/haken.js';
import { regels } from '../kern/spelregels.js';
import { rand, terug, G, ground, tegelOp, gatOp, clamp, lerp, smooth, haag } from '../kern/core.js';
import { TYPES } from '../bouw/geo.js';
import { deuk, massa, stoot, draai } from './botsen.js';
import { stapRijden, stapRealistisch, veerCarrosserie, landKlop, stapSlipstream } from './rijden.js';
import { cars, bump } from '../leven/actors.js';
import { trams } from '../ov/tram.js';
import { nearest, CARS } from '../wereld/net.js';
import { input } from '../kern/input.js';
import { sfx } from '../geluid/audio.js';
import { ui } from '../kern/melding.js';
import { splash, sparks, puff } from '../effect/fx.js';
import { STAD, wijkvak } from '../kern/stad.js';
import { saveJumpRecord } from '../samen/records.js';
import { pl } from './player.js';
import { handling } from './rijgedrag.js';
import { schud, camOpnieuw } from './camera.js';
import { isWater } from './lopen.js';
import { solids, carCircles } from './vast.js';
import { leave } from './doen.js';

/** houdt de speler aan de rand van de stad tegen en meldt dat */
export function edge() { const n = rand(pl.x, pl.z) < 0 && terug(pl); if (n) { const vn = pl.vx * n.x + pl.vz * n.z; if (vn > 0) { pl.vx -= vn * n.x; pl.vz -= vn * n.z; pl.v *= .9; } ui.toast(wijkvak(STAD.rand, pl.x, pl.z) || `Hier houdt ${STAD.naam} op. Daarachter is het vast ook gezellig`, 'rand'); } }

/** laat de auto van de speler één stap rijden met versnellingen, grip en botsingen */
export function carStep(dt) { // fietsmodel + 6-bak, AWD/RWD/FWD, veer-demper ophanging & live handling-tuner (Sketchbook/Fable_GTA-stijl)
  const c = pl.car, t = TYPES[c.type], van = t.k === 'van' || t.big, sport = ['mustang', 'tt', 'merc', 'tesla', 'mini21', 'etron'].includes(c.type), co = Math.cos(pl.h), si = -Math.sin(pl.h); let vf = pl.vx * co + pl.vz * si, vs = -pl.vx * si + pl.vz * co; const g = ground(pl.x, pl.z, pl.y + .8), off = [10, 11, 12, 13, 23, 16].includes(g.c), wet = G.wet; const th = G.ovDoorsLocked ? 0 : input.y, hb = G.ovDoorsLocked ? true : input.hb;
  const hd = handling, drv = hd.drive || 'awd', vast = G.ovDoorsLocked && Math.abs(vf) < .5 ? [pl.x, pl.z, pl.h] : null; // deuren open: de bus staat op de rem en schuift niet weg als er iemand tegenaan rijdt
  const bus = G.busDienst && c.type === 'bus'; pl.remB = th < 0 && vf > .6 ? Math.min(1, (pl.remB || 0) + dt * 1.1) : 0; const wantsNitro = !bus && input.run && th > 0 && pl.nitro > .04 && !off;
  if (wantsNitro && !pl.nitroOn) pl.nitroTik = 1;
  else pl.nitroTik = Math.max(0, (pl.nitroTik || 0) - dt * 3.5);
  pl.nitroOn = wantsNitro;
  if (pl.lekBand > 0) pl.lekBand = Math.max(0, pl.lekBand - dt);
  if (wantsNitro) { pl.nitro = regels.nitroVol ? 1 : Math.max(0, pl.nitro - dt * .32); schud(.08); G.rumble?.(.15, .35, 90); }
  else pl.nitro = Math.min(1, pl.nitro + dt * (regels.nitroTempo + (pl.fly ? .35 : 0) + ((pl.skid || 0) > .35 && Math.abs(vf) > 8 ? .26 : 0)));
  // Slipstream achter andere voertuigen
  stapSlipstream(pl, G.rijdend, dt);
  // 6-traps automatische versnellingsbak + RPM
  const prevG = pl.gear, spAbs = Math.abs(vf);
  if (vf < -.4) { pl.gear = 'R'; pl.rpm = clamp(.24 + spAbs / 12, .2, 1); }
  else {
    const tops = [8, 15, 23, 32, 41, 56].map(x => x * hd.topSpeed * (sport ? 1.08 : 1));
    let gi = 0; while (gi < 5 && spAbs > tops[gi] * .92) gi++;
    const gNum = gi + 1, lo = gi ? tops[gi - 1] * .55 : 0, hi = tops[gi];
    pl.gear = gNum;
    pl.rpm = clamp(.18 + (spAbs - lo) / Math.max(2, hi - lo) * .78 + (th > 0 ? .08 : -.04), .16, 1);
    if (typeof prevG === 'number' && gNum > prevG && th > .3 && spAbs > 10) {
      pl.shiftPop = 1;
      if (wantsNitro || sport) { sfx.shift?.(); sfx.knetter?.(); }
    } else if (th < .05 && (pl.prevThr || 0) > .45 && spAbs > 16 && sport) {
      sfx.knetter?.();
    }
  }
  pl.prevThr = th;
  const sl = ground(pl.x + co, pl.z + si, pl.y + 1).h - ground(pl.x - co, pl.z - si, pl.y + 1).h;
  const gebruikReal = hd.model === 'realistisch' || hd.naam === 'Realistisch';
  const dyn = (gebruikReal ? stapRealistisch : stapRijden)(pl, t, hd, { th, x: input.x, hb }, dt, { vf, vs, off, wet, snow: G.snow || 0, slope: sl, bus, van, sport, wantsNitro });
  vf = dyn.vf; vs = dyn.vs; pl.steer = dyn.steer; pl.yr = dyn.yr; const a = dyn.accel; pl.h += pl.yr * dt;
  const c2 = Math.cos(pl.h), s2 = -Math.sin(pl.h); pl.vx = c2 * vf - s2 * vs; pl.vz = s2 * vf + c2 * vs; pl.skid = dyn.skid;
  if (Math.abs(vf) > 9 && !tegelOp(pl.x + pl.vx * 1.6, pl.z + pl.vz * 1.6) && !gatOp(pl.x + pl.vx * 1.6, pl.z + pl.vz * 1.6) && rand(pl.x, pl.z) > 60) { const k = Math.exp(-dt * 1.6); pl.vx *= k; pl.vz *= k; }
  if (pl.dash > 0) pl.dash -= dt; /* zitten we vast in een ander voertuig en geeft de speler gas: na twee tellen mag je erdoorheen loskomen */ if (pl.tegen && input.y && Math.abs(pl.v) < 1.3) { if ((pl.klem = (pl.klem || 0) + dt) > 2) { pl.tegen.los = G.time + 5; pl.klem = 1.7; } } else pl.klem = Math.max(0, (pl.klem || 0) - dt); pl.tegen = null; const n = Math.ceil(Math.hypot(pl.vx, pl.vz) * dt / .4) || 1, out = {}, bx = pl.x, bz = pl.z; for (let i = 0; i < n; i++) { pl.x += pl.vx * dt / n; pl.z += pl.vz * dt / n; const L = t.L * .34, cc = Math.cos(pl.h), ss = -Math.sin(pl.h); pl.deckNow = ground(pl.x, pl.z, pl.y + .8).deck; for (const k of t.L > 8 ? [t.L / 2 - .95, .95 - t.L / 2, t.L * .21, t.L * -.21, 0] : [L, -L, 0]) { const p = { x: pl.x + cc * k, z: pl.z + ss * k }, ox = p.x, oz = p.z; if (solids(p, .9, pl.y + .1, 1.2, out, { vx: pl.vx, vz: pl.vz })) { const dx = p.x - ox, dz = p.z - oz; pl.x += dx; pl.z += dz; const vn = pl.vx * out.x + pl.vz * out.z; if (vn < 0) { pl.vx -= 1.25 * vn * out.x; pl.vz -= 1.25 * vn * out.z; pl.vx *= .96; pl.vz *= .96; pl.yr += (cc * out.z - ss * out.x) * Math.sign(k) * vn * -.05 * -1; if (vn < -3 && !(c.klapT > G.time)) { c.klapT = G.time + .3; deuk(c, p.x - out.x * .9, p.z - out.z * .9, -vn); if (vn < -7) G.raakAuto?.(c, (-vn - 6) * 7); } crash(-vn, true); } } cars.near(p.x, p.z, 8, o => { if (o === c || o.los > G.time || Math.abs(o.y - pl.y) > 1.8) return; carCircles(o, (a, b) => { const dx = pl.x + cc * k - a, dz = pl.z + ss * k - b, d = Math.hypot(dx, dz); if (d < 1.78 && d > .01) { if (d < 1.6 || t.big || TYPES[o.type].big) pl.tegen = o; const nx = dx / d, nz = dz / d; pl.x += nx * (1.78 - d) * .7; pl.z += nz * (1.78 - d) * .7; const ovx = o.state === 'ai' ? Math.cos(o.h) * o.v : o.vx, ovz = o.state === 'ai' ? -Math.sin(o.h) * o.v : o.vz, rn = (pl.vx - ovx) * nx + (pl.vz - ovz) * nz; if (rn < -.4) { const j = stoot(c.type, o.type, rn), px = a + nx * d * .5, pz = b + nz * d * .5, ma = massa(c.type), mo = massa(o.type); pl.vx += nx * j / ma; pl.vz += nz * j / ma; if (rn < -2) pl.yr += draai(c.type, pl.x, pl.z, px, pz, nx, nz, j) * .45; bump(o, -nx * j / mo, -nz * j / mo, draai(o.type, o.x, o.z, px, pz, -nx, -nz, j)); if (rn < -3 && !(o.klapT > G.time)) { o.klapT = G.time + .35; deuk(o, px, pz, -rn); deuk(c, px, pz, -rn * Math.min(1, mo / ma)); if (rn < -5) { G.raakAuto?.(o, (-rn - 4) * 13); G.raakAuto?.(c, (-rn - 5) * 6); } } crash(-rn, true); } } }); }); for (const tr of trams) for (const m of tr.m) if (Math.hypot(m.x - p.x, m.z - p.z) < 7) { const lx = (p.x - m.x) * Math.cos(m.h) - (p.z - m.z) * Math.sin(m.h), lz = (p.x - m.x) * Math.sin(m.h) + (p.z - m.z) * Math.cos(m.h); if (Math.abs(lx) < 3.6 && Math.abs(lz) < 2.2) { const d = (2.2 - Math.abs(lz)) * Math.sign(lz || 1); pl.x += Math.sin(m.h) * d; pl.z += Math.cos(m.h) * d; pl.vx = pl.vx * .6 + Math.sin(m.h) * Math.sign(lz) * 1; pl.vz = pl.vz * .6 + Math.cos(m.h) * Math.sign(lz) * 1; crash(5); } } } }
  { /* tegen een muur duwen is geen rijden: de snelheid is wat je echt aflegt */ const echt = Math.hypot(pl.x - bx, pl.z - bz) / Math.max(dt, .001), w = Math.hypot(pl.vx, pl.vz); if (echt < w * .6 - .3) { const f = (echt + .3) / w; pl.vx *= f; pl.vz *= f; vf *= f; } pl.muur = Math.abs(input.y) > .3 && echt < .8 && !pl.fly ? (pl.muur || 0) + dt : 0; }
  if (vast) { pl.x = vast[0]; pl.z = vast[1]; pl.h = vast[2]; pl.vx = pl.vz = pl.yr = 0; }
  edge(); const cc = Math.cos(pl.h), ss = -Math.sin(pl.h), A = t.ax[0], gf = ground(pl.x + cc * A, pl.z + ss * A, pl.y + .9), gr = ground(pl.x - cc * A, pl.z - ss * A, pl.y + .9), gl = ground(pl.x - ss * .75, pl.z + cc * .75, pl.y + .9), gt = ground(pl.x + ss * .75, pl.z - cc * .75, pl.y + .9); const y = Math.max((gf.h + gr.h) / 2, -99), bmp = off ? Math.sin(pl.x * 2.3) * Math.sin(pl.z * 2.9) * .025 * Math.min(1, Math.abs(vf) / 5) : 0; if (pl.y - y > .35 || pl.fly) { if (!pl.fly) { pl.fly = [pl.x, pl.z]; pl.vy = Math.max(0, pl.vg || 0) * 1.25; if (pl.vy > 3.5) G.slowMo?.(.46, .7); } pl.vy -= 12 * (G.grav || 1) * dt; pl.y = Math.max(y, pl.y + pl.vy * dt); if (pl.y <= y) { const jumpD = Math.hypot(pl.x - pl.fly[0], pl.z - pl.fly[1]); G.ev?.('sprong', jumpD); if (jumpD > 8 && saveJumpRecord(jumpD)) ui.toast(`Nieuw sprong-record: ${jumpD.toFixed(1).replace('.', ',')} m!`, 'jrec'); if (jumpD > 14) G.slowMo?.(.48, .55); pl.fly = null; landKlop(pl, pl.vy); if (pl.vy < -3) { schud(.35); sfx.hit(.3); G.rumble?.(.55, .4, 150); } } } else { pl.vg = lerp(pl.vg || 0, clamp((y - (pl.y0 ?? y)) / Math.max(dt, .004), -9, 9), .45); pl.vy = 0; pl.y = lerp(pl.y, y + bmp, 1 - Math.exp(-dt * 18)); }
  // veer-demper ophanging (verticale stuiter + duik/rol naar handling.suspension)
  const sk = hd.suspension;
  const veer = veerCarrosserie(pl, a, pl.yr * vf, bmp, dt, sk);
  pl.y0 = pl.fly ? undefined : y; if (G.spin > 0) pl.h += dt * 5; const kk = 1 - Math.exp(-dt * 9); c.pitch = lerp(c.pitch, clamp(Math.atan2(gf.h - gr.h, 2 * A), -.4, .4) + veer.pitch, kk); c.roll = lerp(c.roll, clamp(Math.atan2(gl.h - gt.h, 1.5), -.35, .35) + veer.roll, kk); if (isWater(gf) && isWater(gr) && !gf.deck) { sfx.splash(); splash(pl.x, pl.y, pl.z, 60); G.ev?.('nat'); ui.toast('De auto staat weer op de weg. Hij druipt nog wat'); const q = nearest(pl.lx ?? pl.x, pl.lz ?? pl.z, CARS, 200) || { x: 60, z: 20, h: 0 }; pl.x = q.x; pl.z = q.z; pl.h = q.h; { const r = G.routeNu?.(), n = r?.find(p => Math.hypot(p[0] - q.x, p[1] - q.z) > 9); if (n && (n[0] - q.x) * Math.cos(q.h) - (n[1] - q.z) * Math.sin(q.h) < 0) pl.h += Math.PI; } pl.vx = pl.vz = 0; pl.y = ground(q.x, q.z, 1e9).h; camOpnieuw(); } else if ([1, 2, 7].includes(g.c) && Math.random() < .05) { pl.lx = pl.x; pl.lz = pl.z; }
  pl.v = vf; pl.off = off; pl.gc = g.c; pl.thr = th > 0 ? th : 0; c.x = pl.x; c.y = pl.y + veer.heave; c.z = pl.z; c.h = pl.h; c.steer = pl.steer; c.dist += vf * dt; c.brake = (th < 0 && vf > .5) || hb; c.v = Math.abs(vf); cars.move(c); G.stats.km += Math.abs(vf) * dt / 1000; }
/** verwerkt een botsing met snelheid v: geluid, schudden, trillen en eventueel vonken */
export function crash(v, vonk) { if (v < 1.2 || pl.dash > 0) return; pl.dash = .25; sfx.hit(clamp(v / 14, .1, 1)); schud(clamp(v / 18, .05, .9)); G.rumble?.(clamp(v / 14, .2, 1), clamp(v / 10, .15, .9), 180); if (v > 3 && !vonk) sparks(pl.x + Math.cos(pl.h) * 1.8, pl.y + .6, pl.z - Math.sin(pl.h) * 1.8, Math.min(26, v * 2 | 0)); roep('botsing', v); }

/** laat de fiets van de speler één stap rijden, trager naast de weg */
export function bikeStep(dt) { const co = Math.cos(pl.h), si = -Math.sin(pl.h), g = ground(pl.x, pl.z, pl.y + .7), off = [10, 11, 12, 16, 23].includes(g.c), top = (input.run ? 10.5 : 6.6) * (off ? .55 : 1); let v = pl.v; if (input.y > 0) v += clamp(top - v, -3, 2.6) * dt * 1.1; else if (input.y < 0) v -= (v > .2 ? 7 : 1.2) * dt; else v -= clamp(v, -1, 1) * .7 * dt; const sl = ground(pl.x + co, pl.z + si, pl.y + .8).h - ground(pl.x - co, pl.z - si, pl.y + .8).h; v -= clamp(sl / 2, -.2, .2) * 6 * dt; v = clamp(v, -1.2, 14); const ms = lerp(.75, .14, smooth(1, 9, Math.abs(v))); pl.steer = lerp(pl.steer, -input.x * ms, 1 - Math.exp(-dt * 6)); pl.h += v / 1.1 * Math.tan(pl.steer) * dt; pl.lean = lerp(pl.lean, clamp(v * v / 1.1 * Math.tan(pl.steer) / 9.8, -.5, .5) * -.9, 1 - Math.exp(-dt * 6)); pl.vx = Math.cos(pl.h) * v; pl.vz = -Math.sin(pl.h) * v; const n = Math.ceil(Math.abs(v) * dt / .25) || 1; for (let i = 0; i < n; i++) { const p = { x: pl.x + pl.vx * dt / n, z: pl.z + pl.vz * dt / n }, out = {}, ox = p.x, oz = p.z; const gg = ground(p.x, p.z, pl.y + .7); pl.deckNow = gg.deck; if (gg.h > pl.y + .55) { v *= .2; break; } let hit = solids(p, .42, pl.y, 1.5, out, undefined, true); cars.near(p.x, p.z, 4, c => { if (Math.abs(c.y - pl.y) > 1.6) return; carCircles(c, (a, b) => { const dx = p.x - a, dz = p.z - b, d = Math.hypot(dx, dz); if (d < 1.3 && d > .01) { p.x = a + dx / d * 1.3; p.z = b + dz / d * 1.3; hit = true; } }); }); if (hit) { const mv = Math.hypot(p.x - pl.x, p.z - pl.z) * n / dt; if (Math.abs(v) - mv > 1.5) crash(Math.abs(v) - mv); v = Math.sign(v) * Math.min(Math.abs(v), mv + .3); } pl.x = p.x; pl.z = p.z; } edge(); const g2 = ground(pl.x, pl.z, pl.y + .7); if (isWater(g2)) { leave(true); sfx.splash(); ui.toast('Plons! Dat was geen stoep'); return; } pl.y = pl.y - g2.h > .4 ? Math.max(g2.h, pl.y - 6 * dt) : lerp(pl.y, g2.h, 1 - Math.exp(-dt * 16)); pl.v = v; pl.dist += v * dt; pl.gc = g2.c; G.stats.fiets += Math.abs(v) * dt / 1000; }

/** door een haag rijden: blaadjes, geritsel en een beetje vaart eraf, geen klap */
export function doorHaag(dt) { const fiets = pl.mode === 'bike', sp = fiets ? Math.abs(pl.v) : Math.hypot(pl.vx, pl.vz); if (sp < .6) return; const k = Math.exp(-dt * (fiets ? 2.4 : .9)), R = () => Math.random() - .5; if (fiets) pl.v *= k; else { pl.vx *= k; pl.vz *= k; }
  if (!(pl.haagT > G.time)) { pl.haagT = G.time + .17; sfx.ritsel?.(clamp(sp / 12, .3, 1)); G.rumble?.(.12, .1, 60); }
  const co = Math.cos(pl.h), si = -Math.sin(pl.h), m = Math.min(sp, 14) * .3; for (let i = 0; i < 2; i++) puff(4, haag.x + R() * 1.3, pl.y + .25 + Math.random() * .9, haag.z + R() * 1.3, co * m + R() * 2.4, 1 + Math.random() * 1.8, si * m + R() * 2.4, .07, 1.1 + Math.random() * .7, [.10, .21, .05], .95); }
