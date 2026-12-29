// Multiplayer & Room Manager via Trystero (MQTT over HTTPS/WSS poort 443, 100% gratis zonder backend).
// Ondersteunt privé-kamers (?room=CODE) en automatische publieke sharding (<stad>-1 t/m <stad>-15).
import { joinRoom } from 'trystero/mqtt';
import { STAD_ID, STAD, sleutel, leesOud } from '../kern/stad.js';
import { IN_APP } from '../kern/cache.js';
import { ENGINE_INFO } from '../kern/updates.js';
import { t as tekst } from '../taal/index.js';

const APP_ID = `opencity-${STAD_ID}-v1`;
export const MAX_PLAYERS_PER_ROOM = 20;
const SEND_INTERVAL_MS = 66; // ~15 updates per seconde
const NAME_KEY = sleutel('mp-name');
const COLOR_KEY = sleutel('mp-color');
const AAN_KEY = sleutel('mp-aan');

// samen spelen staat uit tot de speler het zelf aanzet; aan of uit blijft bewaard (zonder opslag: tot herladen)
let aanNu = null;
function samenAan() {
  if (aanNu === null) {
    try {
      aanNu = localStorage.getItem(AAN_KEY) === '1';
    } catch {
      aanNu = false;
    }
  }
  return aanNu;
}
/** zet samen spelen aan of uit en bewaart die keuze */
export function zetSamen(aan) {
  aanNu = !!aan;
  try {
    localStorage.setItem(AAN_KEY, aan ? '1' : '0');
  } catch {}
}

// Namen zijn zichtbaar voor vreemden: kort, alleen letters, cijfers en een paar leestekens, geen adressen en geen grove woorden.
// 'deel' telt overal in de naam, 'woord' alleen als los woord (anders valt een gewone naam als Lulof of Hoeree ook weg)
const GROF = {
  deel: [
    'kanker',
    'kkr',
    'tering',
    'tyfus',
    'neuk',
    'klootzak',
    'kutwijf',
    'mongool',
    'flikker',
    'nazi',
    'hitler',
    'porno',
    'penis',
    'vagina',
    'fuck',
    'shit',
    'bitch',
    'cunt',
    'nigger',
    'nigga',
    'faggot',
    'whore',
    'pussy',
    'rapist',
  ],
  woord: [
    'kut',
    'lul',
    'hoer',
    'slet',
    'tiet',
    'tieten',
    'pik',
    'sex',
    'seks',
    'porn',
    'ass',
    'cock',
    'slut',
    'fag',
    'kys',
  ],
};
const ADRES = /@|:\/\/|www\.|\.\s*(nl|be|com|net|org|eu|de|io|gg|me|tv|app|xyz|ly)(?![a-z])|\d(?:[\s._-]*\d){5}/i;
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' };

