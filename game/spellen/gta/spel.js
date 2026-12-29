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
const euro = n => `€ ${Math.round(n).toLocaleString('nl-NL')}`;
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
function einde(kop, waarom, kosten) {
  if (gta.uit) return;
  gta.uit = true;
  const ronde = gta.ronde,
    kwijt = gta.zak,
    gewond = kop === 'Uitgeschakeld',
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
    `${waarom}. ${euro(kwijt)} buit kwijt${kosten ? `, ${euro(kosten)} ${gewond ? 'ziekenhuisrekening' : 'boete'}` : ''}`,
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
        { naam: 'Buit binnengebracht', tijd: euro(gta.binnen), ik: true },
        { naam: 'Buit kwijt', tijd: euro(kwijt) },
        { naam: gewond ? 'Ziekenhuisrekening' : 'Boete', tijd: euro(kosten) },
        { naam: 'Langste vlucht', tijd: klok(gta.langst) },
        { naam: 'Meeste sterren', tijd: `${ster} van 5` },
        { naam: 'Klussen gehaald', tijd: String(gta.gedaan) },
      ],
      tekst:
        gta.binnen > oud
          ? oud
            ? `Nieuw record. Het was ${euro(oud)}.`
            : 'Je eerste record.'
          : oud
            ? `Je record is ${euro(oud)}.`
            : 'Schud de politie af om buit binnen te brengen.',
      knoppen: [
        [
          'Nieuwe ronde',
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
  regels: { autos: stelen },
  tekening: 'M12 3l2.7 5.8 6.300.800-4.600 4.300 1.200 6.200L12 17l-5.6 3.1 1.200-6.200L3 9.6l6.300-.8z',
  id: 'gta',
  geheim: true,
  politie: true,
  hp: true,
  css: true,
  naam: `${STAD.naam} zonder regels`,
  desc: 'De hele stad, zonder regels.',
  bouw: bouwKlussen,
  instellingen: [
    {
      sleutel: 'begin',
      naam: 'Hoe begin je?',
      std: 'voet',
      opties: [
        { w: 'voet', t: 'Te voet' },
        { w: 'auto', t: 'In een sportauto' },
      ],
    },
    { sleutel: 'wapen', naam: 'Wapen in de hand', std: 0, opties: () => WEAPONS.map((q, i) => ({ w: i, t: q.naam })) },
    beginBij('voet'),
    politie(() => (G.set.politie === false ? 'uit' : 'aan')),
    WIE,
  ],
  record: () => (record() ? `Meeste buit binnen: ${euro(record())}` : ''),
  start(w = {}) {
    if (pl.mode === 'tram' || pl.mode === 'plane') leave(true);
    sluitUitslag();
    gta.uitgelegd = false;
    nieuweRonde();
    if (w.politie) setPolitieEnabled(w.politie === 'aan');
    if (w.wapen) selectWeapon(w.wapen);
    if (w.begin === 'auto') sportauto();
    politieHaken.gepakt = (ster, boete) => {
      einde('Aangehouden', `Gepakt met ${ster} ${ster === 1 ? 'ster' : 'sterren'}`, boete);
      return true;
    };
    politieHaken.ontsnapt = (ster, bel) => {
      const n = gta.zak;
      gta.binnen += n;
      gta.zak = 0;
      gta.vlucht = 0;
      return `${euro(n)} buit is binnen, ${euro(bel)} in je portemonnee`;
    };
    // klussen achter elkaar zonder gepakt te worden betalen steeds beter: een kwart erbij per klus, tot het dubbele
    klussen.klaar = (basis, naam) => {
      const loon = Math.round((basis * factor()) / 10) * 10;
      gta.reeks++;
      if (!G.politieEnabled) return void G.big?.(`${naam} gelukt`, 'Zonder politie levert het geen buit op', 'win');
      gta.zak += loon;
      gta.gedaan++;
      sfx.win?.();
      const volgende = factor() > 1 ? `. De volgende betaalt ${Math.round((factor() - 1) * 100)}% meer` : '';
      G.big?.(
        `${naam} gelukt`,
        (wanted() > 0 ? `${euro(loon)} erbij. Schud ze af om het te houden` : `${euro(loon)} erbij`) + volgende,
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
    ui.toast(
      document.querySelector('.touch')
        ? 'Neem een klus aan bij een wit punt. Met Vuur schiet je, onderin kies je een wapen'
        : 'Neem een klus aan bij een wit punt. Klik om te schieten, R herlaadt, 4 tot en met 0 kiest een wapen',
      'mode'
    );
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
          if (G.gameMode === 'gta' && !gta.uit)
            ui.toast(
              'Sterren raak je kwijt als niemand je ziet. Verdwijn achter huizen en blijf uit de blauwe cirkel',
              'uitleg'
            );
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
      eenheid: 'buit op zak',
      t: k ? k.naam : !ster ? 'Rustig' : weg ? 'Uit het zicht' : 'Ze zien je',
      s: k
        ? klusRegel()
        : !G.politieEnabled
          ? 'Zet de politie aan bij Keuzes'
          : !ster
            ? dichtsteKlus() || 'Neem een klus aan bij een wit punt'
            : weg
              ? 'Blijf weg tot ze het opgeven'
              : 'Verdwijn achter de huizen',
      balk: k ? { naam: `Nog ${klok(k.over)}`, p: k.over / k.tijd, kl: k.over < 10 ? '#ff5a3c' : '#ffc62b' } : null,
      rij: [
        ['Binnen', euro(gta.binnen)],
        ['Record', euro(Math.max(record(), gta.binnen))],
        ...(gta.reeks ? [['Loon', `${Math.round(factor() * 100)}%`]] : []),
      ],
      rechts: ster ? { groot: klok(gta.vlucht), s: 'op de vlucht' } : null,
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
    einde('Uitgeschakeld', reden || 'Je bent gewond', kosten);
  },
  keuzes: () => [
    {
      kop: 'Klussen',
      opties: [
        klussen.nu
          ? {
              t: 'Klus stoppen',
              f: () => {
                stopKlus();
                ui.toast('Klus gestopt', 'klus');
              },
            }
          : {
              t: 'Andere klussen',
              f: () => {
                nieuwePunten();
                ui.toast('Er staan nieuwe punten op de kaart', 'klus');
              },
            },
        {
          t: 'Nieuwe ronde',
          f: () => {
            sluitUitslag();
            nieuweRonde();
          },
        },
      ],
    },
    {
      kop: 'Snel regelen',
      opties: [
        { t: 'Sportauto', f: sportauto },
        {
          t: 'Genezen',
          f: () => {
            combat.hp = combat.maxHp;
          },
        },
      ],
    },
    politieKeus(),
  ],
};
