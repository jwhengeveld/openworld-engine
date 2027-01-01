// De stadssites in het Duits. Zelfde sleutels als in ../teksten.mjs.
const nodig = [
  'Du brauchst',
  'Einen Computer mit einer aktuellen Version von Chrome, Edge oder Safari. Das Spiel nutzt WebGPU, sonst WebGL 2. Auf dem Handy oder Tablet geht es auch, mit einfacherer Grafik.',
];
export const de = {
  taal: 'de',
  naamVanTaal: 'Deutsch',
  ookHier: 'Diese Seite gibt es auch auf Deutsch',
  jwh: 'https://jwh.app/en',
  og: 'de_DE',
  overslaan: 'Zum Inhalt',
  nav: {
    naam: 'Hauptmenü',
    talen: 'Sprache',
    maker: 'Vom selben Entwickler',
    spel: 'Über das Spiel',
    steden: 'Andere Städte',
  },

  werk: {
    kop: 'Vom selben Entwickler',
    alles: 'Alle Arbeiten auf jwh.app',
    stukken: [
      {
        beeld: 'oefenen',
        naam: 'Learnbits.app',
        url: 'https://learnbits.app',
        adres: 'learnbits.app',
        tekst:
          'Rechnen, Rechtschreibung, Sprache, Geografie und Digitales für 6 bis 15 Jahre. Jedes Kind übt auf seinem eigenen Niveau und bekommt zu jedem Fehler eine Erklärung.',
        alt: 'Die Startseite der niederländischen Version, Oefenen.app',
      },
      {
        beeld: 'xi',
        naam: 'Xi Webdesign',
        url: 'https://xiwebdesign.nl',
        adres: 'xiwebdesign.nl',
        tekst:
          'Websites für kleine Unternehmen. Wir bauen deine Seite, danach klickst du auf einen Text und änderst ihn selbst. Die Seite ist auf Niederländisch.',
        alt: 'Die Startseite von Xi Webdesign',
      },
      {
        beeld: 'doodle',
        naam: 'DoodlePortal',
        url: 'https://www.doodleportal.com',
        adres: 'doodleportal.com',
        tekst:
          'Kinder zeichnen auf Papier, machen ein Foto und sehen ihre Zeichnung kurz darauf über den großen Bildschirm schwimmen.',
        alt: 'Die niederländische Startseite von DoodlePortal mit einem Aquarium voller gezeichneter Fische',
      },
    ],
  },

  spel: {
    start: 'Spiel starten',
    download: 'Als App herunterladen',
    laadt:
      'Beim Start werden etwa {start} geladen. Am Computer sieht es schöner aus als auf dem Handy. Das Spiel selbst ist auf Englisch oder Niederländisch.',
    keuze: 'Bilder aus dem Spiel',
    pauze: 'Bilder anhalten',
    terug: 'Über dieses Spiel und den Entwickler',
    kunKop: 'Was du dort machen kannst',
  },

  download: {
    kop: 'Auch zum Mitnehmen',
    zip: {
      titel: 'Als Zip',
      tekst:
        'Für Windows, Mac und Linux. Entpack die Datei und öffne die Startdatei für deinen Computer. Das Spiel läuft dann im Browser, von deiner eigenen Festplatte.',
      knop: 'Zip herunterladen',
      let: 'Beim ersten Öffnen kann dein Computer warnen, weil die Datei aus dem Internet kommt. In LEES MIJ.txt steht, was du dann tust (auf Niederländisch).',
    },
    desktop: {
      titel: 'Mac und Windows',
      tekst:
        'Das Spiel im eigenen Fenster, mit schönerer Grafik auf einem schnellen Computer. Neue Versionen kommen von selbst. Auf dem Mac brauchst du einen Apple-Chip.',
      mac: 'Für Mac',
      win: 'Für Windows',
    },
    mobiel: {
      titel: 'Android und Switch',
      tekst:
        'Auf Android installierst du das Spiel als apk-Datei, am App-Store vorbei. Die Version für die Switch ist einfacher und läuft nur auf einer Konsole mit Homebrew.',
      android: 'Für Android',
      switch: 'Für Switch',
    },
    web: {
      titel: 'Oder einfach im Browser',
      tekst: 'Nichts herunterzuladen. Läuft auch auf Linux, iPhone und iPad.',
      knop: 'Spiel starten',
    },
  },

  voet: {
    knop: 'Kontakt aufnehmen',
    xi: 'Website von Xi Webdesign',
    klein: [
      'Das ist ein inoffizielles Spiel. Die Gemeinde, Cityplaza, das Verkehrsunternehmen und die Läden sind nicht beteiligt. Marken und Logos gehören ihren Inhabern und sind nur da, damit man die Stadt wiedererkennt.',
      'Gemacht mit offenen Daten: Kadaster und PDOK (BGT, BAG, 3D Basisvoorziening und Luftbild), AHN, und © OpenStreetMap-Mitwirkende über Overture Maps. Alle Quellen stehen im Spielmenü unter About.',
    ],
  },

  verder: {
    kop: 'Weiter als {stad}',
    naar: '{buur} ansehen',
    speel: '{buur} spielen',
    beeld: '{buur} im Spiel',
    plaats: {
      titel: 'Jeder andere Ort',
      tekst:
        'Gib den Namen einer Stadt oder eines Dorfs ein und das Spiel baut den Ort in wenigen Minuten in deinem Browser, aus offenen Kartendaten. Auf derselben Seite stehen auch Städte und Spiele, die andere teilen.',
      knop: 'Ort suchen',
    },
    engine: {
      titel: 'Die Openworld Engine',
      tekst:
        'Das Programm unter diesem Spiel heißt Openworld Engine: Es macht aus offenen Kartendaten eine Stadt, durch die du laufen und fahren kannst. Der Code ist öffentlich, du kannst also selbst eine Stadt oder ein Spiel damit machen, solange es nicht kommerziell ist.',
      knop: 'So funktioniert es',
      code: 'Der Code auf GitHub',
    },
  },

  weg: {
    titel: 'Diese Straße gibt es nicht',
    tekst: 'Nicht in echt und auch nicht im Spiel.',
    knop: 'Zurück zur Startseite',
  },

  steden: {
    nieuwegein: {
      titel: 'Nieuwegein in Originalgröße, ein Spiel von Jan Willem Hengeveld',
      omschrijving:
        'Die ganze niederländische Stadt Nieuwegein als Spiel im Browser: zu Fuß, mit dem Rad, mit dem Auto oder am Steuer der Straßenbahn. Von Jan Willem Hengeveld, auch bekannt durch Xi Webdesign, Learnbits.app und DoodlePortal.',
      naam: 'Nieuwegein',
      lead: 'Die ganze Stadt in Originalgröße, in deinem Browser. Lauf, fahr Rad oder Auto und steuere die Straßenbahn.',
      buur: 'Mit der Linie 21 fährst du über die Stadtgrenze und kommst in die Stadt nebenan: die Altstadt mit ihrer Gracht, die Windmühle De Windotter und der höchste Turm der Niederlande.',
      download: '',
      zip: '',
      kun: [
        [
          'Unterwegs',
          'Zu Fuß, mit dem Rad und dem Auto durch alle Viertel. Fahr in der Straßenbahn mit oder steuere sie selbst.',
        ],
        ['Einkaufen', 'Cityplaza von innen, mit den Läden an ihrem echten Platz.'],
        ['Aufträge', 'Pakete ausliefern, eine Radtour auf Zeit und eine Route zur Kunst in der Stadt.'],
        ['Entdecken', 'Orte zum Finden und Geheimnisse, die auf keiner Karte stehen.'],
        ['Ansicht', 'Auf der Straße, von oben oder als Miniatur. Wechseln geht immer.'],
        ['Wetter', 'Vier Jahreszeiten, Tag und Nacht, Sonne, Regen, Nebel und Schnee.'],
        [
          'Jetzt gerade',
          'Uhr, Wetter, Straßenbahnen und Busse laufen wie draußen. An den Haltestellen und über der Autobahn steht, was dort in diesem Moment steht.',
        ],
        nodig,
      ],
    },
    ijsselstein: {
      titel: 'IJsselstein in Originalgröße, ein Spiel von Jan Willem Hengeveld',
      omschrijving:
        'Die ganze niederländische Stadt IJsselstein als Spiel im Browser: Lauf an der Gracht entlang, fahr mit dem Boot über die Hollandse IJssel und steuere die Straßenbahn. Von Jan Willem Hengeveld, auch bekannt durch Xi Webdesign, Learnbits.app und DoodlePortal.',
      naam: 'IJsselstein',
      lead: 'Die ganze Stadt in Originalgröße, in deinem Browser. Lauf, fahr Rad oder Auto und steuere die Straßenbahn.',
      buur: 'Mit der Linie 21 fährst du über die Stadtgrenze und kommst in die Stadt nebenan, mit Cityplaza, Fort Jutphaas und den Schleusen von Vreeswijk.',
      download: 'Die App beginnt in Nieuwegein; IJsselstein wählst du im Menü.',
      zip: 'IJsselstein und Nieuwegein sind beide dabei.',
      kun: [
        [
          'Unterwegs',
          'Zu Fuß, mit dem Rad, dem Boot und dem Auto durch alle Viertel. Fahr in der Linie 21 mit oder steuere sie selbst.',
        ],
        [
          'Die Altstadt',
          'Die Gracht um das Zentrum, die beiden Nikolauskirchen, der Schlossturm und die Windmühle De Windotter.',
        ],
        [
          'Aufträge',
          'Den Klöppel der großen Glocke zurückbringen, Korn für den Müller holen und eine Radrunde um die Gracht.',
        ],
        ['Der Sendemast', 'Der Gerbrandytoren, über 366 Meter hoch. Mit einem Wingsuit kommst du wieder herunter.'],
        ['Ansicht', 'Auf der Straße, von oben oder als Miniatur. Wechseln geht immer.'],
        ['Wetter', 'Vier Jahreszeiten, Tag und Nacht, Sonne, Regen, Nebel und Schnee.'],
        ['Entdecken', 'Orte zum Finden und Geheimnisse, die auf keiner Karte stehen.'],
        nodig,
      ],
    },
    woudenberg: {
      titel: 'Woudenberg in Originalgröße, ein Spiel von Jan Willem Hengeveld',
      omschrijving:
        'Die ganze niederländische Gemeinde Woudenberg als Browsergame: Besuch die Pyramide von Austerlitz, schwimm und fahr Boot im Henschotermeer und erkunde Rathaus, Cultuurhuis und Dorpskerk. Von Jan Willem Hengeveld.',
      naam: 'Woudenberg',
      lead: 'Die ganze Gemeinde in Originalgröße, in deinem Browser. Lauf, fahr Rad, schwimm, fahr Boot und rase durch Woudenberg.',
      buur: 'Im Spiel kannst du auch nach Nieuwegein wechseln, mit Cityplaza, Fort Jutphaas und den Schleusen von Vreeswijk.',
      download: 'Die App beginnt in Nieuwegein; Woudenberg wählst du im Menü.',
      zip: 'Nieuwegein ist enthalten; Woudenberg lädst du als Stadtpaket im Menü.',
      kun: [
        [
          'Unterwegs',
          'Zu Fuß, mit dem Rad, schwimmend, im Boot und mit dem Auto durch alle Viertel von Woudenberg und die Wälder von Den Treek-Henschoten.',
        ],
        [
          'Pyramide & Henschotermeer',
          'Die Pyramide von Austerlitz auf echten Höhendaten und der See Henschotermeer mit Sandstränden, Stegen, Booten und Schwimmlinien.',
        ],
        [
          'Wahrzeichen',
          'Rathaus mit Polizeiposten, Cultuurhuis, Feuerwehr, Dorpskerk, Schloss Geerestein, Landgut De Boom, Schulen und Läden mit echten Logos.',
        ],
        ['Rennen & Kart', 'Dynamische Ideallinie, Startampel, Drift-Nitro und Kartrennen mit Power-ups in Woudenberg.'],
        ['ÖPNV', 'Echte U-OV-Buslinien (80, 82, 298, 380, 680 und 683) an 138 Haltestellen.'],
        ['Ansicht', 'Auf der Straße, von oben oder als Miniatur. Wechseln geht immer.'],
        ['Wetter', 'Vier Jahreszeiten, Tag und Nacht, Sonne, Regen, Nebel und Schnee.'],
        nodig,
      ],
    },
  },
};
