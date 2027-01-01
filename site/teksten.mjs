// Alle teksten van de stadssites (nieuwegein.jwh.app, ijsselstein.jwh.app en woudenberg.jwh.app), in het Nederlands en het Engels; Duits en Frans staan in taal/. Aanpassen doe je hier.
// Een taal erbij: maak een set met dezelfde sleutels, zet haar in TALEN en geef de beelden in tools/beelden.json een onderschrift in die taal.
// Onder `steden` staat wat per stad anders is; de rest geldt voor elke stad. {start} is een grootte die de bouwstap uitrekent.
// De teksten over de persoon en de projecten komen van jwh.app, xiwebdesign.nl en doodleportal.com.

import { de } from './taal/de.mjs';
import { fr } from './taal/fr.mjs';

const nl = {
  taal: 'nl',
  naamVanTaal: 'Nederlands',
  jwh: 'https://jwh.app/nl',
  og: 'nl_NL',
  overslaan: 'Naar de inhoud',
  nav: {
    naam: 'Hoofdmenu',
    talen: 'Taal',
    maker: 'Van dezelfde maker',
    spel: 'Over het spel',
    steden: 'Andere steden',
  },

  werk: {
    kop: 'Van dezelfde maker',
    alles: 'Al het werk op jwh.app',
    stukken: [
      {
        beeld: 'oefenen',
        naam: 'Oefenen.app',
        url: 'https://oefenen.app',
        adres: 'oefenen.app',
        tekst:
          'Rekenen, spelling, taal, topografie en digitaal van groep 3 tot en met klas 3. Elk kind oefent op zijn eigen niveau en krijgt uitleg bij elke fout.',
        alt: 'De voorpagina van Oefenen.app',
      },
      {
        beeld: 'xi',
        naam: 'Xi Webdesign',
        url: 'https://xiwebdesign.nl',
        adres: 'xiwebdesign.nl',
        tekst:
          'Websites voor ondernemers. Wij bouwen je site, daarna klik je zelf op een tekst en pas je hem aan. Een voorbeeld op basis van je huidige site is gratis.',
        alt: 'De voorpagina van Xi Webdesign met de tekst Wij bouwen, jij past aan',
      },
      {
        beeld: 'doodle',
        naam: 'DoodlePortal',
        url: 'https://www.doodleportal.com',
        adres: 'doodleportal.com',
        tekst:
          'Kinderen tekenen op papier, maken een foto en zien hun tekening even later rondzwemmen op het grote scherm.',
        alt: 'De voorpagina van DoodlePortal met een aquarium vol getekende vissen',
      },
    ],
  },

  spel: {
    start: 'Start het spel',
    download: 'Download als app',
    laadt: 'Bij het starten wordt ongeveer {start} geladen. Op een computer is het mooier dan op een telefoon.',
    keuze: 'Beelden uit het spel',
    pauze: 'Beelden stilzetten',
    terug: 'Over dit spel en de maker',
    kunKop: 'Wat je er kunt doen',
  },

  download: {
    kop: 'Meenemen kan ook',
    zip: {
      titel: 'Als zip',
      tekst:
        'Voor Windows, Mac en Linux. Pak hem uit en open het startbestand van jouw computer. Het spel draait dan in je browser, vanaf je eigen schijf.',
      knop: 'Download de zip',
      let: 'Je computer kan bij het eerste keer openen waarschuwen, omdat het bestand van internet komt. In LEES MIJ.txt staat wat je dan doet.',
    },
    desktop: {
      titel: 'Mac en Windows',
      tekst:
        'Het spel in een eigen venster, met mooier beeld op een snelle computer. Nieuwe versies komen vanzelf binnen. Op een Mac heb je een Apple-chip nodig.',
      mac: 'Voor Mac',
      win: 'Voor Windows',
    },
    mobiel: {
      titel: 'Android en Switch',
      tekst:
        'Op Android installeer je het spel als apk-bestand, buiten de app-winkel om. De versie voor de Switch is eenvoudiger en werkt alleen op een toestel met homebrew.',
      android: 'Voor Android',
      switch: 'Voor Switch',
    },
    web: {
      titel: 'Gewoon in de browser',
      tekst: 'Niets te downloaden. Werkt ook op Linux, iPhone en iPad.',
      knop: 'Start het spel',
    },
  },

  voet: {
    knop: 'Neem contact op',
    xi: 'Website gemaakt door Xi Webdesign',
    klein: [
      'Dit is een onofficieel spel. De gemeente, Cityplaza, het vervoerbedrijf en de winkels werken er niet aan mee. Merken en logo’s zijn van hun eigenaars en staan er alleen om de stad herkenbaar te maken.',
      'Gemaakt met open gegevens: Kadaster en PDOK (BGT, BAG, 3D Basisvoorziening en luchtfoto), AHN, en © OpenStreetMap-bijdragers via Overture Maps. Alle bronnen staan in het spel, in het menu bij Over.',
    ],
  },

  verder: {
    kop: 'Verder dan {stad}',
    naar: 'Bekijk {buur}',
    speel: 'Speel {buur}',
    beeld: '{buur} in het spel',
    plaats: {
      titel: 'Elke andere plaats',
      tekst:
        'Typ de naam van een stad of dorp en het spel bouwt het in een paar minuten in je browser, uit open kaartgegevens. Op dezelfde pagina staan ook steden en spellen die anderen delen.',
      knop: 'Zoek een plaats',
    },
    engine: {
      titel: 'De Openworld Engine',
      tekst:
        'Het programma onder dit spel heet de Openworld Engine: het zet open kaartgegevens om in een stad waar je doorheen kunt lopen en rijden. De code is openbaar, dus je kunt er zelf een stad of spel mee maken, zolang het niet commercieel is.',
      knop: 'Hoe het werkt',
      code: 'De code op GitHub',
    },
  },

  weg: {
    titel: 'Deze straat bestaat niet',
    tekst: 'Niet in het echt en ook niet in het spel.',
    knop: 'Terug naar de startpagina',
  },

  steden: {
    nieuwegein: {
      titel: 'Nieuwegein op ware grootte, een spel van Jan Willem Hengeveld',
      omschrijving:
        'Heel Nieuwegein nagebouwd als spel in de browser: loop, fiets, rijd auto en bestuur de tram. Gemaakt door Jan Willem Hengeveld, ook van Xi Webdesign, Oefenen.app en DoodlePortal.',
      naam: 'Nieuwegein',
      lead: 'De hele stad op ware grootte, in je browser. Loop, fiets, rijd auto en bestuur de tram.',
      buur: 'Met tram 21 rijd je de stadsgrens over en kom je in de stad ernaast uit: de oude binnenstad met haar gracht, molen De Windotter en de hoogste toren van Nederland.',
      download: '',
      zip: '',
      kun: [
        ['Onderweg', 'Lopen, fietsen en autorijden door alle wijken. Met de tram mee, of zelf achter de knoppen.'],
        ['Winkelen', 'Cityplaza vanbinnen, met de winkels op hun echte plek.'],
        ['Opdrachten', 'Pakketten bezorgen, een fietstocht op tijd en een route langs de kunst in de stad.'],
        ['Zoeken', 'Plekken om te ontdekken, en geheimen die nergens op de kaart staan.'],
        ['Beeld', 'Op straat, van bovenaf of als miniatuur. Wisselen kan altijd.'],
        ['Weer', 'Vier seizoenen, dag en nacht, zon, regen, mist en sneeuw.'],
        [
          'Nu',
          'De klok, het weer, de trams en de bussen lopen gelijk met buiten. Op de haltes en boven de snelweg staat wat er op dit moment staat.',
        ],
        [
          'Nodig',
          'Een computer met een recente versie van Chrome, Edge of Safari. Het spel gebruikt WebGPU en anders WebGL 2. Op een telefoon of tablet kan het ook, met eenvoudiger beeld.',
        ],
      ],
    },
    ijsselstein: {
      titel: 'IJsselstein op ware grootte, een spel van Jan Willem Hengeveld',
      omschrijving:
        'Heel IJsselstein nagebouwd als spel in de browser: loop langs de gracht, vaar over de Hollandse IJssel en bestuur de tram. Gemaakt door Jan Willem Hengeveld, ook van Xi Webdesign, Oefenen.app en DoodlePortal.',
      naam: 'IJsselstein',
      lead: 'De hele stad op ware grootte, in je browser. Loop, fiets, rijd auto en bestuur de tram.',
      buur: 'Met tram 21 rijd je de stadsgrens over en kom je in de stad ernaast uit, met Cityplaza, Fort Jutphaas en de sluizen van Vreeswijk.',
      download: 'Het programma begint in Nieuwegein; IJsselstein kies je in het menu.',
      zip: 'IJsselstein en Nieuwegein zitten er allebei in.',
      kun: [
        [
          'Onderweg',
          'Lopen, fietsen, varen en autorijden door alle wijken. Met tram 21 mee, of zelf achter de knoppen.',
        ],
        [
          'De oude stad',
          'De gracht rond de binnenstad, de twee Nicolaaskerken, de kasteeltoren en molen De Windotter.',
        ],
        [
          'Opdrachten',
          'De klepel van de grote klok terugbrengen, graan halen voor de molenaar en een fietsronde om de gracht.',
        ],
        ['De zendmast', 'De Gerbrandytoren, ruim 366 meter hoog. Je kunt er met een vleugelpak vanaf.'],
        ['Beeld', 'Op straat, van bovenaf of als miniatuur. Wisselen kan altijd.'],
        ['Weer', 'Vier seizoenen, dag en nacht, zon, regen, mist en sneeuw.'],
        ['Zoeken', 'Plekken om te ontdekken, en geheimen die nergens op de kaart staan.'],
        [
          'Nodig',
          'Een computer met een recente versie van Chrome, Edge of Safari. Het spel gebruikt WebGPU en anders WebGL 2. Op een telefoon of tablet kan het ook, met eenvoudiger beeld.',
        ],
      ],
    },
    woudenberg: {
      titel: 'Woudenberg op ware grootte, een spel van Jan Willem Hengeveld',
      omschrijving:
        'Heel Woudenberg nagebouwd als spel in de browser: beklim de Pyramide van Austerlitz, zwem en vaar in het Henschotermeer en rijd langs het Raadhuis, Cultuurhuis en de Dorpskerk. Gemaakt door Jan Willem Hengeveld.',
      naam: 'Woudenberg',
      lead: 'De hele gemeente op ware grootte, in je browser. Loop, fiets, zwem, vaar en race door Woudenberg.',
      buur: 'In het spel kun je ook overstappen naar Nieuwegein, met Cityplaza, Fort Jutphaas en de sluizen van Vreeswijk.',
      download: 'Het programma begint in Nieuwegein; Woudenberg kies je in het menu.',
      zip: 'Nieuwegein zit erin; Woudenberg haal je als pakket op in het menu.',
      kun: [
        [
          'Onderweg',
          'Lopen, fietsen, zwemmen, varen en autorijden door alle wijken van Woudenberg en de bossen van Den Treek-Henschoten.',
        ],
        [
          'Pyramide & Henschotermeer',
          'De aarden Pyramide van Austerlitz op het echte hoogteprofiel en het Henschotermeer met zandstranden, steigers, sloepen en zwemlijnen.',
        ],
        [
          'Herkenbare gebouwen',
          'Het Raadhuis met Politiepost, het Cultuurhuis, de Brandweer, de Dorpskerk, Kasteel Geerestein, Landgoed De Boom, scholen en winkels met eigen logo’s.',
        ],
        ['Racen & karten', 'Rijd met dynamische racelijn, startlichten, drift-nitro en karten met power-ups over de straten van Woudenberg.'],
        ['Openbaar vervoer', 'Met echte U-OV buslijnen (80, 82, 298, 380, 680 en 683) langs 138 bushaltes.'],
        ['Beeld', 'Op straat, van bovenaf of als miniatuur. Wisselen kan altijd.'],
        ['Weer', 'Vier seizoenen, dag en nacht, zon, regen, mist en sneeuw.'],
        [
          'Nodig',
          'Een computer met een recente versie van Chrome, Edge of Safari. Het spel gebruikt WebGPU en anders WebGL 2. Op een telefoon of tablet kan het ook, met eenvoudiger beeld.',
        ],
      ],
    },
  },
};

