// De vaste figuren en hun gesprekken. Aanvullen: zet een gesprek onder een figuur in GESPREKKEN.
// Een gesprek: { id, als?: m => waar, k: { a: ['wat de figuur zegt', ['antwoord', 'b', m => effect], …], b: ['…'] } }
// Het begint bij a; een antwoord zonder volgende knoop (null) sluit af; een knoop zonder antwoorden sluit af na "Tot ziens".
// m = het geheugen van praat.js: m.keer (keren dat je deze figuur sprak), m.zet(naam, waarde), m.weet(naam), m.geef(euro), m.verzoek(soort).
// {stad}, {straat} en {naam} worden ingevuld. Elke keer komt het eerste gesprek dat je nog niet had en waarvan `als` klopt; daarna om de beurt.
import { BUURT } from './buurt.js';
import { BUURTPRAAT } from './buurtpraat.js';
import { MEER } from './meerpraat.js';
export const FIGUREN = {
  koopman: { naam: 'de marktkoopman', uren: [8, 19], fig: 'ma07', zwaai: 'Kom kijken! Kom ruiken!' },
  bakker: { naam: 'de bakker', uren: [6, 18], fig: 'fa04', zwaai: 'Ruik je dat? Kom eens!' },
  visser: { naam: 'de visser', uren: [0, 24], fig: 'ma14', zwaai: 'Psst. Niet de vissen wegjagen.' },
  meeuw: { naam: 'de meeuw', uren: [0, 24], vogel: 'meeuw', zwaai: 'Krrr. Jij daar.' },
  postbode: {
    naam: 'de postbode',
    uren: [8, 20],
    fig: 'ma12',
    jas: [0.86, 0.34, 0.04],
    loopt: true,
    zwaai: 'Pardon! Weet jij waar ik ben?',
  },
  kind: { naam: 'Noor', uren: [7, 20], fig: 'fk01', zwaai: 'Wist jij dat? Nee hè?' },
  wachter: { naam: 'meneer Visscher', uren: [6, 23], fig: 'ma05', zwaai: 'Wacht jij ook?' },
  oma: { naam: 'mevrouw Bakema', uren: [8, 21], fig: 'fa02', zit: true, zwaai: 'Kom je even zitten?' },
  muzikant: { naam: 'de muzikant', uren: [10, 23], fig: 'ma09', zwaai: 'Ik ken drie liedjes. Alle drie goed.' },
  hondenbaas: {
    naam: 'Sjaak en Bobbel',
    uren: [7, 22],
    fig: 'ma02',
    hond: true,
    zwaai: 'Bobbel wil je ruiken. Sorry.',
  },
  toerist: { naam: 'de toerist', uren: [9, 20], fig: 'fa06', zwaai: 'Excuse me! O nee, ik ben gewoon Nederlands.' },
  nachtbraker: { naam: 'de nachtbraker', uren: [22, 5], fig: 'ma06', zwaai: 'Sst. De sterren luisteren.' },
  ...BUURT,
};

