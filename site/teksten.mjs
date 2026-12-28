// Alle teksten van de startpagina, in het Nederlands en het Engels. Aanpassen doe je hier.
// {start}, {spel} en {zip} zijn groottes die de bouwstap uitrekent; {jaar} is het jaar van bouwen.
// De teksten over de persoon en de projecten komen van jwh.app, xiwebdesign.nl en doodleportal.com.

export const nl = {
  taal: 'nl', ander: 'en', pad: '/', anderPad: '/en/', jwh: 'https://jwh.app/nl', og: 'nl_NL',
  titel: 'Nieuwegein op ware grootte, een spel van Jan Willem Hengeveld',
  omschrijving: 'Heel Nieuwegein nagebouwd als spel in de browser: loop, fiets, rijd auto en bestuur de tram. Gemaakt door Jan Willem Hengeveld, ook van Xi Webdesign, Oefenen.app en DoodlePortal.',
  overslaan: 'Naar de inhoud',
  nav: { naam: 'Hoofdmenu', werk: 'Werk', tools: 'Tools', over: 'Over', contact: 'Contact', taal: 'In het Engels', speel: 'Speel', maker: 'Van dezelfde maker', spel: 'Over het spel' },

  werk: {
    kop: 'Van dezelfde maker', alles: 'Al het werk op jwh.app',
    stukken: [
      { beeld: 'oefenen', naam: 'Oefenen.app', url: 'https://oefenen.app', adres: 'oefenen.app', tekst: 'Rekenen, spelling, taal, topografie en digitaal van groep 3 tot en met klas 3. Elk kind oefent op zijn eigen niveau en krijgt uitleg bij elke fout.', alt: 'De voorpagina van Oefenen.app' },
      { beeld: 'xi', naam: 'Xi Webdesign', url: 'https://xiwebdesign.nl', adres: 'xiwebdesign.nl', tekst: 'Websites voor ondernemers. Wij bouwen je site, daarna klik je zelf op een tekst en pas je hem aan. Een voorbeeld op basis van je huidige site is gratis.', alt: 'De voorpagina van Xi Webdesign met de tekst Wij bouwen, jij past aan' },
      { beeld: 'doodle', naam: 'DoodlePortal', url: 'https://www.doodleportal.com', adres: 'doodleportal.com', tekst: 'Kinderen tekenen op papier, maken een foto en zien hun tekening even later rondzwemmen op het grote scherm.', alt: 'De voorpagina van DoodlePortal met een aquarium vol getekende vissen' },
    ],
  },

  spel: {
    naam: 'Nieuwegein', lead: 'De hele stad op ware grootte, in je browser. Loop, fiets, rijd auto en bestuur de tram.',
    start: 'Start het spel', download: 'Download als app',
    laadt: 'Bij het starten wordt ongeveer {start} geladen. Op een computer is het mooier dan op een telefoon.',
    keuze: 'Beelden uit het spel', pauze: 'Beelden stilzetten', speel: 'Beelden laten wisselen',
    kunKop: 'Wat je er kunt doen',
    kun: [
      ['Onderweg', 'Lopen, fietsen en autorijden door alle wijken. Met de tram mee, of zelf achter de knoppen.'],
      ['Winkelen', 'Cityplaza vanbinnen, met de winkels op hun echte plek.'],
      ['Opdrachten', 'Pakketten bezorgen, een fietstocht op tijd en een route langs de kunst in de stad.'],
      ['Zoeken', 'Plekken om te ontdekken, en geheimen die nergens op de kaart staan.'],
      ['Beeld', 'Op straat, van bovenaf of als miniatuur. Wisselen kan altijd.'],
      ['Weer', 'Vier seizoenen, dag en nacht, zon, regen, mist en sneeuw.'],
      ['Nu', 'De klok, het weer, de trams en de bussen lopen gelijk met buiten. Op de haltes en boven de snelweg staat wat er op dit moment staat.'],
      ['Nodig', 'Een computer met een recente versie van Chrome, Edge of Safari. Het spel gebruikt WebGPU en anders WebGL 2. Op een telefoon of tablet kan het ook, met eenvoudiger beeld.'],
    ],
  },

  download: {
    kop: 'Meenemen kan ook',
    zip: {
      titel: 'Als zip', tekst: 'Voor Windows, Mac en Linux. Pak hem uit en open het startbestand van jouw computer. Het spel draait dan in je browser, vanaf je eigen schijf.',
      knop: 'Download de zip', maat: '{zip}',
      let: 'Je computer kan bij het eerste keer openen waarschuwen, omdat het bestand van internet komt. In LEES MIJ.txt staat wat je dan doet.',
    },
    desktop: {
      titel: 'Desktop-app (Windows & Mac)',
      tekst: 'Het spel in een eigen venster, met mooier beeld op een snelle computer. Nieuwe versies komen vanzelf binnen.',
      mac: 'Download voor Mac (.dmg)',
      win: 'Download voor Windows (.exe)',
      url: 'https://github.com/jwhengeveld/openworld-engine/releases/latest',
    },
  },

  voet: {
    kop: 'Iets te bouwen?', tekst: 'Een idee, een vraag, of een klus die blijft liggen: laat het weten.', knop: 'Neem contact op',
    xi: 'Website gemaakt door Xi Webdesign', xiCta: 'Ook zo’n mooie website? Neem contact op',
    klein: [
      'Dit is een onofficieel spel. De gemeente, Cityplaza, het vervoerbedrijf en de winkels werken er niet aan mee. Merken en logo’s zijn van hun eigenaars en staan er alleen om de stad herkenbaar te maken.',
      'Gemaakt met open gegevens: Kadaster en PDOK (BGT, BAG, 3D Basisvoorziening en luchtfoto), AHN, en © OpenStreetMap-bijdragers via Overture Maps. Alle bronnen staan in het spel, in het menu bij Over.',
    ],
  },
};

