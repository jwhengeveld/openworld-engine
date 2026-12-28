// Versiebeheerde opslagmanager per stad (fout-isolatie, validatie/sanitize en migratie).
// Direct unit-testbaar in Node.js (valt terug op in-memory opslag als localStorage ontbreekt).

const geheugen = new Map();
const _store = () => {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {}
  return {
    getItem: k => (geheugen.has(k) ? geheugen.get(k) : null),
    setItem: (k, v) => { geheugen.set(k, String(v)); },
    removeItem: k => { geheugen.delete(k); },
  };
};

const schemas = new Map();
const maakSleutel = (naam, stadId) => (stadId ? `opencity:${stadId}:${naam}` : `opencity:${naam}`);

/**
 * Registreer een opgeslagen blok met versie, defaults, optionele migrate(oud, vanVersie) en sanitize(data).
 */
export function registreer(naam, def = {}) {
  schemas.set(naam, {
    versie: def.versie ?? 1,
    defaults: def.defaults ?? (() => ({})),
    migrate: def.migrate ?? (d => d),
    sanitize: def.sanitize ?? (d => d),
    perStad: def.perStad !== false,
    oudSleutels: def.oudSleutels || [],
  });
}

function klon(v) {
  if (v && typeof v === 'object') return JSON.parse(JSON.stringify(v));
  return v;
}

/**
 * Laad een geregistreerd blok. Isoleert corrupt JSON en migreert oudere versies automatisch.
 */
export function laad(naam, stadId = '') {
  const s = schemas.get(naam) || { versie: 1, defaults: () => ({}), migrate: d => d, sanitize: d => d, perStad: !!stadId, oudSleutels: [] };
  const store = _store();
  const key = maakSleutel(naam, s.perStad ? stadId : '');
  const defVal = () => klon(typeof s.defaults === 'function' ? s.defaults() : s.defaults);

  try {
    let raw = store.getItem(key);
    let legacy = false;
    if (raw == null && s.oudSleutels?.length) {
      for (const ok of s.oudSleutels) {
        const v = store.getItem(ok);
        if (v != null) { raw = v; legacy = true; break; }
      }
    }
    if (raw == null) return defVal();

    const parsed = JSON.parse(raw);
    let versie = 0, data = parsed;
    if (!legacy && parsed && typeof parsed === 'object' && '__v' in parsed && 'd' in parsed) {
      versie = Number(parsed.__v) || 0;
      data = parsed.d;
    }
    if (versie < s.versie) {
      data = s.migrate(data, versie);
    }
    const schoon = s.sanitize(data ?? defVal(), defVal());
    if (legacy || versie < s.versie) slaOp(naam, schoon, stadId);
    return schoon;
  } catch {
    return defVal();
  }
}

/**
 * Sla een blok op met versienummer. Fouten (bijv. quota vol) worden veilig opgevangen.
 */
export function slaOp(naam, data, stadId = '') {
  const s = schemas.get(naam) || { versie: 1, defaults: () => ({}), sanitize: d => d, perStad: !!stadId };
  const store = _store();
  const key = maakSleutel(naam, s.perStad ? stadId : '');
  const defVal = klon(typeof s.defaults === 'function' ? s.defaults() : (s.defaults || {}));
  try {
    const schoon = s.sanitize(data, defVal);
    store.setItem(key, JSON.stringify({ __v: s.versie, t: Date.now(), d: schoon }));
    return true;
  } catch {
    return false;
  }
}

/**
 * Basis hulpfunctie om velden uit een object veilig te schonen volgens het type van defaults.
 */
export function sanitize(obj, defaults) {
  if (!obj || typeof obj !== 'object') return klon(defaults);
  const out = klon(defaults);
  for (const k of Object.keys(defaults)) {
    const v = obj[k], d = defaults[k];
    if (v === undefined || v === null) continue;
    if (typeof d === 'number') out[k] = Number.isFinite(+v) ? +v : d;
    else if (typeof d === 'boolean') out[k] = !!v;
    else if (typeof d === 'string') out[k] = String(v);
    else if (Array.isArray(d)) out[k] = Array.isArray(v) ? v.slice() : d.slice();
    else if (typeof d === 'object') out[k] = sanitize(v, d);
  }
  return out;
}

/**
 * Verwijder een opgeslagen blok.
 */
export function wis(naam, stadId = '') {
  const s = schemas.get(naam);
  const key = maakSleutel(naam, s?.perStad === false ? '' : stadId);
  try { _store().removeItem(key); return true; } catch { return false; }
}
