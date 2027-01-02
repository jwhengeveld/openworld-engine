// Het spel in elkaar zetten: alles bouwen, de spellus en de toetsen. main.js kiest eerst de stad.
import { roep, roepAf, eerste } from './engine/kern/haken.js';
import { regels } from './engine/kern/spelregels.js';
import { EGGS } from './spellen/klus.js';
import { keuzes } from './engine/scherm/hud.js';
import { beginLaden, halte, toonKeuze, laadFout } from './engine/scherm/start.js';
import { STANDNAAM, geleerd, kies as kiesStand, leesApparaat, onthoud, vergeet } from './engine/kern/apparaat.js';
import * as T from 'three';
import { buildContact } from './engine/beeld/contact.js';
import { titel, naarStart, shotOp } from './engine/scherm/titel.js';
import { foto, buildFotostand, openFoto, stapFoto, zoomFoto, scherpOp, maakFoto } from './engine/scherm/fotostand.js';
import {
  G,
  U,
  json,
  laadNet,
  houdSpoorVrij,
  werk,
  klaarMetLaden,
  losPak,
  ground,
  cls,
  clamp,
  TG,
} from './engine/kern/core.js';
import { buildKnal, stapKnal } from './engine/effect/knal.js';
import { buildBreuk } from './engine/effect/breuk.js';
import { telefoonLiggend } from './engine/scherm/telefoon.js';
import { buildOnweer, stapOnweer } from './engine/effect/onweer.js';
import { warmOp, bouwKlaar } from './engine/beeld/opwarmen.js';
import { buildRenderer, resize, styleGrade, teken, GR, QUALITY } from './engine/beeld/render.js';
import { ruimOp, vrij } from './engine/kern/geheugen.js';
import { haalVooruit } from './engine/kern/vooruit.js';
import { stap } from './engine/kern/stap.js';
import {
  view,
  c3,
  setView,
  turn,
  zoom,
  viewDrag,
  updateView,
  startIntro,
  buildView,
  drawRing,
  VIEWS,
} from './engine/beeld/view.js';
import { live, zetLive, updateLive } from './engine/kern/live.js';
import { buildBorden, updateBorden, bordInfo } from './engine/wereld/borden.js';
import { buildBelijning, updateBelijning } from './engine/wereld/weg/belijning.js';
import { buildWorld, stroom, stroomKlaar, verreStad } from './engine/wereld/world.js';
import { buildNature, updateNature } from './engine/wereld/nature.js';
import {
  buildSky,
  updateSky,
  buildRain,
  updateRain,
  setWeather,
  setSeason,
  SEASONS,
  season,
  WEATHERS,
  W as wx,
} from './engine/beeld/sky.js';
import { buildProps, updateProps } from './engine/wereld/props.js';
import { buildNet, buildLights, nearest, CARS } from './engine/wereld/net.js';
import {
  buildActors,
  updateActors,
  drawActors,
  people,
  riders,
  moving,
  cars,
  bubbles,
  say,
  outfit,
} from './engine/leven/actors.js';
import { trams, perrons, buildTrams, setSign, gladSpoor } from './engine/ov/tram.js';
import { buildTreinen } from './engine/ov/trein.js';
import {
  pl,
  START,
  buildPlayer,
  updatePlayer,
  act,
  nearThing,
  toggleDrone,
  place,
  leave,
  enterCar,
  naarBinnen,
  out,
  HANDLING_PRESETS,
  handling,
  setHandling,
  applyHandlingPreset,
} from './engine/speler/player.js';
import { S } from './engine/kern/voortgang.js';
import { buildGame, updateGame, doNear, game, speelAls, zetWie } from './spellen/game.js';
import { ui } from './engine/kern/melding.js';
import { updateUI, updateBubbles, buildMap, menu, initUI, loadSet, saveSet, help, helpWissel } from './spellen/ui.js';
import { input, initInput, on } from './engine/kern/input.js';
import { buildShops, shops, inside, toW } from './engine/wereld/shops.js';
import { updateBinnenUit, enterShop, exitShop } from './engine/wereld/binnen.js';
import { updateLicht } from './engine/beeld/licht.js';
import { buildSigns } from './engine/wereld/signs.js';
import { buildKunst } from './engine/wereld/kunst.js';
import { buildBrugjes } from './engine/wereld/brugje.js';
import { buildRiet } from './engine/wereld/riet.js';
import { laadDieren, buildLife, bouwKramen, things, seated, stalls, boats, birds, geese } from './engine/leven/life.js';
import { works, buildClutter, updateDetail, clutterSeason } from './engine/wereld/detail.js';
import { buildFx, updateFx } from './engine/effect/fx.js';
import { laadRest, figuren } from './engine/leven/mensen.js';
import { buildSpiegel, updateSpiegel, updateVloer } from './engine/beeld/spiegel.js';
import { laadHemel, updateHemel } from './engine/beeld/hemel.js';
import { laadWaren } from './engine/bouw/waren.js';
import { lampjes } from './engine/wereld/markt.js';
import { updateNabij } from './engine/wereld/stoep.js';
import { buildZaken, updateZaken } from './engine/wereld/zaak.js';
import { initAudio, updateAudio, demp, geluidUit, sfx, tune, station, akoestiek } from './engine/geluid/audio.js';
import { buildSloop, updateSloop, slaOm, sloopStats, sloopActief } from './engine/effect/sloop.js';
import { buildPolitie, updatePolitie, heatUp, politieAutos, wegblokkades, heli } from './spellen/actie/politie.js';
import {
  buildRaces,
  updateRaces,
  streetRaces,
  activeRace,
  startStreetRace,
  stopStreetRace,
  nearStreetRace,
} from './spellen/race/race.js';
import {
  buildStadExtra,
  updateStadExtra,
  startTaxi,
  startVuurwerk,
  volgendeLook,
  lakKleur,
  autoHerstel,
  postNieuws,
  brandkranen,
  dinos,
  vaten,
} from './spellen/stadextra.js';
import {
  buildMissies,
  updateMissies,
  triggerMissie,
  chooseMissie,
  stopMissie,
  activeMissie,
  neemOp,
  MISSIES,
} from './spellen/missies.js';
import { cacheClear } from './engine/kern/cache.js';
import { loadRaceGhost, saveRaceGhost, saveDriftRecord, saveJumpRecord } from './engine/samen/records.js';
import { STAD } from './engine/kern/stad.js';
import { PrestatieMeter } from './engine/kern/prestatie.js';
import { registreerModus, installeerModusPakket, verwijderModus, alleExtraModi } from './engine/kern/modi.js';
const perfMeter = new PrestatieMeter(120);
import {
  NetworkManager,
  MODE_CODES,
  loadPlayerName,
  savePlayerName,
  loadPlayerColor,
  randomRoomCode,
} from './engine/samen/network.js';
import { RemotePlayersManager } from './engine/samen/remote.js';
import { initBoot, toggleZeil } from './engine/speler/boot.js';
import { isKijker, toggleKijker, zoomKijker, updateKijker } from './engine/beeld/kijker.js';
import { vergrendel } from './engine/kern/invoer/muis.js';
import { inOgen, standVan, volgendeStand } from './engine/speler/kijkstand.js';
import { zoomDrone } from './spellen/drone/drone.js';
import { terug } from './spellen/scherm/terug.js';
import './spellen/scherm/padspel.js';
import {
  GAME_MODES,
  buildModes,
  selectMode,
  selectedModeId,
  applyMode,
  updateModes,
  modeActionE,
  modeActionF,
  modeToetsX,
  combat,
  zombieState,
  planeState,
  ovState,
  dienstState,
  brandState,
  ambuState,
  vrijState,
  kartState,
  splitState,
  setSplitPlayers,
  startKart,
  kartUseItem,
  grantKartItem,
  spelVan,
} from './spellen/modes.js';
import { selectWeapon, cycleWeapon, herlaad } from './spellen/actie/combat.js';
import { toonVerder, hervatNu, bewaarNu } from './spellen/bewaar/bewaar.js';
import { t as tekst2 } from './spellen/taal/index.js';
const $ = i => document.getElementById(i),
  P = new URLSearchParams(location.search);
