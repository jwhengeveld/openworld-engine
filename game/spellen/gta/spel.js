// De geheime modus: de hele stad zonder regels, met wapens (../actie/combat.js) en politie die je achternazit (../actie/politie.js). Gaat alleen open met de code.
// Het spel: zolang je gezocht wordt loopt je buit op (klussen.js geeft er meer). Schud je ze af, dan is hij binnen; word je gepakt of uitgeschakeld, dan is de ronde voorbij.
import { STAD, sleutel } from '../../engine/kern/stad.js';
import { G, ground } from '../../engine/kern/core.js';
import { START, pl, leave, enterCar, place } from '../../engine/speler/player.js';
import { cars, makeCar } from '../../engine/leven/actors.js';
import { ui } from '../../engine/kern/melding.js';
import { nearest, CARS } from '../../engine/wereld/net.js';
import { stelen } from '../actie/stelen.js';
import { sfx } from '../../engine/geluid/audio.js';
import { S as beurs, addMoney } from '../../engine/kern/voortgang.js';
import { resetCombat, selectWeapon, combat } from '../actie/combat.js';
import { politieHaken, klimOp, wanted, zoektNog, zoek, resetPolitie } from '../actie/politie.js';
import { toonUitslag, sluitUitslag } from '../uitslag.js';
import { politieKeus, klok } from '../deel.js';
import {
  klussen,
  bouwKlussen,
  nieuwePunten,
  stopKlus,
  bijPunt,
  puntTekst,
  neemKlus,
  stapKlussen,
  klusRegel,
  klusPunten,
  dichtsteKlus,
} from './klussen.js';
import { zorgPlekken } from '../vrij/ontdek.js';

/** de ronde: zak = buit die je nog kunt verliezen, binnen = veilig, vlucht = tellen dat je nu gezocht wordt */
export const gta = {
  zak: 0,
  binnen: 0,
  vlucht: 0,
  langst: 0,
  sterren: 0,
  gedaan: 0,
  reeks: 0,
  inZicht: 0,
  uit: false,
  ronde: 0,
  uitgelegd: false,
};
/** met een punt of komma tussen de duizendtallen, naar de taal */
const euro = n => geld(0).replace('0', getal(Math.round(n), 0, true));
const factor = () => 1 + Math.min(4, gta.reeks) * 0.25;
const record = () => {
  try {
    return +localStorage.getItem(sleutel('gta-record')) || 0;
  } catch {
    return 0;
  }
};
let wacht = 0,
  auto = null;

function nieuweRonde() {
  Object.assign(gta, {
    zak: 0,
    binnen: 0,
    vlucht: 0,
    langst: 0,
    sterren: 0,
    gedaan: 0,
    reeks: 0,
    inZicht: 0,
    uit: false,
  });
  gta.ronde++;
  resetPolitie();
  resetCombat(true);
  selectWeapon(0);
  combat.uit = false;
  stopKlus();
}

/** de ronde is voorbij: eerst een groot moment, dan de uitslag */
function einde(kop, waarom, kosten, gewond) {
  if (gta.uit) return;
  gta.uit = true;
  const ronde = gta.ronde,
    kwijt = gta.zak,
    oud = record(),
    ster = gta.sterren;
  gta.zak = 0;
  if (gta.binnen > oud)
    try {
      localStorage.setItem(sleutel('gta-record'), Math.round(gta.binnen));
    } catch {}
  stopKlus(false);
  G.big?.(
    kop,
    t(!kosten ? 'einde.kwijt' : gewond ? 'einde.kwijtZiekenhuis' : 'einde.kwijtBoete', {
      waarom,
      buit: euro(kwijt),
      kosten: euro(kosten || 0),
    }),
    'cop'
  );
  G.slowMo?.(0.35, 1.2);
  sfx.bad?.();
  resetPolitie();
  clearTimeout(wacht);
  wacht = setTimeout(() => {
    if (G.gameMode !== 'gta' || gta.ronde !== ronde) return;
    toonUitslag({
      kop,
      baan: waarom,
      rijen: [
        { naam: t('spel.buitBinnengebracht'), tijd: euro(gta.binnen), ik: true },
        { naam: t('spel.buitKwijt'), tijd: euro(kwijt) },
        { naam: gewond ? t('spel.ziekenhuisrekening') : t('spel.boete'), tijd: euro(kosten) },
        { naam: t('spel.langsteVlucht'), tijd: klok(gta.langst) },
        { naam: t('spel.meesteSterren'), tijd: t('spel.van', { n: ster }) },
        { naam: t('spel.klussenGehaald'), tijd: String(gta.gedaan) },
      ],
      tekst:
        gta.binnen > oud
          ? oud
            ? t('spel.nieuwRecordHet', { e: euro(oud) })
            : t('spel.jeEersteRecord')
          : oud
            ? t('spel.jeRecordIs', { e: euro(oud) })
            : t('spel.schudDePolitie'),
      knoppen: [
        [
          t('spel.nieuweRonde'),
          () => {
            if (gewond) {
              if (pl.mode !== 'walk') leave(true);
              place(START[0], START[1]);
            }
            nieuweRonde();
          },
        ],
      ],
    });
  }, 2200);
}
import { WEAPONS } from '../actie/wapens.js';
import { setPolitieEnabled } from '../actie/politie.js';
import { WIE, politie, beginBij } from '../start/start.js';
import { wegNaast } from '../kaart/reizen.js';
import { geld, getal } from '../../engine/kern/taal/taal.js';
import { t } from './taal/index.js';
/** een snelle auto op de weg naast je, met jou achter het stuur */
function sportauto() {
  if (gta.uit) return;
  if (pl.mode !== 'walk') leave(true);
  if (auto && !auto.driven) cars.del(auto);
  const q = wegNaast() || nearest(pl.x, pl.z, CARS, 60),
    x = q?.x ?? pl.x,
    z = q?.z ?? pl.z;
  auto = makeCar({
    type: 'mustang',
    col: [0.78, 0.03, 0.03],
    x,
    z,
    y: ground(x, z, pl.y + 2).h,
    h: q?.h ?? pl.h,
    state: 'park',
    gestolen: true,
  });
  cars.add(auto);
  enterCar(auto);
  pl.fp = false;
}

