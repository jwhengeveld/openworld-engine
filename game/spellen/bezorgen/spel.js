// Bezorgen: krantenwijk, pakketten en maaltijden in de echte straten. Elke dienst in een eigen bestand; hier alleen de ingang.
import { G } from '../../engine/kern/core.js';
import { pl, place } from '../../engine/speler/player.js';
import { input } from '../../engine/kern/input.js';
import { haak } from '../../engine/kern/haken.js';
import { zetLive } from '../../engine/kern/live.js';
import { addMoney } from '../../engine/kern/voortgang.js';
import { setWeather, setSeason } from '../../engine/beeld/sky.js';
import { ui } from '../../engine/kern/melding.js';
import { nearest, FEET } from '../../engine/wereld/net.js';
import { sluitUitslag } from '../uitslag.js';
import { klok, LAAG } from '../deel.js';
import { B, LENGTES, VOLGORDE, boek, open, volgende, sterren, voertuigWeg, opFiets } from './basis.js';
import { bouw, wis } from './beeld.js';
import { wisScherm, bijKnop, sluitPlan } from './scherm.js';
import { krant } from './krant.js';
import { pakket } from './pakket.js';
import { maaltijd } from './maaltijd.js';
import { DIENSTNAAM } from './teksten.js';
import { beginBij } from '../start/start.js';
import { t as tekst } from './taal/index.js';

const DIENST = { krant, pakket, maaltijd },
  UUR = { krant: 6.9, pakket: 13, maaltijd: 19.3 };
const UITLEG = {
  get krant() {
    return tekst('spel.vroegOpDe');
  },
  get pakket() {
    return tekst('spel.kiesJeRonde');
  },
  get maaltijd() {
    return tekst('spel.neemBestellingenAan');
  },
};
let afmelden = [],
  wissel = 0;
const nu = () => DIENST[B.dienst];

async function begin() {
  const mijn = ++B.beurt,
    d = nu();
  B.fase = 'laden';
  input.enabled = true;
  const uit = await d.begin(mijn);
  if (mijn !== B.beurt) return;
  if (uit !== true) {
    if (typeof uit === 'string') {
      ui.toast(uit, 'bz-weinig');
      G.kiesSpel('bezorgen', () => G.switchMode('vrij'));
    }
    return;
  }
  if (B.fase === 'laden') B.fase = 'rit';
}

