// Van openen tot spelen: eerst het lijnbord met wat er nog geladen wordt, daarna pas de keuze van een spel.
import { STAD, STAD_ID } from '../kern/stad.js'; import { stand } from '../kern/core.js';
const $ = i => document.getElementById(i), mb = b => Math.round(b / 1e6);
/** de haltes van het laden, met het deel van de balk dat erbij hoort */
const HALTES = [['Stad ophalen', .52], ['Huizen en bomen', .12], ['Winkels', .12], [STAD.ov ? 'Trams, auto’s en mensen' : 'Auto’s en mensen', .12], ['Beeld klaarzetten', .12]];
let nu = 0, binnen = 0, hoog = 0, klok = 0, t0 = 0, sleutel = '', totaal = 0;

/** begin van het laden; soort = beeldkwaliteit, want die bepaalt mede hoeveel er opgehaald wordt */
export function beginLaden(soort) {
  sleutel = STAD.id + '-mb-' + soort; try { totaal = +localStorage.getItem(sleutel) || 0; } catch {} totaal ||= stand.total; t0 = performance.now();
  $('l-haltes').replaceChildren(...HALTES.map(([n]) => Object.assign(document.createElement('li'), { textContent: n }))); toon(); klok = setInterval(toon, 120);
}
/** halte n is bereikt: wat daarvoor lag is klaar. De korte adempauze geeft de browser tijd om het te tekenen */
export function halte(n, deel = 0) { nu = n; binnen = deel; toon(); return new Promise(r => { let k = 0; const f = () => { if (!k++) r(); }; requestAnimationFrame(() => setTimeout(f, 0)); setTimeout(f, 60); }); }
function toon() {
  const got = Math.min(stand.got, totaal), net = stand.net, deel = nu > 0 ? 1 : Math.min(1, got / totaal); let p = 0; HALTES.forEach(([, w], i) => { p += w * (i < nu ? 1 : i > nu ? 0 : i === 0 ? deel : binnen); });
  hoog = Math.max(hoog, p); $('laden').style.setProperty('--p', hoog.toFixed(4)); $('l-pct').textContent = Math.round(hoog * 100) + '%';
  [...$('l-haltes').children].forEach((l, i) => { l.className = i < nu ? 'af' : i === nu ? 'nu' : ''; });
  const s = (performance.now() - t0) / 1000, rest = totaal - got, vaart = net / Math.max(s, .1), sec = rest / Math.max(vaart, 1);
  const wat = $('l-wat'), hoe = $('l-hoe');
  if (nu === 0 && rest > 5e5) { wat.textContent = `Nog ${mb(rest)} MB ophalen`; hoe.textContent = net < 2e6 && got > 6e6 ? 'De stad staat al op je computer en wordt uitgepakt.' : `${mb(got)} van ${mb(totaal)} MB is binnen${s > 3 && sec > 4 ? `, nog ongeveer ${sec > 90 ? Math.round(sec / 60) + ' minuten' : Math.ceil(sec / 5) * 5 + ' seconden'}` : ''}. Dit hoeft alleen de eerste keer.`; }
  else { wat.textContent = ['Bijna alles is binnen', 'Huizen en bomen neerzetten', 'Winkels inrichten', (STAD.ov ? 'Trams, auto’s en mensen' : 'Auto’s en mensen') + ' op weg sturen', 'Beeld klaarzetten'][nu]; hoe.textContent = nu < 4 ? 'Alles is opgehaald. Je computer bouwt nu de stad op.' : 'Je videokaart bereidt het beeld voor, zodat het straks soepel loopt.'; }
}
/** alles staat klaar: het lijnbord maakt plaats voor de spelkeuze */
export function toonKeuze() { clearInterval(klok); try { localStorage.setItem(sleutel, Math.round(stand.eind || stand.got)); } catch {} nu = HALTES.length; $('laden').style.setProperty('--p', 1); $('l-pct').textContent = '100%'; $('intro').classList.remove('laadt'); $('laden').inert = true; $('kies').inert = false; $('play').focus({ preventScroll: true }); }
/** laden mislukt: zeg wat er aan de hand is en laat het opnieuw proberen */
export function laadFout(tekst) { clearInterval(klok); $('l-wat').textContent = 'Het laden is gestopt'; $('l-hoe').textContent = tekst; $('l-weer').hidden = false; $('l-weer').onclick = () => location.reload(); const k = $('l-kopie'); k.hidden = !window.ngErr; k.onclick = () => navigator.clipboard?.writeText(`${tekst}\n${window.ngErr}\n${navigator.userAgent}`).then(() => { k.textContent = 'Gekopieerd'; }, () => { k.textContent = 'Kopiëren lukt niet'; }); }

// ---- index.html is om Nieuwegein heen geschreven: wat alleen daar geldt heeft data-alleen="nieuwegein", de naam staat in data-stad
for (const e of document.querySelectorAll('[data-alleen]')) if (e.dataset.alleen !== STAD_ID) e.remove();
for (const e of document.querySelectorAll('[data-stad]')) e.textContent = STAD.naam;
if (!STAD.ov) for (const e of document.querySelectorAll('[data-ov]')) e.remove();