export default {
  regels: { autos: stelen, breekt: true },
  tekening: 'M12 3l2.7 5.8 6.300.800-4.600 4.300 1.200 6.200L12 17l-5.6 3.1 1.200-6.200L3 9.6l6.300-.8z',
  id: 'gta',
  geheim: true,
  politie: true,
  hp: true,
  css: true,
  get naam() {
    return t('spel.zonderRegels', { stad: STAD.naam });
  },
  get desc() {
    return t('spel.deHeleStad');
  },
  bouw: bouwKlussen,
  instellingen: [
    {
      sleutel: 'begin',
      get naam() {
        return t('spel.hoeBeginJe');
      },
      std: 'voet',
      opties: [
        {
          w: 'voet',
          get t() {
            return t('spel.teVoet');
          },
        },
        {
          w: 'auto',
          get t() {
            return t('spel.inEenSportauto');
          },
        },
      ],
    },
    {
      sleutel: 'wapen',
      get naam() {
        return t('spel.wapenInDe');
      },
      std: 0,
      opties: () => WEAPONS.map((q, i) => ({ w: i, t: q.naam })),
    },
    beginBij('voet'),
    politie(() => (G.set.politie === false ? 'uit' : 'aan')),
    WIE,
  ],
  record: () => (record() ? t('spel.meesteBuitBinnen', { e: euro(record()) }) : ''),
  start(w = {}) {
    if (pl.mode === 'tram' || pl.mode === 'plane') leave(true);
    sluitUitslag();
    gta.uitgelegd = false;
    nieuweRonde();
    if (w.politie) setPolitieEnabled(w.politie === 'aan');
    if (w.wapen) selectWeapon(w.wapen);
    if (w.begin === 'auto') sportauto();
    politieHaken.gepakt = (ster, boete) => {
      einde(t('spel.aangehouden'), t('spel.gepakt', { n: ster }), boete);
      return true;
    };
    politieHaken.ontsnapt = (ster, bel) => {
      const n = gta.zak;
      gta.binnen += n;
      gta.zak = 0;
      gta.vlucht = 0;
      return t('spel.buitIsBinnen', { buit: euro(n), e: euro(bel) });
    };
    // klussen achter elkaar zonder gepakt te worden betalen steeds beter: een kwart erbij per klus, tot het dubbele
    klussen.klaar = (basis, naam) => {
      const loon = Math.round((basis * factor()) / 10) * 10;
      gta.reeks++;
      if (!G.politieEnabled) return void G.big?.(t('spel.gelukt', { naam }), t('spel.zonderPolitieLevert'), 'win');
      gta.zak += loon;
      gta.gedaan++;
      sfx.win?.();
      const volgende = factor() > 1 ? '. ' + t('spel.volgendeMeer', { p: Math.round((factor() - 1) * 100) }) : '';
      G.big?.(
        t('spel.gelukt', { naam }),
        (wanted() > 0 ? t('spel.erbijSchudZe', { e: euro(loon) }) : t('spel.erbij', { e: euro(loon) })) + volgende,
        'win'
      );
      if (wanted() <= 0) {
        gta.binnen += gta.zak;
        gta.zak = 0;
      }
    };
    zorgPlekken().then(() => {
      if (G.gameMode === 'gta' && !klussen.nu && !gta.uit) nieuwePunten();
    });
    ui.toast(document.querySelector('.touch') ? t('spel.neemEenKlus') : t('spel.neemEenKlusAan'), 'mode');
  },
  stop() {
    clearTimeout(wacht);
    politieHaken.gepakt = politieHaken.ontsnapt = null;
    klussen.klaar = null;
    if (gta.ronde) {
      stopKlus(false);
      sluitUitslag();
    }
    document.getElementById('weapon-hud')?.classList.remove('herlaadt');
    document.body.classList.remove('gta-voertuig');
  },
  stap(dt) {
    document.getElementById('weapon-hud')?.classList.toggle('herlaadt', combat.her > 0);
    document.body.classList.toggle('gta-voertuig', pl.mode !== 'walk');
    if (gta.uit) return;
    const w = wanted(),
      ster = Math.ceil(w);
    if (ster) {
      gta.vlucht += dt;
      gta.langst = Math.max(gta.langst, gta.vlucht);
      gta.sterren = Math.max(gta.sterren, ster);
      gta.zak += dt * 2 * ster * ster;
      // pas na een minuut écht in beeld een ster erbij (niet in de eerste tellen na de melding: toen heeft nog niemand je gezien)
      if (!zoektNog() && zoek.t >= 0 && (gta.inZicht += dt) > 60) {
        gta.inZicht = 0;
        klimOp(1);
      }
      if (!gta.uitgelegd) {
        gta.uitgelegd = true;
        setTimeout(() => {
          if (G.gameMode === 'gta' && !gta.uit) ui.toast(t('spel.sterrenRaakJe'), 'uitleg');
        }, 3500);
      }
    } else gta.vlucht = gta.inZicht = 0;
    stapKlussen(dt);
  },
  stand() {
    const k = klussen.nu,
      ster = Math.ceil(wanted()),
      weg = zoektNog();
    return {
      soort: 'gta',
      groot: euro(gta.zak),
      eenheid: t('spel.buitOpZak'),
      t: k ? k.naam : !ster ? t('spel.rustig') : weg ? t('spel.uitHetZicht') : t('spel.zeZienJe'),
      s: k
        ? klusRegel()
        : !G.politieEnabled
          ? t('spel.zetDePolitie')
          : !ster
            ? dichtsteKlus() || t('spel.neemEenKlusAanBij')
            : weg
              ? t('spel.blijfWegTot')
              : t('spel.verdwijnAchterDe'),
      balk: k
        ? { naam: t('spel.nog', { tijd: klok(k.over) }), p: k.over / k.tijd, kl: k.over < 10 ? '#ff5a3c' : '#ffc62b' }
        : null,
      rij: [
        [t('spel.binnen'), euro(gta.binnen)],
        [t('spel.record'), euro(Math.max(record(), gta.binnen))],
        ...(gta.reeks ? [[t('spel.loon'), `${Math.round(factor() * 100)}%`]] : []),
      ],
      rechts: ster ? { groot: klok(gta.vlucht), s: t('spel.opDeVlucht') } : null,
    };
  },
  prompt() {
    if (gta.uit) return null;
    const p = bijPunt();
    return p ? { txt: puntTekst(p) } : null;
  },
  actieE() {
    const p = !gta.uit && bijPunt();
    if (!p) return false;
    neemKlus(p);
    return true;
  },
  markers: klusPunten,
  neer(reden) {
    const kosten = Math.min(beurs.euro, 50 + 10 * gta.sterren);
    addMoney(-kosten);
    einde(t('spel.uitgeschakeld'), reden || t('spel.jeBentGewond'), kosten, true);
  },
  keuzes: () => [
    {
      kop: t('spel.klussen'),
      opties: [
        klussen.nu
          ? {
              t: t('spel.klusStoppen'),
              f: () => {
                stopKlus();
                ui.toast(t('spel.klusGestopt'), 'klus');
              },
            }
          : {
              t: t('spel.andereKlussen'),
              f: () => {
                nieuwePunten();
                ui.toast(t('spel.erStaanNieuwe'), 'klus');
              },
            },
        {
          t: t('spel.nieuweRonde'),
          f: () => {
            sluitUitslag();
            nieuweRonde();
          },
        },
      ],
    },
    {
      kop: t('spel.snelRegelen'),
      opties: [
        { t: t('spel.sportauto'), f: sportauto },
        {
          t: t('spel.genezen'),
          f: () => {
            combat.hp = combat.maxHp;
          },
        },
      ],
    },
    politieKeus(),
  ],
};
