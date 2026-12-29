// Maakt van wat iemand opgeeft (een adres, of eigenaar/naam@label op GitHub) de plekken waar het stadspakket kan staan.
const HIER = /^(localhost|127\.0\.0\.1|\[::1\])$/,
  DEEL = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/;
/** het basisadres van een repository per soort bron, met een / aan het eind */
export const basisVan = {
  pages: (wie, naam) =>
    `https://${wie.toLowerCase()}.github.io/${naam.toLowerCase() === wie.toLowerCase() + '.github.io' ? '' : naam + '/'}`,
  jsdelivr: (wie, naam, label) => `https://cdn.jsdelivr.net/gh/${wie}/${naam}${label ? '@' + label : ''}/`,
  raw: (wie, naam, label) => `https://raw.githubusercontent.com/${wie}/${naam}/${label || 'HEAD'}/`,
};

/** geeft de basisadressen (met / aan het eind) om op volgorde te proberen, of gooit een fout met uitleg */
export function leesAdres(invoer) {
  const t = String(invoer || '').trim(),
    nee = () => {
      throw new Error('Geef een adres met https op, of een repository als eigenaar/naam@label');
    };
  if (!t || t.length > 400) nee();
  let repo = /^([^/@:\s]+)\/([^/@:\s]+?)(?:@([^@:\s]+))?$/.exec(t);
  if (!repo && /^https?:/i.test(t)) {
    const u = new URL(t);
    if (u.username || u.password) nee();
    if (u.protocol !== 'https:' && !HIER.test(u.hostname)) nee();
    repo =
      /^(www\.)?github\.com$/.test(u.hostname) &&
      /^\/([^/]+)\/([^/]+?)(?:\.git)?(?:\/tree\/([^?#]+?))?\/?$/.exec(u.pathname);
    if (!repo) return [u.origin + u.pathname.replace(/(pack|stad)\.json$/, '').replace(/\/?$/, '/')];
  }
  if (!repo) nee();
  const [, wie, naam, label] = repo;
  if (!DEEL.test(wie) || !DEEL.test(naam) || (label && !label.split('/').every(d => DEEL.test(d)))) nee();
  // met een label staat vast wat je krijgt; zonder label de nieuwste stand
  return (label ? ['jsdelivr', 'raw'] : ['pages', 'raw']).map(s => basisVan[s](wie, naam, label));
}
