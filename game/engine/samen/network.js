// Multiplayer & Room Manager via Trystero (MQTT over HTTPS/WSS poort 443, 100% gratis zonder backend).
// Ondersteunt privé-kamers (?room=CODE) en automatische publieke sharding (<stad>-1 t/m <stad>-15).
import { joinRoom } from 'trystero/mqtt';
import { STAD_ID, STAD, sleutel, leesOud } from '../kern/stad.js';

export const APP_ID = `opencity-${STAD_ID}-v1`;
export const MAX_PLAYERS_PER_ROOM = 20;
const SEND_INTERVAL_MS = 66; // ~15 updates per seconde
const NAME_KEY = sleutel('mp-name');
const COLOR_KEY = sleutel('mp-color');

export const MODE_CODES = { walk: 0, car: 1, bike: 2, tram: 3, drone: 4, boat: 5, plane: 6 };
export const CODE_MODES = ['walk', 'car', 'bike', 'tram', 'drone', 'boat', 'plane'];

const DEFAULT_COLORS = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316'];

export function loadPlayerName() {
  try {
    const saved = leesOud('mp-name', 'nieuwegein-mp-name')?.trim();
    if (saved) return saved.slice(0, 16);
  } catch {}
  const base = (STAD.naam || STAD_ID).replace(/[^A-Za-z]/g, '').slice(0, 6) || 'Speler';
  const gen = `${base}-${Math.floor(100 + Math.random() * 900)}`;
  savePlayerName(gen);
  return gen;
}

export function savePlayerName(name) {
  const clean = String(name || '').trim().slice(0, 16) || 'Speler';
  try { localStorage.setItem(NAME_KEY, clean); } catch {}
  return clean;
}

export function loadPlayerColor() {
  try {
    const saved = leesOud('mp-color', 'nieuwegein-mp-color');
    if (saved && /^#[0-9a-f]{6}$/i.test(saved)) return saved;
  } catch {}
  const c = DEFAULT_COLORS[Math.floor(Math.random() * DEFAULT_COLORS.length)];
  try { localStorage.setItem(COLOR_KEY, c); } catch {}
  return c;
}

export function randomRoomCode(len = 4) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function cleanRoomCode(code) {
  return String(code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16);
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
    this.callbacks = callbacks;
    this.sendPoseFn = null;
    this.sendMetaFn = null;
    this.sendHonkFn = null;
    this.lastSendTime = 0;
    this._unsubs = [];
    this._epoch = 0;
  }

  /**
   * Start automatisch in een privé-kamer (via ?room=CODE) of zoekt
   * de eerste publieke kamer (nieuwegein-1 t/m nieuwegein-15) met plek.
   */
  async connectAuto() {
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
    if (!cleanCode) throw new Error('Ongeldige kamercode');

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
      try { tempRoom.leave(); } catch {}
      return false;
    }

    let peerCount = 0;
    try { peerCount = Object.keys(tempRoom.getPeers?.() || {}).length; } catch {}
    if (peerCount >= MAX_PLAYERS_PER_ROOM - 1) {
      try { tempRoom.leave(); } catch {}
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

    const [sendPose, getPose] = room.makeAction('pose');
    const [sendMeta, getMeta] = room.makeAction('meta');
    const [sendHonk, getHonk] = room.makeAction('honk');

    this.sendPoseFn = sendPose;
    this.sendMetaFn = sendMeta;
    this.sendHonkFn = sendHonk;

    // 1. Nieuwe speler komt binnen -> stuur direct eigen naam, modus & autokleur
    // (Trystero 0.27 geeft context object { peerId } of string peerId)
    const pid = ctx => (typeof ctx === 'string' ? ctx : ctx?.peerId || ctx?.id || '');

    const uJoin = room.onPeerJoin?.(ctx => {
      const id = pid(ctx);
      if (id) {
        try { this.sendMetaFn?.(this.myMeta, id); } catch {}
      }
      this.notifyRoomState();
    });

    // 2. Speler verlaat de game -> verwijder uit 3D-wereld
    const uLeave = room.onPeerLeave?.(ctx => {
      const id = pid(ctx);
      if (id) this.callbacks.onPeerLeave?.(id);
      this.notifyRoomState();
    });

    const uErr = room.onError?.(err => {
      console.warn('[MP] Room warning:', err?.message || err);
    });

    for (const u of [uJoin, uLeave, uErr]) if (typeof u === 'function') this._unsubs.push(u);

    // 3. Ontvang metadata van andere spelers
    getMeta?.((meta, peerId) => {
      const id = pid(peerId);
      if (!id || !meta) return;
      this.callbacks.onPeerJoin?.(id, meta);
    });

    // 4. Ontvang 15Hz positie-updates: [x, y, z, h, speed, steer, modeCode]
    getPose?.((pose, peerId) => {
      const id = pid(peerId);
      if (!id || !Array.isArray(pose) || pose.length < 4) return;
      this.callbacks.onPeerPose?.(id, pose);
    });

    // 5. Ontvang claxon
    getHonk?.((_, peerId) => {
      const id = pid(peerId);
      if (!id) return;
      this.callbacks.onPeerHonk?.(id);
    });

    // Stuur eigen metadata naar iedereen die al in de kamer zit
    try { this.sendMetaFn?.(this.myMeta); } catch {}
    this.notifyRoomState();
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
    try { this.sendPoseFn(pose); } catch {}
  }

  broadcastHonk() {
    if (!this.sendHonkFn || !this.connected) return;
    try { this.sendHonkFn(1); } catch {}
  }

  updateMyMeta(patch = {}) {
    this.myMeta = { ...this.myMeta, ...patch };
    if (patch.name) savePlayerName(patch.name);
    if (this.sendMetaFn && this.connected) {
      try { this.sendMetaFn(this.myMeta); } catch {}
    }
  }

  getPlayerCount() {
    if (!this.room || !this.connected) return 1;
    try { return Object.keys(this.room.getPeers?.() || {}).length + 1; } catch { return 1; }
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
    for (const u of this._unsubs) { try { u(); } catch {} }
    this._unsubs = [];
    this.sendPoseFn = null;
    this.sendMetaFn = null;
    this.sendHonkFn = null;
    if (this.room) {
      try { this.room.leave?.(); } catch {}
      this.room = null;
    }
  }

  disconnect() {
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