const en = {
  taal: 'en',
  naamVanTaal: 'English',
  ookHier: 'This page is also available in English',
  jwh: 'https://jwh.app/en',
  og: 'en_GB',
  overslaan: 'Skip to content',
  nav: {
    naam: 'Main menu',
    talen: 'Language',
    maker: 'By the same maker',
    spel: 'About the game',
    steden: 'Other places',
  },

  werk: {
    kop: 'By the same maker',
    alles: 'All work on jwh.app',
    stukken: [
      {
        beeld: 'oefenen',
        naam: 'Learnbits.app',
        url: 'https://learnbits.app',
        adres: 'learnbits.app',
        tekst:
          'Maths, spelling, grammar, geography and digital skills for ages 6 to 15. Every child practises at their own level and gets an explanation for every mistake.',
        alt: 'The home page of the Dutch version, Oefenen.app',
      },
      {
        beeld: 'xi',
        naam: 'Xi Webdesign',
        url: 'https://xiwebdesign.nl',
        adres: 'xiwebdesign.nl',
        tekst:
          'Websites for small businesses. We build your site, and after that you click on any text and change it yourself. The site is in Dutch.',
        alt: 'The home page of Xi Webdesign',
      },
      {
        beeld: 'doodle',
        naam: 'DoodlePortal',
        url: 'https://www.doodleportal.com',
        adres: 'doodleportal.com',
        tekst:
          'Children draw on paper, take a photo, and moments later watch their drawing swim across the big screen.',
        alt: 'The Dutch home page of DoodlePortal, with an aquarium full of drawn fish',
      },
    ],
  },

  spel: {
    start: 'Start the game',
    download: 'Download as an app',
    laadt: 'About {start} is loaded when you start. It looks better on a computer than on a phone.',
    keuze: 'Pictures from the game',
    pauze: 'Hold the pictures',
    terug: 'About this game and its maker',
    kunKop: 'What you can do there',
  },

  download: {
    kop: 'You can take it with you',
    zip: {
      titel: 'As a zip',
      tekst:
        'For Windows, Mac and Linux. Unpack it and open the start file for your computer. The game then runs in your browser, from your own disk.',
      knop: 'Download the zip',
      let: 'Your computer may show a warning the first time, because the file comes from the internet. LEES MIJ.txt tells you what to do then.',
    },
    desktop: {
      titel: 'Mac and Windows',
      tekst:
        'The game in its own window, with better graphics on a fast computer. New versions arrive by themselves. On a Mac you need an Apple chip.',
      mac: 'For Mac',
      win: 'For Windows',
    },
    mobiel: {
      titel: 'Android and Switch',
      tekst:
        'On Android you install the game from an apk file, outside the app store. The Switch version is simpler and only runs on a console with homebrew.',
      android: 'For Android',
      switch: 'For Switch',
    },
    web: {
      titel: 'Or just in the browser',
      tekst: 'Nothing to download. It also works on Linux, iPhone and iPad.',
      knop: 'Start the game',
    },
  },

  voet: {
    knop: 'Get in touch',
    xi: 'Website made by Xi Webdesign',
    klein: [
      'This is an unofficial game. The municipality, Cityplaza, the transport company and the shops are not involved. Brands and logos belong to their owners and are only there to make the city recognisable.',
      'Made with open data: Kadaster and PDOK (BGT, BAG, 3D Basisvoorziening and aerial photos), AHN, and © OpenStreetMap contributors via Overture Maps. All sources are listed in the game, in the menu under About.',
    ],
  },

  verder: {
    kop: 'Beyond {stad}',
    naar: 'See {buur}',
    speel: 'Play {buur}',
    beeld: '{buur} in the game',
    plaats: {
      titel: 'Anywhere else',
      tekst:
        'Type the name of a town or village and the game builds it in your browser in a few minutes, from open map data. The same page lists cities and games shared by other people.',
      knop: 'Find a place',
    },
    engine: {
      titel: 'The Openworld Engine',
      tekst:
        'The software underneath is called the Openworld Engine: it turns open map data into a city you can walk and drive through. The code is public, so you can make a city or a game of your own with it, as long as it is not commercial.',
      knop: 'How it works',
      code: 'The code on GitHub',
    },
  },

  weg: {
    titel: 'This street does not exist',
    tekst: 'Not in real life, and not in the game either.',
    knop: 'Back to the start page',
  },

  steden: {
    nieuwegein: {
      titel: 'Nieuwegein at full scale, a game by Jan Willem Hengeveld',
      omschrijving:
        'The whole Dutch city of Nieuwegein rebuilt as a game in your browser: walk, cycle, drive and take the controls of the tram. Made by Jan Willem Hengeveld, also behind Xi Webdesign, Learnbits.app and DoodlePortal.',
      naam: 'Nieuwegein',
      lead: 'The whole city at full scale, in your browser. Walk, cycle, drive and take the controls of the tram.',
      buur: 'Ride tram 21 across the city limits and you arrive in the town next door: an old centre inside its canal, windmill De Windotter and the tallest tower in the Netherlands.',
      download: '',
      zip: '',
      kun: [
        ['On the move', 'Walk, cycle and drive through every neighbourhood. Ride the tram, or take the controls.'],
        ['Shopping', 'Cityplaza from the inside, with the shops where they really are.'],
        ['Jobs', 'Deliver parcels, ride against the clock and follow a route past the art in the city.'],
        ['Finding', 'Places to discover, and secrets that are not on any map.'],
        ['Picture', 'At street level, from above or as a miniature. Switch whenever you like.'],
        ['Weather', 'Four seasons, day and night, sun, rain, fog and snow.'],
        [
          'Right now',
          'The clock, the weather, the trams and the buses keep pace with the real city. Stops and motorway signs show what they show at this moment.',
        ],
        [
          'You need',
          'A computer with a recent version of Chrome, Edge or Safari. The game uses WebGPU, or else WebGL 2. A phone or tablet works too, with simpler graphics.',
        ],
      ],
    },
    ijsselstein: {
      titel: 'IJsselstein at full scale, a game by Jan Willem Hengeveld',
      omschrijving:
        'The whole Dutch town of IJsselstein rebuilt as a game in your browser: walk along the canal, sail the Hollandse IJssel and take the controls of the tram. Made by Jan Willem Hengeveld, also behind Xi Webdesign, Learnbits.app and DoodlePortal.',
      naam: 'IJsselstein',
      lead: 'The whole town at full scale, in your browser. Walk, cycle, drive and take the controls of the tram.',
      buur: 'Ride tram 21 across the city limits and you arrive in the city next door, with Cityplaza, Fort Jutphaas and the locks of Vreeswijk.',
      download: 'The app starts in Nieuwegein; you pick IJsselstein from the menu.',
      zip: 'It holds both IJsselstein and Nieuwegein.',
      kun: [
        ['On the move', 'Walk, cycle, sail and drive through every neighbourhood. Ride tram 21, or take the controls.'],
        [
          'The old town',
          'The canal around the centre, the two churches of Saint Nicholas, the castle tower and windmill De Windotter.',
        ],
        [
          'Jobs',
          'Bring back the clapper of the great bell, fetch grain for the miller and cycle a lap around the canal.',
        ],
        ['The mast', 'The Gerbrandytoren, over 366 metres tall. You can leave it in a wingsuit.'],
        ['Picture', 'At street level, from above or as a miniature. Switch whenever you like.'],
        ['Weather', 'Four seasons, day and night, sun, rain, fog and snow.'],
        ['Finding', 'Places to discover, and secrets that are not on any map.'],
        [
          'You need',
          'A computer with a recent version of Chrome, Edge or Safari. The game uses WebGPU, or else WebGL 2. A phone or tablet works too, with simpler graphics.',
        ],
      ],
    },
    woudenberg: {
      titel: 'Woudenberg at full scale, a game by Jan Willem Hengeveld',
      omschrijving:
        'The whole Dutch municipality of Woudenberg rebuilt as a browser game: visit the Pyramid of Austerlitz, swim and boat on the Henschotermeer and drive past the town hall, Cultuurhuis and Dorpskerk. Made by Jan Willem Hengeveld.',
      naam: 'Woudenberg',
      lead: 'The whole municipality at full scale, in your browser. Walk, cycle, swim, boat and race through Woudenberg.',
      buur: 'In the game you can also switch to Nieuwegein, with Cityplaza, Fort Jutphaas and the locks of Vreeswijk.',
      download: 'The app starts in Nieuwegein; you pick Woudenberg from the menu.',
      zip: 'It holds Nieuwegein; Woudenberg downloads as a city pack from the menu.',
      kun: [
        [
          'On the move',
          'Walk, cycle, swim, boat and drive through every neighbourhood of Woudenberg and the woods of Den Treek-Henschoten.',
        ],
        [
          'Pyramid & Henschotermeer',
          'The Pyramid of Austerlitz on real elevation data and the Henschotermeer lake with sandy beaches, jetties, boats and swim lines.',
        ],
        [
          'Landmarks',
          'Town hall and police post, Cultuurhuis, fire station, Dorpskerk, Geerestein Castle, De Boom estate, schools and shops with real local logos.',
        ],
        ['Racing & karting', 'Dynamic racing line, start gantry lights, drift-to-nitro and karting with power-ups on Woudenberg streets.'],
        ['Public transport', 'Real U-OV bus lines (80, 82, 298, 380, 680 and 683) serving 138 bus stops.'],
        ['Picture', 'At street level, from above or as a miniature. Switch whenever you like.'],
        ['Weather', 'Four seasons, day and night, sun, rain, fog and snow.'],
        [
          'You need',
          'A computer with a recent version of Chrome, Edge or Safari. The game uses WebGPU, or else WebGL 2. A phone or tablet works too, with simpler graphics.',
        ],
      ],
    },
  },
};

/** alle talen van de sites; de eerste staat op /, de andere op /<taal>/ */
export const TALEN = [nl, en, de, fr];
/** de teksten van een stad in een taal, met de gegevens van die stad erbij onder `stad` */
export const tekst = (taal, id) => {
  const t = TALEN.find(q => q.taal === taal);
  return { ...t, id, stad: t.steden[id] };
};