loadSet();
G.pl = pl;
G.GAME_MODES = GAME_MODES;
G.bewaarNu = bewaarNu;
/* alleen bestaande kwaliteiten: een verzonnen ?q= liet het starten crashen */ const kwaliteit = n =>
  Object.hasOwn(QUALITY, n);
const cv = $('c');
let R,
  scale = 1,
  playing = false,
  acc = 0,
  nr = 0,
  slow = 0,
  fast = 0,
  wT = 200,
  network = null,
  remotePlayers = null,
  lastMetaSig = '';
if (G.mobile && !globalThis.NG_SWITCH) document.body.classList.add('touch');
const fail = e => {
  console.error(e);
  if (kapot) return kapot();
  window.ngErr = String(e?.stack || e);
  laadFout(
    /WebGL|WebGPU|context|adapter/i.test(e?.message)
      ? tekst2('kern.geenWebgl')
      : navigator.onLine === false && !globalThis.NG_SWITCH // daar staat alles op de kaart
        ? tekst2('kern.geenNet')
        : tekst2('kern.stadMis')
  );
};
/** het spel kan niet verder: terug naar het lijnbord, met de reden en een knop om opnieuw te laden */
let kapot = null;
function stuk(tekst, fout) {
  if (kapot) return;
  window.ngErr = String(fout?.stack || fout?.message || fout);
  playing = false;
  input.enabled = false;
  document.exitPointerLock?.();
  geluidUit();
  veilig(() => network?.disconnect());
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  $('menu').hidden = true;
  document.body.classList.remove('paused');
  document.body.classList.add('start');
  $('intro').classList.add('laadt');
  $('laden').inert = false;
  $('kies').inert = true;
  kapot = () => {
    laadFout(tekst);
    $('l-wat').textContent = tekst2('kern.gestopt');
    $('l-weer').textContent = tekst2('kern.herlaad');
    $('l-pct').textContent = '';
  };
  kapot();
  $('l-weer').focus();
}
const beeldStuk = info => stuk(tekst2('kern.beeldWeg'), info);
/** het beeld viel weg. De eerste keer gewoon opnieuw beginnen op dezelfde plek; gebeurt het binnen tien minuten nog eens, dan in een lichtere stand. Helpt dat ook niet, dan het uitlegscherm */
G.beeldWeg = info => {
  const nu = Date.now();
  let vorige = 0;
  try {
    vorige = +sessionStorage.getItem('beeld-weg') || 0;
    sessionStorage.setItem('beeld-weg', nu);
    if (!+sessionStorage.getItem('beeld-weg')) return beeldStuk(info);
  } catch {
    return beeldStuk(info);
  }
  if (nu - vorige < 6e5) {
    const s = G.stand;
    if (!s?.vanzelf || s.trede === 'zuinig') return beeldStuk(info);
    onthoud(s.naam, s.trede, 'weg');
  }
  kapot = () => {};
  const u = new URL(location.href);
  if (playing) u.searchParams.set('verder', '');
  bewaarNu();
  location.replace(u);
};
/** na het herstel hoort ?verder niet in het adres te blijven staan */
const naHerstel = () => {
  try {
    if (!P.has('verder') || !sessionStorage.getItem('beeld-weg')) return;
    const u = new URL(location.href);
    u.searchParams.delete('verder');
    history.replaceState(history.state, '', u);
  } catch {}
};
/** een fout in de lus mag het beeld niet stilletjes bevriezen: per plek één keer in de console, en het tekenen gaat door */
const gemeld = new Set();
let reeks = 0,
  laatsteFout = null;
