// Persoonlijke records, race ghost-cars en optionele online leaderboard-hook (geïnspireerd op Dexie.js & Supabase).
import { STAD } from '../kern/stad.js'; import { ghostGet, ghostPut } from '../kern/cache.js';
import { S, save } from '../kern/voortgang.js';


function syncOnlineScore(board, score, meta = {}) {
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

/** bewaart de driftscore als die een nieuw record is en geeft dat terug */
export function saveDriftRecord(pts, street = STAD.naam) {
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

/** bewaart de sprongafstand als die een nieuw record is en geeft dat terug */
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

/** bewaart tijd en gereden punten van een race als spookrit */
export function saveRaceGhost(raceId, time, samples) {
  if (!raceId || !samples?.length) return Promise.resolve(false);
  S.ghosts = [...new Set([...(S.ghosts || []), raceId])];
  save();
  syncOnlineScore(`race:${raceId}`, Math.round(time * 10) / 10);
  return ghostPut(raceId, { time, samples, t: Date.now() });
}

/** haalt de bewaarde spookrit van een race op */
export function loadRaceGhost(raceId) {
  return ghostGet(raceId);
}
