// Geheimen en leesteksten die alleen in IJsselstein kloppen. Wat er staat volgt uit stad.json; de rest van de geheimen zit in elke stad (spellen/grap).
import { G, kaartKlas, CLS } from '../../engine/kern/core.js';
import { on } from '../../engine/kern/input.js';
import { STAD } from '../../engine/kern/stad.js';
import { pl } from '../../engine/speler/player.js';
import { EIGEN_GEHEIM, EIGEN_TEKST } from '../../spellen/grap/eigen.js';

const bij = (id, r) => {
  const p = STAD.plekken.find(q => q[0] === id);
  return !!p && Math.hypot(p[2] - pl.x, p[3] - pl.z) < r;
};
let groet = -99;
on('KeyH', () => {
  if (pl.mode === 'walk') groet = G.time;
});

EIGEN_GEHEIM.push(
  {
    id: 'ij-aap',
    naam: 'Kees was een aap',
    tip: 'De Apenluiders staan in brons bij het water. Zeg ze eens gedag',
    zin: 'Er luidde niets terug. Dat is hier een goed teken.',
    euro: 8,
    toets: () => bij('apenluiders', 14) && G.time - groet < 1,
  },
  {
    id: 'ij-fulco',
    naam: 'Een liedje van brons',
    tip: 'Fulco de Minstreel zingt al jaren zonder geluid. Blijf een kwart minuut luisteren',
    zin: 'Het refrein was het mooist. Zo rustig.',
    euro: 6,
    toets: c => pl.mode === 'walk' && bij('fulco', 12) && c.stil > 15,
  },
  {
    id: 'ij-poorten',
    naam: 'Drie keer binnenkomen',
    tip: 'De oude stad heeft drie ingangen: IJsselpoort, Benschopperpoort en de Doelenstraat. Doe ze binnen vijf minuten',
    zin: 'Er deed niemand open. Er zit ook geen deur meer in.',
    euro: 12,
    toets(c, m) {
      for (const p of ['ijsselpoort', 'benschopperpoort', 'doelenpoort']) {
        if (bij(p, 22)) m[p] = G.time;
        if (!m[p] || G.time - m[p] > 300) m.mist = true;
      }
      const klaar = !m.mist;
      m.mist = false;
      return klaar;
    },
  },
  {
    id: 'ij-mast',
    naam: 'Onder de hoogste',
    tip: 'Ga ’s nachts aan de voet van de Gerbrandytoren staan. Omhoog kijken mag, omvallen niet',
    zin: 'Je nek doet zeer en je weet weer hoe groot je bent.',
    euro: 9,
    toets: c => pl.mode === 'walk' && (c.uur > 22 || c.uur < 5) && bij('zendmast', 70) && c.stil > 4,
  },
  {
    id: 'ij-eiteren',
    naam: 'Even stil in Eiteren',
    tip: 'Van het kerkje van Eiteren is alleen de plattegrond over. Ga erin staan en wees even stil',
    zin: 'Het was er nog net zo stil als toen er muren om stonden.',
    euro: 8,
    toets: c => pl.mode === 'walk' && bij('eiteren', 16) && c.stil > 10,
  },
  {
    id: 'ij-gracht',
    naam: 'Rondje gracht',
    tip: 'Wie bij de Walkade het water in gaat, zwemt in een heel oude verdediging',
    zin: 'De stad is ingenomen. Door jou, in natte sokken.',
    euro: 7,
    toets: () => !!pl.swim && kaartKlas(pl.x, pl.z) === CLS.water && bij('walkade', 90),
  }
);

EIGEN_TEKST.push(
  ['oudekerk', 'plaquette', 'De toren kwam later dan de kerk. Hij heeft daar nooit een verklaring voor gegeven.'],
  ['basiliek', 'briefje', 'Verdwaald? Kijk omhoog, zoek de spits, loop ernaartoe. Dit briefje hangt er al.'],
  ['kasteel', 'plaquette', 'Van dit kasteel is één toren over. De heer des huizes is al een tijdje weg.'],
  ['windotter', 'verboden', ['Molen draait', 'Niet meedraaien. Dat gaat één rondje goed.']],
  ['apenluiders', 'plaquette', 'Voor een aap de klok luiden is een vergissing. Er trots op zijn is een keuze.'],
  ['walkade', 'verboden', ['Rondweg te water', 'Wie de gracht volgt, komt vanzelf weer langs dit bord.']],
  ['oranjebrug', 'briefje', 'Brug open? Dan hebt u tijd. Brug dicht? Dan hebt u een brug.'],
  ['podium', 'briefje', 'Hier staat straks de kermis. Tot die tijd: gras. Ook leuk, minder draaierig.'],
  ['hofje', 'verboden', ['Ezel niet storen', 'Hij heeft een eigen mening en die krijgt u dan ook.']],
  ['zendmast', 'plaquette', 'Dit is het hoogste bouwwerk van Nederland. Dit is het laagste plaatje ervan.']
);
