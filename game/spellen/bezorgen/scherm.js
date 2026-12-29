// De eigen onderdelen op het scherm: de grote knop, de bestellingen die binnenkomen en de kaart waarop je je ronde kiest.
import { net, navigate, CARS } from '../../engine/wereld/net.js';
import { getal } from '../../engine/kern/taal/taal.js';
import { uitlegToets } from '../../engine/kern/toetsen.js';
import { t as taalT } from './taal/index.js';
const el = (t, x, c) => {
  const e = document.createElement(t);
  if (x !== undefined) e.textContent = x;
  if (c) e.className = c;
  if (t === 'button') e.type = 'button';
  return e;
};
const hud = () => document.getElementById('hud') || document.body;
let knop,
  knopDoe = null,
  bod,
  bodStand = '',
  plan;

/** de knop onderin (ook voor aanraken); zonder tekst gaat hij weg */
export function zetKnop(tekst, toets, aan = true) {
  if (!tekst) {
    knop?.remove();
    knop = null;
    return;
  }
  if (!knop) {
    knop = el('button');
    knop.id = 'bz-knop';
    knop.append(el('span'), el('kbd'));
    knop.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      knopDoe?.();
    });
    knop.addEventListener('click', e => {
      if (!e.detail) knopDoe?.();
    });
    hud().append(knop);
  }
  const [a, b] = knop.children;
  if (a.textContent !== tekst) a.textContent = tekst;
  const naam = uitlegToets(toets);
  if (b.textContent !== naam) b.textContent = naam;
  knop.classList.toggle('klaar', aan);
}
export const bijKnop = f => {
  knopDoe = f;
};

/** kaarten: [{ kop, sub, info, p (0..1 tijd om te kiezen), aan (al aangenomen) }]; neem(i) bij tikken */
export function zetAanbod(kaarten, neem) {
  if (!kaarten) {
    bod?.remove();
    bod = null;
    bodStand = '';
    return;
  }
  if (!bod) {
    bod = el('div');
    bod.id = 'bz-bod';
    hud().append(bod);
  }
  const stand = kaarten.map(k => k.kop + k.sub + k.aan).join('|');
  if (stand !== bodStand) {
    bodStand = stand;
    bod.replaceChildren(
      ...kaarten.map((k, i) => {
        const b = el('button', undefined, k.aan ? 'aan' : ''),
          n = el('kbd', String(i + 1));
        b.append(n, el('b', k.kop), el('span', k.sub), el('small'), el('u'));
        b.addEventListener('pointerdown', e => {
          e.preventDefault();
          e.stopPropagation();
          neem(i);
        });
        b.addEventListener('click', e => {
          if (!e.detail) neem(i);
        });
        return b;
      })
    );
  }
  kaarten.forEach((k, i) => {
    const b = bod.children[i];
    if (!b) return;
    const s = b.querySelector('small');
    if (s.textContent !== k.info) s.textContent = k.info;
    b.querySelector('u').style.transform = `scaleX(${Math.max(0, Math.min(1, k.p)).toFixed(3)})`;
  });
}

// ---- de ronde kiezen
export const LETTER = 'ABCDEFGHIJ';
/** lengte en lijn van elk stuk tussen twee punten, over de rijweg; punt 0 is het depot */
export function afstanden(P) {
  const M = P.map(() => P.map(() => null));
  for (let i = 0; i < P.length; i++)
    for (let j = i + 1; j < P.length; j++) {
      const a = P[i],
        b = P[j],
        r = navigate(a.x, a.z, b.x, b.z, CARS),
        recht = Math.hypot(b.x - a.x, b.z - a.z),
        lijn = r
          ? [...r]
          : [
              [a.x, a.z],
              [b.x, b.z],
            ],
        len = r ? Math.max(r.len, recht) : recht * 1.35;
      M[i][j] = { len, lijn };
      M[j][i] = { len, lijn: [...lijn].reverse() };
    }
  return M;
}
export const rondeLengte = (M, volg) => volg.reduce((s, q, i) => s + M[i ? volg[i - 1] : 0][q].len, 0);
/** de kortste ronde langs alle punten, door alles te proberen (acht adressen is dat zo gebeurd) */
export function kortste(M) {
  const n = M.length - 1;
  let best = Infinity,
    volg = null;
  const pad = [],
    gehad = Array(n + 1).fill(false);
  const zoek = (van, len) => {
    if (len >= best) return;
    if (pad.length === n) {
      best = len;
      volg = [...pad];
      return;
    }
    for (let q = 1; q <= n; q++)
      if (!gehad[q]) {
        gehad[q] = true;
        pad.push(q);
        zoek(q, len + M[van][q].len);
        pad.pop();
        gehad[q] = false;
      }
  };
  zoek(0, 0);
  return { len: best, volg };
}

