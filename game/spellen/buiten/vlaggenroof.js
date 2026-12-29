// Vlaggenroof: twee ploegen, twee vlaggen. Pak die van de ander en breng hem naar je eigen kant; word je op hun helft getikt,
// dan moet je eerst terug naar je eigen vlag.
import { say } from '../../engine/leven/actors.js';
import { pl } from '../../engine/speler/player.js';
import { sfx } from '../../engine/geluid/audio.js';
import { klok, LAAG } from '../deel.js';
import { SNEL, stapKind, ga, zet, aangekomen, roep, doe, afst } from './kind.js';
import { ROEP, kies } from './teksten.js';

const TIJD = 180,
  DOEL = 3;

export function vlaggenroof(ctx) {
  const { veld, kinderen } = ctx;
  // de twee vlaggen: zo ver uit elkaar als het veld toelaat
  let A = veld.punt(veld.cellen[0]),
    B = A,
    beste = 0;
  const rand = [];
  for (let i = 0; i < veld.cellen.length; i += 3) rand.push(veld.punt(veld.cellen[i]));
  for (let t = 0; t < 2; t++) {
    const van = t ? B : A;
    beste = 0;
    for (const p of rand) {
      const d = afst(van, p);
      if (d > beste) {
        beste = d;
        if (t) A = p;
        else B = p;
      }
    }
  }
  if (afst(A, { x: pl.x, z: pl.z }) > afst(B, { x: pl.x, z: pl.z })) [A, B] = [B, A];
  const mid = { x: (A.x + B.x) / 2, z: (A.z + B.z) / 2 },
    as = { x: (B.x - A.x) / afst(A, B), z: (B.z - A.z) / afst(A, B) };
  const helft = p => ((p.x - mid.x) * as.x + (p.z - mid.z) * as.z < 0 ? 0 : 1);
  const ik = { ik: true, naam: 'Jij', h: pl, ploeg: 0 };
  const ploegen = [
    [ik, kinderen[0], kinderen[1]],
    [kinderen[2], kinderen[3], kinderen[4]],
  ];
  ploegen.forEach((P, i) =>
    P.forEach((s, j) => {
      s.ploeg = i;
      s.af = false;
      s.immuun = 0;
      s.taak = j === (i ? 2 : 1) ? 'hoed' : 'val';
      if (!s.ik) {
        const basis = i ? B : A,
          p = veld.punt(veld.bij(basis.x + (Math.random() - 0.5) * 5, basis.z + (Math.random() - 0.5) * 5));
        zet(s, p, veld);
        s.h.t1 = undefined;
      }
    })
  );
  kinderen.forEach((k, i) => {
    k.denk = Math.random() * 0.4;
    k.baan = i % 2 ? 1 : -1;
  });
  ctx.verf(kinderen.map(k => [k, k.ploeg ? [0.62, 0.05, 0.04] : [0.04, 0.16, 0.55]]));
  const vlag = [
    { thuis: A, bij: null },
    { thuis: B, bij: null },
  ];
  const st = { t: TIJD, punten: [0, 0], wacht: 3, klaar: false, velden: {}, gehaald: 0, tikte: 0 };
  ctx.meld('Jij bent blauw. Haal de rode vlag en breng hem naar de blauwe');
  roep(kinderen[0], 'Ik val aan, jij ook?');
  const alle = [ik, ...kinderen];
  const plekVlag = i => (vlag[i].bij ? vlag[i].bij.h : vlag[i].thuis);
  function tik(van, wie) {
    const had = vlag.find(v => v.bij === wie);
    if (had) had.bij = null;
    wie.af = true;
    wie.pad = [];
    sfx.checkpoint?.();
    if (van.ik) st.tikte++;
    if (wie.ik) ctx.meld('Getikt. Loop terug naar je eigen vlag');
    else {
      roep(wie, 'terug');
      if (van.ik) ctx.meld(had ? `Vlag gered: ${wie.naam} is af` : `${wie.naam} is af`);
    }
    if (!van.ik) say(van.h, kies(ROEP.tik));
  }
  function denk(k, dt) {
    k.denk -= dt;
    if (k.denk > 0 && !aangekomen(k)) return;
    k.denk = 0.4 + Math.random() * 0.2;
    const basis = vlag[k.ploeg].thuis,
      doel = plekVlag(1 - k.ploeg),
      eigen = vlag[k.ploeg];
    const vijand = ploegen[1 - k.ploeg].filter(s => !s.af);
    const indringers = vijand
      .filter(s => helft(s.h) === k.ploeg)
      .sort(
        (a, b) => (eigen.bij === a ? -100 : 0) - (eigen.bij === b ? -100 : 0) + afst(a.h, basis) - afst(b.h, basis)
      );
    let naar;
    if (k.af || vlag[1 - k.ploeg].bij === k) naar = basis;
    else if (eigen.bij && indringers[0] === eigen.bij) naar = eigen.bij.h;
    else if (k.taak === 'hoed')
      naar =
        indringers[0] && (eigen.bij || afst(indringers[0].h, basis) < 17)
          ? indringers[0].h
          : veld.punt(
              veld.bij(
                basis.x + (mid.x - basis.x) * 0.45 + (Math.random() - 0.5) * 8,
                basis.z + (mid.z - basis.z) * 0.45 + (Math.random() - 0.5) * 8
              )
            );
    else if (vlag[1 - k.ploeg].bij)
      naar = veld.punt(veld.bij(mid.x + (Math.random() - 0.5) * 12, mid.z + (Math.random() - 0.5) * 12));
    else {
      // aanvallen over een eigen kant van het veld, niet allemaal door het midden
      const opzij = { x: mid.x - as.z * k.baan * veld.R * 0.7, z: mid.z + as.x * k.baan * veld.R * 0.7 };
      naar =
        helft(k.h) === k.ploeg && afst(k.h, opzij) > 5 && afst(k.h, doel) > 16
          ? veld.punt(veld.bij(opzij.x, opzij.z))
          : doel;
    }
    // op de andere helft loop je om de verdedigers heen
    const gevaar = vijand.filter(s => helft(s.h) === s.ploeg);
    const duur =
      helft(naar) !== k.ploeg || helft(k.h) !== k.ploeg
        ? q => {
            const p = veld.punt(q);
            if (helft(p) === k.ploeg) return 0;
            let c = 0;
            for (const s of gevaar) {
              const d = Math.hypot(p.x - s.h.x, p.z - s.h.z);
              if (d < 9) c += (9 - d) * 1.6;
            }
            return c;
          }
        : null;
    ga(k, veld.route(k.h, naar, duur));
  }
  return {
    stap(dt) {
      if (st.klaar) return;
      if (st.wacht > 0) st.wacht -= dt;
      else st.t -= dt;
      const ander = alle.map(s => s.h);
      for (const s of alle) {
        if (s.immuun > 0) s.immuun -= dt;
        if (s.af && afst(s.h, vlag[s.ploeg].thuis) < 1.8) {
          s.af = false;
          s.immuun = 1.5;
          if (s.ik) {
            sfx.ok?.();
            ctx.meld('Weer in het spel');
          }
        }
      }
      for (const k of kinderen) {
        if (st.wacht <= 0) denk(k, dt);
        const draagt = vlag[1 - k.ploeg].bij === k;
        stapKind(
          k,
          dt,
          st.wacht > 0
            ? 0
            : k.af
              ? SNEL.loop * 1.3
              : draagt
                ? 5.4
                : helft(k.h) === k.ploeg
                  ? k.taak === 'hoed'
                    ? SNEL.ren * 0.93
                    : SNEL.ren
                  : SNEL.sprint,
          veld,
          ander
        );
      }
      for (const a of alle)
        for (const b of alle)
          if (
            a.ploeg !== b.ploeg &&
            !a.af &&
            !b.af &&
            b.immuun <= 0 &&
            helft(b.h) === a.ploeg &&
            helft(a.h) === a.ploeg &&
            afst(a.h, b.h) < (a.ik ? 1.15 : 0.7)
          )
            tik(a, b);
      for (const s of alle) {
        if (s.af) continue;
        const v = vlag[1 - s.ploeg];
        if (!v.bij && afst(s.h, v.thuis) < 1.4) {
          v.bij = s;
          sfx.checkpoint?.();
          if (!s.ik) {
            s.adem = 1;
            s.hijg = 0;
          }
          /* met de vlag in je hand ben je nooit moe */ if (s.ik) ctx.meld('Je hebt de vlag. Terug naar je eigen kant');
          else {
            roep(s, 'vlag');
            ctx.meld(s.ploeg ? `${s.naam} heeft jullie vlag!` : `${s.naam} heeft de rode vlag`);
          }
        }
        if (v.bij === s && afst(s.h, vlag[s.ploeg].thuis) < 1.8) {
          v.bij = null;
          st.punten[s.ploeg]++;
          if (s.ik) st.gehaald++;
          (s.ploeg ? sfx.bad : sfx.win)?.();
          ctx.meld(s.ploeg ? 'Punt voor rood' : 'Punt voor blauw');
          if (!s.ik) doe(s, 'juich');
          else roep(kinderen[0], 'juich');
        }
      }
      for (const s of alle) ctx.ring(s.h, s.af ? 'wit' : s.ploeg ? 'rood' : 'blauw', s.ik ? 0.65 : 0.5);
      vlag.forEach((v, i) => ctx.vlag(i, plekVlag(i), !!v.bij));
      if (st.t <= 0 || st.punten.some(p => p >= DOEL)) this.einde();
    },
    einde() {
      st.klaar = true;
      const [a, b] = st.punten;
      for (const k of kinderen) {
        k.pad = [];
        if (a >= b === !k.ploeg) doe(k, 'juich');
      }
      ctx.einde({
        kop: a > b ? 'Blauw wint' : b > a ? 'Rood wint' : 'Gelijk',
        rijen: [
          { naam: 'Blauw (jouw ploeg)', tijd: String(a), ik: true },
          { naam: 'Rood', tijd: String(b) },
        ],
        tekst: `Jij haalde ${st.gehaald} keer de vlag en tikte ${st.tikte} keer`,
        punten: Math.min(100, (a > b ? 50 : a === b ? 25 : 10) + st.gehaald * 15 + st.tikte * 5),
        gewonnen: a > b,
      });
    },
    stand: () => ({
      groot: `${st.punten[0]} : ${st.punten[1]}`,
      eenheid: 'blauw, rood',
      t: ik.af
        ? 'Af: terug naar je vlag'
        : vlag[1].bij === ik
          ? 'Breng de vlag thuis'
          : vlag[0].bij
            ? 'Ze hebben jullie vlag'
            : 'Haal de rode vlag',
      s: helft(pl) ? 'Je bent op hun helft, pas op' : 'Op je eigen helft kun jij tikken',
      rij: [['Tijd', klok(st.t)]],
    }),
    markers: () =>
      [0, 1]
        .map(i => ({ ...plekVlag(i), r: 7, c: i ? '#e0342a' : '#2f6fd0', s: '#fff', tx: 'V' }))
        .concat(kinderen.map(k => ({ x: k.h.x, z: k.h.z, r: 4, c: k.ploeg ? '#e0342a' : '#2f6fd0', s: '#122' }))),
    actie() {},
    prompt: () => null,
    muziek: () => ({ naam: 'race', lagen: LAAG(0.7, vlag.some(v => v.bij) ? 1 : 0.3, st.t < 20 ? 1 : 0) }),
    stil: () => st.wacht > 0,
    basis: [A, B],
  };
}
