// Code en opmaak uit een stadspakket: leest wat een bestand invoert, zegt wat niet mag, en maakt er modules van die de browser uit het geheugen
// laadt. Voert zelf niets uit en werkt ook buiten de browser (tools/compileer.mjs nakijken). Afscherming is dit niet: zie docs/STADSPAKKET.md.
const WOORD = /[\w$]/,
  VOOR_PATROON = new Set(
    'return typeof case in of delete void throw new else do instanceof await yield default extends'.split(' ')
  );

/** knipt code in stukjes: { s: 'woord' | 'tekst' | 'sjabloon' | 'teken', v, van, tot }; commentaar en zoekpatronen vallen weg */
export function stukjes(t) {
  const L = [],
    diep = []; // open accolades in elke ${…}
  let i = 0;
  const zet = (s, v, van, tot) => {
    L.push({ s, v, van, tot });
    i = tot;
  };
  const sjabloon = () => {
    // vanaf ` of } tot het eind van dit stuk sjabloontekst
    let k = i + 1;
    for (; k < t.length && t[k] !== '`'; k++) {
      if (t[k] === '\\') k++;
      else if (t[k] === '$' && t[k + 1] === '{') {
        diep.push(0);
        return zet('sjabloon', t.slice(i + 1, k), i, k + 2);
      }
    }
    zet('sjabloon', t.slice(i + 1, k), i, k + 1);
  };
  while (i < t.length) {
    const c = t[i],
      d = t[i + 1];
    if (/\s/.test(c)) i++;
    else if (c === '/' && (d === '/' || d === '*')) {
      const e = d === '/' ? t.indexOf('\n', i) : t.indexOf('*/', i + 2);
      i = e < 0 ? t.length : d === '/' ? e : e + 2;
    } else if (c === '"' || c === "'") {
      let k = i + 1;
      while (k < t.length && t[k] !== c && t[k] !== '\n') k += t[k] === '\\' ? 2 : 1;
      zet('tekst', t.slice(i + 1, k), i, k + 1);
    } else if (c === '`') sjabloon();
    else if (c === '}' && diep.at(-1) === 0) {
      diep.pop();
      sjabloon();
    } else if (c === '/') {
      const v = L.at(-1),
        patroon = !v || (v.s === 'teken' ? !/[)\]}]/.test(v.v) : v.s === 'woord' && VOOR_PATROON.has(v.v));
      if (!patroon) {
        zet('teken', c, i, i + 1);
        continue;
      }
      let k = i + 1,
        vak = false;
      for (; k < t.length && t[k] !== '\n' && (t[k] !== '/' || vak); k++) {
        if (t[k] === '\\') k++;
        else if (t[k] === '[') vak = true;
        else if (t[k] === ']') vak = false;
      }
      zet('patroon', '', i, k + 1);
    } else if (WOORD.test(c) || c > '\x7f') {
      let k = i + 1;
      while (k < t.length && (WOORD.test(t[k]) || t[k] > '\x7f')) k++;
      zet('woord', t.slice(i, k), i, k);
    } else {
      if (diep.length) {
        if (c === '{') diep[diep.length - 1]++;
        else if (c === '}') diep[diep.length - 1]--;
      }
      zet('teken', c, i, i + 1);
    }
  }
  return L;
}

