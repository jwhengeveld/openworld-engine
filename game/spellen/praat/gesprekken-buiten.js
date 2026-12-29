// De gesprekken van wie buiten rondhangt: Noor, de wachter, mevrouw Bakema, de muzikant, Sjaak, de toerist en de nachtbraker. Vorm: zie gesprekken.js.
export const BUITEN = {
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
