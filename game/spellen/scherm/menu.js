// Het menu tijdens het spelen: tabbladen, instellingen en waar ze bewaard worden.
import { uitlegToets } from '../../engine/kern/toetsen.js';
import { toetsenMenu } from '../toetsenmenu.js';
import { STAD } from '../../engine/kern/stad.js';
import { ui } from '../../engine/kern/melding.js';
import { roep } from '../../engine/kern/haken.js';
import { KLUS, EGGS } from '../klus.js';
import { G } from '../../engine/kern/core.js';
import { toggleDrone } from '../../engine/speler/player.js';
import { S, fmt, reset } from '../../engine/kern/voortgang.js';
import { PLACES, game, goTo, stopJob } from '../game.js';
import { input } from '../../engine/kern/input.js';
import { sfx, setVol } from '../../engine/geluid/audio.js';
import { setWeather } from '../../engine/beeld/sky.js';
import { live, liveTekst } from '../../engine/kern/live.js';
import { streetRaces, activeRace, startStreetRace, stopStreetRace } from '../race/race.js';
import { sloopStats } from '../../engine/effect/sloop.js';
import { activeTaxi, startTaxi, startVuurwerk, volgendeLook } from '../stadextra.js';
import { triggerMissie, stopMissie, activeMissie } from '../missies.js';
import { sluit as sluitKaart, initKaart } from '../kaart/kaart.js';
import { keuzeLijst } from '../../engine/scherm/hud.js';
import { spelTegel } from '../../engine/scherm/start.js';
import { $, el } from './basis.js';
import { wijkAt } from '../ui.js';
import { KL, GR, scherp, onder, overlay } from './kaartje.js';
import { help } from './uitleg.js';
import { initRijgedrag } from './rijgedrag.js';
import { initSamen } from './samen.js';
import { initPakketten } from './pakketten.js';
import { initBewaar } from '../bewaar/scherm.js';

