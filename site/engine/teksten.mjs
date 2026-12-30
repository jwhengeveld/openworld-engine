// Alle teksten van de uitlegpagina op GitHub Pages, in het Nederlands en het Engels; Duits en Frans staan in taal/. Aanpassen doe je hier; pagina.mjs is alleen het sjabloon.
// Een taal erbij: maak een set met dezelfde sleutels en zet haar in TALEN. Teksten mogen html bevatten (links); `script` gaat naar start.js en downloads.js.
// De omschrijvingen bij `werk` komen van jwh.app.

import { REPO, doc } from './adressen.mjs';
import { de } from './taal/de.mjs';
import { fr } from './taal/fr.mjs';

const nl = {
  taal: 'nl',
  naamVanTaal: 'Nederlands',
  og: 'nl_NL',
  titel: 'Openworld Engine: speel in een echte stad',
  omschrijving:
    'Een open wereld in je browser, gebouwd uit open kaartgegevens. Speel een uitgewerkte stad of laat je eigen plaats maken.',
  terug: 'Andere stad of plaats', // de link in het beginscherm van het spel
  nav: {
    naam: 'Hoofdmenu',
    talen: 'Taal',
    steden: 'Steden',
    eigen: 'Eigen plaats',
    downloads: 'Downloaden',
    bouwen: 'Zelf bouwen',
  },

  opening: {
    beeld: 'Het centrum van Nieuwegein zoals het spel het tekent',
    kop: 'Speel in een echte stad',
    lead: 'Een open wereld in je browser, gebouwd uit open kaartgegevens: elke straat, elk huis en elke tramhalte op zijn echte plek. Loop rond, rijd de tram, bestuur de brandweer of vlieg eroverheen.',
    vraag: 'Welke plaats wil je spelen?',
    voorbeeld: 'Bijvoorbeeld Culemborg',
    zoek: 'Zoek',
    nieuw:
      'Een plaats die er nog niet is, wordt in een paar minuten bij jou in de browser gemaakt. Niets installeren, geen account.',
    programma: 'Liever als programma? <a href="#downloads">Download voor Mac, Windows, Android of Switch</a>',
  },

  steden: {
    kop: 'Uitgewerkte steden',
    lead: 'Deze steden zijn vooraf gebouwd en met de hand afgewerkt, met eigen gebouwen, winkels, lijnen en opdrachten. Nieuwegein en IJsselstein starten meteen; Utrecht en Ede haalt het spel eerst op.',
    beeld: '{stad} in het spel, van boven gezien',
    speel: 'Speel {stad}',
    /** wie de stad als eerste maakte, en waarmee */
    maker: 'Oorspronkelijke maker: {wie}, met {werk}.',
    eerst: 'Haalt eerst {mb} MB op.',
    meer: 'Meer steden om op te halen',
    zoek: 'Zoek een stad of land',
    niets: 'Die stad staat er niet bij. Bovenaan kun je haar zelf laten maken.',
    /** per stad een eigen omschrijving; zonder komt die uit steden.json (in het Nederlands) */
    over: {
      utrecht:
        'De binnenstad van Utrecht op ware grootte, met de Domtoren, de Oudegracht en haar werven, het station, trams, treinen en bussen.',
      ede: 'Ede op ware grootte, van Kernhem tot het ENKA-terrein, met 144 nagebouwde gebouwen en monumenten, twee molens, het station en de Eder Kuil.',
    },
  },

  anderen: {
    kop: 'Gemaakt door anderen',
    lead: 'Iedereen kan een stad of spel op GitHub zetten en delen. Kies er een en je ziet eerst wat het is en van wie; toevoegen doe je daarna zelf. Ze zijn niet door ons bekeken en kunnen eigen code bevatten.',
    steden: 'Steden van anderen',
    stedenLink: 'Steden op GitHub',
    spellen: 'Spellen van anderen',
    spellenLink: 'Spellen op GitHub',
    delen: `Zelf iets delen? Zet het onderwerp <b>openworld-stad</b> of <b>openworld-spel</b> bij je repository, dan staat het hier vanzelf. <a href="${doc('docs/STADSPAKKET.md')}">Zo maak je een pakket</a>`,
  },

  eigen: {
    kop: 'Een stad die er nog niet is',
    lead: 'Er zijn drie manieren om een plaats in het spel te krijgen. Ze gebruiken dezelfde open gegevens en leveren hetzelfde formaat op.',
    wegen: [
      [
        'In de browser',
        'Zoek hierboven een plaats. Het spel haalt wegen, gebouwen, water, groen en hoogte op en bouwt de stad terwijl je wacht. Bus- en tramlijnen komen mee waar ze openbaar zijn. <a href="#zoek">Zoek een plaats</a>',
      ],
      [
        'Met een script',
        `Eén commando op je eigen computer maakt een stad die je bij het spel zet en die daarna meteen start. <a href="${doc('docs/NIEUWE-STAD.md')}">Handleiding nieuwe stad</a>`,
      ],
      [
        'Volledig uitgewerkt',
        `Een vaste werkwijze om een stad af te maken: bijzondere gebouwen als eigen model, winkels, bezienswaardigheden en teksten. Zo is IJsselstein gemaakt. <a href="${doc('docs/STAD-UITWERKEN.md')}">Draaiboek uitwerken</a>`,
      ],
    ],
    pakket: `Een afgewerkte stad deel je als los pakket, met eigen code, beelden en spellen erbij. <a href="https://github.com/jwhengeveld/openworld-nl-nieuwegein">Nieuwegein staat zo in een eigen repository</a>; het formaat staat in <a href="${doc('docs/STADSPAKKET.md')}">de beschrijving van de pakketten</a>.`,
  },

  spellen: {
    kop: 'Wat je er kunt doen',
    lead: 'Elk spel is een eigen bestand bovenop dezelfde stad. Deze zitten erbij; een eigen spel toevoegen kan ook.',
    namen: {
      vrij: 'Rondlopen',
      ov: 'Tram en bus',
      trein: 'Trein',
      brandweer: 'Brandweer',
      race: 'Racen',
      kart: 'Karten',
      vliegen: 'Vliegen',
      bezorgen: 'Bezorgen',
    },
  },

  downloads: {
    kop: 'Downloaden',
    lead: 'Hetzelfde spel als programma op je eigen apparaat. Nieuwegein zit er als voorbeeldstad in; andere steden haalt het programma op als je ze kiest.',
    zonder: 'op de releasepagina',
    knop: {
      mac: 'Download .dmg',
      win: 'Download .exe',
      android: 'Download .apk',
      androidLicht: 'Download lichte .apk',
      kaart: 'Download alles in één (zip)',
      nro: 'Alleen het startscherm (.nro)',
    },
    uitleg: {
      mac: 'Voor een Mac met Apple-chip (M1 of nieuwer). De app is niet door Apple ondertekend. Zegt je Mac dat hij beschadigd is of niet open mag, sleep hem dan naar Programma’s en typ eenmalig in Terminal: <code>xattr -cr /Applications/Nieuwegein.app</code>',
      win: 'Installatieprogramma voor Windows, 64-bits. Het is niet door Microsoft ondertekend. Komt er een waarschuwing, kies dan Meer informatie en Toch uitvoeren.',
      android:
        'Komt niet uit een app-winkel. Android vraagt daarom eenmalig of je installeren uit deze bron toestaat. In de lichte versie zit nog geen stad: je kiest er een bij de eerste start en die wordt dan opgehaald. Installeer één van de twee; de ene vervangt de andere.',
      switch: `Werkt alleen op een toestel met homebrew, en is nog experimenteel. Je start hem uit het Homebrew Menu; het programma helpt je om er een tegel op het beginscherm van te maken. <a href="${doc('switch/README.md')}">Uitleg</a>`,
    },
    web: {
      naam: 'In de browser',
      knop: 'Speel nu',
      stand: 'niets te downloaden',
      uitleg:
        'Kies een land, een stad, een spel en wat extra’s. Werkt in een recente Chrome, Edge of Safari, ook op Linux, iPhone en iPad.',
    },
    ouder: `Oudere versies en alle bestanden staan op <a href="${REPO}/releases">de releasepagina</a>.`,
  },

  bouwen: {
    kop: 'Zelf bouwen',
    lead: 'De engine is open. Je mag haar gebruiken, aanpassen en er een eigen stad of spel mee maken, zolang het niet commercieel is en je de bron noemt.',
    links: [
      [REPO, 'De code op GitHub', 'Engine, spellen, steden en gereedschap, zonder bouwstap te starten.'],
      [doc('docs/ENGINE.md'), 'Hoe de engine in elkaar zit', 'De lagen, de haken en waar alles staat.'],
      [
        doc('docs/SPELLEN.md'),
        'Een eigen spel maken',
        'Met een klein voorbeeldspel om van te vertrekken, en hoe je het als pakket uitgeeft.',
      ],
      [
        doc('AGENTS.md'),
        'Met een taalmodel-agent werken',
        'Draaiboeken en een invulbare specificatie voor een stad of een spel.',
      ],
      [
        doc('docs/BOUWEN.md'),
        'Een eigen uitgave bouwen',
        'Kies steden en spellen en maak er een web-, desktop- of telefoonversie van.',
      ],
      [doc('LICENSE'), 'Licentie', 'De voorwaarden van MIT, niet voor commercieel gebruik.'],
    ],
  },

  contact: {
    kop: 'Meedoen of iets melden',
    lead: 'Een fout gevonden, een idee, of een stad gemaakt die erbij mag? Dat gaat via GitHub.',
    links: [
      [
        `${REPO}/issues/new/choose`,
        'Meld een fout of doe een suggestie',
        'Er zijn formulieren voor een fout en voor een suggestie, zoals een nieuwe stad.',
      ],
      [doc('CONTRIBUTING.md'), 'Zo draag je bij', 'Wat welkom is en hoe je een wijziging aanbiedt.'],
      ['https://nieuwegein.jwh.app', 'nieuwegein.jwh.app', 'De site van de eerste stad, met meer beelden.'],
      ['https://ijsselstein.jwh.app', 'ijsselstein.jwh.app', 'De site van IJsselstein, de stad ernaast.'],
    ],
  },

  werk: {
    kop: 'Ander werk van de maker',
    lead: 'De Openworld Engine is gemaakt door Jan Willem Hengeveld, leraar en bouwer. Hij maakte ook:',
    alles: 'Al het werk op jwh.app',
    allesAdres: 'https://jwh.app/nl/work',
    github: 'jwhengeveld op GitHub',
    /** [beeld in werk/, naam, adres, zin] */
    stukken: [
      [
        'oefenen',
        'Oefenen.app',
        'https://oefenen.app',
        'Rekenen, spelling, taal, topografie en digitaal van groep 3 tot en met klas 3, met uitleg bij elke fout.',
      ],
      [
        'onderwijstools',
        'Onderwijstools.app',
        'https://www.onderwijstools.app',
        'De voordeur van zijn gratis sites voor het basisonderwijs.',
      ],
      [
        'movimo',
        'Movimo',
        'https://movimo.app',
        'Stop-motionfilms maken van je speelgoed, klei of tekeningen, in de browser en als app.',
      ],
      [
        'doodle',
        'DoodlePortal',
        'https://www.doodleportal.com',
        'Kinderen tekenen op papier, maken een foto en zien hun tekening rondzwemmen op het grote scherm.',
      ],
      [
        'together',
        'Together',
        'https://weartogether.app',
        'Stuur een tekening, foto of briefje naar de wijzerplaat van iemand van wie je houdt.',
      ],
      [
        'xiwebdesign',
        'Xi Webdesign',
        'https://xiwebdesign.nl',
        'Zijn webbureau: het bouwt je site, jij past hem daarna zelf aan.',
      ],
    ],
  },

  voet: [
    `Openworld Engine {versie}. Kaartgegevens: Kadaster en PDOK (BGT, BAG, 3D Basisvoorziening, AHN, luchtfoto), OpenStreetMap-bijdragers, Rijkswaterstaat. De volledige lijst staat in <a href="${doc('game/licenties.txt')}">licenties.txt</a> en <a href="${doc('NOTICE')}">NOTICE</a>.`,
    'Namen van winkels en bedrijven in een stad komen uit open gegevens. Er is geen band met deze bedrijven.',
  ],

  script: {
    dezePlek: 'Deze plek',
    overig: 'Overig',
    zoeken: 'Zoeken…',
    niets: 'Die plaats vinden we niet. Probeer een andere schrijfwijze.',
    een: 'Gevonden. Kies om te beginnen:',
    meer: 'Welke bedoel je?',
    mislukt: 'Zoeken lukt nu niet. Probeer het zo nog eens.',
    druk: '. De lijst is nu niet op te halen; kijk zolang daar.',
    leeg: '. Er staat nog niets in de lijst.',
    oud: 'GitHub antwoordt nu niet; dit is de lijst van de vorige keer.',
    versie: 'versie {n}',
    ster: '{n} ster',
    sterren: '{n} sterren',
    ontbreekt: 'nog niet beschikbaar voor deze versie',
  },
};

