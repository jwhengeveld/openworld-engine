// Het scherm tijdens het spelen: snelheid, geld, straatnaam, wijk en de uitslag, elk beeld bijgewerkt.
import { uitlegToets } from '../engine/kern/toetsen.js';
import { STAD, wijkvak, eigenSleutel } from '../engine/kern/stad.js';
import { ui } from '../engine/kern/melding.js';
import { roep } from '../engine/kern/haken.js';
import { rustig } from '../engine/kern/rustig.js';
import { G, clamp, lerp } from '../engine/kern/core.js';
import { regels } from '../engine/kern/spelregels.js';
import { pl, nearThing } from '../engine/speler/player.js';
import { streetAt } from '../engine/wereld/net.js';
import { fmt } from '../engine/kern/voortgang.js';
import { PLACES, game } from './game.js';
import { tramHud } from '../engine/ov/tram.js';
import { sfx } from '../engine/geluid/audio.js';
import { W, season } from '../engine/beeld/sky.js';
import { live, weerTekst } from '../engine/kern/live.js';
import { politieHud } from './actie/politie.js';
import { tempo, vlucht, ovBalk } from '../engine/scherm/hud.js';
import { open, menu } from './scherm/menu.js';
import { dist, scherp, onder, overlay, arrow } from './scherm/kaartje.js';
import { labels } from './scherm/wolkjes.js';
import { helpMee } from './scherm/uitleg.js';
import { $, show, set, el } from './scherm/basis.js';
import { t as tekst } from './taal/index.js';

export { tekenKaartje, buildMap } from './scherm/kaartje.js';
export { updateBubbles } from './scherm/wolkjes.js';
export { help, helpWissel } from './scherm/uitleg.js';
export { menu, loadSet, saveSet, initUI } from './scherm/menu.js';
/** voor het rustige beeld (kern/rustig.js): bij een spel of opdracht horen meldingen, bij vrij rondlopen meestal niet */
G.bezigMet = () => (G.gameMode && G.gameMode !== 'vrij') || $('job')?.hidden === false;
let ct;
Object.defineProperties(
  ui,
  Object.getOwnPropertyDescriptors({
    job(j) {
      const e = $('job');
      show(e, !!j);
      if (!j) return;
      set(e.children[0], j.t);
      set(e.children[1], j.d);
      set(e.children[2], j.time == null ? j.s || '' : fmt(j.time));
      e.children[2].className = j.low ? 'low' : '';
      set(e.children[3], j.dist == null ? '' : tekst('klus.nog', { d: dist(j.dist) }));
    },
    dest() {},
    card(p, n) {
      if (rustig()) return void (G.bezigMet() || ui.toast(p[1], 'reis-' + p[0])); // het verhaal erbij staat op de kaart
      if (G.gameMode && G.gameMode !== 'vrij') {
        if (!['vliegen', 'race', 'kart', 'drone', 'split'].includes(G.gameMode))
          ui.toast(tekst('ontdekt.kort', { plek: p[1] }));
        return;
      }
      const c = $('card');
      c.children[0].textContent = tekst('ontdekt.tel', { n, tot: PLACES.length });
      c.children[1].textContent = p[1];
      c.children[2].textContent = p[5];
      c.hidden = false;
      c.style.animation = 'none';
      void c.offsetWidth;
      c.style.animation = '';
      clearTimeout(ct);
      ct = setTimeout(() => (c.hidden = true), 6000 + p[5].length * 45);
    },
    get open() {
      return (
        open || G.startOpen === true || G.kaartPauze === true
      ); /* met het startscherm of de kaart open staat het spel ook stil */
    },
    menu,
  })
);
/** wijk op (x, z), voor het wijkbord */
export const wijkAt = (x, z) => wijkvak(STAD.wijken, x, z) || STAD.naam;
let curWijk = '',
  wijkCd = 0,
  wijkT = null;
function checkWijk(px, pz) {
  const w = wijkAt(px, pz),
    now = performance.now();
  if (w !== curWijk && now - wijkCd > 6000) {
    curWijk = w;
    wijkCd = now;
    const e = $('wijk');
    if (!e) return;
    set(e.firstElementChild, w);
    set(e.lastElementChild, w === STAD.naam ? '' : STAD.naam); /* zonder wijken niet twee keer dezelfde naam */
    e.classList.add('on');
    clearTimeout(wijkT);
    wijkT = setTimeout(() => e.classList.remove('on'), 3800);
  }
}
let mt = 0,
  st = 0,
  fr = 0,
  zoomS = 1.6;
