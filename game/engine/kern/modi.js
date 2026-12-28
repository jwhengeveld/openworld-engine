// Dynamische spelmodus-registry & pluginlader voor Open City Engine v2.
// Ondersteunt declaratieve JSON-pakketten (checkpoint, verzamel, tijdrit, verken) én JS-hook modi.
// Pure JS + IndexedDB (zonder Three.js, direct unit-testbaar in Node.js).
import { modePackPut, modePackList, modePackDelete } from './cache.js';

export const MODUS_TYPEN = new Set(['checkpoint', 'verzamel', 'tijdrit', 'verken']);
const ID_RE = /^[a-z0-9-]+$/;
const extraModi = new Map();
let verversCb = null;

export const zetModiVervers = fn => { verversCb = typeof fn === 'function' ? fn : null; };
const meldVervers = () => { try { verversCb?.(); } catch {} };

/**
 * Valideer een declaratieve spelmodusdefinitie. Geeft een genormaliseerd object terug of gooit een Error.
 */
export function valideerModusDef(obj) {
  if (!obj || typeof obj !== 'object') throw new Error('Ongeldige spelmodusdefinitie (geen JSON-object)');
  const id = String(obj.id || '').trim().toLowerCase();
  if (!ID_RE.test(id)) throw new Error(`Ongeldig spelmodus-id: "${obj.id}" (gebruik a-z, 0-9 en -)`);
  const naam = String(obj.naam || '').trim();
  if (!naam) throw new Error(`Spelmodus "${id}" mist een naam`);
  const desc = String(obj.desc || '').trim();
  if (!desc) throw new Error(`Spelmodus "${id}" mist een beschrijving (desc)`);
  const heeftHooks = typeof obj.start === 'function' || typeof obj.update === 'function';
  const type = obj.type ? String(obj.type).trim().toLowerCase() : (heeftHooks ? 'custom' : 'checkpoint');
  if (!heeftHooks && !MODUS_TYPEN.has(type)) {
    throw new Error(`Onbekend spelmodustype "${type}" (toegestaan: ${[...MODUS_TYPEN].join(', ')})`);
  }
  const out = {
    ...obj,
    id,
    naam,
    desc,
    type,
    versie: String(obj.versie || '1.0.0'),
    icoon: obj.icoon ? String(obj.icoon) : 'race',
    aantal: Math.max(1, Math.min(30, Number(obj.aantal) || 6)),
    tijdLimiet: obj.tijdLimiet != null ? Math.max(15, Number(obj.tijdLimiet) || 120) : null,
    beloning: Math.max(0, Number(obj.beloning) || 200),
    extern: true,
  };
  return out;
}

/**
 * Registreer een nieuwe spelmodus in de live registry en meld de HUD/menu om te verversen.
 */
export function registreerModus(def) {
  const schoon = valideerModusDef(def);
  extraModi.set(schoon.id, schoon);
  meldVervers();
  return schoon;
}

/**
 * Verwijder een extern geregistreerde spelmodus (en ruim zijn opgeslagen pakket op).
 */
export async function verwijderModus(id) {
  const clean = String(id || '').trim().toLowerCase();
  const had = extraModi.delete(clean);
  if (typeof window !== 'undefined' && window.NG_DESKTOP?.deleteModePack) {
    try { await window.NG_DESKTOP.deleteModePack(clean); } catch {}
  } else {
    try { await modePackDelete(clean); } catch {}
  }
  meldVervers();
  return had;
}

export const alleExtraModi = () => [...extraModi.values()];
export const vindExtraModus = id => extraModi.get(String(id || '').toLowerCase()) || null;

/**
 * Haal een extern modus-JSON op, valideer, bewaar (Desktop userData/modes/ of IndexedDB) en registreer direct.
 */
export async function installeerModusPakket(manifestUrl) {
  const url = String(manifestUrl || '').trim();
  if (!url) throw new Error('Geen spelmodus-URL opgegeven');
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`Kan spelmodus niet ophalen (${r.status})`);
  const raw = await r.json();
  const def = valideerModusDef({ ...raw, bronUrl: url });
  if (typeof window !== 'undefined' && window.NG_DESKTOP?.installModePack && /^https?:\/\//i.test(url)) {
    try { await window.NG_DESKTOP.installModePack(url); } catch {}
  } else {
    await modePackPut(def);
  }
  registreerModus(def);
  return { ok: true, id: def.id, def };
}

/**
 * Laad alle inline stadsmodi (`STAD.modi`), Desktop `userData/modes/` en IndexedDB `modepacks`.
 */
export async function laadGeinstalleerdeModi() {
  const geladen = [];
  const inline = globalThis.STAD?.modi;
  if (Array.isArray(inline)) {
    for (const m of inline) {
      try { geladen.push(registreerModus({ ...m, bronPakket: 'stad' })); } catch {}
    }
  }
  if (typeof window !== 'undefined' && window.NG_DESKTOP?.listModes) {
    try {
      const desk = await window.NG_DESKTOP.listModes();
      for (const m of desk || []) {
        try { geladen.push(registreerModus({ ...m, bronPakket: 'desktop' })); } catch {}
      }
    } catch {}
  }
  try {
    const idb = await modePackList();
    for (const m of idb || []) {
      try { geladen.push(registreerModus({ ...m, bronPakket: 'pakket' })); } catch {}
    }
  } catch {}
  return geladen;
}