// ---- een spel kiezen
// de plaatjes in tex/spel zijn foto's van Nieuwegein. Een andere stad krijgt een effen vlak met een tekening, en achter de keuze zie je de stad zelf
const EIGEN = STAD_ID === 'nieuwegein', ICOON = { vrij: 'M12 4.5a1.6 1.6 0 1 0 .1 0M13 9l-2 5 3 2 1 5M11 14l-3 7M12 9l-4 2v3M13 9l2 3 3 1', race: 'M6 21V3M6 4h13l-3 4 3 4H6', kart: 'M3 15h2l2-4h7l2 4h5v3h-2M8 18h7M7 16a2 2 0 1 0 .1 0M17 16a2 2 0 1 0 .1 0M11 11V7h3', split: 'M3 5h18v14H3zM12 5v14M7 12h1M16 12h1',
  buiten: 'M12 3a9 9 0 1 0 .1 0M12 7.5l4 3-1.5 5h-5L8 10.5zM12 7.5V3M16 10.5l4.5-2M14.5 15.5l2.5 4M9.5 15.5l-2.5 4M8 10.5l-4.5-2', rijles: 'M12 3a9 9 0 1 0 .1 0M12 10a2 2 0 1 0 .1 0M3.5 10l6.5 1.5M20.5 10L14 11.5M12 14v7',
  politie: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM12 8v8M8 12h8', brandweer: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-6 2 1 2 3 2 3 2-2 2-5 2-8z', ambulance: 'M3 7h11v10H3zM14 10h4l3 3v4h-7M6 12h5M8.5 9.5v5M7 17a1.7 1.7 0 1 0 .1 0M17 17a1.7 1.7 0 1 0 .1 0', ov: 'M7 4h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM5 11h14M9 1.5h6M12 1.5V4M8.5 14.5h.1M15.5 14.5h.1M8 18l-2 4M16 18l2 4',
  vliegen: 'M12 3c1 0 1.5 2 1.5 4v3l8 4v2l-8-2v4l2.5 2v1.5L12 20.5l-4 1V20l2.5-2v-4l-8 2v-2l8-4V7c0-2 .5-4 1.5-4z', drone: 'M9 10h6v4H9zM9 10L5 7M15 10l4-3M9 14l-4 3M15 14l4 3M2 7h6M16 7h6M2 17h6M16 17h6', vleugelpak: 'M12 6a1.5 1.5 0 1 0 .1 0M12 9v7M12 10L2 15l10-1 10 1zM12 16l-3 5M12 16l3 5', sloop: 'M3 21h18M5 21V9h8v12M8 12h2M8 16h2M13 4l6 5M19 9a2.5 2.5 0 1 0 .1 0', zombie: 'M15 4a8 8 0 1 0 5 12A7 7 0 0 1 15 4z', gta: 'M12 3l2.7 5.8 6.300.800-4.600 4.300 1.200 6.200L12 17l-5.6 3.1 1.200-6.200L3 9.6l6.300-.8z' };
const plaatje = id => EIGEN ? `tex/spel/${id}-klein.webp` : 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><rect width="320" height="180" fill="#24466b"/><path transform="translate(103 33) scale(4.75)" d="${ICOON[id] || ICOON.vrij}" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
if (!EIGEN) document.body.classList.add('eigen-beeld');
/** een spel als filmbeeld met zijn naam eronder */
export function spelTegel(m, aan, f) { const b = document.createElement('button'); b.type = 'button'; b.className = 'spel'; b.dataset.id = m.id; b.title = m.desc; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', aan ? 'true' : 'false'); b.innerHTML = `<img src="${plaatje(m.id)}" alt="" width="320" height="180" loading="lazy" decoding="async"><b></b>`; b.querySelector('b').textContent = m.naam; if (m.merk) { const e = document.createElement('em'); e.textContent = m.merk; b.append(e); } b.onclick = f; return b; }
let laag = 0;
/** het grote beeld van het gekozen spel, met een zachte overgang */
export function toonSpel(m) {
  $('m-naam').textContent = m.naam; $('m-desc').textContent = m.desc; if (!EIGEN) return void $('modes').querySelector(`[data-id="${m.id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  const u = `tex/spel/${m.id}.webp`, im = new Image(); im.src = u;
  im.decode().then(() => { if ($('m-naam').textContent !== m.naam) return; const L = $('kies-beeld').children; laag ^= 1; L[laag].style.backgroundImage = `url(${u})`; L[laag].className = 'aan'; L[laag ^ 1].className = ''; }).catch(() => {});
  $('modes').querySelector(`[data-id="${m.id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
}
/** pijltjes, Enter en controller in het keuzescherm */
export function bedienKeuze(ids, gekozen, kies) {
  const open = () => document.body.classList.contains('start') && !$('intro').classList.contains('laadt') && !document.querySelector('dialog[open]'), stap = d => { const n = ids.length; kies(ids[(ids.indexOf(gekozen()) + d + n) % n]); $('modes').querySelector('[aria-checked=true]')?.focus({ preventScroll: true }); };
  addEventListener('keydown', e => { if (!open() || e.target.closest?.('fieldset')) return; if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') { e.preventDefault(); stap(e.code === 'ArrowRight' ? 1 : -1); } else if (e.code === 'Enter' && e.target.id !== 'intro-fs') { e.preventDefault(); $('play').click(); } });
  let vast = 0; const pad = setInterval(() => { if (!document.body.classList.contains('start')) return clearInterval(pad); if (!open()) return; const g = [...navigator.getGamepads?.() || []].find(Boolean); if (!g) return; const x = g.buttons[15]?.pressed || g.axes[0] > .6 ? 1 : g.buttons[14]?.pressed || g.axes[0] < -.6 ? -1 : 0, a = g.buttons[0]?.pressed ? 2 : 0; if ((x || a) && !vast) x ? stap(x) : $('play').click(); vast = x || a; }, 60);
}
