// Wat een uitslag betekent voor het logboek: eerst als gegevens (los van de taal), dan als tellers. Los van de spellen, zodat het na te rekenen is
// (tools/test/los/voortgang.test.mjs). volg.js roept dit aan.
const getal = s => +String(s ?? '').replace(/\D/g, '') || 0;
/**
 * Wat er gebeurde als gegevens, los van de taal. Een spel geeft die zelf mee als meta: { vraag } (geen einde), { record }, { les, ster },
 * { examen, geslaagd, punten }, { alles }, { top }, { landing }, { ringen }, { race }, { landing, totaal }, { punten } of { sterren }. Een spel uit een pakket geeft { ervaring } mee: 5 tot 60 punten.
 * Zonder meta lezen we het uit de Nederlandse tekst: dat werkt voor spellen die nog niet vertaald zijn.
 */
export function gegevens(m, { kop = '', baan = '', rijen = [], tekst = '', meta }, dienstLog) {
  if (meta) return meta;
  // de politie zet na een dienst haar eigen lijst neer, en bij de drone staat alleen onder een vraag niets: dat werkt in elke taal
  if ((m === 'politie' && rijen !== dienstLog) || (m === 'drone' && !rijen.length)) return { vraag: 1 };
  const rij = naam => getal(rijen.find(r => r.naam === naam)?.tijd);
  if (m === 'race') return { record: /sneller dan eerst/.test(tekst) };
  if (m === 'rijles') {
    const ster = ['Les gehad', 'Goed gedaan', 'Foutloos'].indexOf(kop) + 1;
    return ster
      ? { les: baan.startsWith('Parkeren') ? 'park' : 'les', ster }
      : { examen: 1, geslaagd: kop === 'Geslaagd', punten: parseInt(baan) || 0 };
  }
  if (m === 'brandweer') {
    const q = baan.match(/(\d+) van de (\d+)/);
    return { alles: !!q && q[1] === q[2] };
  }
  if (m === 'ambulance') return { top: kop === 'Topdienst' };
  if (m === 'vliegen')
    return baan.startsWith('Landing')
      ? { landing: +(baan.match(/(\d+) van 100/)?.[1] || 0) }
      : { ringen: baan.includes('ringen') };
  if (m === 'drone') return { race: baan.includes('poortjes') };
  if (m === 'vleugelpak') return { landing: rij('Landing'), totaal: rij('Totaal') };
  if (m === 'sloop') return { punten: getal(rijen[0]?.tijd) };
  if (m === 'vrij') return { sterren: /sterren$/.test(kop) };
  return {};
}

/** zet de tellers van deze beurt; op: { tel, zet, geefXP } van groei.js */
export function telBeurt(m, info, u, { tel, zet, geefXP }) {
  if (m === 'race' && !info.kop) {
    const p = (info.rijen || []).findIndex(r => r.ik) + 1;
    tel('race_klaar');
    if (p === 1) tel('race_win');
    if (p && p <= 3) tel('race_podium');
    if (u.record) tel('race_record');
  } else if (m === 'split') tel('split_klaar');
  else if (m === 'rijles') {
    if (u.les) {
      tel('les_klaar');
      if (u.ster === 3) {
        tel('les_foutloos');
        if (u.les === 'park') tel('park_foutloos');
      }
    } else if (u.geslaagd && u.punten >= 100) tel('examen_top');
  } else if (m === 'buiten' && info.meta) {
    tel('buiten_potje');
    if (u.gewonnen) {
      tel('buiten_win');
      tel('buiten_win_' + (u.spel === 'verstop' || u.spel === 'vlag' ? u.spel : 'tik'));
    }
    if (u.middag) tel('buiten_middag');
  } else if (m === 'politie') tel('pol_dienst');
  else if (m === 'brandweer') {
    tel('brand_dienst');
    if (u.alles) tel('brand_perfect');
  } else if (m === 'ambulance') {
    tel('ambu_dienst');
    if (u.top) tel('ambu_top');
  } else if (m === 'vliegen') {
    if (u.landing != null) {
      tel('landing');
      if (u.landing >= 85) tel('landing_top');
    } else if (u.ringen) tel('ring_ronde');
  } else if (m === 'drone') {
    if (u.race) tel('drone_race');
  } else if (m === 'vleugelpak') {
    tel('sprong');
    if (u.landing === 1000) tel('sprong_midden');
    geefXP(Math.min(40, Math.floor((u.totaal || 0) / 100)));
  } else if (m === 'sloop') {
    tel('sloop_ronde');
    zet('sloop_punten', u.punten || 0);
    geefXP(Math.min(60, Math.floor((u.punten || 0) / 200)));
  } else if (m?.includes('/')) {
    // een spel uit een pakket: het geeft zelf op wat een ronde waard is
    geefXP(Math.max(5, Math.min(60, Math.round(+u.ervaring) || 10)));
  } else if (m === 'vrij' && u.sterren) tel('sterronde');
}
