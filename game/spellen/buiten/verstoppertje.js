// Verstoppertje. Als zoeker tel je met je ogen dicht en zoek je daarna; wie gevonden is rent naar de buut en moet daar nog afgebuut
// (of onderweg getikt) worden. Als verstopper zoek je een plek terwijl de zoeker telt, en sluip je ongezien naar de buut.
import { G, angDiff, clamp } from '../../engine/kern/core.js';
import { say } from '../../engine/leven/actors.js';
import { pl } from '../../engine/speler/player.js';
import { sfx } from '../../engine/geluid/audio.js';
import { klok, LAAG } from '../deel.js';
import { SNEL, stapKind, ga, zet, aangekomen, roep, zegt, doe, afst } from './kind.js';
import { ROEP, kies } from './teksten.js';
import { t } from './taal/index.js';

const TEL = 15,
  ZOEKTIJD = 150,
  VERSTOPTIJD = 100,
  BEREIK = 13,
  HALF = 0.85;
const richting = (a, b) => Math.atan2(-(b.z - a.z), b.x - a.x);

export function verstoppertje(ctx, rol) {
  return rol === 'zoek' ? zoek(ctx) : verstop(ctx);
}

function plekken(ctx, n) {
  const { veld, buut } = ctx;
  let P = veld.plekjes(buut, n + 6);
  // weinig dekking in de wijk: dan staan er een paar struiken meer
  for (let i = veld.struiken.length; (P.length < n + 3 || i < 5) && i < 12; i++) {
    const p = veld.openStuk();
    if (!p) break;
    ctx.struik(p.x, p.z);
    P = veld.plekjes(buut, n + 6);
  }
  while (P.length < n) P.push({ ...veld.los([buut, ...P], 9), dicht: 0 });
  return P;
}

