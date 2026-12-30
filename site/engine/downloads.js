// De downloads op de voorpagina: welk bestand uit de nieuwste release hoort bij welke knop, en welke knop past bij dit apparaat.
// Zonder verbinding of bij een grens van GitHub blijven de knoppen gewoon naar de releasepagina wijzen.
const REPO = 'jwhengeveld/openworld-engine',
  /** op patroon, niet op naam: de naam van de stad en de versie in een bestand wisselen */
  SOORTEN = {
    mac: /mac.*arm64.*\.dmg$|arm64.*mac.*\.dmg$/i,
    win: /\.exe$/i,
    // de volle app (met de voorbeeldstad erin) en de lichte, waarin de speler zelf een stad ophaalt
    android: /^(?!.*licht).*\.apk$/i,
    androidLicht: /licht.*\.apk$/i,
    // alles in één voor de SD-kaart, en alleen het startscherm dat de rest zelf ophaalt
    kaart: /switch.*compleet\.zip$/i,
    nro: /\.nro$/i,
  };

/** { mac: { naam, adres, grootte }, … } uit een release van GitHub; wat ontbreekt staat er niet in */
export function kiesBestanden(release) {
  const uit = {};
  for (const [soort, patroon] of Object.entries(SOORTEN)) {
    const b = (release?.assets || []).find(
      a => patroon.test(a?.name || '') && /^https:\/\/github\.com\//.test(a.browser_download_url || '')
    );
    if (b) uit[soort] = { naam: b.name, adres: b.browser_download_url, grootte: b.size };
  }
  return uit;
}

/** welk platform iemand nu gebruikt: mac, win, android, of 'web' waar geen app voor is (iPhone, iPad, Linux) */
export function kiesApparaat({ userAgent = '', maxTouchPoints = 0 } = {}) {
  if (/Android/i.test(userAgent)) return 'android';
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'web';
  if (/Windows/i.test(userAgent)) return 'win';
  if (/Macintosh/i.test(userAgent)) return maxTouchPoints > 1 ? 'web' : 'mac'; // een iPad noemt zich ook Macintosh
  return 'web';
}

/** "versie 2.4.0, 333 MB, 29 december 2026"; T = de teksten van de pagina (teksten.mjs, `script`) */
export const omschrijving = (release, b, T, taal) =>
  [
    T.versie.replace('{n}', String(release.tag_name || '').replace(/^v/, '')),
    `${b.grootte < 9.95e6 ? (b.grootte / 1e6).toLocaleString(taal, { maximumFractionDigits: 1 }) : Math.round(b.grootte / 1e6)} MB`,
    release.published_at &&
      new Date(release.published_at).toLocaleDateString(taal === 'en' ? 'en-GB' : taal, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
  ]
    .filter(Boolean)
    .join(', ');

async function nieuwste() {
  const K = 'openworld-release';
  try {
    const oud = JSON.parse(sessionStorage.getItem(K));
    if (oud?.assets) return oud;
  } catch {}
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
    headers: { accept: 'application/vnd.github+json' },
    signal: AbortSignal.timeout?.(9000),
  });
  if (!r.ok) return null;
  const { tag_name, published_at, assets = [] } = await r.json(),
    kort = {
      tag_name,
      published_at,
      assets: assets.map(({ name, size, browser_download_url }) => ({ name, size, browser_download_url })),
    };
  try {
    sessionStorage.setItem(K, JSON.stringify(kort));
  } catch {}
  return kort;
}

/** zet de passende keuze voorop en daarna de directe links; `lijst` is de <ul> met de keuzes */
export async function zetDownloads(lijst, T, taal) {
  const mijn = lijst.querySelector(`[data-platform="${kiesApparaat(navigator)}"]`);
  if (mijn) {
    lijst.prepend(mijn);
    mijn.classList.add('mijn');
  }
  const release = await nieuwste().catch(() => null);
  if (!release) return;
  const B = kiesBestanden(release);
  for (const a of lijst.querySelectorAll('a[data-bestand]')) {
    const b = B[a.dataset.bestand],
      stand = lijst.querySelector(`[data-stand="${a.dataset.bestand}"]`);
    if (b) a.href = b.adres;
    stand.textContent = b ? omschrijving(release, b, T, taal) : T.ontbreekt;
  }
}
