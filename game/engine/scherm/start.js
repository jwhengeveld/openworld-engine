// Van openen tot spelen: eerst het lijnbord met wat er nog geladen wordt, daarna pas de keuze van een spel.
import { STAD } from '../kern/stad.js'; import { stand } from '../kern/core.js';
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

// ---- een spel kiezen
/** een spel als filmbeeld met zijn naam eronder */
export function spelTegel(m, aan, f) { const b = document.createElement('button'); b.type = 'button'; b.className = 'spel'; b.dataset.id = m.id; b.title = m.desc; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', aan ? 'true' : 'false'); b.innerHTML = `<img src="tex/spel/${m.id}-klein.webp" alt="" width="320" height="180" loading="lazy" decoding="async"><b></b>`; b.querySelector('b').textContent = m.naam; if (m.merk) { const e = document.createElement('em'); e.textContent = m.merk; b.append(e); } b.onclick = f; return b; }
let laag = 0;
/** het grote beeld van het gekozen spel, met een zachte overgang */
export function toonSpel(m) {
  $('m-naam').textContent = m.naam; $('m-desc').textContent = m.desc; const u = `tex/spel/${m.id}.webp`, im = new Image(); im.src = u;
  im.decode().then(() => { if ($('m-naam').textContent !== m.naam) return; const L = $('kies-beeld').children; laag ^= 1; L[laag].style.backgroundImage = `url(${u})`; L[laag].className = 'aan'; L[laag ^ 1].className = ''; }).catch(() => {});
  $('modes').querySelector(`[data-id="${m.id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
}
/** pijltjes, Enter en controller in het keuzescherm */
export function bedienKeuze(ids, gekozen, kies) {
  const open = () => document.body.classList.contains('start') && !$('intro').classList.contains('laadt') && !document.querySelector('dialog[open]'), stap = d => { const n = ids.length; kies(ids[(ids.indexOf(gekozen()) + d + n) % n]); $('modes').querySelector('[aria-checked=true]')?.focus({ preventScroll: true }); };
  addEventListener('keydown', e => { if (!open() || e.target.closest?.('fieldset')) return; if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') { e.preventDefault(); stap(e.code === 'ArrowRight' ? 1 : -1); } else if (e.code === 'Enter' && e.target.id !== 'intro-fs') { e.preventDefault(); $('play').click(); } });
  let vast = 0; const pad = setInterval(() => { if (!document.body.classList.contains('start')) return clearInterval(pad); if (!open()) return; const g = [...navigator.getGamepads?.() || []].find(Boolean); if (!g) return; const x = g.buttons[15]?.pressed || g.axes[0] > .6 ? 1 : g.buttons[14]?.pressed || g.axes[0] < -.6 ? -1 : 0, a = g.buttons[0]?.pressed ? 2 : 0; if ((x || a) && !vast) x ? stap(x) : $('play').click(); vast = x || a; }, 60);
}