const en = {
  taal: 'en',
  naamVanTaal: 'English',
  ookHier: 'This page is also available in English',
  og: 'en_GB',
  titel: 'Openworld Engine: play in a real city',
  omschrijving:
    'An open world in your browser, built from open map data. Play one of the finished cities or have your own town made.',
  terug: 'Another town or city',
  nav: {
    naam: 'Main menu',
    talen: 'Language',
    steden: 'Cities',
    eigen: 'Your own town',
    downloads: 'Download',
    bouwen: 'Build your own',
  },

  opening: {
    beeld: 'The centre of Nieuwegein as the game draws it',
    kop: 'Play in a real city',
    lead: 'An open world in your browser, built from open map data: every street, every house and every tram stop where it really is. Walk around, drive the tram, take out the fire engine or fly over it all.',
    vraag: 'Which place would you like to play?',
    voorbeeld: 'For example Culemborg',
    zoek: 'Search',
    nieuw:
      'A place that is not there yet is made in your own browser in a few minutes. Nothing to install, no account.',
    programma: 'Rather have an app? <a href="#downloads">Download for Mac, Windows, Android or Switch</a>',
  },

  steden: {
    kop: 'Finished cities',
    lead: 'These cities were built in advance and finished by hand, with their own buildings, shops, tram and bus lines, and jobs to do. Nieuwegein and IJsselstein start right away; Utrecht and Ede are downloaded first.',
    beeld: '{stad} in the game, seen from above',
    speel: 'Play {stad}',
    /** wie de stad als eerste maakte, en waarmee */
    maker: 'Original maker: {wie}, with {werk}.',
    eerst: 'Downloads {mb} MB first.',
    meer: 'More cities to download',
    zoek: 'Search for a city or country',
    niets: 'That city is not on the list. At the top of the page you can have it built.',
    over: {
      nieuwegein:
        'All of Nieuwegein at full scale, with Cityplaza, Fort Jutphaas, Vreeswijk, trams 20 and 21, and live data.',
      ijsselstein:
        'All of IJsselstein, with the old town centre, the two churches of Saint Nicholas, windmill De Windotter, tram 21 and the tall transmitter mast.',
      utrecht:
        'The old city of Utrecht at full scale, with the Dom Tower, the Oudegracht and its wharves, the station, trams, trains and buses.',
      ede: 'Ede at full scale, from Kernhem to the ENKA site, with 144 modelled buildings and monuments, two windmills, the station and the Eder Kuil.',
    },
  },

  anderen: {
    kop: 'Made by others',
    lead: 'Anyone can put a city or a game on GitHub and share it. Pick one and you first see what it is and who made it; adding it is up to you. We have not checked them, and they may contain code of their own.',
    steden: 'Cities by others',
    stedenLink: 'Cities on GitHub',
    spellen: 'Games by others',
    spellenLink: 'Games on GitHub',
    delen: `Want to share something? Add the topic <b>openworld-stad</b> (a city) or <b>openworld-spel</b> (a game) to your repository and it shows up here by itself. <a href="${doc('docs/STADSPAKKET.md')}">How to make a package</a> (in Dutch)`,
  },

  eigen: {
    kop: 'A city that is not there yet',
    lead: 'There are three ways to get a place into the game. They use the same open data and produce the same format.',
    wegen: [
      [
        'In the browser',
        'Search for a place above. The game fetches roads, buildings, water, greenery and heights, and builds the city while you wait. Bus and tram lines come along where they are public. <a href="#zoek">Find a place</a>',
      ],
      [
        'With a script',
        `One command on your own computer makes a city that you add to the game and that starts straight away from then on. <a href="${doc('docs/NIEUWE-STAD.md')}">Guide to a new city (in Dutch)</a>`,
      ],
      [
        'Finished by hand',
        `A set way of working to finish a city: special buildings as models of their own, shops, sights and texts. That is how IJsselstein was made. <a href="${doc('docs/STAD-UITWERKEN.md')}">Guide to finishing a city (in Dutch)</a>`,
      ],
    ],
    pakket: `You share a finished city as a separate package, with its own code, pictures and games. <a href="https://github.com/jwhengeveld/openworld-nl-nieuwegein">Nieuwegein has its own repository</a> that works this way; the format is explained in <a href="${doc('docs/STADSPAKKET.md')}">the description of the packages</a> (in Dutch).`,
  },

  spellen: {
    kop: 'What you can do there',
    lead: 'Every game is a separate file on top of the same city. These are included, and you can add one of your own.',
    namen: {
      vrij: 'Walking around',
      ov: 'Tram and bus',
      trein: 'Train',
      brandweer: 'Fire brigade',
      race: 'Racing',
      kart: 'Karting',
      vliegen: 'Flying',
      bezorgen: 'Deliveries',
    },
  },

  downloads: {
    kop: 'Download',
    lead: 'The same game as an app on your own device. Nieuwegein is included as the example city; the app fetches other cities when you choose them.',
    zonder: 'on the releases page',
    knop: {
      mac: 'Download .dmg',
      win: 'Download .exe',
      android: 'Download .apk',
      androidLicht: 'Download light .apk',
      kaart: 'Download everything (zip)',
      nro: 'Launcher only (.nro)',
    },
    uitleg: {
      mac: 'For a Mac with an Apple chip (M1 or newer). The app is not signed by Apple. If your Mac says it is damaged or cannot be opened, drag it to Applications and type this once in Terminal: <code>xattr -cr /Applications/Nieuwegein.app</code>',
      win: 'Installer for 64-bit Windows. It is not signed by Microsoft. If a warning appears, choose More info and then Run anyway.',
      android:
        'Does not come from an app store, so Android asks once whether you allow installing from this source. The light version has no city in it yet: you choose one the first time you start, and it is downloaded then. Install one of the two; each replaces the other.',
      switch: `Only works on a console with homebrew, and still experimental. You start it from the Homebrew Menu; the app helps you make a tile for it on the home screen. <a href="${doc('switch/README.md')}">Instructions (in Dutch)</a>`,
    },
    web: {
      naam: 'In the browser',
      knop: 'Play now',
      stand: 'nothing to download',
      uitleg:
        'Pick a country, a city, a game and some extras. Works in a recent Chrome, Edge or Safari, also on Linux, iPhone and iPad.',
    },
    ouder: `Older versions and all files are on <a href="${REPO}/releases">the releases page</a>.`,
  },

  bouwen: {
    kop: 'Build your own',
    lead: 'The engine is open. You may use it, change it and make your own city or game with it, as long as it is not commercial and you credit the source. The documentation is in Dutch, with the main parts in English too.',
    links: [
      [REPO, 'The code on GitHub', 'Engine, games, cities and tools. Runs without a build step.'],
      [
        doc('docs/ENGINE.md'),
        'How the engine is put together (in Dutch)',
        'The layers, the hooks and where everything lives.',
      ],
      [
        doc('docs/SPELLEN.md'),
        'Make your own game (in Dutch)',
        'With a small example game to start from, and how to publish it as a package.',
      ],
      [
        doc('AGENTS.md'),
        'Working with an AI agent (in Dutch)',
        'Step-by-step guides and a specification to fill in for a city or a game.',
      ],
      [
        doc('docs/BOUWEN.md'),
        'Build your own edition (in Dutch)',
        'Pick cities and games and turn them into a web, desktop or phone version.',
      ],
      [doc('LICENSE'), 'Licence', 'The terms of MIT, not for commercial use.'],
    ],
  },

  contact: {
    kop: 'Join in or report something',
    lead: 'Found a mistake, have an idea, or made a city that should be included? That goes through GitHub.',
    links: [
      [
        `${REPO}/issues/new/choose`,
        'Report a bug or make a suggestion',
        'There are forms for a bug and for a suggestion, such as a new city. The forms are in Dutch.',
      ],
      [doc('CONTRIBUTING.md'), 'How to contribute (in Dutch)', 'What is welcome and how to offer a change.'],
      ['https://nieuwegein.jwh.app/en/', 'nieuwegein.jwh.app', 'The site of the first city, with more pictures.'],
      ['https://ijsselstein.jwh.app/en/', 'ijsselstein.jwh.app', 'The site of IJsselstein, the town next door.'],
    ],
  },

  werk: {
    kop: 'Other work by the maker',
    lead: 'The Openworld Engine is made by Jan Willem Hengeveld, teacher and builder. He also made:',
    alles: 'All work on jwh.app',
    allesAdres: 'https://jwh.app/en/work',
    github: 'jwhengeveld on GitHub',
    stukken: [
      [
        'oefenen',
        'Learnbits.app',
        'https://learnbits.app',
        'Maths, spelling, grammar, geography and digital skills for ages 6 to 15, with an explanation for every mistake.',
      ],
      [
        'onderwijstools',
        'Onderwijstools.app',
        'https://www.onderwijstools.app',
        'The front door to his free primary school sites, most of them in Dutch.',
      ],
      [
        'movimo',
        'Movimo',
        'https://movimo.app',
        'Make stop-motion films with your toys, clay or drawings, in the browser and as an app.',
      ],
      [
        'doodle',
        'DoodlePortal',
        'https://www.doodleportal.com',
        'Children draw on paper, take a photo, and watch their drawing swim across the big screen.',
      ],
      [
        'together',
        'Together',
        'https://weartogether.app',
        'Send a drawing, photo or note straight to the watch face of someone you love.',
      ],
      [
        'xiwebdesign',
        'Xi Webdesign',
        'https://xiwebdesign.nl',
        'His web studio: it builds your site, you take it from there. In Dutch.',
      ],
    ],
  },

  voet: [
    `Openworld Engine {versie}. Map data: Kadaster and PDOK (BGT, BAG, 3D Basisvoorziening, AHN, aerial photos), OpenStreetMap contributors, Rijkswaterstaat. The full list is in <a href="${doc('game/licenties.txt')}">licenties.txt</a> and <a href="${doc('NOTICE')}">NOTICE</a>.`,
    'Names of shops and companies in a city come from open data. There is no connection with these companies.',
  ],

  script: {
    dezePlek: 'This spot',
    overig: 'Other',
    zoeken: 'Searching…',
    niets: 'We cannot find that place. Try a different spelling.',
    een: 'Found it. Choose it to begin:',
    meer: 'Which one do you mean?',
    mislukt: 'Searching does not work right now. Try again in a moment.',
    druk: '. The list cannot be fetched right now; have a look there instead.',
    leeg: '. There is nothing on the list yet.',
    oud: 'GitHub is not answering; this is the list from last time.',
    versie: 'version {n}',
    ster: '{n} star',
    sterren: '{n} stars',
    ontbreekt: 'not available yet for this version',
  },
};

/** alle talen van de pagina; de eerste staat op /, de andere op /<taal>/ */
export const TALEN = [nl, en, de, fr];
