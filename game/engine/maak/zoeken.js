// Een plaatsnaam of adres opzoeken, en andersom de naam bij een plek. Nederland: Locatieserver van PDOK. Daarbuiten: Nominatim van OpenStreetMap; die mag alleen als iemand echt zoekt (dus niet bij elke letter).
import { taal } from '../kern/taal/taal.js';
import { t } from '../taal/index.js';
const json = async u => {
    const r = await fetch(u, {
      signal: AbortSignal.timeout?.(9000),
      referrerPolicy: 'strict-origin-when-cross-origin',
    });
    if (!r.ok) throw Error(r.status);
    return r.json();
  },
  LS = 'https://api.pdok.nl/bzk/locatieserver/search/v3_1/',
  NO = 'https://nominatim.openstreetmap.org/';
/** [{ naam, uitleg, la, lo }], de beste eerst. Met `land` (een landcode) alleen plaatsen in dat land */
export async function zoek(vraag, land = '') {
  const q = encodeURIComponent(vraag.trim()),
    [N, P] = await Promise.all([
      json(
        `${NO}search?format=jsonv2&limit=12&dedupe=0&addressdetails=1&accept-language=${taal()}${land ? `&countrycodes=${land}` : ''}&q=${q}`
      ).catch(() => null),
      (!land || land === 'nl' ? json : async () => null)(
        `${LS}free?rows=4&fq=type:(woonplaats%20OR%20weg${/\d/.test(vraag) ? '%20OR%20adres%20OR%20postcode' : ''})&fl=weergavenaam,woonplaatsnaam,type,centroide_ll&q=${q}`
      ).catch(() => null),
    ]);
  if (!N && !P) throw Error('zoeken lukt nu niet');
  const uit = [],
    bij = (naam, uitleg, la, lo) => {
      if (
        isFinite(la) &&
        isFinite(lo) &&
        !uit.some(u => Math.hypot((u.la - la) * 111, (u.lo - lo) * 68) < 0.7 || u.naam + u.uitleg === naam + uitleg)
      )
        uit.push({ naam, uitleg, la, lo });
    };
  const pc = /^\s*\d{4}\s?[a-z]{2}\b/i.test(vraag) && P?.response?.docs?.length; // een Nederlandse postcode kent PDOK beter
  // dezelfde plaats komt als gemeente, als woonplaats en als punt: het punt (of anders de kleinste) ligt echt in het centrum
  const G = [];
  for (const n of pc ? [] : N || []) {
    const r = n.category === 'place' && n.osm_type === 'node' ? 99 : n.place_rank,
      g = G.find(
        g =>
          g.n.name === n.name &&
          n.name &&
          Math.hypot((g.n.lat - n.lat) * 111, (g.n.lon - n.lon) * 68) < 15 &&
          (n.category === 'place' || n.category === 'boundary')
      );
    if (!g) G.push({ n, r });
    else if (r > g.r) {
      g.n = n;
      g.r = r;
    }
  }
  for (const { n } of G) {
    const a = n.address || {},
      plek = a.city || a.town || a.village || a.hamlet || a.municipality || n.name;
    bij(
      n.name || plek,
      [plek !== n.name && plek, a.state, a.country].filter((v, i, L) => v && L.indexOf(v) === i).join(', '),
      +n.lat,
      +n.lon
    );
  }
  for (const d of P?.response?.docs || []) {
    const m = /POINT\(([\d.-]+) ([\d.-]+)\)/.exec(d.centroide_ll || '');
    if (!m) continue;
    const [kop, ...rest] = d.weergavenaam.split(', ');
    if (d.type === 'woonplaats' && uit.some(u => u.naam === kop)) continue;
    bij(kop, rest.join(', ') || t('bouw.nederland'), +m[2], +m[1]);
  }
  return uit.slice(0, 7);
}
/** hoe heet het hier? Net over de grens gaf de Nederlandse zoeker de dichtstbijzijnde Nederlandse plaats: vandaar de grens van 3 km */
export async function naamVan(la, lo) {
  if (la > 50.7 && la < 53.6 && lo > 3.3 && lo < 7.25)
    try {
      const d = (
        await json(
          `${LS}reverse?lat=${la}&lon=${lo}&rows=1&type=woonplaats&fl=woonplaatsnaam,provincienaam&distance=3000`
        )
      ).response.docs[0];
      if (d?.woonplaatsnaam) return { naam: d.woonplaatsnaam, regio: d.provincienaam || t('bouw.nederland') };
    } catch {}
  try {
    const n = await json(`${NO}reverse?format=jsonv2&zoom=14&accept-language=${taal()}&lat=${la}&lon=${lo}`),
      a = n.address || {};
    return {
      naam: a.city || a.town || a.village || a.hamlet || a.municipality || n.name || t('bouw.dezePlek'),
      regio: a.country || '',
    };
  } catch {}
  return { naam: t('bouw.dezePlek'), regio: '' };
}
