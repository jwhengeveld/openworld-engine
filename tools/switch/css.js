// Vertaalt css naar wat Brewser op de Switch begrijpt. Kent hij één stukje van een selector niet, dan slaat hij de hele regel over.
// :is en :where worden losse selectors, :has wordt een klasse die sd.js bijhoudt, en een paar eigenschappen krijgen een andere schrijfwijze.
// Draait bij het inpakken (webversie.mjs) en in het spel zelf, voor de css van losse pakketten.

/** splitst op een teken, maar niet binnen haakjes of aanhalingstekens */
function splits(t, teken) {
  const uit = [];
  let diep = 0,
    q = '',
    van = 0;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) q = c === q && t[i - 1] !== '\\' ? '' : q;
    else if (c === '"' || c === "'") q = c;
    else if (c === '(' || c === '[') diep++;
    else if (c === ')' || c === ']') diep--;
    else if (c === teken && !diep) (uit.push(t.slice(van, i)), (van = i + 1));
  }
  return [...uit, t.slice(van)].map(s => s.trim()).filter(Boolean);
}
/** het eerste `:naam(…)` in een selector: [begin, binnenkant, einde] */
function haakjes(s, naam) {
  const a = s.search(new RegExp(`:${naam}\\(`));
  if (a < 0) return null;
  let i = a + naam.length + 2,
    diep = 1;
  for (; diep && i < s.length; i++) diep += s[i] === '(' ? 1 : s[i] === ')' ? -1 : 0;
  return [a, s.slice(a + naam.length + 2, i - 1), i];
}
/** alleen de laatste schakel van een selector: `a b.c` geeft ['a ', 'b.c'] */
function schakel(s) {
  let diep = 0;
  for (let i = s.length - 1; i >= 0; i--) {
    if (/[)\]]/.test(s[i])) diep++;
    else if (/[(\[]/.test(s[i])) diep--;
    else if (!diep && /[\s>+~]/.test(s[i])) return [s.slice(0, i + 1), s.slice(i + 1)];
  }
  return ['', s];
}
const voegIn = (voor, stuk, na) => {
  // een element hoort vooraan: `.a` + `button` wordt `button.a`
  if (!/^[a-z*]/i.test(stuk) || /(^|[\s>+~])$/.test(voor)) return voor + stuk + na;
  const [begin, deel] = schakel(voor);
  return /^[a-z]/i.test(deel) ? null : begin + stuk.replace(/^\*/, '') + deel + na;
};
/** één selector wordt nul of meer selectors die Brewser kent; heeft: hier komen de :has-klassen in */
export function selectors(s, heeft) {
  s = s.replace(/:focus(-visible)?(?![-\w])/g, '.ng-focus').replace(/:only-child/g, ':first-child:last-child');
  if (/::(placeholder|marker|selection|backdrop|first-line|first-letter|-webkit|-moz)|:(popover|autofill)/.test(s)) return [];
  const h = haakjes(s, 'has');
  // de binnenste eerst: `:where(:has(…))` en `:not(:has(…))` hebben de klasse al als ze zelf aan de beurt zijn
  if (h) {
    const klas = 'heeft-' + [...(s.slice(0, h[0]) + h[1])].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
    let basis = s.slice(0, h[0]);
    // staat hij in een :not, :is of :where, dan hoort de klasse bij de schakel daarbuiten
    basis = basis.replace(/:(not|is|where)\([^()]*$/, '');
    heeft.set(klas, { klas, basis: selectors(basis || '*', heeft).join(','), binnen: splits(h[1], ',').flatMap(b => selectors(b, heeft)) });
    return selectors(s.slice(0, h[0]) + '.' + klas + s.slice(h[2]), heeft);
  }
  for (const naam of ['is', 'where', 'matches', '-webkit-any']) {
    const m = haakjes(s, naam);
    if (m) return splits(m[1], ',').flatMap(k => { const n = voegIn(s.slice(0, m[0]), k, s.slice(m[2])); return n == null ? [] : selectors(n, heeft); }); // prettier-ignore
  }
  const m = haakjes(s, 'not');
  if (m && splits(m[1], ',').length > 1) return selectors(s.slice(0, m[0]) + splits(m[1], ',').map(k => `:not(${k})`).join('').replaceAll(':not(', ':NOT(') + s.slice(m[2]), heeft); // prettier-ignore
  if (m) return selectors(s.slice(0, m[0]) + `:NOT(${m[1]})` + s.slice(m[2]), heeft);
  return [s.replaceAll(':NOT(', ':not(')];
}
const PAREN = { 'margin-inline': ['margin-left', 'margin-right'], 'margin-block': ['margin-top', 'margin-bottom'], 'padding-inline': ['padding-left', 'padding-right'], 'padding-block': ['padding-top', 'padding-bottom'], 'inset-inline': ['left', 'right'], 'inset-block': ['top', 'bottom'] }; // prettier-ignore
function regel(d) {
  // de maat van een deelscherm (--u) kan hij niet uitrekenen: dan de volle maat
  d = d.replace(/calc\((-?[\d.]+px)\s*\*\s*var\(--u\)\)/g, '$1');
  const i = d.indexOf(':'),
    naam = d.slice(0, i).trim(),
    waarde = d.slice(i + 1).trim(),
    nood = /!important/.test(waarde) ? '!important' : '';
  if (PAREN[naam]) {
    const [a, b = a] = splits(waarde.replace('!important', '').replace(/\s+/g, ' '), ' ');
    return `${PAREN[naam][0]}:${a}${nood};${PAREN[naam][1]}:${b}${nood}`;
  }
  if (naam === 'visibility') return /visible/.test(waarde) ? `pointer-events:auto${nood}` : `opacity:0${nood};pointer-events:none${nood}`;
  // na een openingsanimatie blijft het vlak achter de tekst weg; wat blijft lopen of op zijn laatste stand moet blijven gaat wel goed
  if (naam === 'animation' && !/none|infinite|forwards|both/.test(waarde)) return 'animation:none';
  // letters worden afgesneden op de hoogte van de regel
  if (naam === 'line-height' && +waarde < 1.16) return 'line-height:1.16';
  if (naam === 'font') return d.replace(/\/(0?\.\d+|1|1\.0\d*|1\.1[0-5]?)(?=\s)/, '/1.16');
  return d;
}
/** geeft { css, heeft }; heeft is een lijst van { klas, basis, binnen } */
export function voorBrewser(tekst) {
  const heeft = new Map(),
    // een maat als .6em leest hij alleen met een nul ervoor
    t = tekst.replace(/\/\*[^]*?\*\//g, '').replace(/([\s,(:*+/-])\.(?=\d)/g, '$10.');
  const blok = (van, tot) => {
    let uit = '';
    while (van < tot) {
      let i = van,
        q = '';
      for (; i < tot; i++) {
        const c = t[i];
        if (q) q = c === q ? '' : q;
        else if (c === '"' || c === "'") q = c;
        else if (c === '{' || c === ';') break;
      }
      const kop = t.slice(van, i).trim();
      if (i >= tot) break;
      if (t[i] === ';') {
        van = i + 1;
        continue;
      }
      let j = i + 1,
        diep = 1;
      for (q = ''; diep && j < tot; j++) {
        const c = t[j];
        if (q) q = c === q ? '' : q;
        else if (c === '"' || c === "'") q = c;
        else diep += c === '{' ? 1 : c === '}' ? -1 : 0;
      }
      if (/^@media/.test(kop)) uit += `${kop}{${blok(i + 1, j - 1)}}\n`;
      else if (/^@/.test(kop)) uit += `${kop}{${t.slice(i + 1, j - 1)}}\n`;
      else {
        const s = [...new Set(splits(kop, ',').flatMap(k => selectors(k, heeft)))];
        if (s.length) uit += `${s.join(',')}{${splits(t.slice(i + 1, j - 1), ';').map(regel).join(';')}}\n`;
      }
      van = j;
    }
    return uit;
  };
  return { css: blok(0, t.length), heeft: [...heeft.values()] };
}
