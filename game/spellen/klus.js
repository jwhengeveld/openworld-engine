// Opdrachten en geheimen die een stad zelf meebrengt: de stad zet ze in deze lijsten, game.js en ui.js laten ze zien.
/** opdrachten: { id, x, z, n: naam, knop, begin(j), stap(j, dt, T), hud(j), eind(j) } */ export const KLUS = [];
export let klusNu = null;
/** geheimen: [id, naam, tip] */ export const EGGS = [];
/** begint opdracht `id`; game.js bewaart hem als game.job */
export function klusBegin(id) {
  const q = KLUS.find(k => k.id === id),
    j = (klusNu = { k: 'klus', id, q, f: 0, t: 0, L: [] });
  q.begin(j);
  return j;
}
export function klusStap(j, dt, T_) {
  j.near = null;
  j.t += dt;
  j.q.stap(j, dt, T_);
}
export const klusHud = j => ({ t: j.q.n, ...j.q.hud(j) });
export function klusEind(j) {
  klusNu = null;
  j.q.eind?.(j);
}
