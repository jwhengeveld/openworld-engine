// Het beeld van de kartmodus: per speler een eigen paneel en de uitslag. Alle pictogrammen zijn hier getekend.
import { alle } from '../../engine/kern/invoer/pad.js';
import { STAD } from '../../engine/kern/stad.js';
import { clamp } from '../../engine/kern/core.js';
import { LADING, trap } from './kartrijden.js';
import { baan, bij, lijn, BANEN } from './kartbaan.js';
import { input } from '../../engine/kern/input.js';
import { haak } from '../../engine/kern/haken.js';
import { getal, rang, KMU } from '../../engine/kern/taal/taal.js';
import { t as tekst } from './taal/index.js';
export const padAan = () => alle().length > 0;
const aanraak = () => document.body.classList.contains('touch');
const NAAM = {
  get frikandel() {
    return [tekst('kart.frikandelSpeciaal'), tekst('kart.kortEnHard')];
  },
  get frikandel3() {
    return [tekst('kart.drieFrikandellen'), tekst('kart.drieKeerEen')];
  },
  get banaan() {
    return [tekst('kart.bananenschil'), tekst('hud.vasthoudenDektJe')];
  },
  get bal() {
    return [tekst('kart.voetbal'), tekst('hud.loslatenSchietVooruit')];
  },
  get gans() {
    return [tekst('kart.bozeGans'), tekst('hud.jaagtOpJe')];
  },
  get kroon() {
    return [tekst('kart.burgemeesterskroon'), tekst('hud.nietTeRaken')];
  },
  get onweer() {
    return [tekst('kart.onweersbui'), tekst('hud.maaktDeAnderen')];
  },
  get oliebol() {
    return [tekst('kart.heteOliebol'), tekst('hud.gooienDanKnalt')];
  },
};
const $ = id => document.getElementById(id),
  mk = (t, c, h) => {
    const e = document.createElement(t);
    if (c) e.className = c;
    if (h !== undefined) e.innerHTML = h;
    return e;
  },
  tijd = t => {
    if (t == null) return '–:––';
    const m = Math.floor(t / 60),
      s = t - m * 60;
    return `${m}:${s < 10 ? '0' : ''}${getal(s, 2)}`;
  };