function veilig(f) {
  try {
    f();
    return true;
  } catch (e) {
    laatsteFout = e;
    const k = String(e?.stack || e)
      .split('\n')
      .slice(0, 2)
      .join();
    if (!gemeld.has(k) && gemeld.size < 20) {
      gemeld.add(k);
      console.error(e);
    }
    return false;
  }
}
const roepVeilig = (naam, ...a) => veilig(() => roep(naam, ...a));
/** lukt een heel beeld keer op keer niet, dan is doorgaan zinloos */
function ronde(goed) {
  reeks = goed ? 0 : reeks + 1;
  if (reeks >= 90) stuk(tekst2('kern.kapot'), laatsteFout);
}
/** het lijnbord schrijft bij elke halte zijn eigen tekst: een melding blijft daar overheen staan */
const halt = (n, d) => {
  const p = halte(n, d);
  kapot?.();
  return p;
};
async function boot() {
  const wens = [P.get('q'), G.set.q].find(kwaliteit),
    app = { ...(await leesApparaat(P.has('gl'))), mobiel: G.mobile, bureau: G.desktop },
    stand = (G.stand = { ...kiesStand(app, wens, geleerd(app.naam)), naam: app.naam }),
    qn = stand.q;
  $('q-' + (wens || 'auto')).checked = true;
  /* wat het spel zelf koos en waarom, in gewone woorden */ for (const id of ['q-uitleg', 's-q-uitleg'])
    $(id).textContent = stand.vanzelf
      ? tekst2('kern.standNu', { stand: STANDNAAM[stand.trede].toLowerCase(), reden: stand.reden })
      : tekst2('kern.standRaad', { stand: STANDNAAM[stand.raad].toLowerCase(), reden: stand.reden });
  for (const i of document.querySelectorAll('[name=q]'))
    i.onchange = () => {
      G.set.q = i.value;
      saveSet();
      vergeet();
      if (kwaliteit(P.get('q'))) return;
      location.reload();
    };
  const t0 = performance.now();
  beginLaden(qn);
  G.debug = P.has('debug');
  R = G.R = await buildRenderer(cv, qn, P.has('gl'), stand.licht);
  for (const [k, v] of P.entries())
    if (k.startsWith('q.')) {
      const key = k.slice(2);
      if (key in G.q) G.q[key] = Number(v);
    }
  stap('gegevens');
  const [W] = await Promise.all([json('world'), laadNet()]);
  stap('lucht');
  buildSky(R.scene, R.r);
  buildRain(R.scene);
  buildOnweer(R.scene);
  stap('wereld');
  const eerst = Promise.all([buildWorld(R.scene), laadHemel(), laadWaren(), laadDieren()]);
  setTimeout(haalVooruit, 60);
  const [{ uni, basis }] = await eerst;
  await halt(1);
  stap('natuur');
  await buildNature(R.scene, basis);
  await halt(2);
  stap('winkels');
  await buildShops(R.scene, uni);
  stap('winkels van de stad');
  await roepAf('bouwWinkels', R.scene, uni);
  await halt(2, 0.6);
  stap('zaken');
  await buildZaken(R.scene, uni);
  (G.glow ||= []).push(...lampjes());
  await halt(3);
  stap('spoor');
  gladSpoor(W);
  houdSpoorVrij([...(W.lijnen || []).flatMap(l => l.r || []), ...(W.rails || [])]);
  stap('straatmeubels');
  await buildProps(R.scene, W);
  buildNet(W);
  beginpunt();
  stap('mensen en verkeer');
  await buildActors(R.scene, W, buildLights());
  stap('trams en treinen');
  buildTrams(R.scene, W);
  buildTreinen(R.scene, W);
  stap('rommel op straat');
  buildClutter(R.scene, W);
  buildLife(R.scene, W, uni);
  stap('eigen plekken van de stad');
  await roepAf('bouw', R.scene, W);
  buildFx(R.scene);
  G.vaar = W.vaar;
  stap('borden');
  buildSigns(R.scene, W);
  await buildKunst(R.scene);
  buildBrugjes(R.scene);
  buildRiet(R.scene);
  stap('laatste plekken van de stad');
  await roepAf('bouwLaat', R.scene, W);
  stap('haltes');
  buildBorden(R.scene);
  buildBelijning(R.scene);
  stap('speler');
  buildPlayer(R.scene);
  initBoot(R.scene);
  buildGame(R.scene, W);
  buildView(R.scene);
  buildContact(R.scene);
  buildSpiegel(R.scene, R.r);
  stap('omgeving');
  await stroomKlaar(pl.x, pl.z);
  klaarMetLaden();
  await halt(3, 0.6);
  stap('kramen en binnenruimtes');
  bouwKramen();
  while (werk(40, G.q.simpel ? 90 : 0)) await adem();
  stap('spelonderdelen');
  buildSloop(R.scene);
  buildKnal(R.scene);
  buildBreuk(R.scene);
  buildPolitie(R.scene);
  buildRaces(R.scene);
  stap("extra's van de stad");
  buildStadExtra(R.scene);
  buildMissies();
  buildModes(R.scene);
  G.startVuurwerk = startVuurwerk;
  G.slowMo = (s = 0.38, d = 0.95) => {
    slowS = clamp(s, 0.18, 1);
    slowDur = Math.max(0.2, d);
    slowT = slowDur;
  };
  stap('kaart');
  buildMap(W, basis);
  resize(R);
  addEventListener('resize', () => resize(R, scale));
  initInput(cv);
  initUI(() => {
    vergeet();
    ui.toast(tekst2('kern.nieuweStand'));
    setTimeout(() => location.reload(), 600);
  }, W);
  G.crowd = G.set.crowd;
  G.hour = 10.4;
  G.wet = 0;
  const sz = P.get('sz') || (G.debug ? 'zomer' : G.set.sz);
  G.kiesTijd = kiesTijd;
  G.eigenTijd = eigenTijd;
  if (sz !== 'nu') {
    setWeather(G.set.wx || 'helder', true);
    setSeason(sz, true);
  } else zetLive(true);
  for (const i of document.querySelectorAll('[name=sz]')) {
    i.checked = i.value === sz;
    i.onchange = () => kiesTijd(i.value);
  }
  place(pl.x, pl.z, 2.57);
  zetWie();
  keys();
  updateSky(0.01, R.scene, R.cam, R.r);
  titel(0, R.cam);
  await halt(4);
  frame(0.001);
  await halt(4, 0.5);
  if (!G.q.simpel) frame(0.001);
  await halt(4, 0.75);
  // de losse winkelkamer één keer tekenen: dan staan de materialen klaar en loop je straks zonder stilstand een winkel in. Daarna wachten tot de videokaart alles echt gebouwd heeft
  {
    const w = shops.find(q => q.kind === 'super') || shops[0];
    if (w && !G.q.simpel) {
      enterShop(w, R, outfit);
      frame(0.001);
      await adem();
      exitShop();
      frame(0.001);
      await adem();
    }
    G.tekenNu = () => teken(R);
    warmOp(R.scene, () => {
      G.spNu = 1;
      updateSpiegel(R.r, G.eye);
      G.csm.ritme(nr++);
      teken(R);
    });
    await bouwKlaar();
    G.spNu = 1;
    frame(0.001);
    await bouwKlaar();
    await R.r.backend.device?.queue?.onSubmittedWorkDone?.();
  }
  remotePlayers = new RemotePlayersManager(R.scene);
  G.drawRemotePlayers = (d, cx, cz) => remotePlayers.draw(d, cx, cz);
  G.mpMarkers = () => remotePlayers.getMinimapMarkers();
  const colToHex = c =>
    Array.isArray(c)
      ? '#' +
        c
          .slice(0, 3)
          .map(v =>
            Math.round(Math.pow(clamp(v, 0, 1), 1 / 2.2) * 255)
              .toString(16)
              .padStart(2, '0')
          )
          .join('')
      : loadPlayerColor();
  const buildMyMeta = () => ({
    name: loadPlayerName(),
    color: pl.mode === 'car' && pl.car?.col ? colToHex(pl.car.col) : loadPlayerColor(),
    carType: pl.car?.type || 'leon',
    mode: pl.mode,
    bel: pl.car?.bel ?? -1,
    kit: pl.car?.kit || '',
    fig: pl.fig || 'ma06',
    c1: pl.c1,
    c2: pl.c2,
    c3: pl.c3,
  });
  network = new NetworkManager(buildMyMeta(), {
    onPeerJoin: (id, meta) => remotePlayers.addOrUpdatePlayer(id, meta),
    onPeerLeave: id => remotePlayers.removePlayer(id),
    onPeerPose: (id, pose) => remotePlayers.updateTargetPose(id, pose),
    onPeerHonk: id => {
      const p = remotePlayers.getPlayer(id);
      if (p && Math.hypot(p.x - pl.x, p.z - pl.z) < 90) {
        sfx.horn?.();
        say(p, tekst2('kern.toet'), 1.8);
      }
    },
    onRoomChanged: (name, isPriv, count, info) => G.updateMpUI?.(info),
  });
  G.mpApi = {
    getInfo: () => network.getRoomInfo(),
    getName: () => network.myMeta.name,
    setName: n => {
      const clean = savePlayerName(n);
      network.updateMyMeta({ name: clean });
    },
    invite: async () => {
      const info = network.getRoomInfo();
      const code = info.isPrivate && info.name ? info.name : randomRoomCode(4);
      await network.joinPrivateRoom(code);
      return code;
    },
    joinPrivate: code => network.joinPrivateRoom(code),
    joinPublic: () => network.joinPublicRoom(),
    toggleConnect: () => {
      if (network.connected || network.connecting) {
        network.disconnect();
        remotePlayers.clearAll();
      } else network.connectAuto();
    },
  };
  G.updateMpUI?.(network.getRoomInfo());
  if (!kapot && (!G.debug || P.has('mp') || P.has('room'))) network.connectAuto().catch(() => {});
  window.NG = {
    terug,
    bewaarNu,
    vrij,
    live,
    bordInfo,
    GR,
    naarBinnen,
    out,
    toW,
    figuren,
    laadRest,
    ...G.proef,
    EGGS,
    code,
    tune,
    updateDetail,
    works,
    things,
    seated,
    stalls,
    boats,
    birds,
    geese,
    bubbles,
    say,
    setSign,
    view,
    setView,
    c3,
    style,
    setSeason,
    shops,
    inside,
    G,
    U,
    R,
    T,
    TG,
    ground,
    cls,
    setWeather,
    W,
    pl,
    place,
    people,
    riders,
    moving,
    trams,
    perrons,
    cars,
    game,
    S,
    enterCar,
    act,
    step,
    input,
    start,
    menu,
    frame,
    foto,
    openFoto,
    maakFoto,
    shot,
    film: (i, q) => shotOp(i, q, R.cam),
    stroomKlaar,
    werk,
    trek,
    slaOm,
    sloopStats,
    sloopActief,
    politieAutos,
    wegblokkades,
    heli,
    heatUp,
    streetRaces,
    activeRace,
    startStreetRace,
    stopStreetRace,
    startTaxi,
    startVuurwerk,
    volgendeLook,
    lakKleur,
    autoHerstel,
    postNieuws,
    brandkranen,
    dinos,
    vaten,
    HANDLING_PRESETS,
    handling,
    setHandling,
    applyHandlingPreset,
    MISSIES,
    triggerMissie,
    chooseMissie,
    stopMissie,
    activeMissie,
    cacheClear,
    akoestiek,
    perf: perfMeter,
    registreerModus,
    installeerModusPakket,
    verwijderModus,
    alleExtraModi,
    loadRaceGhost,
    saveRaceGhost,
    saveDriftRecord,
    saveJumpRecord,
    network,
    remotePlayers,
    modes: GAME_MODES,
    selectMode,
    applyMode,
    combat,
    zombieState,
    planeState,
    ovState,
    dienstState,
    brandState,
    ambuState,
    vrijState,
    kartState,
    splitState,
    setSplitPlayers,
    startKart,
    kartUseItem,
    grantKartItem,
  };
  stap('eerste beeld');
  window.ready = performance.now() - t0;
  losPak();
  const b = $('play');
  b.disabled = false;
  selectMode(selectedModeId());
  b.onclick = start;
  if (!P.has('debug')) {
    last = performance.now();
    requestAnimationFrame(loop);
    if (kapot) kapot();
    else {
      stap('klaar');
      toonKeuze();
      toonVerder(start);
      naHerstel();
    }
    verreStad(W.ver, pl.x, pl.z, () => new Promise(r => setTimeout(r, 120)));
  }
}
/** een stad zonder "start" en "startWeg" begint op de weg het dichtst bij haar oorsprong, niet op [0, 0]: daar staat vaak een huis */
function beginpunt() {
  if (STAD.start || STAD.startWeg) return;
  const q = nearest(0, 0, CARS, 2000);
  if (!q) return;
  STAD.startWeg = [q.x, q.z];
  START[0] = pl.x = q.x;
  START[1] = pl.z = q.z;
}
const adem = () => new Promise(r => setTimeout(r, 0));
/** wat er onderweg bij moet of weg kan */
function trek(x, z) {
  stroom(x, z);
  werk(playing ? 2.5 : 6);
  updateProps(x, z);
  updateNature(x, z);
  updateDetail(x, z);
  updateNabij(x, z);
  roepVeilig('trek', x, z);
  updateZaken(x, z);
}
G.viewDrag = viewDrag;
/** te voet: de volgende camerastand, en onthouden */
function wisselStand() {
  const s = volgendeStand(standVan(pl.fp, G.set.ogen, G.set.achter), G.combatAan?.());
  pl.fp = inOgen(s);
  if (pl.fp) G.set.ogen = s;
  else {
    G.set.achter = s;
    pl.show = true;
  }
  saveSet();
  ui.toast(tekst2('kern.stand.' + s));
}
function style(n) {
  if (!playing || ui.open || G.gameMode === 'drone') return;
  if (spelVan(G.gameMode)?.kijkVast) return; // dit spel heeft één eigen camera
  if (pl.mode === 'drone') leave(true);
  if (!setView(n)) return;
  if (!EIGEN_KIJK.has(G.gameMode)) {
    G.set.view = n;
    saveSet();
  }
  sfx.swoosh?.();
  G.ev?.('beeld', n);
  marks();
  help(9);
}
G.kijkVast = () => !!spelVan(G.gameMode)?.kijkVast;
G.kijkBij = id => {
  setView(EIGEN_KIJK.has(id) || spelVan(id)?.kijkVast ? '3d' : G.set.view || '3d');
  marks();
};
/** spellen met een eigen camera beginnen op straat; de rest zoals je het laatst koos */ const EIGEN_KIJK = new Set([
  'race',
  'kart',
  'split',
  'ov',
  'vliegen',
  'drone',
  'vleugelpak',
  'zombie',
  'gta',
]);
function marks() {
  for (const b of document.querySelectorAll('#styles button'))
    b.setAttribute('aria-pressed', b.dataset.v === view.name);
  document.body.dataset.view = view.name;
}
function start() {
  if (playing || start.bezig) return;
  start.bezig = true;
  telefoonLiggend();
  naarStart(R.cam, begin);
}
function begin() {
  startIntro(R.cam);
  initAudio();
  document.body.classList.remove('start');
  playing = true;
  /* met de kleine tekenaar (een trage kern) staat het spel stil terwijl een figuur wordt uitgepakt: dan blijft het bij de eerste veertien */ if (
    !G.q.snel
  )
    setTimeout(laadRest, 2500);
  input.enabled = true;
  if (!G.mobile) vergrendel(cv);
  if (!hervatNu()) applyMode(selectedModeId());
  help(18);
}
G.radioTxt = (n, t) => {
  const e = $('radio');
  e.children[0].textContent = n || tekst2('kern.radioUit');
  e.children[1].textContent = t;
  e.classList.add('on');
  clearTimeout(G.rt_);
  G.rt_ = setTimeout(() => e.classList.remove('on'), 6500);
};
function openCode() {
  if (!playing || ui.open || pl.mode === 'drone') return;
  const f = $('code'),
    i = $('code-in');
  f.hidden = false;
  i.value = '';
  input.enabled = false;
  i.focus();
  const shut = () => {
    f.hidden = true;
    input.enabled = true;
    i.blur();
  };
  f.onsubmit = e => {
    e.preventDefault();
    const v = i.value;
    shut();
    if (v) code(v);
  };
  i.onkeydown = e => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      shut();
    }
  };
  i.onblur = () => {
    if (!f.hidden) shut();
  };
}
G.speelt = () => playing;
{
  const f = $('s-code');
  if (f)
    f.onsubmit = e => {
      e.preventDefault();
      const i = $('s-code-in'),
        v = i.value;
      if (!v.trim()) return;
      i.value = '';
      i.blur();
      if (code(v) && playing) ui.menu?.(false);
    };
  $('s-code-in')?.addEventListener('keydown', e => e.stopPropagation());
}
G.openCode = openCode;
/** ligt er op deze plek iets waar E eerst voor is, zoals een lift, deur of auto? */ const ietsAnders = () => {
  const n = nearThing();
  return !!n && n.t !== 'uit';
};
G.racePrompt = () => {
  if (activeRace() || ietsAnders() || G.gameMode !== 'vrij' || !(pl.mode === 'walk' || Math.abs(pl.v) < 8)) return null;
  const r = nearStreetRace(10);
  return r ? { t: 'race', txt: tekst2('kern.race', { naam: r.naam }) } : null;
};
function keys() {
  on('F1', helpWissel);
  on('KeyY', () => {
    if (playing && !ui.open && pl.mode === 'walk' && G.gameMode !== 'zombie') speelAls();
  });
  on('F3', () => {
    G.set.perf = !G.set.perf;
    saveSet();
    const pe = $('perf');
    if (pe) pe.hidden = !G.set.perf;
    const sp = $('s-perf');
    if (sp) sp.checked = G.set.perf;
  });
  on('F4', () => G.toggleTuner?.());
  on('KeyC', () => setTimeout(openCode, 0));
  const vrijRond = () => playing && !ui.open && (G.gameMode === 'vrij' || G.gameMode === 'gta');
  on('KeyG', () => {
    if (vrijRond()) startTaxi();
  });
  on('KeyN', () => {
    if (activeMissie()?.state === 'RINGING') neemOp();
    else if (vrijRond()) triggerMissie();
  });
  on('KeyB', () => {
    if (!playing || ui.open) return;
    if (pl.mode === 'car') lakKleur();
    else if (pl.mode === 'walk') toggleKijker(pl);
  });
  on('KeyL', () => {
    if (playing && !ui.open) volgendeLook();
  });
  on('KeyK', () => {
    if (playing && !ui.open) autoHerstel();
  });
  on('KeyQ', () => {
    if (playing && !ui.open && pl.mode === 'car') {
      G.set.radio = tune(station() + 1);
      saveSet();
    }
  });
  on('KeyE', () => {
    if (ui.open || !playing) return;
    if (modeActionE()) return;
    if (game.near && (pl.mode === 'walk' || Math.abs(pl.v) < 8)) {
      doNear();
      return;
    }
    const nr = nearStreetRace(10);
    if (nr && !activeRace() && !ietsAnders() && (pl.mode === 'walk' || Math.abs(pl.v) < 8)) {
      startStreetRace(nr.id);
      return;
    }
    const m = pl.mode;
    if (act() && pl.mode !== m) help(9);
  });
  on('Space', () => {
    if (!playing || ui.open) return;
    if (pl.mode === 'plane') regels.toestel?.actie();
    else if (pl.mode === 'boat') toggleZeil();
  });
  on('KeyF', () => {
    if (playing && !ui.open) modeActionF();
  });
  ['Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'].forEach((k, i) =>
    on(k, () => {
      if (playing && !ui.open && combat.enabled) selectWeapon(i, true);
    })
  );
  for (const b of document.querySelectorAll('#styles button'))
    b.onclick = () => {
      ui.menu(false);
      style(b.dataset.v);
    };
  on('KeyI', () => {
    if (playing && !ui.open && !(G.splitCount > 2)) keuzes();
  });
  G.losMuis = () => {
    if (!document.pointerLockElement) return;
    input.keep = true;
    document.exitPointerLock();
  };
  cv.addEventListener('mousedown', () => keuzes(false));
  buildFotostand({
    cam: R.cam,
    maat: s => resize(R, s || scale),
    teken: () => frame(1e-4),
  });
  /* tikken zonder te slepen: daarop scherpstellen */
  let tik = null;
  cv.addEventListener('pointerdown', e => (tik = foto.aan ? e : null));
  addEventListener('pointerup', e => {
    if (tik && foto.aan && Math.hypot(e.clientX - tik.clientX, e.clientY - tik.clientY) < 6)
      scherpOp(e.clientX, e.clientY);
    tik = null;
  });
  ['Digit1', 'Digit2', 'Digit3'].forEach((k, i) =>
    on(k, () => {
      if (activeMissie()?.open) {
        i < 2 ? chooseMissie(i) : stopMissie(tekst2('kern.geweigerd'));
        return;
      }
      style(VIEWS[i]);
    })
  );
  on('Tab', () => style(VIEWS[(VIEWS.indexOf(view.name) + 1) % 3]));
  on('KeyZ', () => turn(Math.PI / 4));
  on('KeyX', () => {
    if (!modeToetsX()) turn(-Math.PI / 4);
  });
  cv.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      if (!playing) return;
      if (foto.aan) zoomFoto(Math.exp(-clamp(e.deltaY, -120, 120) * 0.0016));
      else if (pl.mode === 'drone') zoomDrone(Math.exp(-clamp(e.deltaY, -120, 120) * 0.0022));
      else if (isKijker()) zoomKijker(Math.exp(-clamp(e.deltaY, -120, 120) * 0.002));
      else if (view.name === '3d' && combat.enabled) cycleWeapon(e.deltaY > 0 ? 1 : -1);
      else zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0012));
    },
    { passive: false }
  );
  /* controller: knoppen zonder vaste toets */
  on('wapen+', () => playing && !ui.open && combat.enabled && cycleWeapon(1));
  on('wapen-', () => playing && !ui.open && combat.enabled && cycleWeapon(-1));
  G.padZoom = v => {
    if (foto.aan) zoomFoto(Math.exp(v * 1.2));
    else if (pl.mode === 'drone') zoomDrone(Math.exp(v * 1.4));
    else if (isKijker()) zoomKijker(Math.exp(v * 1.3));
  };
  G.kijkerAan = isKijker;
  on('KeyV', () => {
    if (pl.mode === 'drone') return;
    if (view.name !== '3d') {
      style('3d');
      return;
    }
    if (!playing || ui.open) return;
    if (pl.mode === 'walk' && !isKijker()) wisselStand();
    else {
      pl.fp = !pl.fp;
      if (!pl.fp) pl.show = true;
    }
  });
  on('KeyM', () => {
    if (playing) G.kaart?.wissel();
  });
  on('Escape', () => {
    if (playing) menu();
  });
  on('volledig', () => G.volledigScherm?.());
  on('unlock', () => {
    if (playing && !ui.open) menu(true);
  });
  on('KeyU', () => {
    if (playing && !ui.open) G.toggleMp?.();
  });
  on('KeyH', () => {
    if (playing && !ui.open) {
      if (G.spelToetsH?.()) return;
      if (pl.mode === 'car' && (pl.car?.bel === 9 || pl.car?.kit === 'balk')) {
        pl.car.nood = pl.car.nood ? 0 : 1;
        ui.toast(pl.car.nood ? tekst2('kern.sireneAan') : tekst2('kern.sireneUit'));
        network?.broadcastHonk();
      } else
        pl.mode === 'bike'
          ? sfx.bell()
          : pl.mode === 'tram'
            ? sfx.tram(1.3)
            : pl.mode === 'car'
              ? (sfx.horn(), (G.honkPl = G.time), network?.broadcastHonk())
              : G.roep?.();
    }
  });
  on('KeyP', () => {
    if (playing && !ui.open) {
      if (view.name !== '3d') {
        setView('3d');
        marks();
      }
      toggleDrone();
    }
  });
  on('KeyT', () => {
    if (playing && !ui.open) {
      eigenTijd();
      G.hour = (G.hour + 2) % 24;
    }
  });
  on('KeyR', () => {
    if (playing && !ui.open && combat.enabled) {
      if (zombieState.gameOver) applyMode('zombie');
      else herlaad();
      return;
    }
    if (playing && !ui.open) {
      eigenTijd();
      const n = WEATHERS[(WEATHERS.indexOf(wx.name) + 1) % WEATHERS.length];
      setWeather(n);
      ui.toast(
        {
          helder: tekst2('kern.weer.helder'),
          wolken: tekst2('kern.weer.wolken'),
          bewolkt: tekst2('kern.weer.bewolkt'),
          regen: season.wit ? tekst2('kern.weer.sneeuw') : tekst2('kern.weer.regen'),
          onweer: tekst2('kern.weer.' + (season.wit ? 'sneeuw' : 'onweer')),
          mist: tekst2('kern.weer.mist'),
        }[n]
      );
      wT = 240;
    }
  });
  on('KeyJ', () => {
    if (playing && !ui.open) {
      eigenTijd();
      const k = Object.keys(SEASONS),
        n = k[(k.indexOf(season.name) + 1) % 4];
      setSeason(n);
      G.set.sz = n;
      saveSet();
      ui.toast(
        {
          lente: tekst2('kern.seizoen.lente'),
          zomer: tekst2('kern.seizoen.zomer'),
          herfst: tekst2('kern.seizoen.herfst'),
          winter: tekst2('kern.seizoen.winter'),
        }[n]
      );
    }
  });
  on('KeyO', () => {
    if (playing && !ui.open) openFoto();
  });
}
/** in een wedstrijd of dienst blijft het licht waarbij je begon: de klok loopt daar tien keer zo rustig */ const TRAAG =
  new Set(['race', 'kart', 'split', 'sloop', 'vliegen', 'drone', 'politie', 'brandweer', 'ambulance']);