export const GESPREKKEN = {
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
  kind: [
    {
      id: 'n1',
      k: {
        a: ['Weet jij hoe zwaar een wolk is?', ['Nee', 'b'], ['Heel licht', 'c']],
        b: ['Zo zwaar als heel veel olifanten. Maar ze weten het niet, daarom vallen ze niet.', ['Knap', null]],
        c: ['Fout. Je hebt niet opgelet. Geeft niet, volwassenen mogen dat.', ['Dank je', null]],
      },
    },
    {
      id: 'n2',
      k: {
        a: [
          'Een eend kan niet achteruit zwemmen. Of wel. Ik heb er een gezien die het probeerde.',
          ['Lukte het?', 'b'],
          ['Dat verzin je', 'c'],
        ],
        b: ['Nee, maar hij keek heel trots. Dat telt ook.', ['Zeker', null]],
        c: ['Alles wat ik zeg is waar tot het tegendeel is bewezen. Dat zei mijn juf. Ongeveer.', ['Slimme juf', null]],
      },
    },
    {
      id: 'n3',
      k: {
        a: [
          'Welke kleur heeft de wind?',
          ['Blauw', 'b'],
          ['Geen kleur', 'b'],
          ['Groen, als je door de bomen kijkt', 'c'],
        ],
        b: [
          'Nee. Hij heeft de kleur van wat hij meeneemt. Vandaag: een boterhamzakje.',
          ['Daar had ik niet aan gedacht', null],
        ],
        c: [
          'Dat is een goed antwoord. Voor een groot mens. Ik schrijf het op.',
          [
            'Trots',
            null,
            m => {
              m.zet('slim', 1);
              m.geef(3);
            },
          ],
        ],
      },
    },
    {
      id: 'n4',
      als: m => m.weet('slim'),
      k: {
        a: ['Ik heb het op school gezegd, van de groene wind. De juf heeft het opgeschreven.', ['Wat goed!', 'b']],
        b: ['Ik zei dat ik het zelf had bedacht. Dat mag wel, toch?', ['Een beetje', null]],
      },
    },
  ],
  wachter: [
    {
      id: 'w1',
      k: {
        a: ['Ik wacht op die van kwart over. Welk kwart is de vraag.', ['Dit kwart?', 'b'], ['Loop dan even', 'c']],
        b: ['Misschien. Ik hou de andere drie kwarten ook in de gaten.', ['Verstandig', null]],
        c: ['Lopen? Dan heb ik voor niks gewacht. Dat doe ik niet, na al die moeite.', ['Logisch', null]],
      },
    },
    {
      id: 'w2',
      als: m => m.weet('ov'),
      k: {
        a: ['Jij bent toch die chauffeur van daarnet? Ik herken je remmen.', ['Was het zo erg?', 'b']],
        b: ['{ovoordeel}', ['Volgende keer beter', null], ['Ik geef les als het moet', 'c']],
        c: ['Niet nodig. Ik zit al. Altijd achteraan, waar de bochten het langst duren.', ['Goed zo', null]],
      },
    },
    {
      id: 'w3',
      k: {
        a: [
          'Een man van mijn leeftijd wacht niet, hij overweegt.',
          ['Wat overweeg je?', 'b'],
          ['Dat klinkt wijs', null],
        ],
        b: ['Of ik kaas op brood doe of brood om kaas. Een grote kwestie.', ['Kaas om brood', null]],
      },
    },
    {
      id: 'w4',
      als: m => m.keer >= 3,
      k: {
        a: [
          'Jij komt hier vaak. Dan ben jij nu ook een wachter. Welkom bij de vereniging.',
          ['Wat krijg ik ervoor?', 'b'],
        ],
        b: ['Een pepermunt. Eentje. Niet verder vertellen.', ['Zuinig, maar lekker', null, m => m.geef(1)]],
      },
    },
  ],
  oma: [
    {
      id: 'o1',
      k: {
        a: [
          'Ik voer de duiven. Niet met brood, met verhalen. Dat vinden ze ook lekker.',
          ['Vertel er een', 'b'],
          ['Ze luisteren niet', 'c'],
        ],
        b: [
          'Er was eens een duif die dacht dat hij een meeuw was. Hij pikte friet. Niemand zag het verschil.',
          ['Mooi einde', null],
        ],
        c: ['Jij ook niet, en toch vertel ik ze jou.', ['Au, maar terecht', null]],
      },
    },
    {
      id: 'o2',
      k: {
        a: ['Vroeger had ik een kanarie die zong bij de weerberichten. Nooit goed.', ['Wat zong hij dan?', 'b']],
        b: ['Altijd hetzelfde. Zoals de weerman.', ['Haha', null]],
      },
    },
    {
      id: 'o3',
      k: {
        a: [
          'Ik brei een trui voor de boom daar. Die heeft het ’s winters koud.',
          ['Lief van u', 'b'],
          ['Bomen dragen geen trui', 'c'],
        ],
        b: ['Hij zei vorig jaar dank je. In boom. Dat duurt heel lang, ik heb het uitgezeten.', ['Geduld', null]],
        c: ['Zeg dat niet te hard. Hij is gevoelig.', ['Sorry, boom', null]],
      },
    },
    {
      id: 'o4',
      als: m => m.keer >= 2,
      k: {
        a: ['Jij bent er weer. Fijn. Mag ik je iets vragen?', ['Natuurlijk', 'b'], ['Nu even niet', null]],
        b: [
          'Let jij even op mijn duif Gerrit? Ik haal mijn breiwerk.',
          ['Ik pas op hem', null, m => m.verzoek('duif')],
          ['Geen duif voor mij', null],
        ],
      },
    },
  ],
  muzikant: [
    {
      id: 'mu1',
      k: {
        a: ['Ik speel voor de stad. De stad betaalt met geruis.', ['Speel iets', 'b'], ['Doorlopen', null]],
        b: [
          'Dit is ‘Regen op een afdakje’. Het klinkt als stilte met een trommel.',
          ['Prachtig', null, m => m.zet('liedje', 1)],
          ['Nog eens', 'c'],
        ],
        c: ['Dit is hetzelfde. Ik ken er drie, het zijn allemaal dit.', ['Eerlijk', null]],
      },
    },
    {
      id: 'mu2',
      k: {
        a: ['Ik zoek een woord dat rijmt op ‘{stad}’.', ['Vadem', 'b'], ['Niks', 'c']],
        b: [
          'Vadem! Ik zing: ‘In {stad} staat een man met een vadem.’ Dat gaat nergens over. Perfect.',
          ['Graag gedaan', null],
        ],
        c: ['Dan schrijf ik een liedje dat niet rijmt. Dat heet kunst.', ['Tof', null]],
      },
    },
    {
      id: 'mu3',
      als: m => m.weet('liedje'),
      k: {
        a: ['Jij was er bij ‘Regen op een afdakje’! Ik heb een vierde liedje.', ['Eindelijk', 'b']],
        b: [
          'Het is het eerste liedje, maar dan een beetje blij. Hier, voor jou, voor je oren.',
          ['Dank je', null, m => m.geef(2)],
        ],
      },
    },
  ],
  hondenbaas: [
    {
      id: 'h1',
      k: {
        a: [
          'Dit is Bobbel. Bobbel kent zeven woorden. Zes daarvan zijn ‘koekje’.',
          ['En het zevende?', 'b'],
          ['Braaf hondje', 'c'],
        ],
        b: ['‘Nee’. Hij zegt het alleen tegen het douchen.', ['Begrijpelijk', null]],
        c: ['Hij is niet braaf, hij doet alsof. Daar is hij erg goed in.', ['Talent', null]],
      },
    },
    {
      id: 'h2',
      k: {
        a: ['Bobbel heeft een boomstam gevonden en wil hem mee naar huis.', ['Past het?', 'b']],
        b: ['Niet door de deur. Daarom lopen we hier nu al een uur rondjes.', ['Sterkte', null]],
      },
    },
    {
      id: 'h3',
      als: m => m.keer >= 2,
      k: {
        a: ['Bobbel herkent je! Kijk die staart.', ['Hé Bobbel', 'b']],
        b: [
          'Hij heeft iets voor je. Een stok. Niet terug te geven, dat is de regel.',
          [
            'Een mooie stok',
            null,
            m => {
              m.zet('stok', 1);
              m.geef(1);
            },
          ],
        ],
      },
    },
  ],
  toerist: [
    {
      id: 't1',
      k: {
        a: [
          'Ik ben op vakantie in {stad}. Ik kijk naar alles, ook naar kliko’s.',
          ['Zijn ze mooi?', 'b'],
          ['Ga naar het water', 'c'],
        ],
        b: ['De grijze is mijn favoriet. Heel rustige uitstraling.', ['Goede keus', null]],
        c: ['Water! Dat heb ik thuis ook, uit de kraan. Ik ga toch kijken.', ['Veel plezier', null]],
      },
    },
    {
      id: 't2',
      k: {
        a: [
          'Ik heb gelezen dat Nederlanders overal fietsen. Ook binnen?',
          ['Alleen op woensdag', 'b'],
          ['Nee, hoor', 'c'],
        ],
        b: ['Dat schrijf ik in mijn reisgids. Als tip.', ['Doe maar niet', null]],
        c: ['Jammer. Ik had al een helm gekocht voor in de gang.', ['Bewaar hem', null]],
      },
    },
    {
      id: 't3',
      k: {
        a: [
          'Kun jij een foto van mij maken? Als herinnering aan dat ik hier stond.',
          ['Klik!', 'b'],
          ['Geen camera', 'c'],
        ],
        b: ['Prachtig. Ik knipperde. Zo hoort een vakantiefoto.', ['Fijne vakantie', null, m => m.geef(2)]],
        c: ['Teken mij dan in je hoofd. Met een goede houding graag.', ['Gedaan', null]],
      },
    },
  ],
  nachtbraker: [
    {
      id: 'na1',
      k: {
        a: ['Ik tel de sterren. Ik was bij 412, toen kwam jij.', ['Sorry', 'b'], ['Ik help', 'c']],
        b: ['Geeft niet. 413 is een vliegtuig, dat telt niet.', ['Slaap lekker', null]],
        c: ['Jij doet de linkerkant. Links is altijd een rommeltje.', ['Begrepen', null]],
      },
    },
    {
      id: 'na2',
      k: {
        a: ['’s Nachts is {stad} van de egels. Overdag doen ze alsof ze slapen.', ['Echt?', 'b']],
        b: ['Ik heb een egel zien fietsen. Met zijn licht aan, gelukkig.', ['Netjes', null]],
      },
    },
    {
      id: 'na3',
      als: m => m.keer >= 2,
      k: {
        a: [
          'Jij bent ook een nachtmens. Vooruit, een geheim: onder de derde lantaarn ligt stilte.',
          ['Welke derde?', 'b'],
        ],
        b: ['Precies. Dat is het geheim. Hier, een muntje voor de speurtocht.', ['Dank je', null, m => m.geef(3)]],
      },
    },
  ],
};