export const en = {
  taal: 'en', ander: 'nl', pad: '/en/', anderPad: '/', jwh: 'https://jwh.app/en', og: 'en_GB',
  titel: 'Nieuwegein at full scale, a game by Jan Willem Hengeveld',
  omschrijving: 'The whole Dutch city of Nieuwegein rebuilt as a game in your browser: walk, cycle, drive and take the controls of the tram. Made by Jan Willem Hengeveld, also behind Xi Webdesign, Learnbits.app and DoodlePortal.',
  overslaan: 'Skip to content',
  nav: { naam: 'Main menu', werk: 'Work', tools: 'Tools', over: 'About', contact: 'Contact', taal: 'In Dutch', speel: 'Play', maker: 'By the same maker', spel: 'About the game' },

  werk: {
    kop: 'By the same maker', alles: 'All work on jwh.app',
    stukken: [
      { beeld: 'oefenen', naam: 'Learnbits.app', url: 'https://learnbits.app', adres: 'learnbits.app', tekst: 'Maths, spelling, grammar, geography and digital skills for ages 6 to 15. Every child practises at their own level and gets an explanation for every mistake.', alt: 'The home page of the Dutch version, Oefenen.app' },
      { beeld: 'xi', naam: 'Xi Webdesign', url: 'https://xiwebdesign.nl', adres: 'xiwebdesign.nl', tekst: 'Websites for small businesses. We build your site, and after that you click on any text and change it yourself. The site is in Dutch.', alt: 'The home page of Xi Webdesign' },
      { beeld: 'doodle', naam: 'DoodlePortal', url: 'https://www.doodleportal.com', adres: 'doodleportal.com', tekst: 'Children draw on paper, take a photo, and moments later watch their drawing swim across the big screen.', alt: 'The Dutch home page of DoodlePortal, with an aquarium full of drawn fish' },
    ],
  },

  spel: {
    naam: 'Nieuwegein', lead: 'The whole city at full scale, in your browser. Walk, cycle, drive and take the controls of the tram.',
    start: 'Start the game', download: 'Download as an app',
    laadt: 'About {start} is loaded when you start. It looks better on a computer than on a phone. The game itself is in Dutch.',
    keuze: 'Pictures from the game', pauze: 'Hold the pictures', speel: 'Let the pictures change',
    kunKop: 'What you can do there',
    kun: [
      ['On the move', 'Walk, cycle and drive through every neighbourhood. Ride the tram, or take the controls.'],
      ['Shopping', 'Cityplaza from the inside, with the shops where they really are.'],
      ['Jobs', 'Deliver parcels, ride against the clock and follow a route past the art in the city.'],
      ['Finding', 'Places to discover, and secrets that are not on any map.'],
      ['Picture', 'At street level, from above or as a miniature. Switch whenever you like.'],
      ['Weather', 'Four seasons, day and night, sun, rain, fog and snow.'],
      ['Right now', 'The clock, the weather, the trams and the buses keep pace with the real city. Stops and motorway signs show what they show at this moment.'],
      ['You need', 'A computer with a recent version of Chrome, Edge or Safari. The game uses WebGPU, or else WebGL 2. A phone or tablet works too, with simpler graphics.'],
    ],
  },

  download: {
    kop: 'You can take it with you',
    zip: {
      titel: 'As a zip', tekst: 'For Windows, Mac and Linux. Unpack it and open the start file for your computer. The game then runs in your browser, from your own disk.',
      knop: 'Download the zip', maat: '{zip}',
      let: 'Your computer may show a warning the first time, because the file comes from the internet. LEES MIJ.txt tells you what to do then.',
    },
    desktop: {
      titel: 'Desktop app (Windows & Mac)',
      tekst: 'The game in its own window, with better graphics on a fast computer. New versions arrive by themselves.',
      mac: 'Download for Mac (.dmg)',
      win: 'Download for Windows (.exe)',
      url: 'https://github.com/jwhengeveld/openworld-engine/releases/latest',
    },
  },

  voet: {
    kop: 'Something to build?', tekst: 'An idea, a question, or a job that keeps getting postponed: drop me a line.', knop: 'Get in touch',
    xi: 'Website made by Xi Webdesign', xiCta: 'Want a website like this? Get in touch',
    klein: [
      'This is an unofficial game. The municipality, Cityplaza, the transport company and the shops are not involved. Brands and logos belong to their owners and are only there to make the city recognisable.',
      'Made with open data: Kadaster and PDOK (BGT, BAG, 3D Basisvoorziening and aerial photos), AHN, and © OpenStreetMap contributors via Overture Maps. All sources are listed in the game, in the menu under Over.',
    ],
  },
};