const _camDirV = new T.Vector3();
export function step(dt) {
  G.time += dt;
  G.frame = (G.frame || 0) + 1;
  input.poll();
  roepVeilig('omgeving', dt);
  updateLive(dt);
  if (!live.aan && G.set.clock)
    G.hour = (G.hour + dt / (G.echteTijd?.() ? 3600 : TRAAG.has(G.gameMode) ? 600 : 60)) % 24;
  if (!live.aan && !G.set.wx) {
    wT -= dt;
    if (wT < 0) {
      wT = 180 + Math.random() * 260;
      const r = Math.random();
      setWeather(r < 0.42 ? 'helder' : r < 0.7 ? 'wolken' : r < 0.86 ? 'bewolkt' : 'regen');
    }
  }
  if (playing) {
    updatePlayer(dt, c3);
    updateKijker(dt, pl);
    if (network && remotePlayers) {
      const mc = MODE_CODES[pl.mode] ?? 0;
      const sig = `${pl.mode}|${pl.car?.type || ''}|${pl.car?.bel ?? -1}|${pl.car?.kit || ''}|${pl.car?.col ? pl.car.col.map(v => v.toFixed(2)).join(',') : ''}`;
      if (sig !== lastMetaSig) {
        lastMetaSig = sig;
        network.updateMyMeta({
          mode: pl.mode,
          carType: pl.car?.type || 'leon',
          bel: pl.car?.bel ?? -1,
          kit: pl.car?.kit || '',
          ...(pl.mode === 'car' && pl.car?.col
            ? {
                color:
                  '#' +
                  pl.car.col
                    .slice(0, 3)
                    .map(v =>
                      Math.round(Math.pow(clamp(v, 0, 1), 1 / 2.2) * 255)
                        .toString(16)
                        .padStart(2, '0')
                    )
                    .join(''),
              }
            : {}),
        });
      }
      network.broadcastPose(pl.x, pl.y, pl.z, pl.h, pl.v || 0, pl.steer || 0, mc);
      remotePlayers.update(dt, pl);
    }
    roepVeilig('stap', dt, pl);
    c3.updateMatrixWorld();
    updateView(dt, R.cam);
    R.cam.updateMatrixWorld();
    R.cam.getWorldDirection(_camDirV);
    (G.camDir ||= { x: 0, z: -1 }).x = _camDirV.x;
    G.camDir.z = _camDirV.z;
    updateActors(dt, c3, pl);
    updateSloop(dt);
    stapKnal(dt);
    if (!G.kartActive) {
      updateGame(dt);
      updatePolitie(dt);
      updateRaces(dt);
      updateStadExtra(dt);
      updateMissies(dt);
    }
    G.wantSpray = input.hb || input.fire;
    updateModes(dt, R.cam, input.fire);
    updateUI(dt, R.cam);
    updateBubbles(dt, R.cam);
  } else {
    titel(dt, R.cam);
    R.cam.updateMatrixWorld();
    updateActors(dt, R.cam, null);
  }
  if (!G.kartActive) roepVeilig('pret', dt);
  updateFx(dt);
  updateAudio(dt, pl, wx);
}
export function frame(dt) {
  if (!playing || foto.aan) G.eye.copy(R.cam.position);
  const c = G.eye;
  U.uTime.value = G.time;
  U.uCam.value.copy(c);
  U.uPlayer.value.set(pl.x, pl.y, pl.z);
  const laad = G.laadPlek || c; /* er wordt vast een andere plek klaargezet: die niet weer opruimen */
  trek(laad.x, laad.z);
  stapOnweer(dt);
  updateSky(dt, R.scene, R.cam, R.r);
  updateHemel(R.r);
  updateBorden(dt, c.x, c.z);
  updateBelijning(dt, c.x, c.z);
  clutterSeason();
  if (playing && !G.spNu) {
    const sc = G.scatters,
      n = sc.length;
    for (let i = 0, d = 0; i < n && d < 4; i++) {
      const s = sc[(scIdx + i) % n];
      if (Math.hypot(c.x - s.x, c.z - s.z) >= s.step) {
        s.update(c.x, c.z);
        d++;
        scIdx = (scIdx + i + 1) % n;
      }
    }
  } else for (const s of G.scatters) s.update(c.x, c.z);
  updateRain(R.cam);
  R.cam.updateMatrixWorld();
  drawActors(playing && (!foto.aan || foto.jij) ? pl : null);
  drawRing();
  if (G.fovDirty) {
    G.csm.updateFrustums();
    G.fovDirty = false;
  }
  updateLicht(R.cam.position);
  updateSpiegel(R.r, c);
  updateVloer(R.r, R.cam);
  G.csm.ritme(nr++);
  styleGrade(R);
  if (inside.on) updateBinnenUit(R, R.cam);
  teken(R);
  ruimOp(R);
}
/** een seizoen, of nu: de echte stad van dit moment */
function kiesTijd(v) {
  G.set.sz = v;
  saveSet();
  if (v === 'nu') {
    zetLive(true);
    return;
  }
  const was = live.aan;
  zetLive(false);
  setSeason(v);
  if (was) {
    G.hour = 10.4;
    setWeather(G.set.wx || 'helder');
  }
}
/** wie zelf aan de klok, het weer of het seizoen draait, stapt uit de echte tijd */
function eigenTijd() {
  if (!live.aan) return;
  zetLive(false);
  G.set.sz = season.name;
  saveSet();
  ui.toast(tekst2('kern.eigenTijd'), 'tijd');
}
let last = 0,
  pAcc = 0,
  pFrames = 0,
  slowT = 0,
  slowS = 1,
  slowDur = 1,
  scIdx = 0,
  gedempt = false,
  /** de resolutie moet anders: pas vlak vóór het volgende beeld, want aanpassen na het tekenen wist het doek en toont één leeg beeld */
  herschaal = false;
