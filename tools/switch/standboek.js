// Logboek van het laden op de Switch: bij welk onderdeel het spel is en hoeveel geheugen er dan in gebruik is, in stap.txt naast het spel.
// Stopt het laden halverwege, dan leest het startscherm dit de volgende keer voor (switch/source/web.c). Tussen de onderdelen ruimen we ook op:
// plaatjes en gegevens die niemand meer gebruikt gaan dan meteen weg, in plaats van pas als het geheugen bijna vol is.
const S = globalThis.Switch,
  mb = b => Math.round((b || 0) / 1048576),
  pct = () => document.getElementById('l-pct')?.textContent || '0%';
let af = false,
  vorige = 0,
  vanaf = 0;

/** hoeveel er in gebruik is: [code en lijsten, grens daarvan, al het andere, grens daarvan], in MB */
export function gebruik() {
  const m = S?.memoryUsage?.() || {};
  return [m.usedHeapSize, m.heapSizeLimit, m.nativeHeapUsed, m.nativeHeapTotal].map(mb);
}
function schrijf(naam) {
  try {
    S.writeFileSync(globalThis.NG_MAP + 'stap.txt', `${naam}\n${pct()}\n${gebruik().join(' ')}\n`);
  } catch (e) {
    if (!vorige) console.error('[openworld] logboek: ' + e.message);
  }
}
/** hoe lang elk onderdeel duurde: [naam, seconden] */
const duur = [];
let begin = 0,
  bij = null;
/** Meetverslag van het spelen: hoe vlot het gaat en waar de tijd zit. Het startscherm toont het onder Toestel (switch/source/web.c). Elke tien seconden bijgewerkt. */
function meet() {
  const s = n => (n / 1000).toFixed(n < 9950 ? 1 : 0).replace('.', ','),
    G = () => globalThis.NG?.R?.snel,
    P = () => [...(G()?.perBron?.values() || [])].filter(Boolean),
    klaar = performance.now(),
    laden = klaar - begin,
    traag = [...duur].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, d]) => `${n} ${s(d)}`),
    eerst = P().length,
    vertaald = G()?.vertaalMs || 0;
  let n = 0,
    vorig = 0,
    langst = 0,
    vast = 0,
    teken = 0,
    van = 0,
    bewaard = 0;
  const elk = t => {
    requestAnimationFrame(elk);
    if (vorig) {
      const d = t - vorig;
      n++;
      if (d > langst) langst = d;
      if (d > 500) vast++;
    } else van = t;
    vorig = t;
    teken += G()?.ms || 0;
    if (t - bewaard < 10000 || t - van < 3000) return;
    bewaard = t;
    const sec = (t - van) / 1000,
      T = G()?.telling || {};
    try {
      S.writeFileSync(
        globalThis.NG_MAP + 'meting.txt',
        `Laden ${s(laden)} s, het langst: ${traag.join(', ')}.\n` +
          `Shaders: ${eerst} in ${s(vertaald)} s, ${P().length - eerst} na de start.\n` +
          `Spelen ${Math.round(sec)} s: ${(n / sec).toFixed(1).replace('.', ',')} beelden per seconde, langste stilstand ${s(langst)} s, ${vast} keer langer dan een halve.\n` +
          `Per beeld ${Math.round((sec * 1000) / n)} ms, tekenen ${Math.round(teken / n)} ms, ${T.keer || 0} dingen, ${Math.round((T.drie || 0) / 1000)} duizend driehoeken.\n`
      );
    } catch {}
  };
  requestAnimationFrame(elk);
}
globalThis.NG_STAP = naam => {
  if (af) return;
  const t = performance.now();
  if (bij) duur.push([bij, t - vanaf]);
  else begin = t;
  bij = naam;
  vanaf = t;
  const [js, , rest] = gebruik();
  // opruimen kost even tijd: alleen als er flink wat bij is gekomen
  if (js + rest > vorige + 60) {
    try {
      S.lowMemoryNotification?.();
    } catch {}
    const na = gebruik();
    vorige = na[0] + na[2];
  }
  if (naam === 'klaar') {
    af = true;
    meet();
  }
  schrijf(naam);
  console.error(`[openworld] ${pct()} ${naam}: ${gebruik().join(' ')} MB`);
};
