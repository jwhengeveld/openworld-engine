// Van openen tot spelen: eerst het lijnbord met wat er nog geladen wordt, daarna pas de keuze van een spel.
import { heeftTram } from './laadbeeld.js';
import { STAD, STAD_ID, heeftLaag } from '../kern/stad.js';
import { stand } from '../kern/core.js';
import { t } from '../taal/index.js';
const $ = i => document.getElementById(i),
  mb = b => Math.round(b / 1e6);
const TRAM = heeftTram(STAD.id, STAD);
/** de haltes van het laden, met het deel van de balk dat erbij hoort */
const HALTES = [
  ['stad', 0.52],
  ['huizen', 0.12],
  ['winkels', 0.12],
  [TRAM ? 'verkeerOv' : 'verkeer', 0.12],
  ['beeld', 0.12],
];
/** wat er onder de balk staat als het langer duurt: om de beurt een uitleg en een weetje (kort, en in elke stad waar) */
const eerstWeetje = (Math.random() * 20) | 0;
const hoeRegel = (uitleg, s) => {
  const k = Math.floor(s / 7),
    WEETJES = t.lijst('laden.weetjes');
  return k % 2 ? WEETJES[(eerstWeetje + (k >> 1)) % WEETJES.length] : uitleg;
};
let nu = 0,
  binnen = 0,
  hoog = 0,
  klok = 0,
  t0 = 0,
  sleutel = '',
  totaal = 0;

/** begin van het laden; soort = beeldkwaliteit, want die bepaalt mede hoeveel er opgehaald wordt */
export function beginLaden(soort) {
  sleutel = STAD.id + '-mb-' + soort;
  try {
    totaal = +localStorage.getItem(sleutel) || 0;
  } catch {}
  totaal ||= stand.total;
  t0 = performance.now();
  $('l-haltes').replaceChildren(
    ...HALTES.map(([n]) => Object.assign(document.createElement('li'), { textContent: t('laden.halte.' + n) }))
  );
  toon();
  klok = setInterval(toon, 120);
}
/** halte n is bereikt: wat daarvoor lag is klaar. De korte adempauze geeft de browser tijd om het te tekenen */
export function halte(n, deel = 0) {
  nu = n;
  binnen = deel;
  toon();
  return new Promise(r => {
    let k = 0;
    const f = () => {
      if (!k++) r();
    };
    requestAnimationFrame(() => setTimeout(f, 0));
    setTimeout(f, 60);
  });
}
function toon() {
  const got = Math.min(stand.got, totaal),
    net = stand.net,
    deel = nu > 0 ? 1 : Math.min(1, got / totaal);
  let p = 0;
  HALTES.forEach(([, w], i) => {
    p += w * (i < nu ? 1 : i > nu ? 0 : i === 0 ? deel : binnen);
  });
  hoog = Math.max(hoog, p);
  $('laden').style.setProperty('--p', hoog.toFixed(4));
  $('l-pct').textContent = Math.round(hoog * 100) + '%';
  [...$('l-haltes').children].forEach((l, i) => {
    l.className = i < nu ? 'af' : i === nu ? 'nu' : '';
  });
  const s = (performance.now() - t0) / 1000,
    rest = totaal - got,
    vaart = net / Math.max(s, 0.1),
    sec = rest / Math.max(vaart, 1);
  const wat = $('l-wat'),
    hoe = $('l-hoe');
  let uitleg;
  if (nu === 0 && rest > 5e5) {
    wat.textContent = t('laden.nog', { mb: mb(rest) });
    uitleg =
      net < 2e6 && got > 6e6
        ? t('laden.uitpakken')
        : t(!(s > 3 && sec > 4) ? 'laden.binnen' : sec > 90 ? 'laden.binnenMin' : 'laden.binnenSec', {
            got: mb(got),
            tot: mb(totaal),
            n: sec > 90 ? Math.round(sec / 60) : Math.ceil(sec / 5) * 5,
          });
  } else {
    wat.textContent = t(`laden.wat.${['stad', 'huizen', 'winkels', TRAM ? 'verkeerOv' : 'verkeer', 'beeld'][nu]}`);
    uitleg = nu < 4 ? t('laden.bouwt') : t('laden.beeldUitleg');
  }
  hoe.textContent = hoeRegel(uitleg, s);
}
/** alles staat klaar: het lijnbord maakt plaats voor de spelkeuze */
export function toonKeuze() {
  clearInterval(klok);
  try {
    localStorage.setItem(sleutel, Math.round(stand.eind || stand.got));
  } catch {}
  nu = HALTES.length;
  $('laden').style.setProperty('--p', '1');
  $('l-pct').textContent = '100%';
  $('intro').classList.remove('laadt');
  $('laden').inert = true;
  $('kies').inert = false;
  $('play').focus({ preventScroll: true });
}
/** laden mislukt: zeg wat er aan de hand is en laat het opnieuw proberen */
export function laadFout(tekst) {
  clearInterval(klok);
  $('l-wat').textContent = t('laden.gestopt');
  $('l-hoe').textContent = tekst;
  $('l-weer').hidden = false;
  $('l-weer').onclick = () => location.reload();
  const k = $('l-kopie');
  k.hidden = !window.ngErr;
  k.onclick = () =>
    navigator.clipboard?.writeText(`${tekst}\n${window.ngErr}\n${navigator.userAgent}`).then(
      () => {
        k.textContent = t('laden.gekopieerd');
      },
      () => {
        k.textContent = t('laden.kopieFout');
      }
    );
}