function loop(t) {
  if (kapot) return;
  requestAnimationFrame(loop);
  if (ui.open !== gedempt) demp((gedempt = ui.open));
  let dt = (t - last) / 1000;
  last = t;
  if (document.hidden) return;
  const real = dt;
  if (real > 0 && real < 0.5) perfMeter.record(real * 1000);
  dt = Math.min(dt, 0.05);
  if (slowT > 0) {
    slowT = Math.max(0, slowT - real);
    const e = Math.min(1, slowT / Math.min(0.35, slowDur * 0.4));
    dt *= 1 + (slowS - 1) * e;
  }
  if (ui.open) {
    acc += real;
    if (acc < 0.25) return;
    acc = 0;
    ronde(veilig(() => frame(0.001)));
    return;
  }
  if (herschaal) {
    herschaal = false;
    resize(R, scale);
  }
  if (foto.aan) {
    if (foto.bezig) return; /* de foto tekent zijn eigen beelden */
    stapFoto(real);
    ronde(veilig(() => frame(1e-4)));
    return;
  }
  const gestapt = veilig(() => step(dt)),
    getekend = veilig(() => frame(dt));
  ronde(gestapt && getekend);
  if (G.set.perf && real < 0.5) {
    pAcc += real;
    pFrames++;
    if (pAcc >= 0.35) {
      const fps = Math.round(pFrames / pAcc),
        ms = ((pAcc / pFrames) * 1000).toFixed(1),
        pf = perfMeter.samenvatting(),
        pe = $('perf');
      if (pe) {
        const inf = R.r.info?.render || R.r.info || {},
          calls = inf.frameCalls || inf.drawCalls || inf.calls || 0,
          tris = inf.triangles ? ` · Tri: ${Math.round(inf.triangles / 1000)}k` : '',
          mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : 0;
        pe.hidden = false;
        pe.textContent = `${fps} FPS  (${ms} ms · p95 ${pf.p95Ms} · p99 ${pf.p99Ms} · jank ${pf.jank})  ·  ${Math.round(scale * 100)}% · Z${G.zuinig | 0}\n${G.gpu ? 'WebGPU' : 'WebGL2'} · ${G.qn.toUpperCase()}${G.gpuName ? ' · ' + G.gpuName : ''}\nCalls: ${calls}${tris} · Auto's: ${moving.length} · NPC: ${people.length + riders.length}\nTegels: ${TG.size} · Workers: ${G.workers || 1} · Cache: ${G.cacheHits || 0}${mem ? ` · ${mem} MB` : ''}${G.desktop ? `\nDesktop v${window.NG_DESKTOP?.version || '1.0.0'}` : ''}`;
      }
      pAcc = 0;
      pFrames = 0;
    }
  }
  if (G.set.dyn && real < 0.5) {
    gem += (real - gem) * 0.04;
    if (real > (G.q.simpel ? 1 / 27 : G.mobile ? 1 / 42 : 1 / 49) && (real < 0.12 || gem > 0.09))
      slow += real; /* een losse hapering telt niet, een spel dat steeds zo traag is wel */
    else if (real < (G.q.simpel ? 1 / 31 : 1 / 56)) fast += real;
    else {
      slow *= 0.98;
      fast *= 0.98;
    }
    if (t < vast) slow = fast = 0;
    if (slow > 2.2 && trap < maxTrap) {
      if (t - opT < 2e4) rust = Math.min(120, rust * 2);
      const h = gems[trap - 3];
      if (h && gem > h * 0.94) {
        vast = t + 9e4;
        zetTrap(trap - 3);
      } /* een rem buiten het spel, zoals een spaarstand: mooier houden kost dan niets */ else {
        gems[trap] = gem;
        gems.length = trap + 1;
        zetTrap(trap + 1);
      }
    } else if (slow > 12 && trap === maxTrap) {
      slow = 0;
      teZwaar();
    } else if (fast > rust && trap) {
      opT = t;
      zetTrap(trap - 1);
    }
  }
}
/** traploos passend maken bij de computer: [beeldschaal, zuinigheid]; eerst verre schaduwen/spiegelingen/bomen-LOD dimmen, pas daarna de resolutie */
const TRAP = [
    [1, 0],
    [1, 1],
    [1, 2],
    [0.92, 2],
    [0.85, 2],
    [0.78, 3],
    [0.7, 3],
  ],
  maxTrap = TRAP.length - 1,
  gems = [];
