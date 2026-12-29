// Nog twee of drie gesprekken voor elke vaste figuur uit gesprekken.js. Zelfde opzet; ze komen achter de lijst van die figuur.
const DAG = ['Dag', null];
export const MEER = {
  koopman: [
    {
      id: 'k5',
      k: {
        a: [
          'Deze komkommer is krom. Ik geef er een meetlat bij, dan heb je weer iets rechts.',
          ['Slimme handel', 'b'],
          ['Recht is overschat', 'c'],
        ],
        b: ['De meetlat is ook krom. Maar dat merk je pas thuis.', ['Eerlijk bent u wel', null]],
        c: ['Precies! Zeg dat tegen mijn kraam. Die leunt ook al jaren.', DAG],
      },
    },
    {
      id: 'k6',
      als: m => m.keer >= 2,
      k: {
        a: ['Raad eens wat het best verkocht vandaag.', ['Aardbeien?', 'b'], ['Kaas?', 'b']],
        b: [
          'Tasjes. Iedereen koopt iets en dan een tasje. Ik denk erover om alleen nog tasjes te doen.',
          ['Waar doe je die dan in?', 'c'],
        ],
        c: ['…In een tasje. Jij kunt hier morgen beginnen.', ['Ik denk erover na', null, m => m.geef(1)]],
      },
    },
  ],
  bakker: [
    {
      id: 'b4',
      k: {
        a: [
          'Klant wil een half brood. Ik vraag: welke helft? Nu is hij aan het denken.',
          ['De voorste', 'b'],
          ['De beste', 'c'],
        ],
        b: ['Dat zei hij ook, maar een brood heeft geen voorkant. Ik heb gekeken.', ['Lastig vak', null]],
        c: ['Die eet ik altijd zelf op. Daarom verkoop ik halve.', ['Nu snap ik het', null]],
      },
    },
    {
      id: 'b5',
      als: m => m.keer >= 2,
      k: {
        a: [
          'Ik heb een nieuw broodje bedacht. Het heeft een gat in het midden, voor de lucht.',
          ['Dat bestaat al', 'b'],
          ['Mag ik proeven?', 'c'],
        ],
        b: ['Ja, maar niet met déze lucht. Dit is lucht van hier.', ['Lokaal product', null]],
        c: ['Je hebt net geproefd. Je stond er vlak voor.', ['Lekker licht', null]],
      },
    },
  ],
  visser: [
    {
      id: 'v5',
      k: {
        a: ['Er kwam net een meneer vragen of ze wilden bijten.', ['Wat zei u?', 'b'], ['En, wilden ze?', 'c']],
        b: ['Dat ik het ze niet gevraagd had. Straks zeggen ze ja en dan heb ik een vis.', ['Dat wilt u toch?', 'c']],
        c: [
          'Weet je hoeveel werk een vis is? Dan moet je naar huis, uitleggen, foto’s kijken. Nee.',
          ['Rustig blijven zitten dus', null],
        ],
      },
    },
    {
      id: 'v6',
      als: m => m.keer >= 3,
      k: {
        a: ['Ik heb mijn vrouw verteld dat ik er eentje had van zo groot.', ['Geloofde ze het?', 'b']],
        b: [
          'Ze vroeg hoe groot een ‘zo’ is door de telefoon. Daar had ik niet op gerekend.',
          ['Volgende keer bellen met beeld', null],
        ],
      },
    },
  ],
  meeuw: [
    {
      id: 'm5',
      k: {
        a: [
          'Krrr. Ik kan jullie verkeersborden lezen. Ik doe er alleen niets mee.',
          ['Waarom niet?', 'b'],
          ['Welke vind je mooi?', 'c'],
        ],
        b: ['Er staat nooit iets over meeuwen op. Dus ik mag alles. Dat is de wet.', ['Daar zit iets in', null]],
        c: ['Dat ronde. Daar kun je op zitten.', ['Praktisch', null]],
      },
    },
    {
      id: 'm6',
      als: m => m.keer >= 3,
      k: {
        a: [
          'Krrr. Ik zie alles van boven. Wil je iets weten wat jij nog niet weet?',
          ['Graag', 'b'],
          ['Kost dat friet?', 'c'],
        ],
        b: ['‘{hint}.’ Zo. Dat is dan één frietje.', ['Schrijf maar op', null]],
        c: ['Alles kost friet. Dat jij het vraagt, is een goed teken.', ['Vertel dan', 'b']],
      },
    },
  ],
  postbode: [
    {
      id: 'p5',
      k: {
        a: [
          'Er is een pakket voor de buren. De buren hebben gezegd: geef maar aan de buren. Dat zijn zij.',
          ['Dan zijn ze eruit', 'b'],
          ['Geef het aan mij', 'c'],
        ],
        b: ['Ik loop al drie rondjes tussen twee deuren. Het pakket wordt er niet jonger op.', ['Volhouden', null]],
        c: ['Nee nee. Straks bent u ook iemands buur.', ['Dat ben ik', null]],
      },
    },
    {
      id: 'p6',
      als: m => m.keer >= 3,
      k: {
        a: ['Weet je wat het zwaarste is aan dit werk?', ['De tas?', 'b'], ['De honden?', 'c']],
        b: ['Nee. Ansichtkaarten. Je mág ze niet lezen en het weer in Spanje is zó mooi.', ['Ik zeg niets', null]],
        c: [
          'De honden niet. Eén kat. Die kijkt alsof ik te laat ben, ook als ik vroeg ben.',
          ['Katten weten alles', null],
        ],
      },
    },
  ],
  kind: [
    {
      id: 'n5',
      k: {
        a: ['Als ik groot ben, word ik iets dat nog niet bestaat.', ['Wat dan?', 'b'], ['Dat kan niet', 'c']],
        b: ['Dat weet ik pas als het bestaat. Duh.', ['Logisch', null]],
        c: ['Dat zeiden ze vast ook tegen de eerste tandarts.', ['Je hebt gelijk', null, m => m.geef(1)]],
      },
    },
    {
      id: 'n6',
      k: {
        a: [
          'Wist je dat een slak drie jaar kan slapen? Ik mag niet eens tot negen uur.',
          ['Dat is ook minder', 'b'],
          ['Oneerlijk', 'c'],
        ],
        b: ['Het gaat om het idee. De slak heeft het idee.', ['Goed punt', null]],
        c: ['Ik heb er een brief over geschreven. Aan de slak.', ['Schreef hij terug?', 'd']],
        d: ['Hij is ermee bezig. Al twee weken.', ['Zo gaat dat', null]],
      },
    },
  ],
  wachter: [
    {
      id: 'w5',
      k: {
        a: [
          'Ik heb een klapstoel besteld, voor hier. Hij wordt bezorgd als ik niet thuis ben.',
          ['Want u zit hier', 'b'],
        ],
        b: ['Precies. Dus nu wacht ik op twee dingen. Dat is meer dan de meeste mensen.', ['Druk bestaan', null]],
      },
    },
    {
      id: 'w6',
      als: m => m.keer >= 2,
      k: {
        a: ['Gisteren kwam hij precies op tijd. Ik wist niet waar ik moest kijken.', ['Bent u ingestapt?', 'b']],
        b: ['Zo plotseling? Nee. Ik heb gezwaaid. Je moet niet alles tegelijk willen.', ['Wijs', null]],
      },
    },
  ],
  oma: [
    {
      id: 'o5',
      k: {
        a: [
          'Mijn kleinzoon heeft mij een telefoon gegeven. Hij praat terug, die telefoon.',
          ['Wat zegt hij?', 'b'],
          ['Handig', 'c'],
        ],
        b: ['‘Ik heb u niet verstaan.’ Veertig jaar getrouwd geweest, dus dat ken ik.', ['Ha', null]],
        c: [
          'Ik vraag hem elke dag hoe het met hem gaat. Dat had nog niemand gedaan, denk ik.',
          ['Lief', null, m => m.geef(1)],
        ],
      },
    },
    {
      id: 'o6',
      als: m => m.keer >= 3,
      k: {
        a: ['Kom eens dichterbij. Een oude vrouw ziet veel, vanaf een bankje.', ['Wat zag u?', 'b']],
        b: [
          '‘{hint}.’ Ik ga er zelf niet meer heen, mijn knie heeft andere plannen. Ga jij maar.',
          ['Dank u wel', null],
        ],
      },
    },
  ],
  muzikant: [
    {
      id: 'mu5',
      k: {
        a: [
          'Dit is een liedje zonder woorden. De woorden zijn nog onderweg.',
          ['Waarvandaan?', 'b'],
          ['Ik mis ze niet', 'c'],
        ],
        b: ['Van achter in mijn hoofd. Er is daar één rijstrook dicht.', ['Rijd voorzichtig', null]],
        c: ['Dat is het aardigste wat iemand over mijn teksten heeft gezegd.', ['Graag gedaan', null, m => m.geef(1)]],
      },
    },
    {
      id: 'mu6',
      als: m => m.keer >= 2,
      k: {
        a: ['Gisteren gooide iemand een knoop in mijn hoed. Vandaag kwam hij hem terughalen.', ['Gaf u hem?', 'b']],
        b: [
          'Ja, tegen betaling van een liedje. Hij koos stilte. Heeft hij gekregen, drie minuten.',
          ['Mooi nummer', null],
        ],
      },
    },
  ],
  hondenbaas: [
    {
      id: 'h5',
      k: {
        a: [
          'Bobbel heeft een diploma. Voor zitten. Hij is bij de uitreiking blijven staan.',
          ['Uit protest?', 'b'],
          ['Goed zo, Bobbel', 'c'],
        ],
        b: ['Uit nieuwsgierigheid. Er was worst.', ['Dan snap ik het', null]],
        c: ['Hij hoort je. Hij doet alsof van niet, dat was de tweede cursus.', ['Geslaagd', null]],
      },
    },
    {
      id: 'h6',
      als: m => m.keer >= 2,
      k: {
        a: ['Mensen zeggen dat honden op hun baas gaan lijken. Dat vind ik oneerlijk.', ['Voor wie?', 'b']],
        b: ['Dat zei Bobbel ook. Nou ja, hij zuchtte.', ['Hij heeft uw ogen', null]],
      },
    },
  ],
  toerist: [
    {
      id: 't4',
      k: {
        a: [
          'Ik zoek het beroemdste gebouw van {stad}. Is het die flat, dat schuurtje of dat hek?',
          ['Het hek', 'b'],
          ['Het schuurtje', 'b'],
        ],
        b: ['Ik wist het! Je voelt het meteen. Zo’n plek waar je zachter gaat praten.', ['Sst', null]],
      },
    },
    {
      id: 't5',
      als: m => m.keer >= 2,
      k: {
        a: ['In mijn reisgids staat over {stad} maar één zin.', ['Welke?', 'b']],
        b: ['‘Daarna rijdt u door.’ Ik ben uit wraak drie dagen gebleven.', ['Terecht', null, m => m.geef(2)]],
      },
    },
  ],
  nachtbraker: [
    {
      id: 'na4',
      k: {
        a: [
          'Overdag lopen de mensen op straat. ’s Nachts loopt de straat zelf.',
          ['Waarheen?', 'b'],
          ['U moet slapen', 'c'],
        ],
        b: ['Een klein stukje op en neer. Tegen de ochtend ligt alles weer op zijn plek.', ['Gelukkig', null]],
        c: ['Dat heb ik geprobeerd. Je mist zoveel.', DAG],
      },
    },
    {
      id: 'na5',
      als: m => m.keer >= 2,
      k: {
        a: [
          'De nacht vertelt mij dingen. Vannacht dit: ‘{hint}.’',
          ['Zei de nacht dat?', 'b'],
          ['Dat onthoud ik', null],
        ],
        b: ['Het kan ook de koelkast zijn geweest. Die praat ’s nachts ook.', ['Allebei betrouwbaar', null]],
      },
    },
  ],
};