const svg = (b, v = 64) => `<svg viewBox="0 0 ${v} ${v}" aria-hidden="true">${b}</svg>`;
export const ICOON = {
  frikandel: svg(
    '<g transform="rotate(-24 32 32)"><rect x="5" y="34" width="54" height="13" rx="4" fill="#eef0f2"/><rect x="7" y="22" width="50" height="19" rx="9.5" fill="#7b3d1b"/><path d="M12 28q5-3 10 0" stroke="#a65d30" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M12 34c4-6 7 5 11-1s7 5 11-1 7 5 11-1 5 1 7 0" stroke="#d8261c" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M15 27c4 5 7-4 11 1s7-4 11 1 6-2 10 0" stroke="#f6e3a1" stroke-width="3" fill="none" stroke-linecap="round"/></g>'
  ),
  banaan: svg(
    '<path d="M31 8l5 1-1 12c8 7 17 12 23 24-9-1-15-5-19-10 0 8-2 15-8 22-5-7-7-14-6-22-5 6-11 9-20 10C10 32 20 25 29 21z" fill="#f4c21a" stroke="#8a5b06" stroke-width="2.4" stroke-linejoin="round"/><path d="M31 23c-2 9-2 19 0 27" stroke="#c98f0b" stroke-width="2.4" fill="none"/><path d="M30.500 7h6v5h-6z" fill="#4b2f10"/>'
  ),
  bal: svg(
    '<circle cx="32" cy="32" r="24" fill="#f4f6f8" stroke="#1b2638" stroke-width="2.6"/><path d="M32 22l9.500 7-3.600 11h-11.800l-3.600-11z" fill="#15479c"/><path d="M32 22V9M41.500 29l12-4M37.900 40l7.500 10M26.100 40l-7.500 10M22.500 29l-12-4" stroke="#1b2638" stroke-width="2.4"/><path d="M26 9.500h12l-6 5zM55 24l1 12-6-5zM9 24L8 36l6-5zM46 51l-10 5 1-7zM18 51l10 5-1-7z" fill="#15479c"/>'
  ),
  gans: svg(
    '<path d="M8 41c7 3 9-7 19-8 7-1 9 1 12-2 3-4-1-9 1-15 1-5 5-8 9-7 5 1 6 5 5 8-2 5-3 8-2 14 2 12-7 22-22 22C18 53 12 49 8 41z" fill="#f3f4f2" stroke="#2c3440" stroke-width="2.4" stroke-linejoin="round"/><path d="M54 13l8 4-9 2z" fill="#ef7a16" stroke="#8a3d02" stroke-width="1.6" stroke-linejoin="round"/><circle cx="50" cy="14.500" r="1.900" fill="#10141c"/><path d="M45.500 9.500l7 3" stroke="#a01212" stroke-width="2.600" stroke-linecap="round"/><path d="M18 42c6 4 14 3 20-3" stroke="#9aa3ab" stroke-width="2.600" fill="none" stroke-linecap="round"/><path d="M27 53v6h5M36 52v7h5" stroke="#ef7a16" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
  ),
  kroon: svg(
    '<path d="M9 47L6 20l13 11L32 11l13 20 13-11-3 27z" fill="#f6b51e" stroke="#8a5b06" stroke-width="2.600" stroke-linejoin="round"/><path d="M9 47h46v8H9z" fill="#d98f0a" stroke="#8a5b06" stroke-width="2.600" stroke-linejoin="round"/><circle cx="32" cy="40" r="4.500" fill="#c9191e"/><circle cx="18" cy="42" r="3" fill="#1d58c9"/><circle cx="46" cy="42" r="3" fill="#1d58c9"/><circle cx="32" cy="10" r="4" fill="#f6b51e" stroke="#8a5b06" stroke-width="2"/>'
  ),
  onweer: svg(
    '<path d="M17 38C8 38 5 31 8 25c2-4 6-5 9-5 1-8 8-12 15-12 8 0 13 5 14 11 8-1 13 4 12 11-1 6-6 8-11 8z" fill="#59677d" stroke="#1f2937" stroke-width="2.600" stroke-linejoin="round"/><path d="M34 30L22 46h9l-5 14 17-19h-10l6-11z" fill="#ffd24a" stroke="#8a5b06" stroke-width="2.400" stroke-linejoin="round"/>'
  ),
  oliebol: svg(
    '<path d="M32 13c9-2 20 4 22 15 2 12-6 26-21 27C18 56 9 46 10 33c1-12 11-19 22-20z" fill="#9a5520" stroke="#4d260a" stroke-width="2.600"/><path d="M18 27c3-7 11-10 17-9 8 1 13 5 15 11-5 3-7-2-12 1s-8-3-12 0-6 0-8-3z" fill="#f6f3ec"/><circle cx="22" cy="41" r="2.600" fill="#2e0f14"/><circle cx="35" cy="46" r="2.600" fill="#2e0f14"/><circle cx="44" cy="37" r="2.300" fill="#2e0f14"/><path d="M34 13c0-5 5-4 5-9" stroke="#8b949e" stroke-width="2.600" fill="none" stroke-linecap="round"/><path d="M40 1l2 4 4 0-3 3 2 4-5-2-4 2 1-4-3-3 4 0z" fill="#ff6a1a"/>'
  ),
  munt: svg(
    '<circle cx="32" cy="32" r="24" fill="#f6b51e" stroke="#8a5b06" stroke-width="3"/><circle cx="32" cy="32" r="17" fill="none" stroke="#c4820b" stroke-width="2.600"/><path d="M26 44V21l13 23V21" fill="none" stroke="#8a5b06" stroke-width="4.500" stroke-linejoin="round" stroke-linecap="round"/>'
  ),
};
const ROL = ['frikandel', 'banaan', 'bal', 'gans', 'kroon', 'onweer', 'oliebol'];
let gebouwd = [];
haak('taal', () => H && !H.hidden && hudBouw(...gebouwd));
let H = null,
  panelen = [],
  groot = null,
  vorm = null;