for (const [id, L] of Object.entries({ ...BUURTPRAAT, ...MEER })) (GESPREKKEN[id] ||= []).push(...L);

/** bij het praatje van de wachter: hoe was je rit? comfort 0..1 uit het ov-spel */
export const OVOORDEEL = c =>
  c > 0.8
    ? 'Nee hoor. Zo zacht dat mijn koffie van zichzelf stilstond.'
    : c > 0.5
      ? 'Het ging. Eén bocht heb ik nog in mijn knieën.'
      : 'Ik zat vooraan en ben nu achteraan. Zonder te lopen.';

/** bankjes met een naambordje: je vindt ze alleen als je dichtbij komt */
export const BORDJES = [
  'Op het bordje: ‘Voor Truus, die hier altijd de eendjes telde. Het waren er zeven.’',
  'Op het bordje: ‘Hier zat meneer Smit elke dinsdag. Woensdag kwam hij ook, maar niet om te zitten.’',
  'Op het bordje: ‘Gezocht: iemand die de duiven wil voeren. Salaris: koeren.’',
  'Op het bordje: ‘Dit bankje is er gekomen omdat iemand moe was. Dank aan iemand.’',
  'Op het bordje: ‘Voor wie even wil zitten. Niet voor lang nadenken, wel voor kort.’',
  'Op het bordje: ‘1974. Ik heb hier mijn vrouw leren kennen. Ze zat erop.’',
];
/** briefjes in een flessenpost aan het water */
export const FLESSEN = [
  'In de fles zit een briefje: ‘Hallo! Is de soep al klaar? Groeten van de overkant.’',
  'In de fles zit een briefje: ‘Wie dit leest, moet even zwaaien naar een eend. Verplicht.’',
  'In de fles zit een briefje: ‘Schat ligt hier niet. Wel een mooi steentje, maar dat hou ik zelf.’',
];
