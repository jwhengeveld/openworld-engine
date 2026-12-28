// Persoonlijke records, race ghost-cars en optionele online leaderboard-hook (geïnspireerd op Dexie.js & Supabase).
import { ghostGet, ghostPut } from '../kern/cache.js';
import { S, save } from '../kern/voortgang.js';

export const RACE_TARGETS = {
  stad: 88,
  vreeswijk: 74,
  galecop: 82,
  kanaal: 76,
};

export const DRIFT_TARGETS = [
  { naam: 'A.C. Verhoefweg', pts: 2400 },
  { naam: 'Zuidstedeweg', pts: 1800 },
  { naam: 'Batauweg', pts: 1200 },
];

export function syncOnlineScore(board, score, meta = {}) {
  const cfg = typeof window !== 'undefined' ? window.NG_SUPABASE : null;
  if (!cfg?.url || !cfg?.key) return;
  try {
    const base = String(cfg.url).replace(/\/+$/, '');
    fetch(`${base}/rest/v1/scores`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({ board, score, meta, ts: new Date().toISOString() }),
    }).catch(() => {});
  } catch {
    /* offline of niet geconfigureerd */
  }
}

export function saveDriftRecord(pts, street = 'Nieuwegein') {
  const p = Math.round(pts);
  if (p > (S.bestDrift || 0)) {
    S.bestDrift = p;
    S.bestDriftStreet = street;
    save();
    syncOnlineScore('drift', p, { street });
    return true;
  }
  return false;
}

export function saveJumpRecord(dist) {
  const d = Math.round(dist * 10) / 10;
  if (d > (S.bestJump || 0)) {
    S.bestJump = d;
    save();
    syncOnlineScore('jump', d);
    return true;
  }
  return false;
}

export function saveRaceGhost(raceId, time, samples) {
  if (!raceId || !samples?.length) return Promise.resolve(false);
  S.ghosts = [...new Set([...(S.ghosts || []), raceId])];
  save();
  syncOnlineScore(`race:${raceId}`, Math.round(time * 10) / 10);
  return ghostPut(raceId, { time, samples, t: Date.now() });
}

export function loadRaceGhost(raceId) {
  return ghostGet(raceId);
}
