// Zoeken naar een plaats op de voorpagina. Nederland: de Locatieserver van PDOK; daarbuiten Nominatim van OpenStreetMap
// (alleen als iemand echt zoekt, nooit bij elke letter). Een treffer opent het spel met ?plek=<breedte>,<lengte>.
// De teksten staan bij de pagina zelf (teksten.mjs, `script`), zodat dit bestand voor elke taal hetzelfde is.
const T = JSON.parse(document.getElementById('teksten').textContent),
  TAAL = document.documentElement.lang,
  SPEL = new URL('../spel/', import.meta.url).href; // de pagina zelf staat op / of op /<taal>/
const f = document.getElementById('zoek'),
  uit = document.getElementById('zoek-uit'),
  lijst = document.getElementById('treffers'),
  veld = document.getElementById('plaats');
const json = async u => {
  const r = await fetch(u, { signal: AbortSignal.timeout?.(9000), referrerPolicy: 'strict-origin-when-cross-origin' });
  if (!r.ok) throw Error(r.status);
  return r.json();
};
const adres = t => `${SPEL}?plek=${t.la.toFixed(4)},${t.lo.toFixed(4)}&naam=${encodeURIComponent(t.naam)}`;

async function zoek(vraag) {
  const los = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(vraag); // wie zelf een plek opgeeft
  if (los) return [{ naam: T.dezePlek, uitleg: `${los[1]}, ${los[2]}`, la: +los[1], lo: +los[2] }];
  const q = encodeURIComponent(vraag.trim()),
    [P, N] = await Promise.all([
      json(
        `https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?rows=5&fq=type:woonplaats&fl=weergavenaam,type,centroide_ll&q=${q}`
      ).catch(() => null),
      json(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=${TAAL}&featureType=settlement&q=${q}`
      ).catch(() => null),
    ]);
  if (!P && !N) throw Error('geen verbinding');
  const L = [],
    bij = (naam, uitleg, la, lo) => {
      if (isFinite(la) && isFinite(lo) && !L.some(t => Math.hypot((t.la - la) * 111, (t.lo - lo) * 68) < 1.5))
        L.push({ naam, uitleg, la, lo });
    };
  for (const d of P?.response?.docs || []) {
    const m = /POINT\(([-\d.]+) ([-\d.]+)\)/.exec(d.centroide_ll || '');
    if (m) bij(d.weergavenaam.split(',')[0], d.weergavenaam, +m[2], +m[1]);
  }
  for (const n of N || []) bij(n.name || n.display_name.split(',')[0], n.display_name, +n.lat, +n.lon);
  return L.slice(0, 6);
}

f?.addEventListener('submit', async e => {
  e.preventDefault();
  const vraag = veld.value.trim();
  if (!vraag) return;
  lijst.replaceChildren();
  uit.textContent = T.zoeken;
  try {
    const L = await zoek(vraag);
    if (!L.length) return void (uit.textContent = T.niets);
    uit.textContent = L.length === 1 ? T.een : T.meer;
    lijst.replaceChildren(
      ...L.map(t => {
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
    uit.textContent = T.mislukt;
  }
});

// ---- de rest van de goedgekeurde steden (aanbod.json), per land; bij een lange lijst met een zoekveld erboven
const meer = document.getElementById('meer-steden');
async function meerSteden() {
  const [{ haalAanbod, nogNiet }, L] = await Promise.all([
      import('../spel/engine/kern/bron/aanbod.js'),
      import('../spel/engine/kern/bron/stadlijst.js'),
    ]),
    steden = nogNiet((await haalAanbod()).steden, meer.dataset.er.split(' ')),
    maak = (soort, p, ...kind) => {
      const e = Object.assign(document.createElement(soort), p);
      e.append(...kind);
      return e;
    };
  if (!steden.length) return;
  const vak = document.getElementById('per-land'),
    veld = document.getElementById('stad-zoek');
  for (const g of L.perLand(steden, TAAL))
    vak.append(
      maak(
        'section',
        {},
        maak('h4', { textContent: g.naam || T.overig }),
        maak(
          'ul',
          {},
          ...g.steden.map(s => {
            const li = maak('li', {}, maak('a', { href: `${SPEL}?stad=${s.id}`, textContent: s.naam })),
              over = s.beschrijvingen[TAAL] || s.beschrijving;
            li.dataset.zoek = [s.naam, L.regioTekst(s.regio, TAAL), over].join(' ');
            return li;
          })
        )
      )
    );
  veld.hidden = steden.length <= L.LANG;
  veld.oninput = () => {
    let n = 0;
    for (const s of vak.children) {
      let hier = 0;
      for (const li of s.querySelectorAll('li')) hier += !(li.hidden = !L.past(li.dataset.zoek, veld.value));
      s.hidden = !hier;
      n += hier;
    }
    document.getElementById('stad-niets').hidden = n > 0;
  };
  meer.hidden = false;
}
if (meer) meerSteden().catch(() => {});

// ---- steden en spellen van anderen: dezelfde zoeker als in het spel, pas als dit stuk van de pagina in beeld komt
const deel = document.getElementById('anderen');
async function anderen() {
  const { zoekPakketten } = await import('../spel/engine/kern/bron/zoeken.js');
  for (const soort of ['stad', 'spel']) {
    const stand = document.getElementById('stand-' + soort),
      { lijst: L, oud, druk } = await zoekPakketten(soort);
    if (!L.length) {
      if (druk) stand.append(T.druk);
      else stand.append(T.leeg);
      continue;
    }
    stand.textContent = oud ? T.oud : '';
    document.getElementById('lijst-' + soort).replaceChildren(
      ...L.map(p => {
        const li = document.createElement('li'),
          a = document.createElement('a'),
          s = document.createElement('span');
        a.href = `${SPEL}?pakket=${encodeURIComponent(p.adres)}`;
        a.textContent = p.naam;
        s.textContent = [
          p.maker,
          p.versie && T.versie.replace('{n}', p.versie),
          (p.sterren === 1 ? T.ster : T.sterren).replace('{n}', p.sterren),
        ]
          .filter(Boolean)
          .join(', ');
        li.append(a, s);
        if (p.desc) li.append(Object.assign(document.createElement('span'), { textContent: p.desc }));
        return li;
      })
    );
  }
}
if (deel)
  new IntersectionObserver((q, o) => {
    if (!q.some(e => e.isIntersecting)) return;
    o.disconnect();
    anderen().catch(() => {});
  }).observe(deel);

// ---- downloads: de knoppen werken al zonder script; dit zet de directe links, de versie en de grootte erbij
const keuzes = document.getElementById('platforms');
if (keuzes) import('./downloads.js').then(m => m.zetDownloads(keuzes, T, TAAL)).catch(() => {});

// ---- wie een andere taal gebruikt dan de pagina krijgt één regel met een link; niemand wordt doorgestuurd
const mijn = (navigator.language || '').slice(0, 2).toLowerCase();
if (mijn && mijn !== TAAL) {
  const regels = [...document.querySelectorAll('.ook')],
    r = regels.find(p => p.lang === mijn) || regels.find(p => p.lang === 'en');
  if (r) r.hidden = false;
}