// ---- index.html is om Nieuwegein heen geschreven: wat alleen daar geldt heeft data-alleen="nieuwegein", de naam staat in data-stad
for (const e of document.querySelectorAll('[data-alleen]')) if (e.dataset.alleen !== STAD_ID) e.remove();
for (const e of document.querySelectorAll('[data-stad]')) e.textContent = STAD.naam;
if (!STAD.ov) for (const e of document.querySelectorAll('[data-ov]')) e.remove();

// ---- een spel kiezen
// Op de tegel staat het spelbeeld: tex/spel/<id>-klein.webp. Een spel zonder beeld (uit een pakket, het voorbeeldspel) krijgt een effen vlak
// met zijn lijntekening (`tekening` in spel.js); een spel uit een stadspakket geeft in `beeld` zelf een adres. Het grote beeld achter de keuze zijn de foto's van de stad als die er zijn
// (stad.json, lagen: 'spelfotos'), en anders zie je daar de stad zelf.
const FOTOS = heeftLaag('spelfotos'),
  LOPER = 'M12 4.5a1.6 1.6 0 1 0 .1 0M13 9l-2 5 3 2 1 5M11 14l-3 7M12 9l-4 2v3M13 9l2 3 3 1';
const getekend = m =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><rect width="320" height="180" fill="#17458f"/><path transform="translate(103 33) scale(4.75)" d="${m.tekening || LOPER}" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  );
if (!FOTOS) document.body.classList.add('eigen-beeld');
/** een tegel om een spel te kiezen: het spelbeeld met de naam eronder (beginscherm en menu) */
export function spelTegel(m, aan, f) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'spel';
  b.dataset.id = m.id;
  b.title = m.desc;
  b.setAttribute('role', 'radio');
  b.setAttribute('aria-checked', aan ? 'true' : 'false');
  b.innerHTML = '<img alt="" width="320" height="180" loading="lazy" decoding="async"><b></b>';
  const im = b.querySelector('img');
  im.onerror = () => {
    im.onerror = null;
    im.src = getekend(m);
  };
  im.src = m.beeld === false ? getekend(m) : typeof m.beeld === 'string' ? m.beeld : `tex/spel/${m.id}-klein.webp`;
  b.querySelector('b').textContent = m.naam;
  if (m.merk) {
    const e = document.createElement('em');
    e.textContent = m.merk;
    b.append(e);
  }
  b.onclick = f;
  return b;
}
/** hoeveel spellen er naast elkaar passen, zodat ze allemaal tegelijk in beeld staan en de rijen ongeveer even vol zijn */
export function schikSpellen() {
  const w = $('modes'),
    n = w?.children.length;
  if (!n) return;
  const b = innerWidth - 48,
    klein = innerHeight < 560 || innerWidth < 900,
    /* zo smal mag een tegel worden voor zijn naam nog leesbaar is */ smal = innerWidth < 700 ? 104 : klein ? 84 : 142,
    rijen = Math.ceil(n / Math.max(1, Math.floor(b / smal)));
  let naast = Math.ceil(n / rijen);
  w.style.setProperty('--naast', naast);
  /* past het in de hoogte niet: smallere tegels, zolang de naam leesbaar blijft */
  while (w.scrollHeight > w.clientHeight + 1 && b / (naast + 1) > 84) w.style.setProperty('--naast', ++naast);
}
addEventListener('resize', schikSpellen);
let laag = 0;
/** het grote beeld van het gekozen spel, met een zachte overgang */
export function toonSpel(m) {
  $('m-naam').textContent = m.naam;
  $('m-desc').textContent = m.desc;
  if (!FOTOS)
    return void $('modes')
      .querySelector(`[data-id="${m.id}"]`)
      ?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  const toon = u => {
      if ($('m-naam').textContent !== m.naam) return;
      const L = $('kies-beeld').children;
      laag ^= 1;
      L[laag].style.backgroundImage = `url("${u}")`;
      // een tekening past in zijn geheel, op haar eigen blauw
      L[laag].style.backgroundSize = u.startsWith('data:') ? 'contain' : '';
      L[laag].style.backgroundColor = u.startsWith('data:') ? '#17458f' : '';
      L[laag].className = 'aan';
      L[laag ^ 1].className = '';
    },
    u = m.beeldGroot || (typeof m.beeld === 'string' ? m.beeld : `tex/spel/${m.id}.webp`),
    im = new Image();
  im.src = u;
  im.decode().then(
    () => toon(u),
    () => toon(getekend(m))
  );
  $('modes')
    .querySelector(`[data-id="${m.id}"]`)
    ?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
}
