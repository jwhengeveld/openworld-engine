// Openbare stadspakketten en spelpakketten vinden: repositories op GitHub met het onderwerp openworld-stad of openworld-spel. Niemand hoeft ze goed
// te keuren. GitHub staat zonder sleutel maar een paar vragen per minuut toe, dus het antwoord blijft een halve dag bewaard.
import { leesAdres } from './adres.js';
import { kijkLijst } from './nakijken.js';

export const ONDERWERP = {
  land: 'openworld-land',
  stad: 'openworld-stad',
  spel: 'openworld-spel',
  uitbreiding: 'openworld-uitbreiding',
};
const VERS = 12 * 3600e3,
  MET_LIJST = 24, // van zoveel treffers halen we ook pack.json op, voor de echte naam en versie
  kast = {
    lees(k) {
      try {
        return JSON.parse(localStorage.getItem(k));
      } catch {
        return null;
      }
    },
    zet(k, v) {
      try {
        localStorage.setItem(k, JSON.stringify(v));
      } catch {}
    },
  };
const haal = async (u, opties) => {
  const r = await fetch(u, { credentials: 'omit', signal: AbortSignal.timeout?.(9000), ...opties });
  if (!r.ok) throw Object.assign(new Error(String(r.status)), { druk: r.status === 403 || r.status === 429 });
  return r.json();
};
const kort = (t, n) =>
  String(t || '')
    .replace(/\p{C}/gu, '')
    .slice(0, n);

/** pack.json van één repository: { naam, versie, desc, maker, soort } of null als daar geen bruikbaar pakket staat */
async function lijstVan(adres) {
  for (const b of leesAdres(adres))
    try {
      const k = kijkLijst(await haal(b + 'pack.json', { referrerPolicy: 'no-referrer' }));
      if (k.fouten.length) return null;
      const { naam, versie, beschrijving, beschrijvingen, maker } = k.stad;
      return {
        volwassen: !!k.volwassen,
        regio: k.stad.regio || '',
        naam,
        versie,
        desc: beschrijving,
        descs: beschrijvingen,
        maker,
        soort: k.soort,
      };
    } catch {}
  return null;
}

/**
 * Zoekt pakketten van een soort. Geeft { lijst: [{ adres, naam, maker, desc, sterren, versie }], oud, druk }: `oud` is een bewaard antwoord omdat het
 * net of GitHub nu niet meewerkt, `druk` dat GitHub even geen vragen meer aanneemt.
 */
export async function zoekPakketten(soort = 'stad', opslag = kast) {
  const k = 'opencity-zoek3-' + soort,
    oud = opslag.lees(k);
  if (oud && Array.isArray(oud.lijst) && Date.now() - oud.t < VERS) return { lijst: oud.lijst };
  let j;
  try {
    j = await haal(
      `https://api.github.com/search/repositories?q=${encodeURIComponent(`topic:${ONDERWERP[soort]} archived:false`)}&sort=stars&order=desc&per_page=100`,
      { headers: { accept: 'application/vnd.github+json' } }
    );
  } catch (e) {
    return { lijst: oud?.lijst || [], oud: !!oud, druk: !!e.druk, fout: !oud };
  }
  const ruw = (j.items || []).map(r => ({
      adres: kort(r.full_name, 140),
      naam: kort(r.name, 60),
      maker: kort(r.owner?.login, 40),
      desc: kort(r.description, 160),
      sterren: r.stargazers_count | 0,
      versie: '',
    })),
    lijst = [];
  await Promise.all(
    ruw.map(async (r, i) => {
      const m = i < MET_LIJST ? await lijstVan(r.adres) : {};
      if (!m) return; // wel het onderwerp, maar geen pakket dat te laden is
      lijst.push({
        ...r,
        volwassen: !!m.volwassen,
        regio: kort(m.regio, 80),
        naam: m.naam || r.naam,
        versie: m.versie || '',
        desc: m.desc || r.desc,
        i,
      });
    })
  );
  lijst.sort((a, b) => a.i - b.i).forEach(r => delete r.i);
  opslag.zet(k, { t: Date.now(), lijst });
  return { lijst };
}