export default {
  id: 'bezorgen',
  get naam() {
    return tekst('spel.naam');
  },
  get desc() {
    return tekst('spel.desc');
  },
  tekening: 'M3 8l9-5 9 5v9l-9 5-9-5V8zM3 8l9 5 9-5M12 13v9M7.5 5.5l9 5',
  css: true,
  reizen: () => (B.fase === 'rit' || B.fase === 'plan' ? tekst('spel.tijdensJeDienst') : ''),
  instellingen: [
    {
      sleutel: 'dienst',
      get naam() {
        return tekst('spel.dienst');
      },
      std: volgende,
      onthoud: false,
      opties: () =>
        VOLGORDE.map((d, i) => ({
          w: d,
          t: DIENSTNAAM[d],
          sub: boek().ster[d] ? `${sterren(boek().ster[d])}  ${UITLEG[d]}` : UITLEG[d],
          uit: open(d) ? undefined : tekst('spel.rondEerstAf', { dienst: DIENSTNAAM[VOLGORDE[i - 1]].toLowerCase() }),
        })),
      rooster: true,
    },
    {
      sleutel: 'fiets',
      get naam() {
        return tekst('spel.waarop');
      },
      std: 'fiets',
      toon: w => w.dienst === 'krant',
      opties: [
        {
          w: 'fiets',
          get t() {
            return tekst('spel.fiets');
          },
        },
        {
          w: 'scooter',
          get t() {
            return tekst('spel.scooter');
          },
        },
      ],
    },
    {
      sleutel: 'scooter',
      get naam() {
        return tekst('spel.waarop');
      },
      std: 'scooter',
      toon: w => w.dienst === 'maaltijd',
      opties: [
        {
          w: 'scooter',
          get t() {
            return tekst('spel.scooter');
          },
        },
        {
          w: 'fiets',
          get t() {
            return tekst('spel.fiets');
          },
        },
      ],
    },
    {
      sleutel: 'lengte',
      get naam() {
        return tekst('spel.lengte');
      },
      std: 'gewoon',
      opties: () => LENGTES.map(l => ({ w: l, t: tekst('lengte.' + l) })),
    },
    {
      ...beginBij('zelf', { gewoon: () => tekst('spel.ergens') }),
      get naam() {
        return tekst('spel.buurt');
      },
    },
  ],
  record(w) {
    const r = boek().best[`${w.dienst}-${w.lengte}`];
    return r ? tekst('spel.besteRonde', { tijd: klok(r.t), e: r.euro }) : '';
  },
  bouw(scene) {
    bouw(scene);
    bijKnop(() => {
      const d = nu();
      if (B.dienst === 'krant') d.gooi();
      else d.knop();
    });
  },
  start(w) {
    const k = w || B.keus || { dienst: volgende() };
    B.dienst = k.dienst && open(k.dienst) ? k.dienst : volgende();
    B.lengte = k.lengte || 'gewoon';
    B.voer = B.dienst === 'krant' ? k.fiets || 'fiets' : k.scooter || 'scooter';
    B.keus = { ...k, dienst: B.dienst };
    delete B.keus.verder;
    Object.assign(B, { aan: true, t: 0, T: 1, verdiend: 0, reeks: 0, besteReeks: 0, uur: null });
    /** nog een keer, of door naar de volgende dienst */ B.opnieuw = d => {
      B.keus = { ...B.keus, dienst: d };
      G.switchMode('bezorgen');
    };
    zetLive(false);
    G.hour = UUR[B.dienst];
    setSeason('zomer', true);
    setWeather(B.dienst === 'maaltijd' ? 'wolken' : 'helder', true);
    G.crowd = (G.set.crowd ?? 1) * (B.dienst === 'krant' ? 0.3 : 0.75);
    afmelden = [haak('toets', c => !ui.open && !!nu().toets(c), true), haak('botsing', v => nu().bots?.(v))];
    /* op de fiets en de scooter is E van de bezorger: de melding om af te stappen hoort er dan niet bij */ document.body.classList.toggle(
      'bz-fiets',
      B.dienst !== 'pakket'
    );
    document.body.classList.toggle('bz-eten', B.dienst === 'maaltijd');
    if (!w?.verder) begin();
  },
  /** halverwege: de stand van de ronde; de dienst zelf schrijft op wat er in de straten staat */
  bewaar() {
    if (!B.aan || B.fase === 'klaar') return null;
    if (B.fase === 'laden' || pl.reis) return undefined;
    const ronde = nu().bewaar();
    if (!ronde) return undefined;
    return {
      keus: { dienst: B.dienst, lengte: B.lengte, fiets: B.voer, scooter: B.voer },
      verdiend: Math.round(B.verdiend * 100) / 100,
      reeks: B.reeks,
      besteReeks: B.besteReeks,
      t: Math.round(B.t * 10) / 10,
      T: B.T,
      ronde,
    };
  },
  hervatTekst: o => {
    const wat =
      { krant: tekst('krant.kranten'), pakket: tekst('spel.pakketten'), maaltijd: tekst('spel.eten') }[
        o.keus?.dienst
      ] || tekst('spel.deFiets');
    return tekst(o.ronde ? 'spel.halverwege' : 'spel.nieuweRonde', { wat });
  },
  async hervat({ keus, verdiend, reeks, besteReeks, t, T, ronde }) {
    if (!VOLGORDE.includes(keus?.dienst) || !open(keus.dienst)) return false;
    this.stop();
    this.start({ ...keus, lengte: LENGTES.includes(keus.lengte) ? keus.lengte : 'gewoon', verder: true });
    const euro = Math.min(200, Math.max(0, +verdiend || 0));
    if (ronde && Number.isFinite(t) && Number.isFinite(T) && T > 0) {
      const mijn = ++B.beurt;
      B.fase = 'laden';
      input.enabled = true;
      Object.assign(B, { t, T, verdiend: euro, reeks: reeks | 0, besteReeks: besteReeks | 0 });
      let goed = false;
      try {
        goed = await nu().hervat(ronde, mijn);
      } catch (e) {
        console.warn('bezorgen verdergaan', e);
      }
      if (mijn !== B.beurt) return;
      if (goed) {
        if (B.fase === 'laden') B.fase = 'rit';
        ui.toast(tekst('spel.verderMetJe', { dienst: DIENSTNAAM[B.dienst].toLowerCase() }), 'bz-verder');
        return;
      }
      Object.assign(B, { t: 0, T: 1, verdiend: 0, reeks: 0, besteReeks: 0 });
    }
    // de ronde is niet terug te halen (een oudere stand): je krijgt wat je al verdiend had, en dezelfde dienst begint opnieuw
    const uit = Math.round(euro);
    if (uit) addMoney(uit);
    ui.toast(
      (uit ? tekst('spel.afgerekend', { e: uit }) + ' ' : '') +
        tekst('spel.begintOpnieuw', { dienst: DIENSTNAAM[keus.dienst] }),
      'bz-verder'
    );
    begin();
  },
  stop() {
    if (!B.aan) return;
    B.aan = false;
    B.fase = 'uit';
    B.beurt++;
    afmelden.forEach(f => f());
    afmelden = [];
    for (const d of Object.values(DIENST)) d.eind();
    document.body.classList.remove('bz-fiets', 'bz-eten');
    sluitUitslag();
    wisScherm();
    wis();
    voertuigWeg();
    input.enabled = true;
  },
  stap(dt) {
    if (!B.aan || pl.reis) return;
    // de klok van de stad blijft staan op het uur van je dienst, anders is het middag voor de laatste krant
    B.uur ??= G.hour;
    G.hour = B.uur + B.t / 900;
    if (B.fase === 'rit') {
      B.t += dt;
      this.terugOpDeFiets(dt);
    }
    nu().stap(dt);
  },
  /** in het water of toch afgestapt: even later zit je weer op de fiets, op het dichtstbijzijnde pad */
  terugOpDeFiets(dt) {
    if (B.dienst === 'pakket' || pl.mode !== 'walk') {
      wissel = 0;
      return;
    }
    if ((wissel += dt) < 1.5) return;
    wissel = 0;
    const q = nearest(pl.x, pl.z, FEET, 80) || nearest(pl.x, pl.z, () => true, 200);
    if (q) opFiets(q.x, q.z, q.h);
  },
  actieAltijd: true,
  actieE() {
    if (!B.aan) return false;
    if (B.fase === 'laden' || B.fase === 'plan') return true;
    if (B.dienst === 'krant') {
      nu().gooi();
      return true;
    }
    return nu().actie();
  },
  stand() {
    return B.fase === 'laden'
      ? { t: DIENSTNAAM[B.dienst], s: tekst('spel.deRondeWordt') }
      : B.fase === 'rit' || B.fase === 'plan'
        ? nu().stand()
        : null;
  },
  keuzes: () => [
    {
      kop: tekst('spel.naam'),
      opties: [
        ...(B.fase === 'rit'
          ? [...(nu().keuzes?.() || []), { t: tekst('spel.stoppenEnAfrekenen'), f: () => nu().klaar(false) }]
          : []),
        { t: tekst('spel.andereWijk'), f: () => G.switchMode('bezorgen') },
      ],
    },
  ],
  markers: () => (B.aan && B.fase !== 'klaar' ? nu().markers() : []),
  prompt: () => (B.aan ? nu().prompt?.() : null),
  knop: () => (B.dienst === 'krant' ? tekst('krant.gooi') : tekst('spel.actie')),
  muziek: () => ({ naam: 'vlucht', lagen: LAAG(0.5, B.T - B.t < 30 && B.fase === 'rit' ? 0.8 : 0) }),
  hulp: m => (B.aan ? nu().hulp(m) : null),
};