/** wat een module invoert: [{ naam, van, tot }] (de plek van de tekst met aanhalingstekens), en `vreemd` voor een import() zonder vaste tekst */
export function invoer(t) {
  const L = stukjes(t),
    uit = [],
    vreemd = [];
  L.forEach((x, i) => {
    if (x.s !== 'woord' || L[i - 1]?.v === '.' || (x.v !== 'import' && x.v !== 'export')) return;
    const bij = q => uit.push({ naam: q.v, van: q.van, tot: q.tot });
    let k = i + 1;
    const na = L[k];
    if (!na) return;
    if (x.v === 'import') {
      if (na.v === '.' || na.v === ':' || na.v === '=') return; // import.meta, of gewoon een naam
      if (na.s === 'tekst') return void bij(na);
      if (na.s === 'teken' && na.v === '(') {
        const n = L[k + 1],
          e = L[k + 2];
        if (L[i - 1]?.v === 'function') return;
        if (n?.s === 'tekst' && (e?.v === ')' || e?.v === ',')) bij(n);
        else vreemd.push(x.van);
        return;
      }
    } else if (na.v !== '{' && na.v !== '*') return;
    // import a, { b as c } from '…' en export { a } from '…': tot het woord from, de haakjes mogen er tussen staan
    for (let n = 0; k < L.length && n < 4000; k++, n++) {
      if (L[k].s === 'tekst') {
        if (L[k - 1].s === 'woord' && L[k - 1].v === 'from') bij(L[k]);
        // een naam tussen aanhalingstekens ({ 'a b' as c }) hoort nog bij de lijst
        else if (L[k + 1]?.v !== 'as' && L[k - 1].v !== 'as') return;
        else continue;
        return;
      }
      if (L[k].v === ';' || L[k].v === '(' || L[k].v === '=') return;
      if (x.v === 'export' && L[k].v === '}' && L[k + 1]?.v !== 'from') return;
    }
  });
  return { uit, vreemd };
}

const VAST = /^three(\/webgpu|\/tsl|\/addons\/[\w./-]+)?$/,
  EIGEN = /^openworld(?:\/((?:engine|spellen)\/[\w./-]+\.js))?$/;
/**
 * Waar wijst een invoer heen? Het pakket doet of het in de map steden/<id>/ van het spel staat. Geeft { pakket } (een bestand uit het pakket),
 * { spel } (een bestand van het spel; '' is de ingang 'openworld'), { vast } (three) of { fout }.
 */
