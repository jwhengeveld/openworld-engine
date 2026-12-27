// Alle teksten van de startpagina, in het Nederlands en het Engels. Aanpassen doe je hier.
// {start}, {spel} en {zip} zijn groottes die de bouwstap uitrekent; {jaar} is het jaar van bouwen.
// De teksten over de persoon en de projecten komen van jwh.app, xiwebdesign.nl en movimo.app.

export const nl = {
  taal: 'nl', ander: 'en', pad: '/', anderPad: '/en/', jwh: 'https://jwh.app/nl', og: 'nl_NL',
  titel: 'Nieuwegein op ware grootte, een spel van Jan Willem Hengeveld',
  omschrijving: 'Heel Nieuwegein nagebouwd als spel in de browser: loop, fiets, rijd auto en bestuur de tram. Gemaakt door Jan Willem Hengeveld, ook van Xi Webdesign, Movimo en oefenen.app.',
  overslaan: 'Naar de inhoud',
  nav: { naam: 'Hoofdmenu', werk: 'Werk', tools: 'Tools', over: 'Over', contact: 'Contact', taal: 'In het Engels', speel: 'Speel' },

  opening: {
    label: 'Jan Willem Hengeveld · leraar · Ontwikkelkracht (OCW) · bouwer',
    kop: ['Ik bouw gereedschap', 'voor het onderwijs.', 'En een stad.'],
    lead: 'Overdag werk ik aan beter onderwijs bij Ontwikkelkracht, het programma van het ministerie van OCW. Daarnaast maak ik de tools en sites die ik voor de klas zelf nodig had. En nu ook dit: heel Nieuwegein op ware grootte, om in rond te lopen.',
    knop: 'Naar het spel', over: 'Over mij',
    beeld: 'Nieuwegein vanuit de lucht in het spel: flats, Cityplaza en in de verte de horizon.',
    schuif: 'Grens tussen de kaart en het spel', kaart: 'Kaart', spel: 'Spel',
  },

  dingen: [
    { code: 'C01', kleur: 'cut', titel: 'Lesgeven', tekst: 'Het begon in de klas en dat is nog steeds waar ik alles aan afmeet: werkt het maandagochtend, of niet?' },
    { code: 'C02', kleur: 'score', titel: 'Ontwikkelkracht', tekst: 'De brug tussen onderzoek en praktijk: wat weten we, en wat heeft een school nodig om er iets mee te kunnen.' },
    { code: 'C03', kleur: 'mark', titel: 'Bouwen', tekst: 'Webapps, sites en tools voor het onderwijs. Meestal omdat ik ze zelf nodig had en ze niet bestonden.' },
  ],

  werk: {
    kop: 'Ook van mijn werkbank', alles: 'Al het werk',
    xi: {
      naam: 'Xi Webdesign', soort: 'Websites', url: 'https://www.xiwebdesign.nl', adres: 'xiwebdesign.nl',
      tekst: 'Je ziet je nieuwe website eerst helemaal af, in je eigen huisstijl. Bevalt hij, dan zetten we hem live en pas je hem daarna zelf aan.',
      regel1: 'Wij bouwen.', regel2: 'U beheert.', daarna: 'Jij past aan.', hint: 'Klik op de titel en typ', veld1: 'Eerste regel van de titel, aanpasbaar', veld2: 'Tweede regel van de titel, aanpasbaar',
      menu: ['Werk', 'Werkwijze', 'Contact'],
    },
    movimo: {
      naam: 'Movimo', soort: 'App', url: 'https://movimo.app', adres: 'movimo.app',
      tekst: 'Een stop-motion-app voor kinderen. Maak een foto, schuif je figuur een stukje, maak weer een foto. Geen account nodig, en je foto’s blijven op je eigen apparaat.',
      kop: 'Zes foto’s en je speelgoed loopt', toneel: 'Mo, een kleibolletje, maakt in zes foto’s een sprong', foto: 'Foto', speel: 'Speel af', pauze: 'Pauze',
      scherm: 'De filmstudio van Movimo, met een film van een kleifiguurtje', ios: 'App Store', android: 'Google Play', winkels: 'Movimo in de winkel',
    },
    oefenen: {
      naam: 'oefenen.app', soort: 'Platform', url: 'https://oefenen.app', adres: 'oefenen.app',
      tekst: 'Drie oefen-apps voor de basisschool: rekenen, spelling en topografie. Geen meerkeuze: het kind maakt het antwoord zelf, en een fout levert een uitgewerkt voorbeeld op in plaats van een rood kruis.',
      vraag: 'Zeven keer acht is', knop: 'Kijk na', goed: 'Klopt. 7 × 8 = 56.', leeg: 'Typ eerst een getal.',
      fout: 'Nog niet. Doe het in twee stukken:', stap: ['5 × 8 = 40', '2 × 8 = 16', 'samen 56'], nog: 'Nog een som', som: (a, b) => `${a} keer ${b} is`,
      klopt: (a, b) => `Klopt. ${a} × ${b} = ${a * b}.`, samen: n => `samen ${n}`,
    },
    bekijk: 'Bekijk',
  },

  spel: {
    naam: 'Nieuwegein', lead: 'De hele stad op ware grootte, in je browser. Loop, fiets, rijd auto en bestuur de tram.',
    start: 'Start het spel', download: 'Download',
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
    app: {
      titel: 'Als app', tekst: 'Een eigen venster en een eigen icoon, zonder winkel ertussen.',
      knop: 'Installeer', bezig: 'Kijk in het venster van je browser', klaar: 'Geïnstalleerd', open: 'Start het spel',
      uitlegKop: 'Zo zet je hem erbij',
      uitleg: {
        ios: 'Open het spel in Safari, tik op Deel en kies Zet op beginscherm.',
        safari: 'Open het spel in Safari en kies in de menubalk Archief, Voeg toe aan Dock.',
        chroom: 'Open het spel en klik rechts in de adresbalk op het installatie-icoon. Zie je dat niet, kijk dan in het menu bij Installeren of Toevoegen aan startscherm.',
        firefox: 'Firefox kan websites niet overal als app installeren. Met Chrome, Edge of Safari lukt het wel. De zip hiernaast werkt altijd.',
      },
    },
    zonder: {
      titel: 'Ook zonder internet', tekst: 'Je browser bewaart alle spelbestanden, samen {spel}. Een nieuwe versie wordt vanzelf bijgewerkt.',
      knop: 'Haal alles op', stop: 'Pauze', verder: 'Ga verder', weg: 'Verwijder de bestanden', wegVraag: 'Alle bewaarde spelbestanden verwijderen? Je voortgang in het spel blijft staan.',
      klaar: 'Klaar. Het spel werkt nu ook zonder internet.', meter: 'Voortgang van het ophalen', stand: (a, b, n, m) => `${n} van ${m} bestanden, ${a} van ${b}`,
      kan: 'Deze browser kan geen bestanden bewaren voor gebruik zonder internet. Neem de zip.', fout: 'De verbinding viel weg. Wat er al is blijft bewaard; ga gerust verder.',
      vol: 'Er is niet genoeg ruimte. Er is {spel} nodig.', gewist: 'De bestanden zijn weg.', nakijken: 'Even nakijken wat er al is',
    },
    zip: {
      titel: 'Als zip', tekst: 'Voor Windows, Mac en Linux. Pak hem uit en open het startbestand van jouw computer. Het spel draait dan in je browser, vanaf je eigen schijf.',
      knop: 'Download de zip', maat: '{zip}',
      inhoud: 'Wat erin zit',
      boom: [['LEES MIJ.txt', 'eerst lezen'], ['Start (Windows).cmd', 'dubbelklikken'], ['Start (Mac).command', 'dubbelklikken'], ['start-linux.sh', 'openen'], ['server', 'geeft het spel door aan je browser'], ['spel', 'alle bestanden']],
      let: 'Je computer kan bij het eerste keer openen waarschuwen, omdat het bestand van internet komt. In LEES MIJ.txt staat wat je dan doet.',
    },
    desktop: {
      titel: 'Desktop-app (Windows & Mac)',
      tekst: 'Installeer Nieuwegein als zelfstandige app met volledige GPU/CPU-versnelling (WebGPU, Metal/Vulkan, multi-core tegelladers) en automatische updates.',
      mac: 'Download voor Mac (.dmg)',
      win: 'Download voor Windows (.exe)',
      url: 'https://github.com/jwhengeveld/Nieuwegein/releases/latest',
      let: 'De desktop-app kiest automatisch hogere beeldkwaliteit (incl. Ultra) en controleert bij het opstarten stil op nieuwe versies.',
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
  omschrijving: 'The whole Dutch city of Nieuwegein rebuilt as a game in your browser: walk, cycle, drive and take the controls of the tram. Made by Jan Willem Hengeveld, also behind Xi Webdesign, Movimo and oefenen.app.',
  overslaan: 'Skip to content',
  nav: { naam: 'Main menu', werk: 'Work', tools: 'Tools', over: 'About', contact: 'Contact', taal: 'In Dutch', speel: 'Play' },

  opening: {
    label: 'Jan Willem Hengeveld · teacher · Ontwikkelkracht (Dutch Ministry of Education) · builder',
    kop: ['I build tools', 'for education.', 'And a city.'],
    lead: 'By day I work on better education at Ontwikkelkracht, the programme run from the Dutch Ministry of Education. Alongside that I build the tools and sites I needed in the classroom myself. And now this too: the whole city of Nieuwegein at full scale, to walk around in.',
    knop: 'To the game', over: 'About me',
    beeld: 'Nieuwegein from the air in the game: apartment blocks, the Cityplaza shopping centre and the horizon in the distance.',
    schuif: 'Border between the map and the game', kaart: 'Map', spel: 'Game',
  },

  dingen: [
    { code: 'C01', kleur: 'cut', titel: 'Teaching', tekst: 'It started in the classroom, and that is still my measure for everything: does it work on Monday morning, or not?' },
    { code: 'C02', kleur: 'score', titel: 'Ontwikkelkracht', tekst: 'The bridge between research and practice: what do we know, and what does a school need to actually use it.' },
    { code: 'C03', kleur: 'mark', titel: 'Building', tekst: 'Web apps, sites and tools for education. Usually because I needed them and they didn’t exist.' },
  ],

  werk: {
    kop: 'Also from my workbench', alles: 'All work',
    xi: {
      naam: 'Xi Webdesign', soort: 'Websites', url: 'https://www.xiwebdesign.nl', adres: 'xiwebdesign.nl',
      tekst: 'You see your new website completely finished first, in your own house style. If you like it we put it live, and after that you edit it yourself. The site is in Dutch.',
      regel1: 'We build.', regel2: 'You run it.', daarna: 'You edit it.', hint: 'Click the title and type', veld1: 'First line of the title, editable', veld2: 'Second line of the title, editable',
      menu: ['Work', 'Method', 'Contact'],
    },
    movimo: {
      naam: 'Movimo', soort: 'App', url: 'https://movimo.app', adres: 'movimo.app',
      tekst: 'A stop-motion app for kids. Take a photo, move your figure a tiny bit, take another photo. No account needed, and your photos stay on your own device.',
      kop: 'Six photos and your toys come alive', toneel: 'Mo, a little ball of clay, makes a jump in six photos', foto: 'Photo', speel: 'Play', pauze: 'Pause',
      scherm: 'The Movimo film studio, with a film of a clay figure', ios: 'App Store', android: 'Google Play', winkels: 'Movimo in the stores',
    },
    oefenen: {
      naam: 'oefenen.app', soort: 'Platform', url: 'https://oefenen.app', adres: 'oefenen.app',
      tekst: 'Three practice apps for primary school: arithmetic, spelling and geography. No multiple choice: the child produces the answer, and a mistake brings a worked example instead of a red cross. In Dutch.',
      vraag: 'Seven times eight is', knop: 'Check', goed: 'Correct. 7 × 8 = 56.', leeg: 'Type a number first.',
      fout: 'Not yet. Do it in two parts:', stap: ['5 × 8 = 40', '2 × 8 = 16', 'together 56'], nog: 'Another one', som: (a, b) => `${a} times ${b} is`,
      klopt: (a, b) => `Correct. ${a} × ${b} = ${a * b}.`, samen: n => `together ${n}`,
    },
    bekijk: 'Visit',
  },

  spel: {
    naam: 'Nieuwegein', lead: 'The whole city at full scale, in your browser. Walk, cycle, drive and take the controls of the tram.',
    start: 'Start the game', download: 'Download',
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
    app: {
      titel: 'As an app', tekst: 'Its own window and its own icon, without a store in between.',
      knop: 'Install', bezig: 'Look at the window your browser opened', klaar: 'Installed', open: 'Start the game',
      uitlegKop: 'How to add it',
      uitleg: {
        ios: 'Open the game in Safari, tap Share and choose Add to Home Screen.',
        safari: 'Open the game in Safari and choose File, Add to Dock in the menu bar.',
        chroom: 'Open the game and click the install icon on the right of the address bar. If you don’t see it, look in the menu for Install or Add to home screen.',
        firefox: 'Firefox can’t install websites as an app everywhere. Chrome, Edge and Safari can. The zip next to this always works.',
      },
    },
    zonder: {
      titel: 'Without internet too', tekst: 'Your browser keeps all the game files, {spel} together. A new version is updated by itself.',
      knop: 'Get everything', stop: 'Pause', verder: 'Continue', weg: 'Remove the files', wegVraag: 'Remove all saved game files? Your progress in the game stays.',
      klaar: 'Done. The game now works without internet too.', meter: 'Progress of the download', stand: (a, b, n, m) => `${n} of ${m} files, ${a} of ${b}`,
      kan: 'This browser can’t keep files for use without internet. Take the zip.', fout: 'The connection dropped. What you already have is kept; just continue.',
      vol: 'There is not enough space. The game needs {spel}.', gewist: 'The files are gone.', nakijken: 'Checking what is already here',
    },
    zip: {
      titel: 'As a zip', tekst: 'For Windows, Mac and Linux. Unpack it and open the start file for your computer. The game then runs in your browser, from your own disk.',
      knop: 'Download the zip', maat: '{zip}',
      inhoud: 'What is inside',
      boom: [['LEES MIJ.txt', 'read me, also in English'], ['Start (Windows).cmd', 'double-click'], ['Start (Mac).command', 'double-click'], ['start-linux.sh', 'open'], ['server', 'passes the game to your browser'], ['spel', 'all the files']],
      let: 'Your computer may show a warning the first time, because the file comes from the internet. LEES MIJ.txt tells you what to do then.',
    },
    desktop: {
      titel: 'Desktop app (Windows & Mac)',
      tekst: 'Install Nieuwegein as a standalone app with native GPU/CPU acceleration (WebGPU, Metal/Vulkan, multi-core tile workers) and automatic updates.',
      mac: 'Download for Mac (.dmg)',
      win: 'Download for Windows (.exe)',
      url: 'https://github.com/jwhengeveld/Nieuwegein/releases/latest',
      let: 'The desktop app unlocks higher graphics presets (including Ultra) and silently checks for updates on launch.',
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