const set = (e, t) => {
    if (e._t !== t) e.textContent = e._t = t;
  },
  kl = (e, c, a) => {
    if (e['_' + c] !== a) {
      e['_' + c] = a;
      e.classList.toggle(c, a);
    }
  };
/** baanvorm in een vierkant van 100, noord boven */
const VORM = new Map();
export function baanVorm(id) {
  let v = VORM.get(id);
  if (v) return v;
  const { P, L } = lijn(BANEN.find(b => b.id === id)),
    x = P.map(p => p.x),
    z = P.map(p => p.z),
    x0 = Math.min(...x),
    x1 = Math.max(...x),
    z0 = Math.min(...z),
    z1 = Math.max(...z),
    s = 84 / Math.max(x1 - x0, z1 - z0),
    f = (a, b) => [50 + (a - (x0 + x1) / 2) * s, 50 + (b - (z0 + z1) / 2) * s];
  v = {
    f,
    L,
    d:
      'M' +
      P.filter(p => p.i % 4 === 0)
        .map(p =>
          f(p.x, p.z)
            .map(q => q.toFixed(1))
            .join(' ')
        )
        .join('L') +
      'Z',
  };
  VORM.set(id, v);
  return v;
}
export function hudBouw(n, st) {
  H ||= document.body.appendChild(Object.assign(mk('div'), { id: 'kart-hud' }));
  H.replaceChildren();
  panelen = [];
  gebouwd = [n, st];
  H.className = n < 2 ? 'een' : n === 2 ? 'twee' : 'vier';
  H.hidden = !st;
  document.body.classList.toggle('kartrit', !!st);
  if (!st) return;
  vorm = baanVorm(st.baan);
  for (let i = 0; i < n; i++) {
    const e = mk('section', 'kh');
    e.style.setProperty('--k', st.karts[i].kleur);
    e.innerHTML = `${n > 1 ? `<b class="wie">${tekst('kart.speler', { nr: i + 1 })}</b>` : ''}<div class="vak"><i></i><em></em></div><div class="ding"><b></b><span></span></div><div class="gevaar"><i></i><span></span></div><div class="plek"><b></b><span></span></div><div class="munt">${ICOON.munt}<b></b></div><div class="ronde"><span>${tekst('hud.ronde')}</span><b></b></div><div class="klok"></div><div class="vaart"><b></b><span>${KMU()}</span></div><div class="drift"><i></i><i></i><i></i></div><p class="ber"></p><div class="terug">${tekst('hud.verkeerdeKant')}</div><div class="veeg"></div>`;
    H.append(e);
    const q = s => e.querySelector(s);
    panelen.push({
      e,
      ding: q('.ding'),
      dn: q('.ding b'),
      du: q('.ding span'),
      gev: q('.gevaar'),
      gi: q('.gevaar i'),
      gt: q('.gevaar span'),
      vak: q('.vak'),
      ic: q('.vak i'),
      aant: q('.vak em'),
      plek: q('.plek'),
      pb: q('.plek b'),
      pe: q('.plek span'),
      munt: q('.munt b'),
      ronde: q('.ronde b'),
      klok: q('.klok'),
      vaart: q('.vaart b'),
      drift: q('.drift'),
      D: [...q('.drift').children],
      ber: q('.ber'),
      terug: q('.terug'),
      veeg: q('.veeg'),
      rij: [],
      bT: 0,
    });
  }
  if (n === 3) {
    const e = mk('section', 'kh leeg');
    H.append(e);
  }
  const kaart = mk(
    'div',
    'kaart',
    `<svg viewBox="0 0 100 100" aria-hidden="true"><path class="r" d="${vorm.d}"/><path class="b" d="${vorm.d}"/>${[
      ...st.karts,
    ]
      .reverse()
      .map(
        k =>
          `<circle data-n="${k.nr}" r="${k.mens ? 4 : 2.8}" fill="${k.kleur}" stroke="${k.mens ? '#fff' : '#0b1526'}" stroke-width="${k.mens ? 1.4 : 0.8}"/>`
      )
      .join('')}</svg>`
  );
  H.append(kaart);
  H.punten = [...kaart.querySelectorAll('circle')];
  if (n < 2) {
    const s = mk('ol', 'stand');
    H.append(s);
    H.stand = st.karts.map(k => {
      const l = mk('li', k.mens ? 'ik' : '', `<i style="background:${k.kleur}"></i><span>${k.naam}</span>`);
      s.append(l);
      return l;
    });
  } else H.stand = null;
  groot = mk('div', 'groot');
  H.append(groot);
}
export function hudBericht(nr, t, s = 1.5) {
  for (const [i, p] of panelen.entries())
    if (nr < 0 || i === nr) {
      p.ber.textContent = t;
      p.bT = s;
      p.ber.classList.remove('op');
      void p.ber.offsetWidth;
      p.ber.classList.add('op');
    }
}
export function hudStap(dt, st, klas) {
  if (!H || H.hidden) return;
  const f = st.tel;
  if (st.fase === 'aftellen') {
    const c = f < 3 ? String(Math.ceil(f)) : '';
    if (groot._t !== c) {
      groot.textContent = groot._t = c;
      groot.className = 'groot' + (c ? ' op' : '');
      if (c) {
        groot.classList.remove('op');
        void groot.offsetWidth;
        groot.classList.add('op');
      }
    }
  } else if (st.fase === 'race' && st.tijd < 1.1) {
    if (groot._t !== 'Start!') {
      groot.textContent = groot._t = tekst('hud.start');
      groot.className = 'groot';
      void groot.offsetWidth;
      groot.className = 'groot op go';
    }
  } else if (groot._t) {
    groot._t = '';
    groot.textContent = '';
    groot.className = 'groot';
  }
  const N = BANEN.find(b => b.id === st.baan).ronden;
  panelen.forEach((p, i) => {
    const k = st.karts[i];
    if (!k) return;
    const rol = k.kist > 0,
      id = rol ? ROL[Math.floor(k.kist * 11) % ROL.length] : k.ding;
    if (p.id !== id) {
      p.id = id;
      p.ic.innerHTML = id ? ICOON[id] : '';
    }
    const u = !rol && k.ding && k.uitleg,
      nm = u && NAAM[u.id === 'frikandel3' && k.dingN < 3 ? 'frikandel' : u.id];
    if (u) u.t -= dt;
    kl(p.ding, 'aan', !!(u && u.t > 0));
    if (nm) {
      set(p.dn, nm[0]);
      set(p.du, nm[1]);
    }
    const gv = k.gevaar;
    kl(p.gev, 'aan', !!gv);
    if (gv) {
      if (p.gid !== gv.id) {
        p.gid = gv.id;
        p.gi.innerHTML = ICOON[gv.id];
      }
      set(p.gt, tekst('hud.pasOpM', { m: Math.max(1, Math.round(gv.d)) }));
    }
    kl(p.vak, 'rol', rol);
    kl(p.vak, 'vol', !!k.ding);
    kl(p.vak, 'sleep', !!k.sleept);
    set(p.aant, k.dingN > 1 ? '×' + k.dingN : '');
    if (p.pl !== k.plaats) {
      p.pl = k.plaats;
      set(p.pb, String(k.plaats));
      set(p.pe, rang(k.plaats));
      p.plek.dataset.p = k.plaats;
      p.plek.classList.remove('wip');
      void p.plek.offsetWidth;
      p.plek.classList.add('wip');
    }
    set(p.munt, String(k.munten));
    set(p.ronde, `${clamp(k.ronde, 1, N)}/${N}`);
    set(p.klok, k.klaar ? tijd(k.tijd) : tijd(st.tijd));
    set(p.vaart, String(Math.round(Math.abs(k.v) * 3.6 * 1.15)));
    const t = trap(k.lading);
    kl(p.drift, 'aan', !!k.drift);
    p.D.forEach((d, j) => {
      const a = j ? LADING[j - 1] : 0,
        v = k.drift ? clamp((k.lading - a) / (LADING[j] - a), 0, 1) : 0;
      d.style.setProperty('--v', v.toFixed(2));
      kl(d, 'vol', t > j);
    });
    kl(p.terug, 'aan', k.achterwaarts > 0.7 && !k.klaar);
    kl(p.veeg, 'aan', k.boost > 0.1);
    kl(p.e, 'klaar', k.klaar);
    if (p.bT > 0 && (p.bT -= dt) <= 0) p.ber.classList.remove('op');
  });
  for (const c of H.punten) {
    const k = st.karts[+c.dataset.n],
      [x, y] = vorm.f(k.x, k.z);
    c.setAttribute('cx', x.toFixed(1));
    c.setAttribute('cy', y.toFixed(1));
  }
  if (H.stand)
    st.karts.forEach((k, i) => {
      const e = H.stand[i];
      if (e._p !== k.plaats) {
        e._p = k.plaats;
        e.style.transform = `translateY(${(k.plaats - 1) * 100}%)`;
      }
    });
}
const paneel = () => $('kart-kies') || document.body.appendChild(Object.assign(mk('div'), { id: 'kart-kies' }));
export function hudWeg(alles) {
  $('kart-kies')?.remove();
  document.body.classList.remove('kartkies');
  if (alles && H) {
    H.hidden = true;
    H.replaceChildren();
    panelen = [];
    document.body.classList.remove('kartrit');
  }
}
export function toonUitslag({ st, R, BANEN, punten, opnieuw, volgende, kiezen }) {
  const e = paneel();
  e.className = 'uitslag';
  document.body.classList.add('kartkies');
  const B = st.beker,
    laatste = B && B.race >= BANEN.length,
    ik = st.karts[0],
    stand = B ? [...R].sort((a, b) => B.punten[b.nr] - B.punten[a.nr]) : R;
  const kop = laatste
    ? stand[0].mens && st.spelers < 2
      ? tekst('hud.jijBeker')
      : tekst('hud.wintBeker', { naam: stand[0].naam })
    : B
      ? tekst('hud.bekerRaceVan', { r: B.race, n: BANEN.length })
      : st.spelers < 2
        ? tekst.lijst('hud.plaatsen')[ik.plaats - 1]
        : tekst('hud.wint', { naam: R[0].naam });
  e.innerHTML = `<h2>${kop}</h2>${ik.nieuwRec ? `<p class="over"><b>${tekst('hud.nieuwRecord')}</b></p>` : ''}${B ? '' : `<p class="kop"><span>${tekst('hud.besteRonde')}</span><span>${tekst('hud.eindtijd')}</span></p>`}<ol>${stand.map((k, i) => `<li class="${k.mens ? 'ik' : ''}"><b>${i + 1}</b><i style="background:${k.kleur}"></i><span>${k.naam}</span>${B ? `<em>+${punten[k.plaats - 1]}</em><strong>${B.punten[k.nr]}</strong>` : `<em>${k.rondes.length ? tijd(Math.min(...k.rondes)) : ''}</em><strong>${tijd(k.tijd)}</strong>`}</li>`).join('')}</ol><div class="knop">${laatste ? '' : `<button type="button" class="start">${B ? tekst('hud.volgendeRace') : tekst('hud.nogEenKeer')}</button>`}${B ? '' : `<button type="button" class="volg">${tekst('kart.volgendeBaan')}</button>`}<button type="button" class="kiezen">${tekst('hud.andereBaan')}</button></div>`;
  const q = s => e.querySelector(s);
  if (q('.start')) q('.start').onclick = B ? volgende : opnieuw;
  if (q('.volg')) q('.volg').onclick = volgende;
  q('.kiezen').onclick = kiezen;
}