export let open = false;
// ---- menu
let halten = []; /* de haltes uit de kaart van de stad, voor de grote kaart */
function lists() {
  const mm = $('menu-modes');
  if (mm && G.GAME_MODES) {
    mm.replaceChildren(
      ...G.GAME_MODES.map(m =>
        spelTegel(m, m.id === G.gameMode, () => {
          menu(false);
          (G.kiesSpel || G.switchMode)?.(m.id); /* eerst het startscherm van dat spel */
        })
      )
    );
    const K = G.keuzes?.() || [];
    $('kz-kop').hidden = !K.length;
    keuzeLijst($('menu-keuze'), K, () => menu(false));
  }
  const j = game.job,
    D = el('div', { className: 'do' });
  const add = (t, n, d, b, f) => {
    const s = el('section', {}, el('h3', { textContent: t }), el('b', { textContent: n }), el('p', { textContent: d }));
    if (b) s.append(el('button', { textContent: b, onclick: f }));
    D.append(s);
  };
  if (PLACES.length)
    add(
      'Plekken ontdekken',
      `${S.found.length} van ${PLACES.length}`,
      'Loop of rijd langs bekende plekken. Vraagtekens op de kaart wijzen de weg.'
    );
  for (const r of streetRaces) {
    const rec = S.sr?.[r.id],
      gh = S.ghosts?.includes(r.id),
      tgt = r.len / 25; /* gemiddeld 90 km/u */
    const ar = activeRace();
    add(
      `Straatrace: ${r.naam}`,
      rec ? fmt(rec) : 'Nog geen tijd',
      `${r.rondes > 1 ? r.rondes + ' rondes, ' : ''}${(r.len / 1000).toFixed(1).replace('.', ',')} km tegen drie tegenstanders. Streeftijd ${fmt(tgt)}${gh ? ', je schim rijdt mee' : ''}`,
      ar?.r.id === r.id ? 'Race stoppen' : 'Start race',
      () => {
        menu(false);
        ar?.r.id === r.id ? stopStreetRace('Race gestopt') : startStreetRace(r.id);
      }
    );
  }
  {
    const raceLines = streetRaces.map(r => (S.sr?.[r.id] ? `${r.naam}: ${fmt(S.sr[r.id])}. ` : '')).join('');
    add(
      'Records',
      `${S.bestDrift || 0} punten`,
      `Beste drift${S.bestDriftStreet ? ` (${S.bestDriftStreet})` : ''}. Langste sprong: ${(S.bestJump || 0).toFixed(1).replace('.', ',')} m. ${raceLines}`
    );
  }
  add(
    'Schade en politie',
    `${sloopStats.totaal} omver`,
    `Rijd lantaarnpalen, borden en brandkranen omver. Je zwaarste achtervolging had ${S.maxHeat || 0} van de 5 sterren.`
  );
  add(
    'Taxi',
    `${S.taxi || 0} ritten`,
    'Haal zwaaiende klanten op (G in de auto) en breng ze op tijd naar hun bestemming voor flinke fooi.',
    activeTaxi() ? 'Taxi stoppen' : 'Taxi starten',
    () => {
      menu(false);
      startTaxi();
    }
  );
  add(
    'Telefoonmissies',
    `${S.missies || 0} gehaald`,
    'Neem de telefoon op (N): een hond zoeken, eenden overzetten, een taart wegbrengen, kabouters terugvinden en nog veel meer. Soms is het een vlucht voor de politie.',
    activeMissie() ? 'Missie stoppen' : 'Laat telefoon rinkelen',
    () => {
      menu(false);
      activeMissie() ? stopMissie('Missie gestopt') : triggerMissie();
    }
  );
  add(
    'Vuurwerkshow',
    STAD.vuurwerk ? wijkAt(...STAD.vuurwerk) : 'Hier',
    STAD.vuurwerk
      ? 'Lanceer tien kleurrijke 3D-vuurwerkpijlen vanaf de lanceerzuil in de stad.'
      : 'Lanceer tien kleurrijke 3D-vuurwerkpijlen boven je hoofd.',
    'Vuurwerk starten',
    () => {
      menu(false);
      startVuurwerk();
    }
  );
  add(
    'Sfeer',
    'L',
    'Wissel direct tussen Gouden Avondzon, Neon Nacht-Race, Noordse Winter, Mist en de stad zoals hij nu is.',
    'Volgende look',
    () => {
      menu(false);
      volgendeLook();
    }
  );
  add(
    'Pakketbezorger',
    `${S.jobs} ${S.jobs === 1 ? 'ronde' : 'rondes'}`,
    `Haal bij ${game.depots.map(d => d.n).join(' of ')} drie pakketten op en breng ze op tijd naar echte adressen. Botsen kost geld.`,
    j?.k === 'pak' ? 'Ronde stoppen' : 'Route naar het ophaalpunt',
    () => {
      j?.k === 'pak' ? stopJob('Ronde gestopt') : goTo(game.depot.x, game.depot.z, 1);
      menu(false);
    }
  );
  for (const r of game.races)
    add(
      r.naam,
      S[r.id] ? fmt(S[r.id]) : 'Nog geen tijd',
      `Een fietsrit van ${(r.len / 1000).toFixed(1).replace('.', ',')} km op tijd, ${r.langs}.`,
      j?.k === 'fiets' ? 'Rit stoppen' : 'Route naar de start',
      () => {
        j?.k === 'fiets' ? stopJob('Rit gestopt') : goTo(r.x, r.z, 1);
        menu(false);
      }
    );
  for (const k of KLUS)
    add(k.n, k.stand(), k.wat, j?.id === k.id ? 'Opdracht stoppen' : 'Route naar de start', () => {
      j?.id === k.id ? stopJob('Opdracht gestopt') : j ? ui.toast('Rond eerst je opdracht af') : goTo(k.x, k.z, 1);
      menu(false);
    });
  if (game.art.length)
    add(
      'Kunstroute',
      `${S.art.length} van ${game.art.length}`,
      'Alle kunstwerken uit de gemeentelijke kaart staan paars op de kaart. Zoek ze op.'
    );
  if (EGGS.length)
    add(
      'Geheimen',
      `${S.eggs.length} van ${EGGS.length}`,
      'De stad zit vol grappen en geheimen. Wat je nog mist, staat hieronder als hint.',
      'Geincode invoeren',
      () => {
        menu(false);
        setTimeout(() => G.openCode(), 60);
      }
    );
  add(
    'Afgelegd',
    `${(S.km + S.fiets).toFixed(1).replace('.', ',')} km`,
    `Waarvan ${S.fiets.toFixed(1).replace('.', ',')} km op de fiets.`
  );
  add('Fotodrone', 'P', 'Vlieg vrij rond en bekijk de stad van boven, zonder iets in beeld.', 'Drone starten', () => {
    menu(false);
    toggleDrone();
  });
  $('t-doen').replaceChildren(
    el('h2', { textContent: 'Te doen' }),
    D,
    el('h2', { textContent: 'Geheimen' }),
    el(
      'ul',
      { className: 'eggs' },
      ...EGGS.map(e =>
        el(
          'li',
          { className: S.eggs.includes(e[0]) ? 'ok' : '' },
          el('b', { textContent: S.eggs.includes(e[0]) ? e[1] : '???' }),
          el('span', { textContent: e[2] })
        )
      )
    )
  );
}
/* een site met een keuzescherm voor steden (tools/site.mjs zet dan <meta name="stadkeuze">): vanuit het menu daarheen terug */
{
  const naar = document.querySelector('meta[name=stadkeuze]')?.content,
    p = $('m-stad');
  if (naar && p) {
    p.hidden = false;
    p.firstElementChild.href = naar;
  }
}
/** de lijst met spellen is veranderd terwijl het menu openstaat (kinderslot) */
G.verversMenu = () => open && lists();
export function menu(v = !open, tab) {
  if (document.body.classList.contains('start')) return;
  if (v) sluitKaart();
  open = v;
  $('menu').hidden = !v;
  document.body.classList.toggle('paused', v);
  input.enabled = !v;
  if (v) {
    input.keep = true;
    document.exitPointerLock?.();
    lists();
    if (tab || !document.querySelector('.tab.on')) pick(tab || 'modus');
    nuUit();
  }
}
const pick = t => {
  for (const b of document.querySelectorAll('nav [data-t]')) {
    b.classList.toggle('on', b.dataset.t === t);
    $('t-' + b.dataset.t)?.classList.toggle(
      'on',
      b.dataset.t === t
    ); /* de kaart heeft geen tabblad: die is een eigen scherm */
  }
};
const hourOut = () => {
  const h = +$('s-hour').value % 24;
  $('o-hour').textContent = `${String(h | 0).padStart(2, '0')}:${String(((h % 1) * 60) | 0).padStart(2, '0')}`;
};
/** instellingen bijwerken: in de stand Nu bepaalt de echte stad de tijd en het weer */
const nuUit = () => {
  $('s-hour').value = G.hour;
  $('s-sz').value = live.aan ? 'nu' : G.set.sz;
  $('s-wx').value = live.aan ? '' : G.set.wx;
  hourOut();
  const e = $('s-live');
  e.hidden = !live.aan;
  if (live.aan) e.textContent = liveTekst();
};
export const loadSet = () => {
  const desk = typeof window !== 'undefined' && window.NG_DESKTOP;
  G.desktop = !!desk;
  const defQ = G.mobile
    ? 'laag'
    : desk
      ? navigator.gpu && (navigator.hardwareConcurrency || 4) >= 8
        ? 'ultra'
        : 'hoog'
      : !navigator.gpu && (navigator.hardwareConcurrency || 4) <= 4
        ? 'laag'
        : 'middel';
  G.set = {
    vol: 0.7,
    muz: 0.6,
    sens: 1,
    inv: false,
    clock: true,
    wx: '',
    sz: 'nu',
    dyn: true,
    perf: false,
    crowd: 1,
    politie: true,
    rust: !!matchMedia?.('(prefers-reduced-motion:reduce)').matches,
    q: defQ,
  };
  try {
    Object.assign(
      G.set,
      JSON.parse(
        localStorage.getItem('opencity-set') ||
          localStorage.getItem('nieuwegein-set') ||
          localStorage.getItem('nieuwegein-1km-set') ||
          '{}'
      )
    );
  } catch {}
  if (!G.set.v) {
    G.set.v = 2;
    G.set.sz = 'nu';
  }
  if (G.set.v < 3) {
    G.set.v = 3;
    G.set.view = 'top';
  } // bovenaf is de gewone kijk
  if (!['laag', 'middel', 'hoog', 'ultra'].includes(G.set.q)) G.set.q = defQ;
};
export const saveSet = () => {
  try {
    localStorage.setItem('opencity-set', JSON.stringify(G.set));
  } catch {}
};
/** een zachte tik bij elke knop in een menu */
const tikGeluid = () =>
  document.addEventListener(
    'click',
    e => {
      if (e.target.closest?.('button, summary, [role=radio], .chk input') && !e.target.closest('#touch, #play, #modes'))
        sfx.menu?.();
    },
    true
  );