function zoek(ctx) {
  const { veld, kinderen, buut } = ctx,
    P = plekken(ctx, kinderen.length).sort(() => Math.random() - 0.5);
  const st = {
    fase: 'tel',
    t: TEL,
    over: ZOEKTIJD,
    stil: 0,
    hint: 0,
    hintT: 0,
    hintBij: null,
    gluur: 20,
    klaar: false,
    thuis: { x: pl.x, z: pl.z },
  };
  kinderen.forEach((k, i) => Object.assign(k, { plek: P[i], toestand: 'weg', zien: 0, tijd: 0 }));
  ctx.donker(true, t('verstop.nietKijkenJij'));
  const start = () => {
    st.fase = 'zoek';
    ctx.donker(false);
    for (const k of kinderen) {
      zet(k, k.plek, veld);
      k.toestand = 'verstopt';
      k.h.act = 'hurk';
      k.kijk = richting(k.plek, buut) + (Math.random() - 0.5);
      k.h.h = k.kijk;
    }
    say(pl, t('verstop.wieNietWeg'));
    sfx.ok?.();
  };
  const vind = k => {
    k.toestand = 'gevonden';
    k.h.act = undefined;
    k.tijd = ZOEKTIJD - st.over;
    st.stil = 0;
    st.hint = 0;
    st.hintBij = null;
    ga(k, veld.route(k.h, buut));
    k.wacht = 0.7;
    zegt(k, kies(ROEP.gevonden));
    ctx.meld(t('verstop.jeZietEerder', { naam: k.naam }));
    sfx.checkpoint?.();
  };
  const af = (k, hoe) => {
    k.toestand = 'af';
    k.pad = [];
    sfx.ok?.();
    if (hoe === 'buut') {
      say(pl, t('verstop.buut', { naam: k.naam }));
      roep(k, 'afgebuut', 0.7);
    } else zegt(k, kies(ROEP.getikt));
    doe(k, 'schouders');
  };
  const vrij = k => {
    k.toestand = 'vrij';
    k.pad = [];
    k.h.act = undefined;
    zegt(k, kies(ROEP.buutvrij), 3);
    doe(k, 'juich');
    ctx.meld(t('verstop.buutVrij', { naam: k.naam }));
    sfx.bad?.();
  };
  const api = {
    stap(dt) {
      if (st.klaar) return;
      if (st.fase === 'tel') {
        const voor = Math.ceil(st.t);
        st.t -= dt;
        const n = TEL - Math.ceil(st.t) + 1;
        if (Math.ceil(st.t) !== voor) ctx.donker(true, t('verstop.nietKijkenJij'), Math.min(n, TEL));
        if (st.t <= 0) start();
        return;
      }
      st.over -= dt;
      st.stil += dt;
      st.gluur -= dt;
      const ander = kinderen.map(k => k.h),
        oog = { x: pl.x, z: pl.z },
        cam = G.R.cam,
        e = cam.matrixWorld.elements,
        l = Math.hypot(e[8], e[10]) || 1,
        fx = -e[8] / l,
        fz = -e[10] / l;
      for (const k of kinderen) {
        const d = afst(k.h, pl);
        if (k.toestand === 'verstopt' || k.toestand === 'sluipt') {
          const voor = d < 0.1 ? 1 : ((k.h.x - pl.x) * fx + (k.h.z - pl.z) * fz) / d;
          k.zicht =
            (k.zt = (k.zt || 0) - dt) > 0
              ? k.zicht
              : ((k.zt = 0.12),
                d < 16 && voor > 0.8 ? veld.zichtdeel(oog, k.h.x, k.h.z, k.h.act ? 0.75 : 1.2, pl.y + 1.55) : 0);
          k.zien = clamp(k.zien + (k.zicht > 0 ? dt * (0.6 + k.zicht) * (d < 8 ? 2 : 1.1) : -dt), 0, 1);
          if (k.zien >= 1 || (d < 1.8 && veld.zicht(pl.x, pl.z, pl.y + 1.2, k.h.x, k.h.z, k.h.y + 0.7))) vind(k);
        }
        let wil = 0;
        if (k.toestand === 'gevonden') {
          if (k.wacht > 0) k.wacht -= dt;
          else wil = k.adem > 0.2 ? SNEL.sprint * 0.96 : SNEL.ren;
          if (d < 1.15) af(k, 'tik');
          else if (afst(k.h, buut) < 1.2) vrij(k);
        } else if (k.toestand === 'sluipt') {
          wil = afst(k.h, buut) < 9 ? SNEL.sprint : SNEL.loop;
          if (afst(k.h, buut) < 1.2) vrij(k);
          else if (aangekomen(k)) ga(k, veld.route(k.h, buut));
        }
        stapKind(k, dt, wil, veld, ander);
        if (k.toestand === 'gevonden') ctx.ring(k.h, 'rood', 0.55);
      }
      // afbuten: jij bij de buut terwijl een gevonden kind nog onderweg is
      if (Math.hypot(pl.x - buut.x, pl.z - buut.z) < 1.7)
        for (const k of kinderen) if (k.toestand === 'gevonden') af(k, 'buut');
      // ben je ver van de buut, dan waagt iemand het erop
      if (st.gluur <= 0) {
        st.gluur = 14 + Math.random() * 12;
        const k = kinderen
          .filter(k => k.toestand === 'verstopt' && afst(k.h, pl) > 14 && afst(buut, pl) > afst(k.h, buut) + 3)
          .sort(() => Math.random() - 0.5)[0];
        if (k && Math.random() < 0.6) {
          k.toestand = 'sluipt';
          k.h.act = undefined;
          ga(
            k,
            veld.route(k.h, buut, q => {
              const p = veld.punt(q);
              return Math.max(0, 8 - Math.hypot(p.x - pl.x, p.z - pl.z)) * 0.5;
            })
          );
        }
      }
      // vastgelopen: eerst gegiechel, dan een voet die uitsteekt
      st.hintT -= dt;
      const verstopt = kinderen.filter(k => k.toestand === 'verstopt');
      if (st.stil > (st.hint ? 9 : 16) && verstopt.length) {
        st.stil = 0;
        st.hint++;
        const k = verstopt.sort((a, b) => afst(a.h, pl) - afst(b.h, pl))[0];
        if (st.hint === 1) {
          say(k.h, kies(ROEP.verstopt), 4);
          ctx.meld(t('verstop.jeHoortGegiechel'));
        } else {
          st.hintBij = k;
          st.hintT = 6;
          say(k.h, st.hint === 2 ? t('verstop.kraak') : t('verstop.mijnVoet'), 4);
          ctx.meld(
            st.hint === 2
              ? t('verstop.erKraaktIets', { kant: kant(k.h) })
              : t('verstop.erSteektEen', { kant: kant(k.h) })
          );
        }
      }
      if (st.hintBij?.toestand === 'verstopt' && (st.hint > 2 || st.hintT > 0))
        ctx.ring(st.hintBij.h, 'wit', st.hint > 2 ? 0.5 : 1.6);
      if (st.over <= 0 || kinderen.every(k => k.toestand === 'af' || k.toestand === 'vrij')) this.einde();
    },
    einde() {
      st.klaar = true;
      ctx.donker(false);
      const gev = kinderen.filter(k => k.toestand === 'af').length,
        n = kinderen.length,
        tijd = ZOEKTIJD - Math.max(0, st.over);
      for (const k of kinderen) {
        if (k.toestand === 'verstopt' || k.toestand === 'sluipt') {
          k.h.act = undefined;
          say(k.h, t('verstop.hierZatIk'), 5);
          doe(k, 'zwaai');
        }
        k.pad = [];
      }
      ctx.einde({
        kop: gev === n ? t('verstop.iedereenGevondenEn') : gev ? t('verstop.eenPaarWaren') : t('verstop.buutVrijVoor'),
        rijen: kinderen.map(k => ({
          naam: k.naam,
          tijd:
            k.toestand === 'af'
              ? t('verstop.afgebuutNa', { tijd: klok(k.tijd) })
              : k.toestand === 'vrij'
                ? t('verstop.buutVrij2')
                : t('verstop.nietGevonden'),
        })),
        tekst: t('verstop.vanIn', { n: gev, tot: n, tijd: klok(tijd) }),
        punten: Math.round((gev / n) * 85 + (gev === n ? Math.max(0, 15 - tijd / 10) : 0)),
        gewonnen: gev * 2 > n,
      });
    },
    stand() {
      const n = kinderen.filter(k => k.toestand === 'af').length,
        loopt = kinderen.some(k => k.toestand === 'gevonden');
      if (st.fase === 'tel')
        return {
          groot: Math.ceil(st.t),
          eenheid: t('verstop.tellen'),
          t: t('verstop.ogenDicht'),
          s: t('verstop.jeVriendjesZoeken'),
        };
      return {
        groot: klok(st.over),
        eenheid: t('verstop.omTeZoeken'),
        t: loopt ? t('verstop.naarDeBuut') : t('verstop.zoekJeVriendjes'),
        s: loopt ? t('verstop.weesEerderBij') : t('verstop.kijkAchterAutos'),
        rij: [[t('verstop.afgebuut'), t('tik.van', { n, tot: kinderen.length })]],
      };
    },
    markers: () =>
      st.hintBij?.toestand === 'verstopt' && st.hintT > 0
        ? [{ x: st.hintBij.h.x, z: st.hintBij.h.z, r: 7, c: '#ffffff', s: '#122', tx: '?' }]
        : [],
    actie() {
      if (st.fase === 'tel') st.t = Math.min(st.t, 0.1);
    },
    prompt: () => (st.fase === 'tel' ? t('verstop.ikHebTot') : null),
    muziek: () => ({ naam: 'vlucht', lagen: LAAG(0.55, kinderen.some(k => k.toestand === 'gevonden') ? 1 : 0, 0) }),
    stil: () => st.fase === 'tel',
  };
  function kant(p) {
    const a = angDiff(Math.atan2(G.R.cam.matrixWorld.elements[10], -G.R.cam.matrixWorld.elements[8]), richting(pl, p));
    return Math.abs(a) < 0.8
      ? t('verstop.voorJe')
      : Math.abs(a) > 2.3
        ? t('verstop.achterJe')
        : a > 0
          ? t('verstop.linksVanJe')
          : t('verstop.rechtsVanJe');
  }
  return api;
}