export function updateUI(dt, cam) {
  mt -= dt;
  st -= dt;
  if (mt > 0) return;
  mt = globalThis.NG_SWITCH ? 0.1 : 0.05; // de kleine kaart opnieuw tekenen
  helpMee();
  const c = $('mini'),
    g = c.getContext('2d'),
    n = c.width,
    rot = pl.mode === 'drone' ? pl.yaw : (G.viewYaw ?? pl.yaw);
  const zs = pl.mode === 'car' ? lerp(1.5, 0.8, clamp(Math.abs(pl.v) / 25, 0, 1)) : pl.mode === 'tram' ? 0.9 : 1.9;
  zoomS = lerp(zoomS, zs, 0.12);
  const px = pl.mode === 'drone' ? pl.dx : pl.x,
    pz = pl.mode === 'drone' ? pl.dz : pl.z;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#dde2d6';
  g.fillRect(0, 0, n, n);
  g.translate(n / 2, n * 0.6);
  g.scale(zoomS, zoomS);
  g.rotate(rot);
  g.translate(-px, -pz);
  scherp(px, pz);
  g.imageSmoothingQuality = 'medium';
  onder(g);
  overlay(g, zoomS / 1.4, rot);
  g.save();
  g.translate(px, pz);
  g.scale(1 / zoomS, 1 / zoomS);
  g.rotate(-(pl.mode === 'drone' ? pl.yaw + Math.PI / 2 : pl.h));
  arrow(g, 17);
  g.restore();
  g.setTransform(1, 0, 0, 1, 0, 0);
  {
    const a = rot - Math.PI / 2,
      race = document.body.dataset.hud === 'race',
      R = n * 0.435,
      x = n / 2 + Math.cos(a) * (race ? R * 0.72 : R),
      y = n / 2 + Math.sin(a) * (race ? R * 0.7 : R);
    g.beginPath();
    g.arc(x, y, 19, 0, 7);
    g.fillStyle = '#fff';
    g.fill();
    g.fillStyle = '#0b3f9e';
    g.font = '800 25px Overpass,Arial';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('N', x, y + 3);
  }
  if (st < 0) {
    st = 0.4;
    set($('sign'), pl.mode === 'tram' ? (pl.tram?.bus ? tekst('ov.bus') : tekst('ov.tram')) : streetAt(px, pz));
    checkWijk(px, pz);
    const h = G.hour;
    set($('clock'), `${String(h | 0).padStart(2, '0')}:${String(((((h % 1) * 60) / 5) * 5) | 0).padStart(2, '0')}`);
    set(
      $('wx'),
      tekst.groep('weer')[
        W.name === 'helder' && !(G.night > 0.5) ? 'zonnig' : W.name === 'regen' && season.wit ? 'sneeuw' : W.name
      ] + (live.aan && live.weer ? ' ' + weerTekst() : '')
    );
    $('clock').classList.toggle('live', live.aan);
  }
  labels(cam);
  rit();
  const c_ = pl.car,
    bus = G.busDienst;
  tempo(
    pl.mode === 'plane'
      ? { v: G.vlucht?.v || 0, top: G.vlucht?.top || 400, nitro: null }
      : pl.mode === 'boat'
        ? { v: Math.abs(pl.v) * 3.6, top: 48, gear: G.boatZeil ? 'Z' : 'M', nitro: null }
        : pl.mode === 'car'
          ? {
              v: Math.abs(pl.v) * 3.6,
              top: bus ? 100 : 240,
              gear: bus ? '' : pl.v < -0.5 ? 'R' : (pl.gear ?? 1),
              rpm: pl.rpm ?? 0.2,
              nitro: bus ? null : clamp(pl.nitro ?? 1, 0, 1),
              nitroAan: pl.nitroOn,
            }
          : pl.mode === 'bike'
            ? { v: Math.abs(pl.v) * 3.6, top: 40 }
            : pl.mode === 'tram'
              ? { v: Math.abs(pl.v) * 3.6, top: 100 }
              : null
  );
  vlucht(pl.mode === 'plane' ? G.vlucht : null);
  const ph = politieHud(),
    pu = $('pursuit');
  show(pu, !!ph);
  if (ph) {
    pu.className = ph.cls;
    set(pu.firstElementChild, ph.txt);
    pu.querySelector('s').style.transform = `scaleX(${clamp(ph.p, 0, 1).toFixed(2)})`;
  }
  const t =
      G.ovPrompt?.() ||
      (G.inDienst?.()
        ? null
        : game.near && (pl.mode === 'walk' || Math.abs(pl.v) < 8)
          ? game.near
          : G.racePrompt?.() || nearThing()),
    p = $('prompt');
  show(p, !!t?.txt && !(t.soft && Math.abs(pl.v) > 0.6));
  const weg = t?.t === 'uit';
  if (document.body.classList.contains('rijd-uit') !== weg) document.body.classList.toggle('rijd-uit', weg);
  if (t) {
    set(p.lastElementChild, t.txt);
    set(p.firstElementChild, uitlegToets('E'));
    p.classList.toggle('wait', t.t === 'wacht');
  }
  G.ovPaneel?.();
  if (document.body.dataset.op !== pl.mode) document.body.dataset.op = pl.mode;
  // Context-afhankelijke knoppenlabels & zichtbaarheid voor tablet-besturing
  const veh =
    pl.mode === 'car' || pl.mode === 'bike' || pl.mode === 'tram' || pl.mode === 'plane' || pl.mode === 'boat';
  const K = tekst.groep('knop'), // onthouden tot de speler een andere taal kiest
    tg = $('t-gas'),
    tb = $('t-brake'),
    thb = $('t-hb'),
    tnit = $('t-nit'),
    tfr = $('t-fire'),
    tact = $('t-act');
  // de actieknop zegt wat hij nu doet (Instappen, Praten, Openen); zonder iets in de buurt gewoon Actie
  if (tact) {
    const wat =
      t?.txt && t.t !== 'wacht'
        ? String(t.txt)
            .replace(/<[^>]*>/g, '')
            .trim()
        : '';
    set(tact, wat || G.actieNaam?.() || K.actie);
    tact.classList.toggle('stil', weg);
    beeldje(tact, weg ? 'deur' : 'actie');
    /* zonder iets om te doen geen knop; een paar spellen luisteren er altijd naar */ show(
      tact,
      !!wat || !!G.actieAltijd?.()
    );
  }
  /* de tram rijd je met de hendel (hendel.js) */ const hendel = document.body.classList.contains('tramhendel');
  if (tg) show(tg, veh && !hendel);
  if (tb) show(tb, veh && !hendel);
  if (thb) show(thb, !hendel);
  const auto = pl.mode === 'car',
    vlieg = pl.mode === 'plane';
  beeldje(thb, auto ? 'drift' : pl.mode === 'boat' ? 'gas' : vlieg ? 'rook' : pl.mode === 'tram' ? 'stop' : 'spring');
  beeldje(tnit, auto || vlieg ? 'nitro' : 'snel');
  if (thb)
    set(
      thb,
      pl.mode === 'car'
        ? K.drift
        : pl.mode === 'boat'
          ? K.zeil
          : pl.swim
            ? K.klim
            : pl.mode === 'plane'
              ? K.rook
              : pl.mode === 'tram'
                ? K.noodrem
                : K.spring
    );
  if (tnit)
    set(
      tnit,
      G.gameMode === 'vleugelpak'
        ? K.stuw
        : pl.mode === 'car' || pl.mode === 'plane'
          ? K.nitro
          : pl.swim || pl.mode === 'bike'
            ? K.sneller
            : K.ren
    );
  if (tfr) {
    const gm = G.gameMode;
    const metKnop = gm === 'kart' || gm === 'brandweer' || gm === 'politie',
      showF = metKnop || (!!(gm === 'gta' || gm === 'zombie') && !veh); /* schieten kan niet vanuit een voertuig */
    show(tfr, showF);
    beeldje(tfr, gm === 'kart' ? 'item' : gm === 'brandweer' ? 'water' : gm === 'politie' ? 'stop' : 'richt');
    if (showF)
      set(
        tfr,
        G.spelKnop?.() ||
          /* een spel noemt zelf wat de knop nu doet */ (gm === 'kart'
            ? K.item
            : gm === 'brandweer'
              ? K.water
              : gm === 'politie'
                ? K.halt
                : K.vuur)
      );
  }
  /* een eigen voertuig noemt zelf zijn knoppen; wat het niet noemt is er niet */
  const eigen = pl.mode === 'car' && regels.besturing?.aanraak,
    ta = $('t-aim');
  if (eigen) {
    for (const [knop, naam] of [
      [tfr, eigen.vuur],
      [ta, eigen.richt],
      [thb, eigen.rem],
      [$('t-horn'), eigen.extra],
    ]) {
      show(knop, !!naam);
      if (naam) set(knop, naam);
    }
    show(tnit, false);
  } else if (eigenWas) {
    // de richtknop zet het volgende spel zelf (syncHudStatic)
    show($('t-horn'), true);
    show(tnit, true);
  }
  eigenWas = !!eigen;
  /* vastgereden of in het water: met een tik terug op de rijbaan (toets K) */
  const tw = $('t-weg');
  if (tw) {
    if (pl.muur > 0.8) vastT = G.time;
    /* alleen als er iets terug te zetten valt: in het water, klem of naast de weg */ show(
      tw,
      pl.mode === 'car' && !document.getElementById('race-uit') && !!(pl.teWater || pl.off || G.time - vastT < 8)
    );
    tw.classList.toggle('roept', !!pl.teWater);
  }
  const th = $('t-horn'),
    sirene = auto && (G.spelSirene?.() || pl.car?.bel === 9 || pl.car?.kit === 'balk'),
    mee = document.body.classList.contains('reist');
  beeldje(
    th,
    sirene
      ? 'sirene'
      : auto
        ? 'claxon'
        : mee
          ? 'stop'
          : pl.mode === 'bike' || pl.mode === 'tram'
            ? 'bel'
            : pl.mode === 'walk'
              ? 'groet'
              : 'claxon'
  );
  if (th && !eigen)
    set(
      th,
      pl.mode === 'car'
        ? sirene
          ? K.sirene
          : K.claxon
        : mee
          ? K.stop
          : pl.mode === 'bike' || pl.mode === 'tram'
            ? K.bel
            : pl.mode === 'walk'
              ? K.groet
              : K.claxon
    );
}
/** het pictogram op een aanraakknop (css/raak.css) */
const beeldje = (e, naam) => {
  if (e && e.dataset.i !== naam) e.dataset.i = naam;
};
let UT = 0,
  vastT = -99,
  eigenWas = false;