/** ook met alles teruggeschroefd blijft het haperen: de volgende keer begint het spel lichter. Koos de speler de stand zelf, dan zeggen we alleen wat helpt */
let gezegd = false;
function teZwaar() {
  const s = G.stand;
  if (gezegd || !playing || s.trede === 'zuinig' || gem < 1 / 24) return;
  gezegd = true;
  if (s.vanzelf) onthoud(s.naam, s.trede, 'traag');
  ui.toast(s.vanzelf ? tekst2('kern.hapertVanzelf') : tekst2('kern.hapert'), 'stand');
}
let trap = 0,
  rust = 5,
  opT = -1e9,
  vast = 0,
  gem = 0.016;
function zetTrap(n) {
  trap = n;
  const [s, z] = TRAP[n];
  G.zuinig = z;
  U.uNear.value = G.q.near * [1, 0.86, 0.74, 0.62][z];
  slow = fast = 0;
  if (s !== scale) {
    scale = s;
    herschaal = true;
  }
}
// voor tests: een vaste camerastand renderen
async function shot(x, y, z, yaw, pitch, h = 11.5, w = 'helder', fov = 62) {
  await stroomKlaar(x, z);
  G.eye.set(x, 2, z);
  for (let i = 0; i < 40; i++) {
    trek(x, z);
    await adem();
  }
  G.hour = h;
  setWeather(w, 1);
  const g = ground(x, z);
  R.cam.position.set(x, g.h + y, z);
  R.cam.rotation.set(pitch, yaw, 0, 'YXZ');
  R.cam.fov = fov;
  R.cam.updateProjectionMatrix();
  G.csm.updateFrustums();
  G.spNu = 1;
  G.time += 1;
  frame(1 / 60);
}
/** een geheime code: eerst die van de stad, dan die van het spel */ const code = v =>
  !!(eerste('code', v) || G.geheimeCode?.(v));
/** begint het spel; main.js roept dit aan als de stad klaarstaat */ export const speel = () => boot().catch(fail);