function verstop(ctx) {
  const { veld, kinderen, buut } = ctx,
    zoeker = kinderen[0],
    rest = kinderen.slice(1),
    P = plekken(ctx, kinderen.length + 2);
  const st = {
    fase: 'tel',
    t: TEL,
    over: VERSTOPTIJD,
    meter: 0,
    gezien: false,
    klaar: false,
    geteld: 0,
    kijk: 0,
    rondje: 0,
    stil: 0,
    gehurkt: false,
    ooit: false,
    hand: null,
  };
  zet(zoeker, { x: buut.x + 0.9, z: buut.z + 0.3 }, veld);
  zoeker.kijk = richting(zoeker.h, buut);
  zoeker.h.h = zoeker.kijk;
  const vrijPlek = [...P].sort(() => Math.random() - 0.5);
  rest.forEach((k, i) => {
    k.plek = vrijPlek[i];
    k.toestand = 'rent';
    k.zien = 0;
    ga(k, veld.route(k.h, k.plek));
  });
  const wachtrij = () =>
    [...P, ...[0, 1, 2].map(() => veld.los([buut], 10))]
      .map(p => ({ p, w: afst(p, buut) + Math.random() * 18 }))
      .sort((a, b) => a.w - b.w)
      .map(q => q.p);
  let lijst = wachtrij();
  ctx.meld(t('verstop.verstopJeDe'));
  const begin = () => {
    st.fase = 'zoek';
    say(zoeker.h, t('verstop.ikKom'), 3);
    sfx.ok?.();
    for (const k of rest)
      if (k.toestand === 'rent') {
        zet(k, k.plek, veld);
        k.toestand = 'verstopt';
        k.h.act = 'hurk';
      }
  };
  /** ziet de zoeker dit? 0 (nee) tot 1 (vlak voor zijn neus) */
  const ziet = (x, z, hoog) => {
    const d = Math.hypot(x - zoeker.h.x, z - zoeker.h.z);
    if (d > BEREIK) return 0;
    if (d > 1.5 && Math.abs(angDiff(zoeker.h.h, richting(zoeker.h, { x, z }))) > HALF) return 0;
    const deel = veld.zichtdeel(zoeker.h, x, z, hoog, zoeker.h.y + 1.25);
    return deel * (1 - (d / BEREIK) * 0.65);
  };
  const api = {
    stap(dt) {
      if (st.klaar) return;
      const ander = kinderen.map(k => k.h),
        v = pl.v || 0;
      st.stil = v < 0.3 ? st.stil + dt : 0;
      st.gehurkt = st.stil > 0.5;
      pl.act = st.gehurkt ? 'hurk' : undefined;
      if (st.fase === 'tel') {
        const voor = Math.ceil(st.t);
        st.t -= dt;
        if (Math.ceil(st.t) !== voor) {
          const n = TEL - Math.ceil(st.t);
          say(zoeker.h, n <= 10 ? t.lijst('verstop.getal')[n] : String(n), 1.1);
        }
        for (const k of rest) {
          stapKind(k, dt, k.toestand === 'rent' ? SNEL.sprint * 0.9 : 0, veld, ander);
          if (k.toestand === 'rent' && aangekomen(k)) {
            k.toestand = 'verstopt';
            k.h.act = 'hurk';
            k.kijk = richting(k.h, buut);
          }
        }
        stapKind(zoeker, dt, 0, veld, ander);
        ctx.ring(zoeker.h, 'rood', 0.6);
        if (st.t <= 0) begin();
        return;
      }
      st.over -= dt;
      // de zoeker: plek voor plek, en bij elke plek even om zich heen kijken
      let wil = 0;
      if (st.gezien) {
        if (zoeker.wacht > 0) zoeker.wacht -= dt;
        else {
          wil = zoeker.adem > 0.15 ? 5.5 : SNEL.ren;
          if (aangekomen(zoeker)) ga(zoeker, veld.route(zoeker.h, buut));
        }
      } else if (st.kijk > 0) {
        st.kijk -= dt;
        zoeker.kijk = st.basis + Math.sin((st.duur - st.kijk) * 2.4) * 1.5;
        if (st.kijk <= 0) zoeker.kijk = null;
      } else if (st.hand) {
        wil = 2.6;
        if (aangekomen(zoeker)) {
          st.hand = null;
          st.kijk = st.duur = 1.6;
          st.basis = zoeker.h.h;
        }
      } else {
        wil = 2.1;
        if (aangekomen(zoeker)) {
          if (st.rondje) {
            st.kijk = st.duur = 1.8 + Math.random();
            st.basis = zoeker.h.h;
            if (Math.random() < 0.35) roep(zoeker, 'zoeker');
          }
          st.rondje++;
          if (!lijst.length) lijst = wachtrij();
          const p = lijst.shift();
          ga(zoeker, veld.route(zoeker.h, p));
          if (!zoeker.pad.length) st.rondje = 0;
        }
      }
      stapKind(zoeker, dt, wil, veld, ander);
      ctx.ring(zoeker.h, 'rood', 0.6);
      ctx.kegel(zoeker.h, BEREIK, HALF, !st.gezien);
      // ziet of hoort hij jou?
      if (!st.gezien) {
        const s = ziet(pl.x, pl.z, st.gehurkt ? 0.75 : 1.3),
          d = afst(zoeker.h, pl);
        st.meter = clamp(st.meter + (s > 0 ? dt * s * (st.gehurkt ? 1.1 : 2.4) : -dt * 0.45), 0, 1);
        if (v > 3.8 && d < 9 && !st.hand && st.kijk <= 0) {
          st.hand = true;
          ga(zoeker, veld.route(zoeker.h, pl));
          say(zoeker.h, t('verstop.watWasDat'));
        }
        if (st.meter >= 1) {
          st.gezien = st.ooit = true;
          zoeker.wacht = 0.9;
          zoeker.kijk = null;
          zoeker.adem = 1;
          say(zoeker.h, kies(ROEP.gezien), 3);
          ga(zoeker, veld.route(zoeker.h, buut));
          ctx.meld(t('verstop.gezienEerderBij'));
          sfx.bad?.();
        }
      }
      for (const k of rest) {
        let w = 0;
        if (k.toestand === 'verstopt') {
          k.zien = clamp(
            k.zien + (ziet(k.h.x, k.h.z, 0.75) > 0 ? dt * ziet(k.h.x, k.h.z, 0.75) * 1.5 : -dt * 0.4),
            0,
            1
          );
          if (k.zien >= 1) {
            k.toestand = 'gevangen';
            k.h.act = undefined;
            say(zoeker.h, t('verstop.buut', { naam: k.naam }));
            roep(k, 'gevonden');
            ga(k, veld.route(k.h, { x: buut.x - 2, z: buut.z + (k.h.x % 1) * 3 }));
          } else if (st.over < 75 && afst(zoeker.h, buut) > 14 && Math.random() < dt * 0.03) {
            k.toestand = 'sluipt';
            k.h.act = undefined;
            ga(k, veld.route(k.h, buut));
          }
        } else if (k.toestand === 'gevangen') w = SNEL.loop;
        else if (k.toestand === 'sluipt') {
          w = SNEL.sprint * 0.93;
          if (afst(k.h, buut) < 1.2) {
            k.toestand = 'vrij';
            k.pad = [];
            roep(k, 'buutvrij');
            doe(k, 'juich');
          } else if (aangekomen(k)) ga(k, veld.route(k.h, buut));
        }
        stapKind(k, dt, w, veld, ander);
      }
      const bijBuut = Math.hypot(pl.x - buut.x, pl.z - buut.z) < 1.5;
      if (bijBuut) this.einde('vrij');
      else if (st.gezien && afst(zoeker.h, buut) < 1.2) this.einde('afgebuut');
      else if (st.gezien && afst(zoeker.h, pl) < 0.9) this.einde('getikt');
      else if (st.over <= 0 && !st.gezien) this.einde('op');
    },
    einde(hoe = 'op') {
      st.klaar = true;
      pl.act = undefined;
      ctx.kegel(null);
      const win = hoe === 'vrij' || hoe === 'op';
      if (hoe === 'vrij') {
        say(pl, t('verstop.buutVrij3'));
        doe(zoeker, 'schouders');
      } else if (hoe === 'op') {
        say(zoeker.h, kies(ROEP.opgeven), 5);
      } else {
        say(zoeker.h, hoe === 'getikt' ? t('verstop.tikGevonden') : t('verstop.buutJij'), 4);
        doe(zoeker, 'juich');
      }
      for (const k of rest) {
        k.pad = [];
        if (k.toestand === 'verstopt') {
          k.h.act = undefined;
          doe(k, 'zwaai');
        }
      }
      const tijd = VERSTOPTIJD - Math.max(0, st.over);
      ctx.einde({
        kop:
          hoe === 'vrij'
            ? st.ooit
              ? t('verstop.buutVrijOp')
              : t('verstop.buutVrijNooit')
            : hoe === 'op'
              ? t('verstop.nietGevonden2')
              : hoe === 'getikt'
                ? t('verstop.onderwegGetikt')
                : t('verstop.afgebuut'),
        rijen: [
          { naam: t('tik.jij'), tijd: t(win ? 'tik.vrij' : 'verstop.gevonden'), ik: true },
          ...rest.map(k => ({
            naam: k.naam,
            tijd:
              k.toestand === 'gevangen'
                ? t('verstop.gevonden')
                : k.toestand === 'vrij'
                  ? t('verstop.buutVrij2')
                  : t('verstop.nietGevonden'),
          })),
          { naam: zoeker.naam, tijd: t('verstop.zocht') },
        ],
        tekst:
          hoe === 'vrij'
            ? t('verstop.naBijDe', { tijd: klok(tijd) })
            : hoe === 'op'
              ? t('verstop.deZoekerGaf')
              : t('verstop.volgehouden', { tijd: klok(tijd) }),
        punten: hoe === 'vrij' ? (st.ooit ? 75 : 100) : hoe === 'op' ? 80 : Math.round((tijd / VERSTOPTIJD) * 45),
        gewonnen: win,
      });
    },
    stand() {
      if (st.fase === 'tel')
        return {
          groot: Math.ceil(st.t),
          eenheid: t('verstop.tellen'),
          t: t('verstop.verstopJe'),
          s: t('verstop.achterIetsEn'),
        };
      return {
        groot: klok(st.over),
        eenheid: t('verstop.nog'),
        t: st.gezien ? t('verstop.gezienNaarDe') : st.gehurkt ? t('verstop.gehurkt') : t('verstop.uitHetZicht'),
        s: st.gezien ? t('verstop.eerderBijDe') : t('verstop.sluipNaarDe'),
        balk: {
          naam: st.gezien ? t('verstop.betrapt') : t('verstop.gezien'),
          p: st.gezien ? 1 : st.meter,
          kl: st.meter > 0.6 ? '#e0342a' : '#ffb020',
        },
        rij: [[t('verstop.nogVerstopt'), `${rest.filter(k => k.toestand === 'verstopt').length + 1}`]],
      };
    },
    markers: () => [{ x: zoeker.h.x, z: zoeker.h.z, r: 6, c: '#e0342a', s: '#122', tx: 'Z' }],
    actie() {},
    prompt: () => null,
    muziek: () => ({ naam: 'vlucht', lagen: LAAG(0.6, st.meter > 0.1 || st.gezien ? 1 : 0, st.gezien ? 1 : 0) }),
    stil: () => false,
    eigenBalk: true,
  };
  return api;
}