/** uitslag van een dienst met tram of bus; de beste score per lijn blijft bewaard */
G.uitslag = (id, titel, u, opnieuw) => {
  const e = $('uitslag');
  if (!e) return;
  let B = {};
  try {
    B = JSON.parse(localStorage.getItem(eigenSleutel('ng-diensten', 'diensten')) || '{}');
  } catch {}
  const oud = B[id] || 0;
  if (u.score > oud) {
    B[id] = u.score;
    try {
      localStorage.setItem(eigenSleutel('ng-diensten', 'diensten'), JSON.stringify(B));
    } catch {}
  }
  const van = ([n, tot]) => tekst('dienst.van', { n, tot }),
    regels = [
      [tekst('dienst.optijd'), van(u.optijd)],
      [tekst('dienst.haltes'), van(u.haltes)],
      [tekst('dienst.zacht'), u.zacht + '%'],
      [tekst('dienst.snel'), u.snel + '%'],
    ];
  e.innerHTML = `<h3></h3><p>${u.score > oud ? (oud ? tekst('dienst.nieuw', { oud }) : tekst('dienst.eerste')) : tekst('dienst.record', { oud })}</p><strong>${u.score}</strong><dl>${regels.map(([n, w]) => `<dt>${n}</dt><dd>${w}</dd>`).join('')}</dl><div></div>`;
  e.querySelector('h3').textContent = titel;
  const k = (t, f) => {
    const b = el('button');
    b.type = 'button';
    b.textContent = t;
    b.onclick = () => {
      e.hidden = true;
      f?.();
    };
    e.lastElementChild.append(b);
  };
  G.losMuis?.();
  if (opnieuw) k(tekst('dienst.weer'), opnieuw);
  k(tekst('dienst.door'));
  roep('uitslagOv', u, e);
  e.hidden = false;
  clearTimeout(UT);
  UT = setTimeout(() => {
    e.hidden = true;
  }, 30000);
  (u.score > oud ? sfx.win : sfx.ok)?.();
};
function rit() {
  const h = tramHud() || G.busHud?.(),
    b = document.body.classList;
  b.toggle('rijdt', !!h);
  b.toggle('cabine', !!G.cabZicht?.());
  b.toggle('binnen', !!(G.busBinnen || G.tramBinnen) && pl.mode !== 'plane' && pl.mode !== 'drone');
  /* na een busrit blijft de vlag staan als je meteen gaat vliegen */ ovBalk(h);
}