/** knoppen die alleen in de desktopversie bestaan */
function initDesktop() {
  // Desktop-app integratie (versie, auto-updates, afsluiten)
  if (window.NG_DESKTOP) {
    const D = window.NG_DESKTOP,
      box = $('desk-box'),
      ver = $('desk-ver'),
      chk = $('desk-check'),
      quit = $('desk-quit'),
      ban = $('desk-upd'),
      bTxt = ban.querySelector('span'),
      bBtn = $('desk-upd-btn');
    box.hidden = false;
    ver.textContent = `Desktop-app v${D.version || '1.0.0'} · ${D.platform || ''}`;
    chk.onclick = () => {
      chk.disabled = true;
      chk.textContent = 'Controleren...';
      D.checkUpdates?.().finally(() => {
        setTimeout(() => {
          chk.disabled = false;
          chk.textContent = 'Op updates controleren';
        }, 1200);
      });
    };
    quit.onclick = () => D.quit?.();
    D.onUpdate?.(ev => {
      if (ev.status === 'available') {
        ban.hidden = false;
        bTxt.textContent = `Nieuwe versie ${ev.version} beschikbaar, wordt gedownload...`;
        bBtn.hidden = true;
      } else if (ev.status === 'progress') {
        ban.hidden = false;
        bTxt.textContent = `Update downloaden: ${Math.round(ev.percent || 0)}%`;
        bBtn.hidden = true;
      } else if (ev.status === 'downloaded') {
        ban.hidden = false;
        bTxt.textContent = `Versie ${ev.version} klaar om te installeren`;
        bBtn.hidden = false;
        bBtn.textContent = 'Herstart & installeer';
        bBtn.onclick = () => D.installUpdate?.();
      } else if (ev.status === 'up-to-date' && ev.manual) {
        ui.toast(`Je speelt de nieuwste versie (v${D.version})`);
      } else if (ev.status === 'error' && ev.manual) {
        ui.toast('Kan nu niet op updates controleren');
      }
    });
  }
}
/** volledig scherm, en knoppen op het scherm voor een tablet */
function initVolledigScherm() {
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  const syncFs = () => {
    const on = !!fsEl(),
      fi = $('intro-fs'),
      sf = $('s-full');
    if (fi) fi.textContent = on ? 'Volledig scherm sluiten' : 'Volledig scherm';
    if (sf) sf.textContent = on ? 'Volledig scherm sluiten' : 'Volledig scherm';
  };
  const toggleFullscreen = () => {
    try {
      if (fsEl()) {
        (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
      } else {
        const el_ = document.documentElement;
        const req = el_.requestFullscreen || el_.webkitRequestFullscreen;
        if (req) {
          const p = req.call(el_);
          p?.catch?.(() => ui.toast('Tik in Safari op Deel → Zet op beginscherm voor volledig scherm', 'fs'));
        } else {
          ui.toast('Tik in Safari op Deel → Zet op beginscherm voor volledig scherm', 'fs');
        }
      }
    } catch {
      ui.toast('Volledig scherm niet ondersteund in deze browser', 'fs');
    }
  };
  G.volledigScherm = toggleFullscreen;
  /* in volledig scherm houdt de browser Esc voor zichzelf en gooit hij je eruit. Met de toets vastgezet opent Esc gewoon
     het menu en blijft het scherm vol (Chrome, Edge en de app; elders verandert er niets). */
  const escVast = () => {
    try {
      if (fsEl()) navigator.keyboard?.lock?.(['Escape'])?.catch?.(() => {});
      else navigator.keyboard?.unlock?.();
    } catch {}
  };
  document.addEventListener('fullscreenchange', escVast);
  document.addEventListener('fullscreenchange', syncFs);
  document.addEventListener('webkitfullscreenchange', syncFs);
  for (const id of ['intro-fs', 's-full']) {
    const b = $(id);
    if (b)
      b.onclick = e => {
        e.stopPropagation();
        toggleFullscreen();
      };
  }
  const sTouch = $('s-touch');
  if (sTouch) {
    sTouch.checked = G.set.touch ?? G.mobile;
    if (G.set.touch === true) document.body.classList.add('touch');
    else if (G.set.touch === false) document.body.classList.remove('touch');
    sTouch.onchange = () => {
      G.set.touch = sTouch.checked;
      saveSet();
      document.body.classList.toggle('touch', sTouch.checked);
    };
  }
  syncFs();
}
export function initUI(onQ, W0) {
  tikGeluid();
  import('../groei/groei.js').then(m => m.start()).catch(e => console.error('logboek', e));
  /* los geladen: gaat daar iets mis, dan speelt de rest gewoon door */ halten = W0?.haltes || [];
  for (const b of document.querySelectorAll('nav [data-t]'))
    b.onclick = () => {
      if (b.dataset.t !== 'kaart') return pick(b.dataset.t);
      menu(false);
      G.kaart.open(); /* de kaart is een eigen scherm */
    };
  G.menuDicht = () => {
    if (open) menu(false);
  };
  initKaart({ onder, overlay, scherp, straten: () => KL, halten: () => halten, grens: () => GR });
  $('back').onclick = () => menu(false);
  $('nav-mp').onclick = () => {
    menu(false);
    G.losMuis?.();
    G.toggleMp?.(true);
  };
  const s = G.set,
    bind = (id, k, f) => {
      const e = $(id),
        c = e.type === 'checkbox';
      c ? (e.checked = s[k]) : (e.value = s[k]);
      e.oninput = () => {
        s[k] = c ? e.checked : e.type === 'range' ? +e.value : e.value;
        saveSet();
        f?.(s[k]);
      };
    };
  bind('s-clock', 'clock');
  if (s.toetsen === undefined) s.toetsen = true;
  bind('s-toetsen', 'toetsen', () => help(0));
  {
    const B = [...document.querySelectorAll('#s-wie [data-w]')];
    G.wieUit = v => B.forEach(b => b.setAttribute('aria-pressed', (b.dataset.w === 'vrouw') === v));
    for (const b of B) b.onclick = () => G.speelAls?.(b.dataset.w);
    $('s-kleed').onclick = () => G.speelAls?.(document.querySelector('#s-wie [aria-pressed=true]').dataset.w, true);
  }
  bind('s-wx', 'wx', v => {
    G.eigenTijd();
    if (v) setWeather(v, true);
  });
  bind('s-sz', 'sz', v => {
    G.kiesTijd(v);
    nuUit();
  });
  bind('s-q', 'q', onQ);
  bind('s-dyn', 'dyn');
  bind('s-perf', 'perf', v => {
    const pe = $('perf');
    if (pe) pe.hidden = !v;
  });
  bind('s-crowd', 'crowd', v => (G.crowd = v));
  bind('s-vol', 'vol', setVol);
  bind('s-muz', 'muz');
  bind('s-sens', 'sens');
  bind('s-inv', 'inv');
  bind('s-rust', 'rust');
  {
    const t = v => document.documentElement.style.setProperty('--tekst', v || 1);
    if (!s.tekst) s.tekst = 1;
    bind('s-tekst', 'tekst', v => t(+v));
    t(+s.tekst);
  }
  toetsenMenu($('eigen-toetsen'), saveSet, () => help(0));
  const pe = $('perf');
  if (pe) pe.hidden = !s.perf;
  G.onPad = (on, name) =>
    ui.toast(on ? `Controller verbonden: ${name.slice(0, 34)}` : 'Controller losgekoppeld', 'pad');
  initRijgedrag();
  initSamen();
  initDesktop();
  initVolledigScherm();
  initPakketten();
  $('s-hour').oninput = e => {
    G.eigenTijd();
    G.hour = +e.target.value % 24;
    hourOut();
    nuUit();
  };
  initBewaar($('s-reset'));
  let rs = 0;
  $('s-reset').onclick = e => {
    if (!rs) {
      rs = 1;
      e.target.textContent = 'Zeker weten? Klik nog eens';
      setTimeout(() => {
        rs = 0;
        e.target.textContent = 'Voortgang wissen';
      }, 4000);
      return;
    }
    reset();
    roep('voortgangWissen');
    ui.money(0);
    lists();
    e.target.textContent = 'Gewist';
  };
  $('keys').replaceChildren(
    ...[
      ['W A S D', 'Lopen, rijden en fietsen. Pijltjes werken ook'],
      ['Muis', 'Rondkijken. Klik in beeld om de muis vast te zetten'],
      ['Alt', 'De muisaanwijzer terug zonder het spel te stoppen. Nog een keer, of klik in beeld: weer rondkijken'],
      ['F11', 'Volledig scherm aan of uit (ook Alt + Enter). Esc opent daarna gewoon het menu'],
      ['Shift', 'Rennen, harder trappen, of Nitro in de auto'],
      ['Spatie', 'Springen; in de auto handrem en driften'],
      ['E', 'In- en uitstappen, iets kopen of lezen, een opdracht, fontein, vuurwerk of straatrace starten'],
      ['G', 'Taxi rijden of ermee stoppen (in de auto)'],
      ['N', 'Telefoonmissie ontvangen (kies 1 of 2)'],
      ['B', 'Te voet: verrekijker (4x–12x). In de auto: lakkleur wisselen'],
      ['K', 'Auto rechtzetten op de dichtstbijzijnde weg'],
      ['Y', 'Wisselen tussen man en vrouw. Meer kleding kies je bij Instellingen'],
      ['L', 'Volgende sfeer (avondzon, neon-nacht, winter, mist)'],
      ['V', 'Wisselen tussen van buiten en uit eigen ogen'],
      ['1 2 3', 'Beeldstijl: op straat, bovenaf of miniatuur. Tab gaat naar de volgende'],
      ['Z X', 'Bovenaf en miniatuur: het beeld draaien. Met het muiswiel zoom je'],
      ['I', 'Keuzes bij het spel: andere lijn, auto, baan of vliegtuig'],
      ['M', 'Kaart (met meer op één scherm: B)'],
      ['U', 'Samen spelen: kamers, vrienden uitnodigen en je naam'],
      ['H', 'Claxon, sirene (politieauto), fietsbel of trambel. Te voet: iemand groeten'],
      ['Q', 'Volgende radiozender in de auto'],
      ['C', 'Geincode invoeren'],
      ['T', 'Twee uur later'],
      ['R', 'Ander weer'],
      ['J', 'Volgend seizoen'],
      ['P', 'Fotodrone: vrij vliegen, C is omlaag'],
      ['O', 'Schermbeeld zonder tekst'],
      ['F2', 'Logboek: niveau, prestaties en wat je vandaag kunt doen'],
      ['F3', 'Prestatie-info (FPS, GPU, tegelworkers) tonen/verbergen'],
      ['F4', 'Live Voertuig-Tuner (AWD/RWD/FWD, drift, grip, vering)'],
      ['Esc', 'Menu en pauze'],
      [
        'Controller',
        'Xbox / PlayStation: Sticks bewegen/kijken, RT/LT gas/rem, A handrem, B/L3 nitro, Y instappen, X camera, RB claxon, LB radio, D-Pad missie/look/lak/herstel',
      ],
    ].flatMap(([k, d]) => [
      el(
        'dt',
        {},
        ...k
          .split(' ')
          .filter(Boolean)
          .map(q => el('kbd', { textContent: uitlegToets(q) }))
      ),
      el('dd', { textContent: d }),
    ])
  );
  ui.money(S.euro);
}
