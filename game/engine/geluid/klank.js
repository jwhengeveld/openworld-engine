// Opgenomen geluiden en muziek. Alle korte geluiden zitten in één bestand (snd/geluid.mp3 met geluid.json ernaast); elk nummer bestaat uit drie even lange lagen die samen lopen en los in sterkte veranderen.
// Laadt pas als er gespeeld wordt; zolang iets er nog niet is speelt audio.js de berekende klank.
import { G, clamp } from '../kern/core.js';
let ac = null,
  uit = null,
  stad = null,
  bank = null,
  plek = null,
  schuif = 0,
  info = null;
const laatst = {},
  wanneer = {},
  stem = new Map();
const haal = async p => {
  const r = await fetch('snd/' + p);
  if (!r.ok) throw new Error(p);
  return r;
};
/** op telefoons halve geluidssnelheid: dat scheelt de helft van het geheugen */
const decode = (b, licht) => {
  if (licht)
    try {
      return new OfflineAudioContext(2, 1, 24000).decodeAudioData(b);
    } catch {}
  return ac.decodeAudioData(b);
};
/** seintjes van het spel zelf: die klinken overal hetzelfde. Al het andere gaat langs de bus van de stad en krijgt de echo en galm van de plek */
const SEIN = new Set(
  'goed fout tel start gewonnen verloren ronde klaar record golf rust blij gekregen munt kies terug rol knop lading1 lading2 lading3'.split(
    ' '
  )
);
const naarWaar = naam => (SEIN.has(naam) ? uit : stad);
/** start eenmalig het geluid en laadt de korte geluiden en muziekgegevens; bus = rechtstreeks naar buiten, wereld = met de klank van de plek */
export async function initKlank(ctx, bus, wereld = bus) {
  if (ac) return;
  ac = ctx;
  uit = bus;
  stad = wereld;
  mbus = ac.createGain();
  mbus.gain.value = 0;
  mbus.connect(uit);
  haalEigen();
  document.addEventListener('visibilitychange', () => {
    document.hidden ? ac.suspend?.() : ac.resume?.().catch?.(() => {});
  });
  try {
    const [j, m, b] = await Promise.all([
      haal('geluid.json').then(r => r.json()),
      haal('muziek.json').then(r => r.json()),
      haal('geluid.mp3').then(r => r.arrayBuffer()),
    ]);
    info = m;
    const q = await ac.decodeAudioData(b),
      d = q.getChannelData(0),
      n = (q.sampleRate * 0.19) | 0;
    let p = 0,
      v = 0;
    for (let i = 0; i < n; i++)
      if (Math.abs(d[i]) > v) {
        v = Math.abs(d[i]);
        p = i;
      }
    schuif = v > 0.05 ? p / q.sampleRate - 0.1 : 0;
    plek = j;
    bank = q;
  } catch (e) {
    console.warn('geluid laden lukte niet', e);
  }
}
/** geeft aan of het geluidsbestand geladen is */
export const klaar = () => !!bank;
// ---------- eigen opnamen van een spel
const eigen = new Map();
/** een spel met eigen geluid zet de bestanden in zijn map en meldt ze aan: laadEigen({ toeter: new URL('./snd/toeter.mp3', import.meta.url) }). Daarna speelt speel('toeter') het af, net als een gedeeld geluid. Ophalen gebeurt pas als het geluid aan staat */
export function laadEigen(lijst) {
  for (const [n, u] of Object.entries(lijst)) if (!eigen.has(n)) eigen.set(n, { u: String(u), b: null, p: null });
  if (ac) haalEigen();
}
function haalEigen() {
  for (const q of eigen.values())
    q.p ||= fetch(q.u)
      .then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(q.u))))
      .then(b => ac.decodeAudioData(b))
      .then(b => {
        q.b = b;
      })
      .catch(e => console.warn('eigen geluid laden lukte niet', e));
}
function speelEigen(E, naam, v, { p, wis, pan, dl, bus, duik, min }) {
  if (!ac || !E.b) return false;
  if (v < 0.004) return true;
  const n = ac.currentTime;
  if (n - (wanneer[naam] ?? -9) < min) return true;
  wanneer[naam] = n;
  const s = ac.createBufferSource(),
    g = ac.createGain();
  s.buffer = E.b;
  s.playbackRate.value = p * (1 + (Math.random() - 0.5) * 2 * wis);
  g.gain.value = v;
  let e = s.connect(g);
  if (pan) {
    const q = ac.createStereoPanner();
    q.pan.value = clamp(pan, -1, 1);
    e = e.connect(q);
  }
  e.connect(bus || naarWaar(naam));
  s.start(n + dl);
  if (duik) duikT = Math.max(duikT, duik);
  return true;
}
/** speelt een opname; p = snelheid, pan = links/rechts, dl = later, bus = waarheen (leeg = vanzelf goed), duik = muziek even zachter. Geeft false als de opname er (nog) niet is */
export function speel(naam, v = 1, { p = 1, wis = 0.06, pan = 0, dl = 0, bus = null, duik = 0, min = 0.035 } = {}) {
  const E = eigen.get(naam);
  if (E) return speelEigen(E, naam, v, { p, wis, pan, dl, bus, duik, min });
  const L = plek?.[naam];
  if (!bank || !L) return false;
  if (v < 0.004) return true;
  const n = ac.currentTime;
  if (n - (wanneer[naam] ?? -9) < min) return true;
  wanneer[naam] = n;
  let i = (Math.random() * L.length) | 0;
  if (L.length > 1 && i === laatst[naam]) i = (i + 1) % L.length;
  laatst[naam] = i;
  const s = ac.createBufferSource(),
    g = ac.createGain();
  s.buffer = bank;
  s.playbackRate.value = p * (1 + (Math.random() - 0.5) * 2 * wis);
  g.gain.value = v;
  let e = s.connect(g);
  if (pan) {
    const q = ac.createStereoPanner();
    q.pan.value = clamp(pan, -1, 1);
    e = e.connect(q);
  }
  e.connect(bus || naarWaar(naam));
  s.start(n + dl, Math.max(0, L[i][0] + schuif), L[i][1]);
  if (duik) duikT = Math.max(duikT, duik);
  return true;
}
/** een geluid dat blijft lopen (nitro); aanroepen met sterkte 0 stopt het zacht */
export function lus(naam, v, p = 1) {
  let q = stem.get(naam);
  if (!q) {
    if (v < 0.004 || !bank || !plek?.[naam]) return;
    const s = ac.createBufferSource(),
      g = ac.createGain(),
      [a, d] = plek[naam][0];
    s.buffer = bank;
    s.loop = true;
    s.loopStart = a + schuif + 0.004;
    s.loopEnd = a + schuif + d - 0.004;
    g.gain.value = 0;
    s.connect(g).connect(stad);
    s.start(0, s.loopStart);
    stem.set(naam, (q = { s, g }));
  }
  q.g.gain.setTargetAtTime(v, ac.currentTime, 0.06);
  q.s.playbackRate.setTargetAtTime(p, ac.currentTime, 0.1);
  if (v < 0.004) {
    q.s.stop(ac.currentTime + 0.5);
    stem.delete(naam);
  }
}

