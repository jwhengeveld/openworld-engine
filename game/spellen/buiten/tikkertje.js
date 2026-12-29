// Tikkertje in drie smaken: gewoon (wie is hem), bevriestikkertje en kettingtikkertje. Met een buut waar je even veilig staat.
import { G } from '../../engine/kern/core.js';
import { say } from '../../engine/leven/actors.js';
import { pl } from '../../engine/speler/player.js';
import { sfx } from '../../engine/geluid/audio.js';
import { klok, LAAG } from '../deel.js';
import { SNEL, stapKind, ga, aangekomen, roep, zegt, doe, afst } from './kind.js';
import { ROEP, kies } from './teksten.js';
import { t as tekst } from './taal/index.js';

export const SOORTEN = () => ({
  tik: tekst('tik.tikkertje'),
  bevries: tekst('tik.bevriestikkertje'),
  ketting: tekst('tik.kettingtikkertje'),
});
const DUUR = { tik: 90, bevries: 100, ketting: 100 };

export function tikkertje(ctx, soort, ikTik) {
  const { veld, kinderen, buut } = ctx,
    ik = { ik: true, naam: tekst('tik.jij'), h: pl };
  const alle = [ik, ...kinderen];
  for (const s of alle) Object.assign(s, { tikker: false, vast: false, hem: 0, immuun: 0, buutT: 0, buutOp: 0 });
  const eerste = ikTik ? ik : kinderen[0];
  eerste.tikker = true;
  const st = {
    t: DUUR[soort],
    wacht: soort === 'tik' && !ikTik ? 4 : 3.5,
    velden: [],
    vt: 0,
    spoor: [],
    klaar: false,
    keten: [eerste],
    tikken: 0,
    gered: 0,
  };
  ctx.meld(ikTik ? tekst('tik.jijBentHem') : tekst('tik.isHemRennen', { naam: eerste.naam }));
  if (!ikTik) zegt(eerste, tekst('tik.eenTweeDrie'));
  else roep(kinderen[1], 'plagen');
  const inBuut = s => Math.hypot(s.h.x - buut.x, s.h.z - buut.z) < 1.5;
  const veilig = s => inBuut(s) && s.buutOp <= 0;

  function tik(van, wie) {
    st.tikken++;
    sfx.checkpoint?.();
    if (soort === 'tik') {
      van.tikker = false;
      wie.tikker = true;
      van.immuun = 3.2;
      st.wacht = 2.2;
      wie.pad = [];
      st.keten = [wie];
      if (wie.ik) {
        ctx.meld(tekst('tik.heeftJeGetikt', { naam: van.naam }));
        zegt(van, kies(ROEP.tik));
      } else {
        if (van.ik) {
          ctx.meld(tekst('tik.isHemWegwezen', { naam: wie.naam }));
          roep(wie, 'getikt');
        } else {
          zegt(van, kies(ROEP.tik));
          ctx.meld(tekst('tik.isHem', { naam: wie.naam }));
        }
      }
    } else if (soort === 'bevries') {
      wie.vast = true;
      wie.pad = [];
      if (wie.h !== pl) wie.h.v = 0;
      if (wie.ik) ctx.meld(tekst('tik.bevrorenWachtTot'));
      else {
        roep(wie, 'vast');
        if (van.ik) ctx.meld(tekst('tik.isBevroren', { naam: wie.naam }));
      }
    } else {
      wie.tikker = true;
      st.keten.push(wie);
      wie.pad = [];
      st.wacht = 1.2;
      if (wie.ik) ctx.meld(tekst('tik.jeZitAan'));
      else {
        roep(wie, 'ketting');
        ctx.meld(tekst('tik.hoortNuBij', { naam: wie.naam }));
      }
    }
  }
  const vrijen = () => alle.filter(s => !s.tikker);
  const doelen = () => vrijen().filter(s => !s.vast && s.immuun <= 0 && !veilig(s));

  function jaag(k, dt, D) {
    k.denk -= dt;
    if (k.denk > 0 && !aangekomen(k)) return;
    k.denk = 0.3;
    if (!D.length) {
      if (aangekomen(k)) ga(k, veld.route(k.h, veld.los([k.h], 8)));
      return;
    } // iedereen veilig: rondlopen
    const V = veld.velden(veld.bij(k.h.x, k.h.z));
    let beste = null,
      bd = 1e9;
    for (const s of D) {
      const d = V.d[veld.bij(s.h.x, s.h.z)] - (s === k.prooi ? 2.5 : 0);
      if (d < bd) {
        bd = d;
        beste = s;
      }
    }
    k.prooi = beste;
    // een stukje vooruit mikken: niet waar hij is, maar waar hij heen rent
    const vx = beste.ik ? pl.vx : Math.cos(beste.h.h) * beste.h.v,
      vz = beste.ik ? pl.vz : -Math.sin(beste.h.h) * beste.h.v,
      t = Math.min(0.8, afst(k.h, beste.h) / 10);
    let dx = beste.h.x + vx * t,
      dz = beste.h.z + vz * t;
    if (!veld.isVrij(dx, dz)) {
      dx = beste.h.x;
      dz = beste.h.z;
    }
    ga(k, veld.pad(V, veld.bij(dx, dz)));
  }
  /** weg van de tikkers: kies uit een handvol plekken die waar zij ver moeten lopen en jij niet, zonder langs hen te gaan */
  function vlucht(k, dt, T) {
    k.denk -= dt;
    if (k.denk > 0 && !aangekomen(k)) return;
    k.denk = 0.35 + Math.random() * 0.15;
    const tv = st.velden,
      td = q => {
        let m = 60;
        for (const V of tv) m = Math.min(m, V.d[q]);
        return m;
      };
    const hier = veld.bij(k.h.x, k.h.z),
      nu = td(hier);
    if (soort === 'bevries') {
      // iemand losmaken als de tikker niet in de weg staat
      const vast = vrijen()
        .filter(s => s.vast)
        .sort((a, b) => afst(a.h, k.h) - afst(b.h, k.h))[0];
      if (vast && td(veld.bij(vast.h.x, vast.h.z)) > Math.max(6, afst(k.h, vast.h) * 0.7) && nu > 4) {
        k.rust = false;
        ga(k, veld.route(k.h, vast.h));
        return;
      }
    }
    if (nu > 17) {
      k.rust = true;
      if (aangekomen(k) && Math.random() < 0.25)
        ga(
          k,
          veld.route(
            k.h,
            veld.los(
              T.map(t => t.h),
              12
            )
          )
        );
      if (tv.length && T[0]) k.kijk = Math.atan2(-(T[0].h.z - k.h.z), T[0].h.x - k.h.x);
      roep(k, 'plagen', 0.06);
      return;
    }
    k.rust = false;
    const V = veld.velden(hier, q => {
      const d = td(q);
      return d < 7 ? (7 - d) * 0.9 : 0;
    });
    let best = hier,
      bs = -1e9;
    const kandidaten = [k.doelvak ?? hier];
    for (let i = 0; i < 45; i++) kandidaten.push(veld.cellen[(Math.random() * veld.cellen.length) | 0]);
    if (k.buutOp <= 0) kandidaten.push(veld.bij(buut.x, buut.z));
    const buutVak = veld.bij(buut.x, buut.z);
    for (const q of kandidaten) {
      if (V.d[q] >= 1e9) continue;
      let open = 0;
      for (const o of [-1, 1, -veld.N, veld.N, -2, 2, -2 * veld.N, 2 * veld.N]) open += veld.vrij[q + o] || 0;
      let s = Math.min(td(q), 28) - V.d[q] * 0.55 + open * 0.5 + (q === k.doelvak ? 2 : 0);
      if (q === buutVak && k.buutOp <= 0 && V.d[q] < nu) s += 14;
      if (s > bs) {
        bs = s;
        best = q;
      }
    }
    k.doelvak = best;
    ga(k, veld.pad(V, best));
  }

  return {
    stap(dt) {
      if (st.klaar) return;
      if (st.wacht > 0) st.wacht -= dt;
      else st.t -= dt;
      for (const s of alle) {
        if (s.immuun > 0) s.immuun -= dt;
        if (inBuut(s) && !s.tikker) {
          if (s.buutOp <= 0) {
            if (!s.buutT) {
              if (s.ik) ctx.meld(tekst('tik.buutVijfTellen'));
              else roep(s, 'buut', 0.5);
            }
            s.buutT += dt;
            if (s.buutT > 5) {
              s.buutOp = 9;
              if (s.ik) ctx.meld(tekst('tik.jeBuutTijd'));
            }
          }
        } else {
          s.buutT = 0;
          s.buutOp -= dt;
        }
        if (soort === 'tik' && s.tikker && st.wacht <= 0) s.hem += dt;
      }
      const T = alle.filter(s => s.tikker);
      st.vt -= dt;
      if (st.vt <= 0) {
        st.vt = 0.3;
        st.velden = T.map(t => veld.velden(veld.bij(t.h.x, t.h.z)));
      }
      const ander = alle.map(s => s.h);
      // de ketting: de eerste jaagt, de rest loopt in zijn spoor
      const kop = st.keten[0];
      if (soort === 'ketting') {
        const s = st.spoor,
          l = s[s.length - 1];
        if (!l || Math.hypot(l.x - kop.h.x, l.z - kop.h.z) > 0.35) {
          s.push({ x: kop.h.x, z: kop.h.z });
          if (s.length > 80) s.shift();
        }
      }
      for (const k of kinderen) {
        let wil = 0;
        k.kijk = null;
        if (k.vast || (k.tikker && st.wacht > 0)) {
          k.pad = [];
        } else if (soort === 'ketting' && k.tikker && k !== kop) {
          const i = st.keten.indexOf(k);
          let rest = i * 1.15,
            p = kop.h;
          for (let j = st.spoor.length - 1; j >= 0 && rest > 0; j--) {
            const q = st.spoor[j];
            rest -= Math.hypot(q.x - p.x, q.z - p.z);
            p = q;
          }
          if (afst(k.h, p) > 5) {
            k.denk -= dt;
            if (k.denk <= 0) {
              k.denk = 0.4;
              ga(k, veld.route(k.h, p));
            }
          } else ga(k, [{ x: p.x, z: p.z }]);
          wil = afst(k.h, p) > 1.6 ? SNEL.sprint : Math.min(SNEL.ren, afst(k.h, p) * 3);
        } else if (k.tikker) {
          jaag(k, dt, doelen());
          const p = k.prooi;
          wil = p && afst(k.h, p.h) < 11 ? SNEL.sprint : SNEL.ren;
          if (soort === 'ketting') wil *= 0.93;
          if (soort === 'bevries') wil *= 1.02;
        } else {
          vlucht(k, dt, T);
          const bij = Math.min(...T.map(t => afst(t.h, k.h)), 99);
          wil = k.rust ? SNEL.loop : bij < 7 ? SNEL.sprint * 0.97 : SNEL.ren;
          if (inBuut(k) && veilig(k) && bij < 9) {
            wil = 0;
            k.pad = [];
          }
        }
        stapKind(k, dt, wil, veld, ander);
        if (st.wacht > 0 && k.tikker) k.h.v = 0;
      }
      // aanraken
      if (st.wacht <= 0)
        for (const t of T)
          for (const s of alle) {
            if (s.tikker || s.vast || s.immuun > 0 || veilig(s) || !t.tikker) continue;
            if (afst(t.h, s.h) < (t.ik ? 1.15 : 0.85) && Math.abs(t.h.y - s.h.y) < 1.5) tik(t, s);
          }
      if (soort === 'bevries')
        for (const s of alle)
          if (s.vast)
            for (const r of alle)
              if (r !== s && !r.vast && !r.tikker && afst(r.h, s.h) < (r.ik ? 1.2 : 0.95)) {
                s.vast = false;
                s.immuun = 2.5;
                st.gered++;
                sfx.ok?.();
                if (s.ik) ctx.meld(tekst('tik.maaktJeLos', { naam: r.naam }));
                else {
                  roep(s, 'los');
                  if (r.ik) ctx.meld(tekst('tik.jeHebtOntdooid', { naam: s.naam }));
                }
                break;
              }
      if (!ik.tikker && doelen().length === 1 && Math.random() < dt * 0.1 && kinderen.some(k => k.tikker))
        say(kinderen.find(k => k.tikker).h, tekst('tik.waarGaJe'));
      const over = vrijen().filter(s => !s.vast);
      if ((soort === 'bevries' && !over.length) || (soort === 'ketting' && vrijen().length <= 1) || st.t <= 0)
        this.einde();
      // ringen
      for (const s of alle)
        if (s.tikker) ctx.ring(s.h, 'rood', s.ik ? 0.75 : 0.6);
        else if (s.vast) ctx.ring(s.h, 'blauw', 0.7);
        else if (s.immuun > 0) ctx.ring(s.h, 'wit', 0.5);
    },
    einde() {
      st.klaar = true;
      for (const k of kinderen) {
        k.pad = [];
        if (!k.vast) doe(k, 'juich');
      }
      if (soort === 'tik') {
        const L = [...alle].sort((a, b) => a.hem - b.hem),
          plek = L.indexOf(ik),
          wie = alle.find(s => s.tikker);
        return ctx.einde({
          kop:
            wie === ik
              ? tekst('tik.jijBentHemGebleven')
              : plek === 0
                ? tekst('tik.jijWasHet')
                : tekst('tik.bleefZittenMet', { naam: wie.naam }),
          rijen: L.map(s => ({
            naam: s.naam,
            tijd: tekst('tik.tijdHem', { tijd: klok(s.hem) }),
            ik: s.ik,
            kleur: s.ik ? [1, 1, 1] : s.kleur,
          })),
          tekst: tekst('tik.keerGetiktWie', { n: st.tikken }),
          punten: Math.max(10, 100 - plek * 15 - (wie === ik ? 30 : 0)),
          gewonnen: wie !== ik && plek < 2,
        });
      }
      const vast = vrijen().filter(s => s.vast),
        vrij = vrijen().filter(s => !s.vast);
      if (soort === 'bevries') {
        const tw = !vrij.length,
          win = ik.tikker ? tw : !tw;
        const rest = DUUR.bevries - st.t;
        return ctx.einde({
          kop: tw
            ? ik.tikker
              ? tekst('tik.iedereenStaatStil')
              : tekst('tik.allesBevroren')
            : ik.tikker
              ? tekst('tik.zeWarenTe')
              : tekst('tik.nietIngevroren'),
          rijen: vrijen().map(s => ({ naam: s.naam, tijd: tekst(s.vast ? 'tik.bevroren' : 'tik.vrij'), ik: s.ik })),
          tekst: ik.tikker
            ? tekst('tik.vanBevrorenIn', { n: vast.length, tot: vrijen().length, tijd: klok(rest) })
            : tekst('tik.jeHebtKeer', { n: st.gered }),
          punten: ik.tikker ? (tw ? 100 : vast.length * 18) : win ? (ik.vast ? 60 : 100) : 25 + st.gered * 10,
          gewonnen: win,
        });
      }
      const n = vrijen().length,
        win = ikTik ? n === 0 || (n === 1 && st.t > 0) : !ik.tikker;
      return ctx.einde({
        kop: ikTik
          ? n <= 1
            ? tekst('tik.deKettingIs')
            : tekst('tik.zeZijnOntsnapt')
          : !ik.tikker
            ? n === 1
              ? tekst('tik.jijBleefAls')
              : tekst('tik.jijBentNiet')
            : tekst('tik.gevangenInDe'),
        rijen: [
          ...st.keten.map((s, i) => ({
            naam: s.naam,
            tijd: i ? tekst('tik.schakel', { nr: i + 1 }) : tekst('tik.begon'),
            ik: s.ik,
          })),
          ...vrijen().map(s => ({ naam: s.naam, tijd: tekst('tik.vrij'), ik: s.ik })),
        ],
        tekst: tekst('tik.kettingVan', { n: st.keten.length }),
        punten: ikTik ? Math.min(100, (st.keten.length - 1) * 25) : win ? 100 : Math.round(DUUR.ketting - st.t),
        gewonnen: win,
      });
    },
    stand() {
      const T = alle.filter(s => s.tikker),
        n = vrijen();
      return {
        groot: klok(st.t, false),
        eenheid: SOORTEN()[soort].toLowerCase(),
        t: ik.vast
          ? tekst('tik.bevroren2')
          : ik.tikker
            ? tekst('tik.jijBentHem2')
            : soort === 'ketting'
              ? tekst('tik.blijfVrij')
              : tekst('tik.isHem', { naam: T[0].naam }),
        s: ik.vast
          ? tekst('tik.wachtOpEen')
          : ik.tikker
            ? tekst('tik.renTegenIemand')
            : ik.buutOp > 0
              ? tekst('tik.buutIsEven')
              : tekst('tik.rodeKringIs'),
        rij:
          soort === 'tik'
            ? [[tekst('tik.jijWasHem'), klok(ik.hem)]]
            : soort === 'bevries'
              ? [[tekst('tik.vrij2'), tekst('tik.van', { n: n.filter(s => !s.vast).length, tot: n.length })]]
              : [[tekst('tik.vrij2'), n.length]],
      };
    },
    markers: () =>
      alle
        .filter(s => !s.ik)
        .map(s => ({ x: s.h.x, z: s.h.z, r: 4, c: s.tikker ? '#e0342a' : s.vast ? '#4aa3ff' : '#ffffff', s: '#122' })),
    /** E: een uitval, iets verder dan je arm lang is */
    actie() {
      if (!ik.tikker || st.wacht > 0) return;
      const s = doelen().find(s => s !== ik && afst(s.h, pl) < 2);
      if (s) tik(ik, s);
    },
    prompt: () =>
      ik.tikker && st.wacht <= 0 && doelen().some(s => s !== ik && afst(s.h, pl) < 2.4) ? tekst('tik.tik') : null,
    muziek: () => ({ naam: 'race', lagen: LAAG(0.7, st.t < 30 ? 1 : 0.4, st.t < 10 ? 1 : 0) }),
    stil: () => !!ik.vast,
  };
}