export function wijst(naam, pad, id) {
  if (VAST.test(naam) && !naam.includes('..')) return { vast: naam };
  const e = EIGEN.exec(naam);
  if (e && !naam.includes('..')) return { spel: e[1] || '' };
  if (!/^\.\.?\//.test(naam))
    return {
      fout: /^([a-z]+:|\/)/i.test(naam)
        ? `${pad} haalt code van een adres (${naam.slice(0, 60)})`
        : `${pad} vraagt een pakket dat er niet is ("${naam.slice(0, 60)}")`,
    };
  const D = ['steden', id, ...pad.split('/').slice(0, -1)];
  for (const s of naam.split('/')) {
    if (s === '..') {
      if (!D.length) return { fout: `${pad} voert iets in van buiten het spel (${naam})` };
      D.pop();
    } else if (s !== '.') D.push(s);
  }
  const heel = D.join('/'),
    thuis = `steden/${id}/`;
  if (heel.startsWith(thuis)) return { pakket: heel.slice(thuis.length) };
  if (/^(engine|spellen)\/[\w./-]+\.js$/.test(heel)) return { spel: heel };
  return { fout: `${pad} voert iets in van buiten het pakket (${naam})` };
}

/** geeft de redenen waarom een codebestand niet geladen wordt. `bestaat(pad)` zegt of een codebestand in het pakket zit */
export function codeFouten(tekst, pad, id, bestaat) {
  const { uit, vreemd } = invoer(tekst),
    fouten = vreemd.length ? [`${pad} gebruikt import() met een naam die pas tijdens het spelen bekend is`] : [];
  for (const q of uit) {
    const w = wijst(q.naam, pad, id);
    if (w.fout) fouten.push(w.fout);
    else if (w.pakket != null && !bestaat(w.pakket)) fouten.push(`${pad} mist ${w.pakket}`);
  }
  return fouten;
}

const URLS = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"\s]*))\s*\)/gi;
/** de bestanden die een stijlblad noemt, als paden in het pakket: { paden, fouten } */
export function stijlInvoer(tekst, pad) {
  const t = tekst.replace(/\/\*[\s\S]*?\*\//g, ''),
    paden = [],
    fouten = [];
  if (/@import/i.test(t)) fouten.push(`${pad} haalt een ander stijlblad op (@import)`);
  // een schrijfwijze met \ kan een adres verbergen; in content: "\2192" is ze gewoon een teken
  if (/\\|image-set|\bsrc\(/i.test(t.replace(/content\s*:\s*("[^"]*"|'[^']*')/gi, '')))
    fouten.push(`${pad} gebruikt een schrijfwijze die niet na te kijken is`);
  for (const m of t.matchAll(URLS)) {
    const u = m[1] ?? m[2] ?? m[3];
    if (/^(data:image\/|#)/.test(u)) continue;
    const w = /^[a-z]+:|^\//i.test(u) ? null : wijst(/^\.\.?\//.test(u) ? u : './' + u, pad, 'x');
    if (w?.pakket) paden.push([u, w.pakket]);
    else fouten.push(`${pad} verwijst naar iets buiten het pakket (${u.slice(0, 60)})`);
  }
  return { paden, fouten };
}

/** hetzelfde stijlblad met andere adressen: `naar` is een Map van wat er stond naar wat er moet staan */
export const stijlMet = (tekst, naar) =>
  tekst.replace(URLS, (heel, a, b, c) => (naar.has(a ?? b ?? c) ? `url("${naar.get(a ?? b ?? c)}")` : heel));

/** adressen van elders in de tekst van code (niet in commentaar): voor nakijken. Een naamruimte van w3.org is geen adres */
export const adressen = t =>
  stukjes(t)
    .filter(q => q.s === 'tekst' || q.s === 'sjabloon')
    .flatMap(q => q.v.match(/\b(?:https?|wss?):\/\/[^\s'"`)]*/g) || [])
    .filter(u => !/^https?:\/\/www\.w3\.org\//.test(u));

/**
 * Maakt van de codebestanden van een pakket adressen die de browser kan invoeren. `teksten` is een Map pad -> code, `begin` zijn de bestanden
 * waar het om gaat, `adres(tekst, pad)` maakt het adres (een blob in de browser), `spel` is de map van het spel en `ingang` het adres achter
 * 'openworld'. Een module die twee keer gevraagd wordt is dezelfde. Geeft een Map pad -> adres.
 */
export function maakModules({
  teksten,
  begin,
  id,
  adres,
  spel,
  ingang = spel + 'spellen/ingang.js',
  klaar = new Map(),
}) {
  const bezig = [];
  const maak = pad => {
    if (klaar.has(pad)) return klaar.get(pad);
    if (bezig.includes(pad))
      throw new Error(
        `${[...bezig.slice(bezig.indexOf(pad)), pad].join(' -> ')}: deze bestanden voeren elkaar in; haal het gedeelde deel eruit`
      );
    const t = teksten.get(pad);
    if (t == null) throw new Error(`${pad} zit niet in het pakket`);
    const f = codeFouten(t, pad, id, p => teksten.has(p));
    if (f.length) throw new Error(f[0]);
    bezig.push(pad);
    let uit = '',
      tot = 0;
    for (const q of invoer(t).uit.sort((a, b) => a.van - b.van)) {
      const w = wijst(q.naam, pad, id),
        // ook 'openworld/engine/…' wordt een vol adres: dezelfde module als die het spel zelf gebruikt
        naar = w.vast || (w.pakket != null ? maak(w.pakket) : w.spel ? spel + w.spel : ingang);
      uit += t.slice(tot, q.van) + JSON.stringify(naar);
      tot = q.tot;
    }
    bezig.pop();
    const a = adres(`${uit}${t.slice(tot)}\n//# sourceURL=steden/${id}/${pad}`, pad);
    klaar.set(pad, a);
    return a;
  };
  for (const p of begin) maak(p);
  return klaar;
}
