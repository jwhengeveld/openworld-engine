// Kijkt JSON na tegen een schema uit docs/schema/. Kent het deel van JSON Schema dat die schema's gebruiken; onbekende sleutelwoorden geven een fout,
// zodat een schema nooit stilletjes minder controleert dan er staat.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MAP = join(dirname(fileURLToPath(import.meta.url)), '../../docs/schema');
/** leest docs/schema/<naam>.schema.json */
export const leesSchema = naam => JSON.parse(readFileSync(join(MAP, naam + '.schema.json'), 'utf8'));

const UITLEG = new Set([
    '$schema',
    '$id',
    '$defs',
    'title',
    'description',
    'default',
    'examples',
    '$comment',
    'then',
    'else',
  ]),
  SOORT = {
    string: v => typeof v === 'string',
    number: v => typeof v === 'number' && Number.isFinite(v),
    integer: v => Number.isInteger(v),
    boolean: v => typeof v === 'boolean',
    array: Array.isArray,
    object: v => !!v && typeof v === 'object' && !Array.isArray(v),
    null: v => v === null,
  },
  NAAM = {
    string: 'tekst',
    number: 'een getal',
    integer: 'een heel getal',
    boolean: 'true of false',
    array: 'een lijst',
    object: 'een object',
    null: 'null',
  };

/** geeft de fouten als leesbare regels: "spellen[0].ingang ontbreekt" */
export function kijkSchema(v, schema, wortel = schema, plek = '') {
  const F = [],
    hier = plek || 'het bestand',
    fout = t => void F.push(`${hier} ${t}`),
    bij = (k, w, s) =>
      F.push(...kijkSchema(w, s, wortel, typeof k === 'number' ? `${plek}[${k}]` : plek ? `${plek}.${k}` : k)),
    obj = SOORT.object(v);
  for (const [k, s] of Object.entries(schema)) {
    if (UITLEG.has(k)) continue;
    if (k === '$ref') F.push(...kijkSchema(v, wortel.$defs[s.replace('#/$defs/', '')], wortel, plek));
    else if (k === 'type') {
      if (!SOORT[s](v)) return [`${hier} moet ${NAAM[s]} zijn`];
    } else if (k === 'const') {
      if (v !== s) fout(`moet ${JSON.stringify(s)} zijn`);
    } else if (k === 'enum') {
      if (!s.includes(v)) fout(`moet een van deze zijn: ${s.join(', ')}`);
    } else if (k === 'required') {
      if (obj) for (const n of s) if (!(n in v)) F.push(`${plek ? plek + '.' : ''}${n} ontbreekt`);
    } else if (k === 'properties') {
      if (obj) for (const n of Object.keys(s)) if (Object.hasOwn(v, n)) bij(n, v[n], s[n]);
    } else if (k === 'additionalProperties') {
      if (!obj || s === true) continue;
      for (const n of Object.keys(v))
        if (!Object.hasOwn(schema.properties || {}, n)) {
          if (s === false) fout(`kent geen veld "${n}"`);
          else bij(n, v[n], s);
        }
    } else if (k === 'propertyNames') {
      if (obj)
        for (const n of Object.keys(v)) F.push(...kijkSchema(n, s, wortel, `${plek ? plek + ' ' : ''}veld "${n}"`));
    } else if (k === 'items') {
      if (Array.isArray(v)) v.forEach((w, i) => bij(i, w, s));
    } else if (k === 'minItems') {
      if (Array.isArray(v) && v.length < s) fout(`heeft minstens ${s} nodig`);
    } else if (k === 'maxItems') {
      if (Array.isArray(v) && v.length > s) fout(`heeft er hooguit ${s}`);
    } else if (k === 'pattern') {
      if (typeof v === 'string' && !new RegExp(s, 'u').test(v)) fout(`heeft niet de goede vorm ("${v.slice(0, 40)}")`);
    } else if (k === 'minLength') {
      if (typeof v === 'string' && v.length < s) fout('is leeg');
    } else if (k === 'maxLength') {
      if (typeof v === 'string' && v.length > s) fout(`is te lang (hooguit ${s} tekens)`);
    } else if (k === 'minimum') {
      if (typeof v === 'number' && v < s) fout(`is te klein (minstens ${s})`);
    } else if (k === 'maximum') {
      if (typeof v === 'number' && v > s) fout(`is te groot (hooguit ${s})`);
    } else if (k === 'exclusiveMinimum') {
      if (typeof v === 'number' && v <= s) fout(`moet groter dan ${s} zijn`);
    } else if (k === 'allOf') for (const q of s) F.push(...kijkSchema(v, q, wortel, plek));
    else if (k === 'anyOf' || k === 'oneOf') {
      const U = s.map(q => kijkSchema(v, q, wortel, plek)),
        goed = U.filter(u => !u.length).length;
      // laat de klachten zien van de vorm die er het dichtst bij komt
      if (!goed) F.push(...U.sort((a, b) => a.length - b.length || b[0].length - a[0].length)[0]);
      else if (k === 'oneOf' && goed > 1) fout('past op meer dan een vorm');
    } else if (k === 'if') {
      const tak = kijkSchema(v, s, wortel, plek).length ? schema.else : schema.then;
      if (tak) F.push(...kijkSchema(v, tak, wortel, plek));
    } else throw new Error(`het schema gebruikt "${k}", dat kent tools/pakket/schema.mjs niet`);
  }
  return F;
}
