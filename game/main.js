// Begin: kies de stad (?stad=<id>), haal haar gegevens op en start dan pas het spel.
const kaal = /^[a-z0-9-]+$/, vraag = new URLSearchParams(location.search).get('stad'), id = vraag && kaal.test(vraag) ? vraag : 'nieuwegein';
try {
  const r = await fetch(`steden/${id}/stad.json`); if (!r.ok) throw new Error('deze stad is er niet: ' + id);
  const stad = globalThis.STAD = { ...await r.json(), id }; if (id !== 'nieuwegein') { document.title = stad.naam; for (const e of document.querySelectorAll('h1, .plaats')) if (e.textContent.trim() === 'Nieuwegein') e.textContent = stad.naam; }
  if (typeof stad.hal === 'string') stad.hal = (await import(`./steden/${id}/${stad.hal}`)).default;
  const { speel } = await import('./spel.js'); if (stad.code) await import(`./steden/${id}/${stad.code}`); speel();
} catch (e) { console.error(e); window.ngErr = String(e?.stack || e); (await import('./engine/scherm/start.js')).laadFout('Er ging iets mis bij het ophalen van de stad.'); }
