// Gedrag van de startpagina. Zonder dit script werkt de pagina ook: alle tekst, beelden en links staan in de html.
const $ = (s, w = document) => w.querySelector(s), $$ = (s, w = document) => [...w.querySelectorAll(s)];
const rust = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** roept f(true) als het onderdeel in beeld komt en f(false) als het weer weg is */
const inBeeld = (el, f, deel = .35) => new IntersectionObserver(L => f(L.at(-1).isIntersecting), { threshold: deel }).observe(el);

// ---- opening: de rode lijn snijdt de kaart open tot het spel
{
  const op = $('#opening'), vel = $('.vel', op), schuif = $('.schuif', op), lees = $('.snede-x', op); let pct = 46, klok = 0, loopt = 0;
  const zet = (p, uit) => { pct = Math.min(100, Math.max(0, p)); op.style.setProperty('--snij', pct.toFixed(2) + '%'); schuif.value = Math.round(pct); lees.textContent = `X ${(pct / 100 * vel.clientWidth * 25.4 / 96).toFixed(1)} mm`; if (uit !== 0) { op.classList.add('bezig'); clearTimeout(klok); klok = setTimeout(() => op.classList.remove('bezig'), 900); } };
  schuif.hidden = false; schuif.addEventListener('input', () => { loopt = 0; zet(+schuif.value); });
  const bij = e => { const r = vel.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 100; };
  let vast = null;
  vel.addEventListener('pointerdown', e => { if (e.button || e.clientY < vel.querySelector('.vel-lijn').getBoundingClientRect().top) return; loopt = 0; vast = { id: e.pointerId, x: e.clientX, muis: e.pointerType === 'mouse' }; if (vast.muis) { vel.setPointerCapture(e.pointerId); zet(bij(e)); } });
  vel.addEventListener('pointermove', e => { if (!vast || e.pointerId !== vast.id) return; if (!vast.muis && Math.abs(e.clientX - vast.x) > 4) { vel.setPointerCapture(e.pointerId); vast.muis = true; } if (vast.muis) zet(bij(e)); });
  for (const n of ['pointerup', 'pointercancel']) vel.addEventListener(n, () => { vast = null; });
  vel.addEventListener('dragstart', e => e.preventDefault());
  const foto = $('.vel-foto', op), begin = () => {
    if (rust) return zet(46, 0); loopt = 1; const t0 = performance.now(), duur = 1900; zet(100);
    const stap = t => { if (!loopt) return; const v = Math.min(1, Math.max(0, (t - t0 - 350) / duur)), e = 1 - (1 - v) ** 3; zet(100 - 54 * e); if (v < 1) requestAnimationFrame(stap); else loopt = 0; };
    requestAnimationFrame(stap);
  };
  if (scrollY < innerHeight / 2) { if (foto.complete) begin(); else { if (!rust) zet(100, 0); foto.addEventListener('load', begin, { once: true }); foto.addEventListener('error', () => zet(46, 0), { once: true }); } }
}

// ---- Xi Webdesign: de titel typt zichzelf één keer over; daarna kan de bezoeker het zelf
{
  const xi = $('.xi'), stop = [];
  for (const el of $$('.typ', xi)) {
    el.contentEditable = 'plaintext-only'; if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true';
    el.spellcheck = false; el.tabIndex = 0; el.setAttribute('role', 'textbox'); el.setAttribute('aria-label', el.dataset.label);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); el.blur(); } });
    el.addEventListener('focus', () => stop.forEach(f => f()));
    el.addEventListener('input', () => { if (el.textContent.length > 40) el.textContent = el.textContent.slice(0, 40); });
    const daarna = el.dataset.daarna; if (!daarna || rust) continue;
    let klok, gestart = false; const eerst = el.textContent, stappen = [[900, () => el.classList.add('bezig')], [650, () => el.classList.add('gekozen')], [520, () => { el.classList.remove('gekozen'); el.textContent = daarna[0]; }], ...[...daarna].slice(1).map((_, i) => [75, () => { el.textContent = daarna.slice(0, i + 2); }]), [1400, () => el.classList.remove('bezig')]];
    const klaar = () => { clearTimeout(klok); if (gestart && stappen.length && el.textContent !== eerst) el.textContent = daarna; stappen.length = 0; el.classList.remove('bezig', 'gekozen'); }; stop.push(klaar);
    const door = () => { const s = stappen.shift(); if (s) klok = setTimeout(() => { s[1](); door(); }, s[0]); };
    inBeeld(xi, z => { if (z && !gestart) { gestart = true; door(); } }, .6); el.addEventListener('pointerdown', klaar);
  }
  $('.xi-hint', xi).hidden = false;
}