const km = m => `${getal(m / 1000, 2)} km`;
/** o: { P: punten (0 = depot), M, volg: [nummers], klaar(volg), breek: Set van nummers } */
export function toonPlan(o) {
  sluitPlan();
  const n = o.P.length - 1,
    volg = [...(o.volg || [])];
  const e = el('section');
  e.id = 'bz-plan';
  e.setAttribute('aria-label', taalT('plan.kiesJeRonde'));
  const vel = el('div', undefined, 'bz-vel'),
    doek = el('canvas'),
    zij = el('div', undefined, 'bz-zij'),
    lijst = el('ol'),
    som = el('p', undefined, 'bz-som');
  const wis = el('button', taalT('plan.opnieuw')),
    vul = el('button', taalT('plan.vulDeRest')),
    ga = el('button', taalT('plan.rijden'), 'bz-ga'),
    rij = el('div', undefined, 'bz-rij');
  rij.append(wis, vul, ga);
  zij.append(el('h2', taalT('plan.kiesJeRonde')), el('p', taalT('plan.tikDeAdressen'), 'bz-uit'), lijst, som, rij);
  vel.append(doek, zij);
  e.append(vel);
  hud().append(e);
  // de kaart: alle straten in het kader rond de adressen
  const W = 640,
    H = 640;
  doek.width = W;
  doek.height = H;
  const g = doek.getContext('2d');
  const xs = o.P.map(p => p.x),
    zs = o.P.map(p => p.z),
    mx = (Math.min(...xs) + Math.max(...xs)) / 2,
    mz = (Math.min(...zs) + Math.max(...zs)) / 2,
    maat = Math.max(160, Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) * 1.18,
    k = W / maat;
  const X = x => (x - mx) * k + W / 2,
    Z = z => (z - mz) * k + H / 2;
  const straten = document.createElement('canvas');
  straten.width = W;
  straten.height = H;
  {
    const s = straten.getContext('2d');
    s.fillStyle = '#e4e8dc';
    s.fillRect(0, 0, W, H);
    s.lineCap = s.lineJoin = 'round';
    for (const [soort, dik, kleur] of [
      [q => q >= 7, 1.5, '#fbfaf5'],
      [q => q >= 4 && q < 7, 4, '#fff'],
      [q => q < 4, 7, '#ffe7a6'],
    ]) {
      s.strokeStyle = kleur;
      s.lineWidth = dik;
      s.beginPath();
      for (const w of net.E)
        if (w && soort(w.k) && w.p.some(p => Math.abs(p[0] - mx) < maat && Math.abs(p[2] - mz) < maat))
          w.p.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](X(p[0]), Z(p[2])));
      s.stroke();
    }
  }
  const stip = (p, r, kleur, t) => {
    g.beginPath();
    g.arc(X(p.x), Z(p.z), r, 0, 7);
    g.fillStyle = kleur;
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = '#fff';
    g.stroke();
    g.fillStyle = '#fff';
    g.font = `800 ${r * 1.15}px Overpass,Arial`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(t, X(p.x), Z(p.z) + 1);
  };
  const teken = () => {
    g.drawImage(straten, 0, 0);
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = '#1b5fb0';
    g.lineWidth = 6;
    volg.forEach((q, i) => {
      g.beginPath();
      o.M[i ? volg[i - 1] : 0][q].lijn.forEach((p, j) => g[j ? 'lineTo' : 'moveTo'](X(p[0]), Z(p[1])));
      g.stroke();
    });
    stip(o.P[0], 17, '#c8561a', '\u25A0');
    for (let i = 1; i <= n; i++) {
      const nr = volg.indexOf(i);
      stip(o.P[i], 17, nr < 0 ? '#5b6880' : '#0c2448', LETTER[i - 1]);
      if (nr >= 0) {
        g.fillStyle = '#0c2448';
        g.font = '800 22px Overpass,Arial';
        g.strokeStyle = '#fff';
        g.lineWidth = 5;
        g.strokeText(nr + 1, X(o.P[i].x) + 24, Z(o.P[i].z) - 16);
        g.fillText(nr + 1, X(o.P[i].x) + 24, Z(o.P[i].z) - 16);
      }
    }
    lijst.replaceChildren(
      ...Array.from({ length: n }, (_, j) => {
        const i = j + 1,
          nr = volg.indexOf(i),
          li = el('li'),
          b = el('button');
        b.setAttribute('aria-pressed', nr >= 0);
        b.append(
          el('b', LETTER[j]),
          el('span', o.breek?.has(i) ? taalT('plan.breekbaar', { naam: o.P[i].naam }) : o.P[i].naam),
          el('strong', nr >= 0 ? String(nr + 1) : '')
        );
        b.onclick = () => kies(i);
        li.append(b);
        return li;
      })
    );
    som.textContent =
      volg.length === n
        ? taalT('plan.jouwRonde', { km: km(rondeLengte(o.M, volg)) })
        : taalT('plan.nogTeKiezen', { n: n - volg.length, km: km(rondeLengte(o.M, volg)) });
    ga.disabled = volg.length < n;
    vul.disabled = volg.length === n;
    wis.disabled = !volg.length;
  };
  const kies = i => {
    if (i < 1 || i > n) return;
    const j = volg.indexOf(i);
    if (j >= 0) volg.splice(j);
    else volg.push(i);
    teken();
  };
  wis.onclick = () => {
    volg.length = 0;
    teken();
  };
  /* steeds de dichtstbijzijnde: handig, maar niet altijd het kortst */
  vul.onclick = () => {
    while (volg.length < n) {
      const van = volg.length ? volg[volg.length - 1] : 0;
      let beste = 0;
      for (let q = 1; q <= n; q++)
        if (!volg.includes(q) && (!beste || o.M[van][q].len < o.M[van][beste].len)) beste = q;
      volg.push(beste);
    }
    teken();
    ga.focus();
  };
  ga.onclick = () => {
    if (volg.length < n) return;
    sluitPlan();
    o.klaar(volg);
  };
  doek.addEventListener('pointerdown', ev => {
    const r = doek.getBoundingClientRect(),
      px = ((ev.clientX - r.left) * W) / r.width,
      pz = ((ev.clientY - r.top) * H) / r.height;
    let beste = 0,
      bd = 40;
    for (let i = 1; i <= n; i++) {
      const d = Math.hypot(X(o.P[i].x) - px, Z(o.P[i].z) - pz);
      if (d < bd) {
        bd = d;
        beste = i;
      }
    }
    if (beste) kies(beste);
  });
  /** toetsen: letters zijn al bezet door het spel, dus cijfers 1 tot 8 voor A tot H */
  plan = {
    e,
    toets: c => {
      const m = c.match(/^(?:Digit|Numpad)([1-9])$/);
      if (m) kies(+m[1]);
      else if (c === 'Backspace') {
        volg.pop();
        teken();
      } else if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') {
        if (volg.length === n) ga.onclick();
        else vul.onclick();
      } else return false;
      return true;
    },
  };
  document.body.classList.add('bz-plant');
  teken();
}
export const planToets = c => !!plan?.toets(c);
export function sluitPlan() {
  plan?.e.remove();
  plan = null;
  document.body.classList.remove('bz-plant');
}
export function wisScherm() {
  zetKnop();
  zetAanbod();
  sluitPlan();
}
