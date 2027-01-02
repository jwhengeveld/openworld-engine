// Het menu tijdens het spelen: tabbladen, instellingen en waar ze bewaard worden.
import { uitlegToets } from '../../engine/kern/toetsen.js';
import { openFoto } from '../../engine/scherm/fotostand.js';
import { toetsenMenu } from '../toetsenmenu.js';
import { STAD } from '../../engine/kern/stad.js';
import { ui } from '../../engine/kern/melding.js';
import { roep } from '../../engine/kern/haken.js';
import { KLUS, EGGS } from '../klus.js';
import { G } from '../../engine/kern/core.js';
import { toggleDrone } from '../../engine/speler/player.js';
import { getal } from '../../engine/kern/taal/taal.js';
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
import { pauze } from './pauze.js';
import { initRijgedrag } from './rijgedrag.js';
import { initSamen } from './samen.js';
import { initPakketten } from './pakketten.js';
import { initBewaar } from '../bewaar/scherm.js';
import { knoppenLijst, toonController } from './controller.js';
import { t as tekst } from '../taal/index.js';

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
    add(tekst('doen.plekken'), tekst('doen.van', { a: S.found.length, b: PLACES.length }), tekst('doen.plekkenWat'));
  for (const r of streetRaces) {
    const rec = S.sr?.[r.id],
      gh = S.ghosts?.includes(r.id),
      tgt = r.len / 25; /* gemiddeld 90 km/u */
    const ar = activeRace();
    add(
      tekst('doen.race', { naam: r.naam }),
      rec ? fmt(rec) : tekst('doen.geenTijd'),
      (r.rondes > 1 ? tekst('doen.rondes', { n: r.rondes }) + ' ' : '') +
        tekst(gh ? 'doen.raceSchim' : 'doen.raceWat', { km: getal(r.len / 1000, 1), tijd: fmt(tgt) }),
      ar?.r.id === r.id ? tekst('doen.raceStop') : tekst('doen.raceStart'),
      () => {
        menu(false);
        ar?.r.id === r.id ? stopStreetRace(tekst('doen.raceGestopt')) : startStreetRace(r.id);
      }
    );
  }
  {
    const raceLines = streetRaces.map(r => (S.sr?.[r.id] ? `${r.naam}: ${fmt(S.sr[r.id])}. ` : '')).join('');
    add(
      tekst('doen.records'),
      tekst('doen.punten', { n: S.bestDrift || 0 }),
      tekst('doen.recordsWat', {
        waar: S.bestDriftStreet ? ` (${S.bestDriftStreet})` : '',
        m: getal(S.bestJump || 0, 1),
        races: raceLines,
      })
    );
  }
  add(
    tekst('doen.schade'),
    tekst('doen.omver', { n: sloopStats.totaal }),
    tekst('doen.schadeWat', { n: S.maxHeat || 0 })
  );
  add(
    tekst('doen.taxi'),
    tekst('doen.ritten', { n: S.taxi || 0 }),
    tekst('doen.taxiWat'),
    activeTaxi() ? tekst('doen.taxiStop') : tekst('doen.taxiStart'),
    () => {
      menu(false);
      startTaxi();
    }
  );
  add(
    tekst('doen.telefoon'),
    tekst('doen.gehaald', { n: S.missies || 0 }),
    tekst('doen.telefoonWat'),
    activeMissie() ? tekst('doen.missieStop') : tekst('doen.missieBel'),
    () => {
      menu(false);
      activeMissie() ? stopMissie(tekst('doen.missieGestopt')) : triggerMissie();
    }
  );
  add(
    tekst('doen.vuurwerk'),
    STAD.vuurwerk ? wijkAt(...STAD.vuurwerk) : tekst('doen.hier'),
    STAD.vuurwerk ? tekst('doen.vuurwerkZuil') : tekst('doen.vuurwerkHoofd'),
    tekst('doen.vuurwerkStart'),
    () => {
      menu(false);
      startVuurwerk();
    }
  );
  add(tekst('doen.sfeer'), 'L', tekst('doen.sfeerWat'), tekst('doen.sfeerVolgende'), () => {
    menu(false);
    volgendeLook();
  });
  add(
    tekst('doen.pakket'),
    tekst('doen.ronde', { n: S.jobs }),
    tekst('doen.pakketWat', { waar: game.depots.map(d => d.n).join(` ${tekst('doen.of')} `) }),
    j?.k === 'pak' ? tekst('doen.rondeStop') : tekst('doen.routeOphaal'),
    () => {
      j?.k === 'pak' ? stopJob(tekst('doen.rondeGestopt')) : goTo(game.depot.x, game.depot.z, 1);
      menu(false);
    }
  );
  for (const r of game.races)
    add(
      r.naam,
      S[r.id] ? fmt(S[r.id]) : tekst('doen.geenTijd'),
      tekst('doen.fietsrit', { km: getal(r.len / 1000, 1), langs: r.langs }),
      j?.k === 'fiets' ? tekst('doen.ritStop') : tekst('doen.routeStart'),
      () => {
        j?.k === 'fiets' ? stopJob(tekst('doen.ritGestopt')) : goTo(r.x, r.z, 1);
        menu(false);
      }
    );
  for (const k of KLUS)
    add(k.n, k.stand(), k.wat, j?.id === k.id ? tekst('doen.opdrachtStop') : tekst('doen.routeStart'), () => {
      j?.id === k.id ? stopJob(tekst('doen.opdrachtGestopt')) : j ? ui.toast(tekst('doen.eerstAf')) : goTo(k.x, k.z, 1);
      menu(false);
    });
  if (game.art.length)
    add(tekst('doen.kunst'), tekst('doen.van', { a: S.art.length, b: game.art.length }), tekst('doen.kunstWat'));
  if (EGGS.length)
    add(
      tekst('doen.geheimen'),
      tekst('doen.van', { a: S.eggs.length, b: EGGS.length }),
      tekst('doen.geheimenWat'),
      tekst('doen.geincode'),
      () => {
        menu(false);
        setTimeout(() => G.openCode(), 60);
      }
    );
  add(tekst('doen.afgelegd'), `${getal(S.km + S.fiets, 1)} km`, tekst('doen.fiets', { km: getal(S.fiets, 1) }));
  add(tekst('doen.drone'), 'P', tekst('doen.droneWat'), tekst('doen.droneStart'), () => {
    menu(false);
    toggleDrone();
  });
  $('t-doen').replaceChildren(
    el('h2', { textContent: tekst('doen.kop') }),
    D,
    el('h2', { textContent: tekst('doen.geheimen') }),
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
    const a = p.querySelector('a');
    a.hidden = false;
    a.href = naar;
  }
}
/** de lijst met spellen is veranderd terwijl het menu openstaat (kinderslot) */
G.verversMenu = () => open && lists();
export function menu(v = !open, tab) {
  if (document.body.classList.contains('start')) return;
  if (v) sluitKaart();
  open = v;
  const klein = v && !tab; /* zonder onderdeel: het smalle paneel, met het spel ernaast in beeld */
  $('menu').hidden = !v || klein;
  pauze(klein, menu);
  document.body.classList.toggle('paused', v);
  input.enabled = !v;
  if (v) {
    input.keep = true;
    document.exitPointerLock?.();
    if (!klein) {
      lists();
      pick(tab);
    }
    nuUit();
  }
}
let padLijst = null;
const pick = t => {
  if (t === 'toets') padLijst?.();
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
  G.desktop = !!desk && !globalThis.NG_SWITCH;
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
    q: 'auto',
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
    G.set.view = '3d';
  }
  if (G.set.v < 4) {
    G.set.v = 4; /* vroeger werd ook een stand bewaard die niemand gekozen had: is het die, dan voortaan vanzelf */
    const snel = navigator.gpu && (navigator.hardwareConcurrency || 4),
      oud = G.mobile
        ? 'laag'
        : desk
          ? snel >= 8
            ? 'ultra'
            : 'hoog'
          : !snel && (navigator.hardwareConcurrency || 4) <= 4
            ? 'laag'
            : 'middel';
    if (G.set.q === oud) G.set.q = 'auto';
  }
  if (G.set.v < 5) {
    G.set.v = 5; /* op telefoon en tablet staat de muziek uit tot iemand hem aanzet: dat scheelt geheugen en rekenwerk */
    if (G.mobile && !globalThis.NG_SWITCH && G.set.muz === 0.6) G.set.muz = 0;
    /* op de Switch kost de vaste toetsenlijst veel tekentijd: daar gaat hij na een paar tellen weg */ if (
      globalThis.NG_SWITCH
    )
      G.set.toetsen = false;
  }
  if (G.set.v < 6) {
    G.set.v = 6; /* rustig beeld: de toetsenlijst staat er even en gaat dan weg */
    G.set.toetsen = false;
  }
  if (G.set.v < 7) {
    G.set.v = 7; /* voortaan begin je op straat: daar zie je de stad het mooist */
    if (G.set.view === 'top') G.set.view = '3d';
  }
  if (!['auto', 'zuinig', 'laag', 'middel', 'hoog', 'ultra'].includes(G.set.q)) G.set.q = 'auto';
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
    ver.textContent = tekst('doen.app.versie', { v: D.version || '1.0.0', platform: D.platform || '' });
    chk.onclick = () => {
      chk.disabled = true;
      chk.textContent = tekst('doen.app.bezig');
      D.checkUpdates?.().finally(() => {
        setTimeout(() => {
          chk.disabled = false;
          chk.textContent = tekst('doen.app.zoek');
        }, 1200);
      });
    };
    quit.onclick = () => D.quit?.();
    if (globalThis.NG_SWITCH) {
      chk.hidden = true;
      quit.textContent = tekst('doen.app.startscherm');
    }
    D.onUpdate?.(ev => {
      if (ev.status === 'available') {
        ban.hidden = false;
        bTxt.textContent = tekst('doen.app.nieuw', { v: ev.version });
        bBtn.hidden = true;
      } else if (ev.status === 'progress') {
        ban.hidden = false;
        bTxt.textContent = tekst('doen.app.ophalen', { p: Math.round(ev.percent || 0) });
        bBtn.hidden = true;
      } else if (ev.status === 'downloaded') {
        ban.hidden = false;
        bTxt.textContent = tekst('doen.app.klaar', { v: ev.version });
        bBtn.hidden = false;
        bBtn.textContent = tekst('doen.app.herstart');
        bBtn.onclick = () => D.installUpdate?.();
      } else if (ev.status === 'up-to-date' && ev.manual) {
        ui.toast(tekst('doen.app.nieuwste', { v: D.version }));
      } else if (ev.status === 'error' && ev.manual) {
        ui.toast(tekst('doen.app.fout'));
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
    if (fi) fi.textContent = on ? tekst('doen.schermUit') : tekst('doen.schermAan');
    if (sf) sf.textContent = on ? tekst('doen.schermUit') : tekst('doen.schermAan');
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
          p?.catch?.(() => ui.toast(tekst('doen.safari'), 'fs'));
        } else {
          ui.toast(tekst('doen.safari'), 'fs');
        }
      }
    } catch {
      ui.toast(tekst('doen.schermNiet'), 'fs');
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
      const t = b.dataset.t;
      if (t !== 'kaart' && t !== 'foto') return pick(t);
      menu(false); /* de kaart en de fotostand zijn een eigen scherm */
      if (t === 'kaart') G.kaart.open();
      else openFoto();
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
  /* alleen waar elk ding telt (beeld/schraal.js); de stad wordt er opnieuw voor opgebouwd */ if (s.kleed === undefined)
    s.kleed = '0';
  $('s-kleed-rij').hidden = !G.q?.snel;
  bind('s-aankleding', 'kleed', () => location.reload());
  bind('s-dyn', 'dyn');
  const kalm = v => document.body.classList.toggle('rustig', v);
  if (s.kalm === undefined) s.kalm = true;
  bind('s-kalm', 'kalm', kalm);
  kalm(s.kalm);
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
  if (s.fov === undefined) s.fov = 74;
  if (s.deining === undefined) s.deining = true;
  bind('s-fov', 'fov');
  bind('s-deining', 'deining');
  {
    const t = v => document.documentElement.style.setProperty('--tekst', String(v || 1));
    if (!s.tekst) s.tekst = 1;
    bind('s-tekst', 'tekst', v => t(+v));
    t(+s.tekst);
  }
  toetsenMenu($('eigen-toetsen'), saveSet, () => help(0));
  const pe = $('perf');
  if (pe) pe.hidden = !s.perf;
  padLijst = knoppenLijst($('pad-lijst'));
  $('s-pad').onclick = toonController;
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
      e.target.textContent = tekst('doen.zeker');
      setTimeout(() => {
        rs = 0;
        e.target.textContent = tekst('doen.wissen');
      }, 4000);
      return;
    }
    reset();
    roep('voortgangWissen');
    ui.money(0);
    lists();
    e.target.textContent = tekst('doen.gewist');
  };
  $('keys').replaceChildren(
    ...[
      ['W A S D', tekst('doen.toets.lopen')],
      ['Muis', tekst('doen.toets.muis')],
      ['Alt', tekst('doen.toets.alt')],
      ['F11', tekst('doen.toets.f11')],
      ['Shift', tekst('doen.toets.shift')],
      ['Spatie', tekst('doen.toets.spatie')],
      ['E', tekst('doen.toets.e')],
      ['G', tekst('doen.toets.g')],
      ['N', tekst('doen.toets.n')],
      ['B', tekst('doen.toets.b')],
      ['K', tekst('doen.toets.k')],
      ['Y', tekst('doen.toets.y')],
      ['L', tekst('doen.toets.l')],
      ['V', tekst('doen.toets.v')],
      ['Z', tekst('doen.toets.hurk')],
      ['1 2 3', tekst('doen.toets.beeld')],
      ['Z X', tekst('doen.toets.draai')],
      ['I', tekst('doen.toets.i')],
      ['M', tekst('doen.toets.m')],
      ['U', tekst('doen.toets.u')],
      ['H', tekst('doen.toets.h')],
      ['Q', tekst('doen.toets.q')],
      ['C', tekst('doen.geincode')],
      ['T', tekst('doen.toets.t')],
      ['R', tekst('doen.toets.r')],
      ['J', tekst('doen.toets.j')],
      ['P', tekst('doen.toets.p')],
      ['O', tekst('doen.toets.o')],
      ['F2', tekst('doen.toets.f2')],
      ['F3', tekst('doen.toets.f3')],
      ['F4', tekst('doen.toets.f4')],
      ['Esc', tekst('doen.toets.esc')],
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