// ---- Movimo: Mo maakt in zes foto's een sprong, en daarna speelt het filmpje af
{
  const zaal = $('.zaal'), mo = $('.mo', zaal), spoken = $$('.spook', zaal), vak = $$('.strook li', zaal), flits = $('.flits', zaal), knop = $('.mo-knop', zaal), stand = spoken.map(s => s.getAttribute('transform')); let i = 0, ronde = 0, klok = 0, zien = false, uit = false;
  const toon = (n, foto) => { mo.setAttribute('transform', stand[n]); vak.forEach((v, k) => { v.classList.toggle('nu', k === n); if (foto && k <= n) v.classList.add('vol'); }); spoken.forEach((s, k) => s.classList.toggle('aan', foto ? k < n : false)); if (foto) { flits.classList.remove('aan'); flits.getBoundingClientRect(); flits.classList.add('aan'); } };
  const stap = () => { clearTimeout(klok); if (!zien || uit) return; if (ronde === 0) { if (i === 0) vak.forEach(v => v.classList.remove('vol')); toon(i, true); if (++i > 5) { i = 0; ronde = 1; klok = setTimeout(stap, 1100); } else klok = setTimeout(stap, 760); } else { toon(i, false); if (++i > 5) { i = 0; ronde = (ronde + 1) % 6; klok = setTimeout(stap, ronde ? 420 : 1400); } else klok = setTimeout(stap, 150); } };
  if (rust) { vak.forEach(v => v.classList.add('vol')); spoken.forEach((s, k) => s.classList.toggle('aan', k < 5)); }
  else { knop.hidden = false; knop.addEventListener('click', () => { uit = !uit; knop.textContent = uit ? knop.dataset.speel : knop.dataset.pauze; stap(); }); inBeeld(zaal, z => { if (z === zien) return; zien = z; stap(); }); }
}

// ---- oefenen.app: zelf het antwoord maken; een fout geeft een uitgewerkt voorbeeld
{
  const f = $('.schrift'), t = JSON.parse(f.dataset.t), inv = $('input', f), knop = $('button', f), uit = $('.uitleg', f), cijfers = $$('.som-t i', f), naam = $('.alleen-lezer', f); let a = 7, b = 8, af = false;
  const nieuw = () => { const o = [a, b]; do { a = 6 + Math.floor(Math.random() * 4); b = 6 + Math.floor(Math.random() * 4); } while (a === o[0] && b === o[1]); cijfers[0].textContent = a; cijfers[2].textContent = b; naam.textContent = t.som.replace('{a}', a).replace('{b}', b); inv.value = ''; uit.replaceChildren(); knop.textContent = t.knop; af = false; inv.focus(); };
  const regel = (s, soort = 'b', klas) => { const r = document.createElement(soort); r.textContent = s; if (klas) r.className = klas; return r; };
  inv.addEventListener('input', () => { inv.value = inv.value.replace(/\D/g, ''); if (af) { af = false; knop.textContent = t.knop; } });
  f.addEventListener('submit', e => { e.preventDefault(); if (af) return nieuw(); if (!inv.value) { uit.replaceChildren(regel(t.leeg, 'span')); return inv.focus(); }
    if (+inv.value === a * b) { uit.replaceChildren(regel(`${t.klopt}${a} × ${b} = ${a * b}.`, 'span', 'goed')); knop.textContent = t.nog; af = true; } else { uit.replaceChildren(regel(t.fout, 'span'), regel(`5×${b}=${5 * b}`), regel(`${a - 5}×${b}=${(a - 5) * b}`), regel(t.samen.replace('{n}', a * b), 'span')); inv.select(); } });
}

// ---- het doek: beelden uit het spel, vanzelf of met de hand
{
  const film = $('.film'), beeld = $$('.beeld', film), knop = $$('.kiezer li button', film), onder = $('.onder', film), stil = $('.stil', film); let n = 0, klok = 0, zien = false, uit = rust;
  const kies = k => { n = (k + beeld.length) % beeld.length; const v = beeld[(n + 1) % beeld.length]; v.loading = 'eager'; beeld[n].loading = 'eager'; beeld.forEach((b, i) => { b.classList.toggle('aan', i === n); b.toggleAttribute('aria-hidden', i !== n); if (i !== n) b.setAttribute('aria-hidden', 'true'); }); knop.forEach((b, i) => b.setAttribute('aria-pressed', i === n)); onder.textContent = knop[n].dataset.onder; };
  const loop = () => { clearTimeout(klok); const gaat = zien && !uit && !document.hidden; film.classList.toggle('loopt', gaat); if (gaat) klok = setTimeout(() => { kies(n + 1); loop(); }, 7000); };
  const zetStil = u => { uit = u; stil.setAttribute('aria-pressed', u); onder.setAttribute('aria-live', u ? 'polite' : 'off'); loop(); };
  knop.forEach((b, i) => b.addEventListener('click', () => { kies(i); zetStil(true); }));
  stil.hidden = false; stil.addEventListener('click', () => zetStil(!uit)); document.addEventListener('visibilitychange', loop); inBeeld(film, z => { zien = z; loop(); }, .3); zetStil(uit);
}
