// De uitlegpagina in het Duits. Zelfde sleutels als in ../teksten.mjs.
import { REPO, doc } from '../adressen.mjs';

export const de = {
  taal: 'de',
  naamVanTaal: 'Deutsch',
  ookHier: 'Diese Seite gibt es auch auf Deutsch',
  og: 'de_DE',
  titel: 'Openworld Engine: Spiel in einer echten Stadt',
  omschrijving:
    'Eine offene Welt im Browser, gebaut aus offenen Kartendaten. Spiel in einer fertigen Stadt oder lass deinen eigenen Ort bauen.',
  terug: 'Andere Stadt oder anderer Ort',
  nav: {
    naam: 'Hauptmenü',
    talen: 'Sprache',
    steden: 'Städte',
    eigen: 'Eigener Ort',
    downloads: 'Herunterladen',
    bouwen: 'Selbst bauen',
  },

  opening: {
    beeld: 'Das Zentrum von Nieuwegein, wie das Spiel es zeichnet',
    kop: 'Spiel in einer echten Stadt',
    lead: 'Eine offene Welt im Browser, gebaut aus offenen Kartendaten: jede Straße, jedes Haus und jede Haltestelle dort, wo sie wirklich sind. Geh spazieren, fahr die Straßenbahn, rück mit der Feuerwehr aus oder flieg über alles hinweg.',
    vraag: 'Welchen Ort möchtest du spielen?',
    voorbeeld: 'Zum Beispiel Münster',
    zoek: 'Suchen',
    nieuw:
      'Einen Ort, den es noch nicht gibt, baut dein eigener Browser in wenigen Minuten. Nichts installieren, kein Konto. Das Spiel selbst ist auf Englisch oder Niederländisch.',
    programma: 'Lieber als App? <a href="#downloads">Für Mac, Windows, Android oder Switch herunterladen</a>',
  },

  steden: {
    kop: 'Fertige Städte',
    lead: 'Diese Städte sind im Voraus gebaut und von Hand ausgearbeitet, mit eigenen Gebäuden, Läden, Linien und Aufträgen. Nieuwegein und IJsselstein starten sofort; Utrecht und Ede lädt das Spiel zuerst herunter.',
    beeld: '{stad} im Spiel, von oben gesehen',
    speel: '{stad} spielen',
    /** wie de stad als eerste maakte, en waarmee */
    maker: 'Ursprünglich gemacht von {wie}, mit {werk}.',
    eerst: 'Lädt zuerst {mb} MB herunter.',
    meer: 'Weitere Städte zum Herunterladen',
    zoek: 'Stadt oder Land suchen',
    niets: 'Diese Stadt ist nicht dabei. Oben auf der Seite kannst du sie bauen lassen.',
    over: {
      nieuwegein:
        'Ganz Nieuwegein in Originalgröße, mit Cityplaza, Fort Jutphaas, Vreeswijk, den Straßenbahnlinien 20 und 21 und Live-Daten.',
      ijsselstein:
        'Ganz IJsselstein, mit der Altstadt, den beiden Nikolauskirchen, der Windmühle De Windotter, der Straßenbahnlinie 21 und dem hohen Sendemast.',
      utrecht:
        'Die Altstadt von Utrecht in Originalgröße, mit dem Domturm, der Oudegracht und ihren Kais, dem Bahnhof, Straßenbahnen, Zügen und Bussen.',
      ede: 'Ede in Originalgröße, von Kernhem bis zum ENKA-Gelände, mit 144 nachgebauten Gebäuden und Denkmälern, zwei Windmühlen, dem Bahnhof und der Eder Kuil.',
    },
  },

  anderen: {
    kop: 'Von anderen gemacht',
    lead: 'Jeder kann eine Stadt oder ein Spiel auf GitHub stellen und teilen. Wähl etwas aus und du siehst zuerst, was es ist und von wem; hinzufügen musst du es selbst. Wir haben es nicht geprüft, und es kann eigenen Code enthalten.',
    steden: 'Städte von anderen',
    stedenLink: 'Städte auf GitHub',
    spellen: 'Spiele von anderen',
    spellenLink: 'Spiele auf GitHub',
    delen: `Selbst etwas teilen? Gib deinem Repository das Thema <b>openworld-stad</b> (eine Stadt) oder <b>openworld-spel</b> (ein Spiel), dann erscheint es hier von selbst. <a href="${doc('docs/en/PACKAGES.md')}">So machst du ein Paket</a> (auf Englisch)`,
  },

  eigen: {
    kop: 'Eine Stadt, die es noch nicht gibt',
    lead: 'Ein Ort kommt auf drei Wegen ins Spiel. Alle nutzen dieselben offenen Daten und liefern dasselbe Format.',
    wegen: [
      [
        'Im Browser',
        'Such oben nach einem Ort. Das Spiel holt Straßen, Gebäude, Wasser, Grün und Höhen und baut die Stadt, während du wartest. Bus- und Bahnlinien kommen mit, wo sie öffentlich sind. <a href="#zoek">Ort suchen</a>',
      ],
      [
        'Mit einem Skript',
        `Ein Befehl auf deinem Computer macht eine Stadt, die du zum Spiel hinzufügst und die danach sofort startet. <a href="${doc('docs/NIEUWE-STAD.md')}">Anleitung für eine neue Stadt (auf Niederländisch)</a>`,
      ],
      [
        'Von Hand ausgearbeitet',
        `Ein fester Arbeitsweg für eine fertige Stadt: besondere Gebäude als eigene Modelle, Läden, Sehenswürdigkeiten und Texte. So ist IJsselstein entstanden. <a href="${doc('docs/STAD-UITWERKEN.md')}">Anleitung zum Ausarbeiten (auf Niederländisch)</a>`,
      ],
    ],
    pakket: `Eine fertige Stadt teilst du als eigenes Paket, mit eigenem Code, eigenen Bildern und Spielen. <a href="https://github.com/jwhengeveld/openworld-nl-nieuwegein">Nieuwegein hat ein eigenes Repository</a>, das so funktioniert; das Format steht in <a href="${doc('docs/en/PACKAGES.md')}">der Beschreibung der Pakete</a> (auf Englisch).`,
  },

  spellen: {
    kop: 'Was du dort machen kannst',
    lead: 'Jedes Spiel ist eine eigene Datei über derselben Stadt. Diese sind dabei, und du kannst ein eigenes hinzufügen.',
    namen: {
      vrij: 'Herumlaufen',
      ov: 'Straßenbahn und Bus',
      trein: 'Zug',
      brandweer: 'Feuerwehr',
      race: 'Rennen',
      kart: 'Kart',
      vliegen: 'Fliegen',
      bezorgen: 'Pakete ausliefern',
    },
  },

  downloads: {
    kop: 'Herunterladen',
    lead: 'Dasselbe Spiel als App auf deinem Gerät. Nieuwegein ist als Beispielstadt dabei; andere Städte holt die App, wenn du sie auswählst.',
    zonder: 'auf der Seite mit den Versionen',
    knop: {
      mac: '.dmg herunterladen',
      win: '.exe herunterladen',
      android: '.apk herunterladen',
      androidLicht: 'Leichte .apk herunterladen',
      kaart: 'Alles in einem herunterladen (zip)',
      nro: 'Nur der Startbildschirm (.nro)',
    },
    uitleg: {
      mac: 'Für einen Mac mit Apple-Chip (M1 oder neuer). Die App ist nicht von Apple signiert. Sagt dein Mac, sie sei beschädigt oder lasse sich nicht öffnen, zieh sie in den Ordner Programme und gib einmal im Terminal ein: <code>xattr -cr /Applications/Nieuwegein.app</code>',
      win: 'Installationsprogramm für Windows mit 64 Bit. Es ist nicht von Microsoft signiert. Kommt eine Warnung, wähle Weitere Informationen und dann Trotzdem ausführen.',
      android:
        'Kommt nicht aus einem App-Store, deshalb fragt Android einmal, ob du aus dieser Quelle installieren möchtest. In der leichten Version steckt noch keine Stadt: Du wählst beim ersten Start eine aus, dann wird sie geladen. Installiere eine der beiden; die eine ersetzt die andere.',
      switch: `Läuft nur auf einer Konsole mit Homebrew und ist noch experimentell. Du startest es im Homebrew-Menü; das Programm hilft dir, daraus eine Kachel im Startmenü zu machen. <a href="${doc('switch/README.md')}">Anleitung (auf Niederländisch)</a>`,
    },
    web: {
      naam: 'Im Browser',
      knop: 'Jetzt spielen',
      stand: 'nichts herunterzuladen',
      uitleg:
        'Wähle ein Land, eine Stadt, ein Spiel und Extras. Läuft in einem aktuellen Chrome, Edge oder Safari, auch auf Linux, iPhone und iPad.',
    },
    ouder: `Ältere Versionen und alle Dateien stehen auf <a href="${REPO}/releases">der Seite mit den Versionen</a>.`,
  },

  bouwen: {
    kop: 'Selbst bauen',
    lead: 'Die Engine ist offen. Du darfst sie nutzen, ändern und eine eigene Stadt oder ein eigenes Spiel damit machen, solange es nicht kommerziell ist und du die Quelle nennst. Die Dokumentation ist auf Niederländisch, die wichtigsten Teile auch auf Englisch.',
    links: [
      [REPO, 'Der Code auf GitHub', 'Engine, Spiele, Städte und Werkzeuge. Läuft ohne Build-Schritt.'],
      [
        doc('docs/ENGINE.md'),
        'Wie die Engine aufgebaut ist (auf Niederländisch)',
        'Die Schichten, die Anknüpfungspunkte und wo alles liegt.',
      ],
      [
        doc('docs/en/EXTENSIONS.md'),
        'Eine Erweiterung machen (auf Englisch)',
        'Ändere, wie Menschen oder Autos aussehen, in jeder Stadt und jedem Spiel.',
      ],
      [
        doc('docs/en/AGENTS.md'),
        'Mit einem KI-Agenten arbeiten (auf Englisch)',
        'Anleitungen Schritt für Schritt für eine Stadt, ein Spiel oder eine Erweiterung.',
      ],
      [
        doc('docs/BOUWEN.md'),
        'Eine eigene Ausgabe bauen (auf Niederländisch)',
        'Wähl Städte und Spiele und mach daraus eine Version für Web, Desktop oder Handy.',
      ],
      [doc('LICENSE'), 'Lizenz', 'Die Bedingungen von MIT, nicht für kommerzielle Nutzung.'],
    ],
  },

  contact: {
    kop: 'Mitmachen oder etwas melden',
    lead: 'Einen Fehler gefunden, eine Idee, oder eine Stadt gebaut, die dazugehören sollte? Das läuft über GitHub.',
    links: [
      [
        `${REPO}/issues/new/choose`,
        'Fehler melden oder etwas vorschlagen',
        'Es gibt ein Formular für Fehler und eins für Vorschläge, etwa eine neue Stadt. Die Formulare sind auf Niederländisch.',
      ],
      [
        doc('CONTRIBUTING.md'),
        'So machst du mit (auf Niederländisch)',
        'Was willkommen ist und wie du eine Änderung anbietest.',
      ],
      ['https://nieuwegein.jwh.app/de/', 'nieuwegein.jwh.app', 'Die Seite der ersten Stadt, mit mehr Bildern.'],
      ['https://ijsselstein.jwh.app/de/', 'ijsselstein.jwh.app', 'Die Seite von IJsselstein, der Stadt nebenan.'],
    ],
  },

  werk: {
    kop: 'Mehr vom selben Entwickler',
    lead: 'Die Openworld Engine macht Jan Willem Hengeveld, Lehrkraft und Entwickler. Außerdem:',
    alles: 'Alle Arbeiten auf jwh.app',
    allesAdres: 'https://jwh.app/en/work',
    github: 'jwhengeveld auf GitHub',
    stukken: [
      [
        'oefenen',
        'Learnbits.app',
        'https://learnbits.app',
        'Rechnen, Rechtschreibung, Sprache, Geografie und Digitales für 6 bis 15 Jahre, mit einer Erklärung zu jedem Fehler.',
      ],
      [
        'onderwijstools',
        'Onderwijstools.app',
        'https://www.onderwijstools.app',
        'Der Eingang zu kostenlosen Seiten für die Grundschule, die meisten auf Niederländisch.',
      ],
      [
        'movimo',
        'Movimo',
        'https://movimo.app',
        'Stop-Motion-Filme mit Spielzeug, Knete oder Zeichnungen machen, im Browser und als App.',
      ],
      [
        'doodle',
        'DoodlePortal',
        'https://www.doodleportal.com',
        'Kinder zeichnen auf Papier, machen ein Foto und sehen ihre Zeichnung über den großen Bildschirm schwimmen.',
      ],
      [
        'together',
        'Together',
        'https://weartogether.app',
        'Schick eine Zeichnung, ein Foto oder eine Nachricht direkt auf das Zifferblatt eines lieben Menschen.',
      ],
      [
        'xiwebdesign',
        'Xi Webdesign',
        'https://xiwebdesign.nl',
        'Die Webagentur: Sie baut deine Seite, danach änderst du alles selbst. Auf Niederländisch.',
      ],
    ],
  },

  voet: [
    `Openworld Engine {versie}. Kartendaten: Kadaster und PDOK (BGT, BAG, 3D Basisvoorziening, AHN, Luftbilder), OpenStreetMap-Mitwirkende, Rijkswaterstaat. Die ganze Liste steht in <a href="${doc('game/licenties.txt')}">licenties.txt</a> und <a href="${doc('NOTICE')}">NOTICE</a>.`,
    'Namen von Läden und Firmen in einer Stadt kommen aus offenen Daten. Es besteht keine Verbindung zu diesen Firmen.',
  ],

  script: {
    dezePlek: 'Diese Stelle',
    overig: 'Weitere',
    zoeken: 'Suche läuft…',
    niets: 'Diesen Ort finden wir nicht. Versuch eine andere Schreibweise.',
    een: 'Gefunden. Wähl den Ort, um zu beginnen:',
    meer: 'Welchen meinst du?',
    mislukt: 'Die Suche klappt gerade nicht. Versuch es gleich noch einmal.',
    druk: '. Die Liste lässt sich gerade nicht laden; schau solange dort.',
    leeg: '. Auf der Liste steht noch nichts.',
    oud: 'GitHub antwortet gerade nicht; das ist die Liste vom letzten Mal.',
    versie: 'Version {n}',
    ster: '{n} Stern',
    sterren: '{n} Sterne',
    ontbreekt: 'für diese Version noch nicht verfügbar',
  },
};