/** maakt een spelersnaam veilig en kort, of neutraal bij adressen of grof taalgebruik */
export function schoonNaam(naam) {
  const neutraal = STAD.inwoner || tekst('samen.speler');
  if (typeof naam !== 'string') return neutraal;
  const ruw = naam.slice(0, 64).normalize('NFKC');
  const kort = ruw
    .replace(/[^\p{L}\p{N} .'_!-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 16)
    .trim();
  const plat = kort
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[013457]/g, c => LEET[c]);
  const woorden = plat.split(/[^\p{L}]+/u),
    aaneen = woorden.join('');
  if (
    !kort ||
    ADRES.test(ruw) ||
    GROF.deel.some(w => aaneen.includes(w)) ||
    GROF.woord.some(w => aaneen === w || woorden.includes(w))
  )
    return neutraal;
  return kort;
}

// per medespeler hoeveel berichten: [per seconde, uitschieter]; een houding komt normaal 15 keer per seconde
const TEMPO = { pose: [30, 45], meta: [2, 8], honk: [0.7, 3] };
const MAX_META = 800; // tekens; een gewoon bericht is er zo'n 250

/** de link om iemand in kamer `code` uit te nodigen. Een app draait op een adres van het toestel zelf: daar geldt het openbare adres
    uit stad.json ("adres") of anders dat van de engine (versie.json) */
export function uitnodigLink(code) {
  if (!IN_APP) return location.href;
  const u = new URL(STAD.adres || ENGINE_INFO.adres || location.href);
  if (!STAD.adres) u.searchParams.set('stad', STAD_ID);
  u.searchParams.set('room', code);
  return u.href;
}

export const MODE_CODES = { walk: 0, car: 1, bike: 2, tram: 3, drone: 4, boat: 5, plane: 6 };
export const CODE_MODES = ['walk', 'car', 'bike', 'tram', 'drone', 'boat', 'plane'];

const DEFAULT_COLORS = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316'];

/** geeft de bewaarde spelersnaam, of bedenkt en bewaart een nieuwe */
export function loadPlayerName() {
  try {
    const saved = leesOud('mp-name', 'nieuwegein-mp-name')?.trim();
    if (saved) return schoonNaam(saved);
  } catch {}
  const gen = `${STAD.inwoner || tekst('samen.speler')}-${Math.floor(100 + Math.random() * 900)}`;
  savePlayerName(gen);
  return gen;
}

/** schoont de naam op, bewaart hem en geeft hem terug */
export function savePlayerName(name) {
  const clean = schoonNaam(String(name || ''));
  try {
    localStorage.setItem(NAME_KEY, clean);
  } catch {}
  return clean;
}

/** geeft de bewaarde spelerskleur, of loot en bewaart er een */
export function loadPlayerColor() {
  try {
    const saved = leesOud('mp-color', 'nieuwegein-mp-color');
    if (saved && /^#[0-9a-f]{6}$/i.test(saved)) return saved;
  } catch {}
  const c = DEFAULT_COLORS[Math.floor(Math.random() * DEFAULT_COLORS.length)];
  try {
    localStorage.setItem(COLOR_KEY, c);
  } catch {}
  return c;
}

/** maakt een toevallige kamercode van len tekens zonder verwarrende letters en cijfers */
export function randomRoomCode(len = 4) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

/** maakt een ingevoerde kamercode schoon: hoofdletters, veilige tekens, hoogstens 16 */
export function cleanRoomCode(code) {
  return String(code || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 16);
}

/**
 * Beheert WebRTC P2P-verbindingen via MQTT-signaling (poort 443 / WSS).
 */
export class NetworkManager {
  constructor(myMeta, callbacks = {}) {
    this.room = null;
    this.roomName = '';
    this.isPrivate = false;
    this.connected = false;
    this.connecting = false;
    this.myMeta = {
      name: loadPlayerName(),
      color: loadPlayerColor(),
      carType: 'leon',
      mode: 'walk',
      bel: -1,
      kit: '',
      fig: 'ma06',
      ...myMeta,
    };
    this.myMeta.name = schoonNaam(this.myMeta.name);
    this.callbacks = callbacks;
    this.sendPoseFn = null;
    this.sendMetaFn = null;
    this.sendHonkFn = null;
    this.lastSendTime = 0;
    this._unsubs = [];
    this._epoch = 0;
    this._tellers = new Map();
  }

  /**
   * Verbindt alleen als de speler samen spelen eerder zelf heeft aangezet: dan in de privé-kamer van ?room=CODE, anders
   * in de eerste publieke kamer (nieuwegein-1 t/m nieuwegein-15) met plek.
   */
  async connectAuto() {
    if (!samenAan()) {
      this.notifyRoomState();
      return '';
    }
    const params = new URLSearchParams(window.location.search);
    const urlRoom = cleanRoomCode(params.get('room'));
    if (urlRoom) {
      await this.connectToRoom(`priv-${urlRoom}`, true);
      return urlRoom;
    }
    return this.joinPublicRoom();
  }

  /**
   * Zoekt automatisch een publieke kamer met minder dan MAX_PLAYERS_PER_ROOM spelers.
   */
  async joinPublicRoom() {
    zetSamen(true);
    const myEpoch = ++this._epoch;
    this.connecting = true;
    this.notifyRoomState();

    // Verwijder eventuele ?room=... parameter uit de URL
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('room')) {
        url.searchParams.delete('room');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {}

    for (let i = 1; i <= 15; i++) {
      if (myEpoch !== this._epoch) return this.getRoomInfo().name;
      const candidate = `${STAD_ID}-${i}`;
      const joined = await this.tryJoinPublicRoom(candidate, myEpoch);
      if (joined) return candidate;
    }

    if (myEpoch !== this._epoch) return this.getRoomInfo().name;
    const fallback = `${STAD_ID}-${Math.floor(Math.random() * 100) + 16}`;
    await this.connectToRoom(fallback, false);
    return fallback;
  }

  /**
   * Schakelt over naar een privé-kamer en werkt de deelbare URL bij (?room=CODE).
   */
  async joinPrivateRoom(code) {
    const cleanCode = cleanRoomCode(code);
    if (!cleanCode) throw new Error(tekst('samen.codeFout'));
    zetSamen(true);

    try {
      const url = new URL(window.location.href);
      url.searchParams.set('room', cleanCode);
      window.history.replaceState({}, '', url.toString());
    } catch {}

    await this.connectToRoom(`priv-${cleanCode}`, true);
    return cleanCode;
  }

  async tryJoinPublicRoom(roomId, myEpoch) {
    this._leaveRoomOnly();
    let tempRoom;
    try {
      tempRoom = joinRoom({ appId: APP_ID }, roomId);
    } catch (err) {
      console.warn('[MP] joinRoom mislukt:', err);
      this.connecting = false;
      this.connected = false;
      this.notifyRoomState();
      return false;
    }

    // Wacht 900 ms zodat bestaande peers zich kunnen melden via MQTT/WebRTC
    await new Promise(resolve => setTimeout(resolve, 900));

    if (myEpoch !== this._epoch) {
      try {
        tempRoom.leave();
      } catch {}
      return false;
    }

    let peerCount = 0;
    try {
      peerCount = Object.keys(tempRoom.getPeers?.() || {}).length;
    } catch {}
    if (peerCount >= MAX_PLAYERS_PER_ROOM - 1) {
      try {
        tempRoom.leave();
      } catch {}
      return false;
    }

    this.attachRoom(tempRoom, roomId, false);
    return true;
  }

  async connectToRoom(roomId, isPrivate) {
    this._epoch++;
    this._leaveRoomOnly();
    this.connecting = true;
    this.roomName = roomId;
    this.isPrivate = isPrivate;
    this.notifyRoomState();

    let newRoom;
    try {
      newRoom = joinRoom({ appId: APP_ID }, roomId);
    } catch (err) {
      console.warn('[MP] connectToRoom mislukt:', err);
      this.connecting = false;
      this.connected = false;
      this.notifyRoomState();
      return;
    }
    this.attachRoom(newRoom, roomId, isPrivate);
  }

  attachRoom(room, roomId, isPrivate) {
    this.room = room;
    this.roomName = roomId;
    this.isPrivate = isPrivate;
    this.connected = true;
    this.connecting = false;
    this._unsubs = [];

    // elke soort is een voorwerp met send, onMessage en onReceive; onReceive weigert te grote berichten al bij binnenkomst
    const actie = (soort, maxBytes) => {
      const a = room.makeAction(soort);
      a.onReceive?.(info => info.byteLength <= maxBytes);
      return a;
    };
    const pose = actie('pose', 200),
      meta = actie('meta', MAX_META * 2),
      honk = actie('honk', 16);
    const stuur = a => (data, to) => a.send(data, to ? { target: to } : undefined).catch(() => {});

    this.sendPoseFn = stuur(pose);
    this.sendMetaFn = stuur(meta);
    this.sendHonkFn = stuur(honk);

    // 1. Nieuwe speler komt binnen -> stuur direct eigen naam, modus & autokleur
    // (Trystero geeft een context-object { peerId } of een string peerId)
    const pid = ctx => (typeof ctx === 'string' ? ctx : ctx?.peerId || ctx?.id || '');

    const uJoin = room.onPeerJoin?.(ctx => {
      const id = pid(ctx);
      if (id) {
        try {
          this.sendMetaFn?.(this.myMeta, id);
        } catch {}
      }
      this.notifyRoomState();
    });

    // 2. Speler verlaat de game -> verwijder uit 3D-wereld
    const uLeave = room.onPeerLeave?.(ctx => {
      const id = pid(ctx);
      if (id) {
        this.callbacks.onPeerLeave?.(id);
        this._tellers.delete(id);
      }
      this.notifyRoomState();
    });

    const uErr = room.onError?.(err => {
      console.warn('[MP] Room warning:', err?.message || err);
    });

    for (const u of [uJoin, uLeave, uErr]) if (typeof u === 'function') this._unsubs.push(u);

    // 3. metadata van anderen, 4. houding op 15 Hz [x, y, z, h, speed, steer, modeCode], 5. claxon
    meta.onMessage((data, ctx) => this.ontvang('meta', data, pid(ctx)));
    pose.onMessage((data, ctx) => this.ontvang('pose', data, pid(ctx)));
    honk.onMessage((_, ctx) => this.ontvang('honk', 1, pid(ctx)));

    // Stuur eigen metadata naar iedereen die al in de kamer zit
    try {
      this.sendMetaFn?.(this.myMeta);
    } catch {}
    this.notifyRoomState();
  }

  /** elk bericht van een ander komt hier binnen: te vaak, te groot of de verkeerde vorm valt weg; de inhoud toetst remote.js */
  ontvang(soort, data, id, nu = performance.now()) {
    if (typeof id !== 'string' || !id || !Object.hasOwn(TEMPO, soort)) return false;
    let t = this._tellers.get(id);
    if (!t) {
      if (this._tellers.size >= 100) this._tellers.clear();
      this._tellers.set(id, (t = {}));
    }
    const [per, max] = TEMPO[soort],
      q = (t[soort] ||= { n: max, t: nu });
    q.n = Math.min(max, q.n + ((nu - q.t) / 1000) * per);
    q.t = nu;
    if (q.n < 1) return false;
    q.n--;
    try {
      if (soort === 'pose') {
        if (!Array.isArray(data) || data.length < 4 || data.length > 7) return false;
        this.callbacks.onPeerPose?.(id, data);
      } else if (soort === 'meta') {
        if (!data || typeof data !== 'object' || Array.isArray(data) || JSON.stringify(data).length > MAX_META)
          return false;
        this.callbacks.onPeerJoin?.(id, data);
      } else this.callbacks.onPeerHonk?.(id);
    } catch (err) {
      console.warn('[MP] bericht overgeslagen:', err?.message || err);
      return false;
    }
    return true;
  }

  /**
   * Throttled naar ~15 Hz (66 ms). Compacte tuple zonder JSON-keys:
   * [x, y, z, h, speed, steer, modeCode]
   */
  broadcastPose(x, y, z, h, speed = 0, steer = 0, modeCode = 0) {
    if (!this.sendPoseFn || !this.connected) return;
    const now = performance.now();
    if (now - this.lastSendTime < SEND_INTERVAL_MS) return;
    this.lastSendTime = now;

    const pose = [
      Math.round(x * 100) / 100,
      Math.round(y * 100) / 100,
      Math.round(z * 100) / 100,
      Math.round(h * 1000) / 1000,
      Math.round(speed * 10) / 10,
      Math.round(steer * 100) / 100,
      modeCode | 0,
    ];
    try {
      this.sendPoseFn(pose);
    } catch {}
  }

  broadcastHonk() {
    if (!this.sendHonkFn || !this.connected) return;
    try {
      this.sendHonkFn(1);
    } catch {}
  }

  updateMyMeta(patch = {}) {
    if (patch.name !== undefined) patch = { ...patch, name: savePlayerName(patch.name) };
    this.myMeta = { ...this.myMeta, ...patch };
    if (this.sendMetaFn && this.connected) {
      try {
        this.sendMetaFn(this.myMeta);
      } catch {}
    }
  }

  getPlayerCount() {
    if (!this.room || !this.connected) return 1;
    try {
      return Object.keys(this.room.getPeers?.() || {}).length + 1;
    } catch {
      return 1;
    }
  }

  getRoomInfo() {
    const displayName = this.isPrivate ? this.roomName.replace(/^priv-/, '') : this.roomName;
    return {
      name: displayName,
      roomId: this.roomName,
      isPrivate: this.isPrivate,
      connected: this.connected,
      connecting: this.connecting,
      count: this.getPlayerCount(),
      max: MAX_PLAYERS_PER_ROOM,
    };
  }

  _leaveRoomOnly() {
    for (const u of this._unsubs) {
      try {
        u();
      } catch {}
    }
    this._unsubs = [];
    this._tellers.clear();
    this.sendPoseFn = null;
    this.sendMetaFn = null;
    this.sendHonkFn = null;
    if (this.room) {
      try {
        this.room.leave?.();
      } catch {}
      this.room = null;
    }
  }

  disconnect() {
    zetSamen(false);
    this._epoch++;
    this._leaveRoomOnly();
    this.connected = false;
    this.connecting = false;
    this.notifyRoomState();
  }

  notifyRoomState() {
    const info = this.getRoomInfo();
    this.callbacks.onRoomChanged?.(info.name, info.isPrivate, info.count, info);
  }
}
