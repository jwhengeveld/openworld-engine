// Gedrag van de startpagina. Zonder dit script werkt de pagina ook: alle tekst, beelden en links staan in de html.
const $ = (s, w = document) => w.querySelector(s),
  $$ = (s, w) => [...w.querySelectorAll(s)];
const rust = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** roept f(true) als het onderdeel in beeld komt en f(false) als het weer weg is */
const inBeeld = (el, f, deel = 0.35) =>
  new IntersectionObserver(L => f(L.at(-1).isIntersecting), { threshold: deel }).observe(el);

// ---- wie een andere taal gebruikt dan de pagina krijgt één regel met een link; niemand wordt doorgestuurd
{
  const mijn = (navigator.language || '').slice(0, 2).toLowerCase(),
    regel = $$('.ook', document);
  if (mijn && mijn !== document.documentElement.lang) {
    const r = regel.find(p => p.lang === mijn) || regel.find(p => p.lang === 'en');
    if (r) r.hidden = false;
  }
}

// ---- het doek: beelden uit het spel, vanzelf of met de hand
{
  const film = $('.film'),
    beeld = $$('.beeld', film),
    knop = $$('.kiezer li button', film),
    onder = $('.onder', film),
    stil = $('.stil', film);
  let n = 0,
    klok = 0,
    zien = false,
    uit = rust;
  const kies = k => {
    n = (k + beeld.length) % beeld.length;
    const v = beeld[(n + 1) % beeld.length];
    v.loading = 'eager';
    beeld[n].loading = 'eager';
    beeld.forEach((b, i) => {
      b.classList.toggle('aan', i === n);
      b.toggleAttribute('aria-hidden', i !== n);
      if (i !== n) b.setAttribute('aria-hidden', 'true');
    });
    knop.forEach((b, i) => b.setAttribute('aria-pressed', i === n));
    onder.textContent = knop[n].dataset.onder;
  };
  const loop = () => {
    clearTimeout(klok);
    const gaat = zien && !uit && !document.hidden;
    film.classList.toggle('loopt', gaat);
    if (gaat)
      klok = setTimeout(() => {
        kies(n + 1);
        loop();
      }, 7000);
  };
  const zetStil = u => {
    uit = u;
    stil.setAttribute('aria-pressed', u);
    onder.setAttribute('aria-live', u ? 'polite' : 'off');
    loop();
  };
  knop.forEach((b, i) =>
    b.addEventListener('click', () => {
      kies(i);
      zetStil(true);
    })
  );
  stil.hidden = false;
  stil.addEventListener('click', () => zetStil(!uit));
  document.addEventListener('visibilitychange', loop);
  inBeeld(
    film,
    z => {
      zien = z;
      loop();
    },
    0.3
  );
  zetStil(uit);
}
