// Logboek van het laden op de Switch: bij welk onderdeel het spel is en hoeveel geheugen er dan in gebruik is, in stap.txt naast het spel.
// Stopt het laden halverwege, dan leest het startscherm dit de volgende keer voor (switch/source/web.c). Tussen de onderdelen ruimen we ook op:
// plaatjes en gegevens die niemand meer gebruikt gaan dan meteen weg, in plaats van pas als het geheugen bijna vol is.
const S = globalThis.Switch,
  mb = b => Math.round((b || 0) / 1048576),
  pct = () => document.getElementById('l-pct')?.textContent || '0%';
let af = false,
  vorige = 0;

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
globalThis.NG_STAP = naam => {
  if (af) return;
  const [js, , rest] = gebruik();
  // opruimen kost even tijd: alleen als er flink wat bij is gekomen
  if (js + rest > vorige + 60) {
    try {
      S.lowMemoryNotification?.();
    } catch {}
    const na = gebruik();
    vorige = na[0] + na[2];
  }
  if (naam === 'klaar') af = true;
  schrijf(naam);
  console.error(`[openworld] ${pct()} ${naam}: ${gebruik().join(' ')} MB`);
};