// ---------- muziek
let mbus = null,
  duikT = 0;
const buf = new Map(),
  loopt = new Map();
/** alvast ophalen; wat niet meer gebruikt wordt gaat het geheugen uit */
function bereid(...namen) {
  if (!ac || !info) return;
  for (const n of namen)
    if (info[n] && !buf.has(n)) {
      const licht = document.body.classList.contains('touch');
      const p = Promise.all(
          Array.from({ length: info[n].n }, (_, i) =>
            haal(`${n}-${i + 1}.mp3`)
              .then(r => r.arrayBuffer())
              .then(b => decode(b, licht))
          )
        )
          .then(L => {
            if (buf.get(n) === rec) rec.L = L;
          })
          .catch(() => {
            buf.delete(n);
            info[n].mis = (info[n].mis || 0) + 1;
            if (info[n].mis > 2) delete info[n];
          }),
        rec = { p, L: null };
      buf.set(n, rec);
    }
}
function begin(naam) {
  const L = buf.get(naam)?.L;
  if (!L) {
    bereid(naam);
    return null;
  }
  const t = ac.currentTime + 0.06,
    m = ac.createGain();
  m.gain.value = 0;
  m.connect(mbus);
  const S = L.map((b, i) => {
    const s = ac.createBufferSource(),
      g = ac.createGain();
    s.buffer = b;
    s.loop = true;
    s.loopStart = 0.25;
    s.loopEnd = 0.25 + info[naam].d;
    g.gain.value = 0;
    s.connect(g).connect(m);
    s.start(t, 0.25);
    return { s, g };
  });
  const o = { S, m, w: 0 };
  loopt.set(naam, o);
  return o;
}
function eind(naam) {
  const o = loopt.get(naam);
  loopt.delete(naam);
  for (const q of o.S)
    try {
      q.s.stop();
    } catch {}
  o.m.disconnect();
}
let stil = 0;
/** elk beeld: G.muziekStand() zegt wat er moet klinken: { naam, lagen: [a, b, c], tempo, over: nummer dat er tijdelijk overheen gaat } */
export function stapMuziek(dt) {
  if (!ac || !info) return;
  const st = (G.set.muz ?? 0.6) > 0.01 && G.set.vol > 0.01 ? G.muziekStand?.() : null,
    n = ac.currentTime,
    rust = document.body.classList.contains('paused') ? 0.35 : 1;
  duikT = Math.max(0, duikT - dt);
  mbus.gain.setTargetAtTime((G.set.muz ?? 0.6) * 0.95 * rust * (duikT > 0 ? 0.42 : 1), n, duikT > 0 ? 0.04 : 0.25);
  const over = st?.over && (buf.get(st.over)?.L || (bereid(st.over), null)) ? st.over : null,
    wil = new Map();
  if (st) {
    wil.set(st.naam, over ? 0 : 1);
    if (over) wil.set(over, 1);
  }
  for (const [k, w] of wil) {
    const o = loopt.get(k) || begin(k);
    if (!o) continue;
    if (k === over && !o.over) {
      o.over = true;
      o.snel = true;
    }
    o.m.gain.setTargetAtTime(w, n, w ? (k === over || o.was0 ? 0.05 : 0.4) : 0.06);
    o.was0 = !w;
    if (k === over) o.S.forEach(q => q.g.gain.setTargetAtTime(1, n, 0.02));
    else
      o.S.forEach((q, i) => {
        const v = st.lagen[i] ?? 0;
        q.g.gain.setTargetAtTime(v, n, v > (q.v || 0) ? 0.5 : 1.1);
        q.v = v;
        q.s.playbackRate.setTargetAtTime(st.tempo || 1, n, 0.4);
      });
    o.weg = 0;
  }
  for (const [k, o] of loopt)
    if (!wil.has(k)) {
      o.m.gain.setTargetAtTime(0, n, o.over ? 0.08 : 0.45);
      if ((o.weg = (o.weg || 0) + dt) > (o.over ? 0.5 : 2.6)) {
        eind(k);
        buf.delete(k);
      }
    }
  stil = loopt.size && [...wil.keys()].some(k => loopt.has(k)) ? 1 : 0;
}
/** klinkt er nu muziek? dan zwijgt de autoradio */
export const muziekAan = () => !!stil;
