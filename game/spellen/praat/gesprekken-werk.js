// De gesprekken van wie aan het werk is: de koopman, de bakker, de visser, de meeuw en de postbode. Vorm: zie gesprekken.js.
export const WERK = {
  koopman: [
    {
      id: 'k1',
      k: {
        a: ['Verse waar! Zo vers dat de appels nog roddelen!', ['Waarover?', 'b'], ['Ik kijk even', 'c']],
        b: ['Over de peren. Peren zijn te zacht van binnen. Een appel zegt dat nooit hardop.', ['Ik snap het', null]],
        c: ['Kijken is gratis. Proeven ook. Alleen de tweede keer niet proeven, hè?', ['Deal', null]],
      },
    },
    {
      id: 'k2',
      k: {
        a: [
          'Drie voor twee euro, vier voor drie euro, of vijf voor wat je denkt.',
          ['Wat denk ik dan?', 'b'],
          ['Ik neem er geen', 'c'],
        ],
        b: ['Dat weet ik niet. Dat is het mooie van handel.', ['Handel is moeilijk', null]],
        c: ['Nul voor nul euro! De goedkoopste klant die ik vandaag had.', ['Graag gedaan', null]],
      },
    },
    {
      id: 'k3',
      k: {
        a: [
          'Mijn vader stond hier. Zijn vader ook. Daarvoor stond er een boom.',
          ['En de boom?', 'b'],
          ['Mooie geschiedenis', null],
        ],
        b: ['De boom verkocht niks. Daarom hebben ze hem vervangen door opa.', ['Terecht', null]],
      },
    },
    {
      id: 'k4',
      als: m => m.keer >= 3,
      k: {
        a: ['Daar ben je weer! Vaste klant! Ik heb een prijs voor je: gewoon de prijs.', ['Eindelijk eerlijk', 'b']],
        b: ['Vooruit, een appel van mij. Niet tegen de peren zeggen.', ['Dank je', null, m => m.geef(2)]],
      },
    },
  ],
  bakker: [
    {
      id: 'b1',
      k: {
        a: [
          'Ik bak sinds vier uur. Vraag maar niet hoe laat het voelt.',
          ['Hoe laat voelt het?', 'b'],
          ['Ruikt lekker', 'c'],
        ],
        b: ['Donderdag. Het voelt donderdag.', ['Sterkte', null]],
        c: ['Dat is het krentenbrood. Die doet altijd zo.', ['Goed van hem', null]],
      },
    },
    {
      id: 'b2',
      k: {
        a: [
          'Er is iets met het deeg. Het rijst en rijst. Gisteren duwde het de deur open.',
          ['Echt waar?', 'b'],
          ['Ik geloof er niks van', 'c'],
        ],
        b: ['Een klein beetje. Goed, het was een raam.', ['Nog steeds indrukwekkend', null]],
        c: ['Terecht. Het was de buurman, met een deegkleur aan.', ['Ha', null]],
      },
    },
    {
      id: 'b3',
      als: m => m.keer >= 2,
      k: {
        a: [
          'Jij weer! Ik heb een krentenbol die alleen nog een vriend zoekt.',
          [
            'Ik ben zijn vriend',
            null,
            m => {
              m.zet('krentenbol', 1);
              m.geef(1);
            },
          ],
          ['Ik heb net gegeten', 'b'],
        ],
        b: ['Dan eet hij jou niet op. Dat scheelt.', ['Dag', null]],
      },
    },
  ],
  visser: [
    {
      id: 'v1',
      k: {
        a: [
          'Ik zit hier al vanaf vanochtend. Nog niks gevangen. Beste dag in weken.',
          ['Is dat goed?', 'b'],
          ['Misschien ander aas?', 'c'],
        ],
        b: ['Niks vangen is de helft. De andere helft is niks vangen en het fijn vinden.', ['Wijsheid', null]],
        c: [
          'Ik heb alles geprobeerd. Brood, worm, een mooie speech. De vis zegt niks.',
          ['Blijf volhouden', null, m => m.zet('aas', 1)],
        ],
      },
    },
    {
      id: 'v2',
      k: {
        a: ['Ik had net beet! Echt! Iets groots, met een veter.', ['Een veter?', 'b']],
        b: ['Een laars. Maat 44. Morgen pak ik de andere.', ['Dan heb je een paar', 'c']],
        c: ['Precies. Een vis kan dat niet zeggen.', ['Succes', null, m => m.zet('laars', 1)]],
      },
    },
    {
      id: 'v3',
      als: m => m.weet('laars') && m.keer >= 2,
      k: {
        a: ['Het is zover. Ik heb de tweede laars. Maat 44, rechts.', ['Gefeliciteerd!', 'b'], ['En de vis?', 'c']],
        b: [
          'Dank je. Ik loop nu in een paar. Zo ben ik toch nog vooruit.',
          [
            'Mooi verhaal',
            null,
            m => {
              m.zet('paar', 1);
              m.geef(5);
            },
          ],
        ],
        c: [
          'Die had de linkerlaars aan. Geen grap. Nou, een beetje.',
          [
            'Haha',
            null,
            m => {
              m.zet('paar', 1);
              m.geef(5);
            },
          ],
        ],
      },
    },
    {
      id: 'v4',
      als: m => m.weet('paar'),
      k: {
        a: [
          'Vandaag zat er een briefje aan mijn haak: ‘Ga eens naar huis.’ Ondertekend door een karper.',
          ['Ga je?', 'b'],
        ],
        b: ['Ik ben toch thuis. Ik heb een krukje.', ['Groeten aan de karper', null]],
      },
    },
  ],
  meeuw: [
    {
      id: 'm1',
      k: {
        a: ['Krrr. Ik heb een mening over friet.', ['Vertel', 'b'], ['Ik heb geen friet', 'c']],
        b: ['Friet is van iedereen die sneller is dan jij.', ['Dat vind ik niet eerlijk', 'd']],
        c: ['Dan heb ik een mening over jou. Nog even niet.', ['Oké', null]],
        d: ['Eerlijk is voor duiven. Ik ben een meeuw.', ['Hm', null]],
      },
    },
    {
      id: 'm2',
      k: {
        a: [
          'Krrr. Jullie bouwen huizen met schuine daken. Daar kan ik niet op zitten. Onbeschoft.',
          ['Plat dak beter?', 'b'],
        ],
        b: ['Plat is beschaving. Zeg dat tegen de gemeente.', ['Ik zal het doorgeven', null, m => m.zet('dak', 1)]],
      },
    },
    {
      id: 'm3',
      als: m => m.keer >= 2,
      k: {
        a: ['Krrr. Derde keer al. Goed, jij mag iets hebben. Ik vond het op straat.', ['Wat dan?', 'b']],
        b: [
          'Een euro. Ik kan niet pinnen, dus jij krijgt hem.',
          ['Dank je, meeuw', null, m => m.geef(1)],
          ['Hou maar', 'c'],
        ],
        c: ['Krrr. Zulke mensen zijn zeldzaam. Ik schrijf het op een frietzakje.', ['Doe dat', null]],
      },
    },
    {
      id: 'm4',
      als: m => m.weet('dak'),
      k: {
        a: ['Krrr. Heb je het al tegen de gemeente gezegd?', ['Ze denken erover', 'b'], ['Nog niet', 'c']],
        b: ['Denken. Ik denk ook. Meestal aan friet.', ['Dag', null]],
        c: ['Typisch mens. Alles morgen.', ['Morgen dan', null]],
      },
    },
  ],
  postbode: [
    {
      id: 'p1',
      k: {
        a: [
          'Ik zoek nummer 12. Ik heb 10 gevonden, en 14. Ertussen is een struik.',
          ['Misschien woont de struik daar', 'b'],
          ['Kijk aan de overkant', 'c'],
        ],
        b: ['Dan moet hij wel een brievenbus hebben. Ik kijk even tussen de takken.', ['Succes', null]],
        c: [
          'Daar zijn de oneven nummers. Daar kom ik niet graag. Daar is het altijd een oneven sfeer.',
          ['Snap ik', null],
        ],
      },
    },
    {
      id: 'p2',
      k: {
        a: ['Volgens mijn kaart sta ik in {straat}. Klopt dat?', ['Ja, klopt', 'b'], ['Geen idee', 'c']],
        b: ['Eindelijk. Dan moet ik alleen nog uitzoeken waar ik heen moest.', ['Veel geluk', null]],
        c: ['Dan staan we samen nergens. Gezellig.', ['Gezellig', null]],
      },
    },
    {
      id: 'p3',
      als: m => m.keer >= 2,
      k: {
        a: ['Ik heb de brief! Voor ‘de aardige die altijd helpt’. Dat ben jij.', ['Voor mij?', 'b']],
        b: [
          'Er zit een kaartje in: ‘Dank je. Groeten van de straat.’ Plus een euro of vijf, voor een ijsje.',
          [
            'Wat lief',
            null,
            m => {
              m.zet('brief', 1);
              m.geef(5);
            },
          ],
        ],
      },
    },
    {
      id: 'p4',
      als: m => m.weet('brief'),
      k: {
        a: ['Ik heb weer post. Voor de struik bij nummer 12. Hij had dus toch een adres.', ['Ik zei het toch', 'b']],
        b: ['Jij krijgt nooit gelijk, tot je het krijgt. Petje af.', ['Dank je', null]],
      },
    },
  ],
};
