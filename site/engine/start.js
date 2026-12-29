// Zoeken naar een plaats op de voorpagina. Nederland: de Locatieserver van PDOK; daarbuiten Nominatim van OpenStreetMap
// (alleen als iemand echt zoekt, nooit bij elke letter). Een treffer opent het spel met ?plek=<breedte>,<lengte>.
const f = document.getElementById('zoek'),
  uit = document.getElementById('zoek-uit'),
  lijst = document.getElementById('treffers'),
  veld = document.getElementById('plaats');
const json = async u => {
  const r = await fetch(u, { signal: AbortSignal.timeout?.(9000), referrerPolicy: 'strict-origin-when-cross-origin' });
  if (!r.ok) throw Error(r.status);
  return r.json();
};
const adres = t => `spel/?plek=${t.la.toFixed(4)},${t.lo.toFixed(4)}&naam=${encodeURIComponent(t.naam)}`;

async function zoek(vraag) {
  const los = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(vraag); // wie zelf een plek opgeeft
  if (los) return [{ naam: 'Deze plek', uitleg: `${los[1]}, ${los[2]}`, la: +los[1], lo: +los[2] }];
  const q = encodeURIComponent(vraag.trim()),
    [P, N] = await Promise.all([
      json(
        `https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?rows=5&fq=type:woonplaats&fl=weergavenaam,type,centroide_ll&q=${q}`
      ).catch(() => null),
      json(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=nl&featureType=settlement&q=${q}`
      ).catch(() => null),
    ]);
  if (!P && !N) throw Error('geen verbinding');
  const T = [],
    bij = (naam, uitleg, la, lo) => {
      if (isFinite(la) && isFinite(lo) && !T.some(t => Math.hypot((t.la - la) * 111, (t.lo - lo) * 68) < 1.5))
        T.push({ naam, uitleg, la, lo });
    };
  for (const d of P?.response?.docs || []) {
    const m = /POINT\(([-\d.]+) ([-\d.]+)\)/.exec(d.centroide_ll || '');
    if (m) bij(d.weergavenaam.split(',')[0], d.weergavenaam, +m[2], +m[1]);
  }
  for (const n of N || []) bij(n.name || n.display_name.split(',')[0], n.display_name, +n.lat, +n.lon);
  return T.slice(0, 6);
}

f?.addEventListener('submit', async e => {
  e.preventDefault();
  const vraag = veld.value.trim();
  if (!vraag) return;
  lijst.replaceChildren();
  uit.textContent = 'Zoeken…';
  try {
    const T = await zoek(vraag);
    if (!T.length) return void (uit.textContent = 'Die plaats vinden we niet. Probeer een andere schrijfwijze.');
    uit.textContent = T.length === 1 ? 'Gevonden. Kies om te beginnen:' : 'Welke bedoel je?';
    lijst.replaceChildren(
      ...T.map(t => {
        const li = document.createElement('li'),
          a = document.createElement('a'),
          s = document.createElement('span');
        a.href = adres(t);
        a.textContent = t.naam;
        s.textContent = t.uitleg;
        a.append(s);
        li.append(a);
        return li;
      })
    );
    lijst.querySelector('a')?.focus();
  } catch {
    uit.textContent = 'Zoeken lukt nu niet. Probeer het zo nog eens.';
  }
});
