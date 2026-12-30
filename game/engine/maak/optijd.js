// Wachten op de eerste vakken zonder dat er één het begin tegenhoudt: alleen het vak onder de speler (het eerste) moet er zijn, de rest gaat bij te laat of mislukt naar doorbouwen.js.
/** n vakken, maak(i) -> belofte. Geeft [uitkomst of null]. De andere vakken krijgen tot `tot` ms na t0, en in elk geval nog `na` ms na het eerste */
export async function opTijd(n, maak, { t0 = Date.now(), tot = 110e3, na = 20e3, meld } = {}) {
  const uit = new Array(n).fill(null),
    alle = [];
  let eerste = null;
  for (let i = 0; i < n; i++) {
    const p = i
      ? maak(i).then(
          u => (uit[i] = u),
          e => meld?.(`vak ${i} komt later: ${e?.message || e}`)
        )
      : (eerste = maak(0).catch(() => maak(0))); // het vak van de speler nog een keer: zonder dat is er geen spel
    alle.push(p);
  }
  uit[0] = await eerste;
  let klok;
  await Promise.race([
    Promise.all(alle),
    new Promise(ok => (klok = setTimeout(ok, Math.max(na, t0 + tot - Date.now())))),
  ]);
  clearTimeout(klok);
  return [...uit];
}
