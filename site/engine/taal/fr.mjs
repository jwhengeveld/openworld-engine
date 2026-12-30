// De uitlegpagina in het Frans. Zelfde sleutels als in ../teksten.mjs.
import { REPO, doc } from '../adressen.mjs';

export const fr = {
  taal: 'fr',
  naamVanTaal: 'Français',
  ookHier: 'Cette page existe aussi en français',
  og: 'fr_FR',
  titel: 'Openworld Engine : jouez dans une vraie ville',
  omschrijving:
    'Un monde ouvert dans votre navigateur, construit à partir de cartes ouvertes. Jouez dans une ville achevée ou faites construire la vôtre.',
  terug: 'Une autre ville',
  nav: {
    naam: 'Menu principal',
    talen: 'Langue',
    steden: 'Villes',
    eigen: 'Votre ville',
    downloads: 'Télécharger',
    bouwen: 'Construire',
  },

  opening: {
    beeld: 'Le centre de Nieuwegein tel que le jeu le dessine',
    kop: 'Jouez dans une vraie ville',
    lead: 'Un monde ouvert dans votre navigateur, construit à partir de cartes ouvertes : chaque rue, chaque maison et chaque arrêt de tram à sa vraie place. Promenez-vous, conduisez le tram, partez avec les pompiers ou survolez le tout.',
    vraag: 'Dans quelle ville voulez-vous jouer ?',
    voorbeeld: 'Par exemple Annecy',
    zoek: 'Chercher',
    nieuw:
      'Une ville qui n’existe pas encore est construite dans votre navigateur en quelques minutes. Rien à installer, pas de compte. Le jeu lui-même est en anglais ou en néerlandais.',
    programma: 'Plutôt une application ? <a href="#downloads">Téléchargez-la pour Mac, Windows, Android ou Switch</a>',
  },

  steden: {
    kop: 'Villes achevées',
    lead: 'Ces villes ont été construites à l’avance et finies à la main, avec leurs bâtiments, leurs magasins, leurs lignes et leurs missions. Nieuwegein et IJsselstein démarrent tout de suite ; Utrecht et Ede sont d’abord téléchargées.',
    beeld: '{stad} dans le jeu, vue d’en haut',
    speel: 'Jouer à {stad}',
    /** wie de stad als eerste maakte, en waarmee */
    maker: 'Auteur d’origine : {wie}, avec {werk}.',
    eerst: 'Télécharge d’abord {mb} Mo.',
    meer: 'D’autres villes à télécharger',
    zoek: 'Chercher une ville ou un pays',
    niets: 'Cette ville n’est pas dans la liste. En haut de la page, vous pouvez la faire construire.',
    over: {
      nieuwegein:
        'Tout Nieuwegein à taille réelle, avec Cityplaza, Fort Jutphaas, Vreeswijk, les trams 20 et 21 et des données en direct.',
      ijsselstein:
        'Tout IJsselstein, avec la vieille ville, les deux églises Saint-Nicolas, le moulin De Windotter, le tram 21 et le grand pylône émetteur.',
      utrecht:
        'Le centre d’Utrecht à taille réelle, avec la tour du Dom, l’Oudegracht et ses quais, la gare, des trams, des trains et des bus.',
      ede: 'Ede à taille réelle, de Kernhem au site ENKA, avec 144 bâtiments et monuments reproduits, deux moulins, la gare et l’Eder Kuil.',
    },
  },

  anderen: {
    kop: 'Créé par d’autres',
    lead: 'Tout le monde peut mettre une ville ou un jeu sur GitHub et le partager. Choisissez-en un : vous voyez d’abord ce que c’est et qui l’a fait ; c’est vous qui décidez de l’ajouter. Nous ne les avons pas vérifiés et ils peuvent contenir leur propre code.',
    steden: 'Villes d’autres auteurs',
    stedenLink: 'Villes sur GitHub',
    spellen: 'Jeux d’autres auteurs',
    spellenLink: 'Jeux sur GitHub',
    delen: `Vous voulez partager quelque chose ? Ajoutez le sujet <b>openworld-stad</b> (une ville) ou <b>openworld-spel</b> (un jeu) à votre dépôt et il apparaîtra ici tout seul. <a href="${doc('docs/en/PACKAGES.md')}">Comment faire un paquet</a> (en anglais)`,
  },

  eigen: {
    kop: 'Une ville qui n’existe pas encore',
    lead: 'Il y a trois façons de faire entrer une ville dans le jeu. Elles utilisent les mêmes données ouvertes et donnent le même format.',
    wegen: [
      [
        'Dans le navigateur',
        'Cherchez une ville en haut de la page. Le jeu récupère les routes, les bâtiments, l’eau, la végétation et le relief, et construit la ville pendant que vous attendez. Les lignes de bus et de tram suivent quand elles sont publiques. <a href="#zoek">Chercher une ville</a>',
      ],
      [
        'Avec un script',
        `Une seule commande sur votre ordinateur crée une ville que vous ajoutez au jeu et qui démarre ensuite tout de suite. <a href="${doc('docs/NIEUWE-STAD.md')}">Guide pour une nouvelle ville (en néerlandais)</a>`,
      ],
      [
        'Finie à la main',
        `Une méthode de travail pour achever une ville : des modèles pour les bâtiments remarquables, les magasins, les curiosités et les textes. C’est ainsi qu’IJsselstein a été faite. <a href="${doc('docs/STAD-UITWERKEN.md')}">Guide pour achever une ville (en néerlandais)</a>`,
      ],
    ],
    pakket: `Une ville achevée se partage sous forme de paquet, avec son code, ses images et ses jeux. <a href="https://github.com/jwhengeveld/openworld-nl-nieuwegein">Nieuwegein a son propre dépôt</a> qui fonctionne ainsi ; le format est expliqué dans <a href="${doc('docs/en/PACKAGES.md')}">la description des paquets</a> (en anglais).`,
  },

  spellen: {
    kop: 'Ce que vous pouvez y faire',
    lead: 'Chaque jeu est un fichier à part, posé sur la même ville. Ceux-ci sont inclus, et vous pouvez ajouter le vôtre.',
    namen: {
      vrij: 'Se promener',
      ov: 'Tram et bus',
      trein: 'Train',
      brandweer: 'Pompiers',
      race: 'Course',
      kart: 'Karting',
      vliegen: 'Voler',
      bezorgen: 'Livraisons',
    },
  },

  downloads: {
    kop: 'Télécharger',
    lead: 'Le même jeu en application sur votre appareil. Nieuwegein est incluse comme ville d’exemple ; l’application récupère les autres villes quand vous les choisissez.',
    zonder: 'sur la page des versions',
    knop: {
      mac: 'Télécharger le .dmg',
      win: 'Télécharger le .exe',
      android: 'Télécharger l’.apk',
      androidLicht: 'Télécharger l’.apk léger',
      kaart: 'Télécharger le tout (zip)',
      nro: 'L’écran de démarrage seul (.nro)',
    },
    uitleg: {
      mac: 'Pour un Mac avec une puce Apple (M1 ou plus récente). L’application n’est pas signée par Apple. Si votre Mac dit qu’elle est endommagée ou qu’elle ne peut pas être ouverte, glissez-la dans Applications et tapez une fois dans le Terminal : <code>xattr -cr /Applications/Nieuwegein.app</code>',
      win: 'Programme d’installation pour Windows 64 bits. Il n’est pas signé par Microsoft. Si un avertissement apparaît, choisissez Informations complémentaires, puis Exécuter quand même.',
      android:
        'L’application ne vient pas d’un magasin d’applications : Android demande donc une fois si vous autorisez l’installation depuis cette source. La version légère ne contient pas encore de ville : vous en choisissez une au premier démarrage et elle est téléchargée à ce moment-là. Installez l’une des deux ; l’une remplace l’autre.',
      switch: `Fonctionne uniquement sur une console avec homebrew, et reste expérimental. Vous le lancez depuis le Homebrew Menu ; le programme vous aide à en faire une tuile sur l’écran d’accueil. <a href="${doc('switch/README.md')}">Mode d’emploi (en néerlandais)</a>`,
    },
    web: {
      naam: 'Dans le navigateur',
      knop: 'Jouer maintenant',
      stand: 'rien à télécharger',
      uitleg:
        'Choisissez un pays, une ville, un jeu et des extras. Fonctionne dans une version récente de Chrome, Edge ou Safari, aussi sur Linux, iPhone et iPad.',
    },
    ouder: `Les anciennes versions et tous les fichiers se trouvent sur <a href="${REPO}/releases">la page des versions</a>.`,
  },

  bouwen: {
    kop: 'Construire soi-même',
    lead: 'Le moteur est ouvert. Vous pouvez l’utiliser, le modifier et en faire votre propre ville ou jeu, tant que ce n’est pas commercial et que vous citez la source. La documentation est en néerlandais, et l’essentiel existe aussi en anglais.',
    links: [
      [REPO, 'Le code sur GitHub', 'Moteur, jeux, villes et outils. Fonctionne sans étape de compilation.'],
      [
        doc('docs/ENGINE.md'),
        'Comment le moteur est construit (en néerlandais)',
        'Les couches, les points d’accroche et l’emplacement de chaque chose.',
      ],
      [
        doc('docs/en/EXTENSIONS.md'),
        'Créer une extension (en anglais)',
        'Changez l’apparence des gens ou des voitures, dans chaque ville et chaque jeu.',
      ],
      [
        doc('docs/en/AGENTS.md'),
        'Travailler avec un agent IA (en anglais)',
        'Des guides pas à pas pour une ville, un jeu ou une extension.',
      ],
      [
        doc('docs/BOUWEN.md'),
        'Créer votre propre édition (en néerlandais)',
        'Choisissez des villes et des jeux et faites-en une version web, ordinateur ou téléphone.',
      ],
      [doc('LICENSE'), 'Licence', 'Les conditions de MIT, hors usage commercial.'],
    ],
  },

  contact: {
    kop: 'Participer ou signaler un problème',
    lead: 'Vous avez trouvé une erreur, vous avez une idée, ou vous avez créé une ville qui mérite sa place ici ? Tout passe par GitHub.',
    links: [
      [
        `${REPO}/issues/new/choose`,
        'Signaler une erreur ou proposer une idée',
        'Il y a un formulaire pour les erreurs et un autre pour les idées, comme une nouvelle ville. Les formulaires sont en néerlandais.',
      ],
      [
        doc('CONTRIBUTING.md'),
        'Comment contribuer (en néerlandais)',
        'Ce qui est bienvenu et comment proposer une modification.',
      ],
      ['https://nieuwegein.jwh.app/fr/', 'nieuwegein.jwh.app', 'Le site de la première ville, avec plus d’images.'],
      ['https://ijsselstein.jwh.app/fr/', 'ijsselstein.jwh.app', 'Le site d’IJsselstein, la ville voisine.'],
    ],
  },

  werk: {
    kop: 'Du même auteur',
    lead: 'Openworld Engine est l’œuvre de Jan Willem Hengeveld, qui enseigne et développe. À découvrir aussi :',
    alles: 'Tous les projets sur jwh.app',
    allesAdres: 'https://jwh.app/en/work',
    github: 'jwhengeveld sur GitHub',
    stukken: [
      [
        'oefenen',
        'Learnbits.app',
        'https://learnbits.app',
        'Calcul, orthographe, langue, géographie et numérique de 6 à 15 ans, avec une explication à chaque erreur.',
      ],
      [
        'onderwijstools',
        'Onderwijstools.app',
        'https://www.onderwijstools.app',
        'La porte d’entrée vers des sites gratuits pour l’école primaire, la plupart en néerlandais.',
      ],
      [
        'movimo',
        'Movimo',
        'https://movimo.app',
        'Des films image par image avec des jouets, de la pâte à modeler ou des dessins, dans le navigateur et en application.',
      ],
      [
        'doodle',
        'DoodlePortal',
        'https://www.doodleportal.com',
        'Les enfants dessinent sur papier, prennent une photo et voient leur dessin nager sur le grand écran.',
      ],
      [
        'together',
        'Together',
        'https://weartogether.app',
        'Envoyez un dessin, une photo ou un mot directement sur le cadran de la montre d’un proche.',
      ],
      [
        'xiwebdesign',
        'Xi Webdesign',
        'https://xiwebdesign.nl',
        'L’agence web : elle construit votre site, ensuite vous le modifiez vous-même. En néerlandais.',
      ],
    ],
  },

  voet: [
    `Openworld Engine {versie}. Données cartographiques : Kadaster et PDOK (BGT, BAG, 3D Basisvoorziening, AHN, photos aériennes), contributeurs d’OpenStreetMap, Rijkswaterstaat. La liste complète se trouve dans <a href="${doc('game/licenties.txt')}">licenties.txt</a> et <a href="${doc('NOTICE')}">NOTICE</a>.`,
    'Les noms de magasins et d’entreprises d’une ville viennent de données ouvertes. Il n’y a aucun lien avec ces entreprises.',
  ],

  script: {
    dezePlek: 'Cet endroit',
    overig: 'Autres',
    zoeken: 'Recherche…',
    niets: 'Nous ne trouvons pas cette ville. Essayez une autre orthographe.',
    een: 'Trouvé. Choisissez pour commencer :',
    meer: 'Laquelle voulez-vous dire ?',
    mislukt: 'La recherche ne fonctionne pas pour le moment. Réessayez dans un instant.',
    druk: '. La liste est inaccessible pour le moment ; regardez là-bas en attendant.',
    leeg: '. Il n’y a encore rien dans la liste.',
    oud: 'GitHub ne répond pas ; voici la liste de la dernière fois.',
    versie: 'version {n}',
    ster: '{n} étoile',
    sterren: '{n} étoiles',
    ontbreekt: 'pas encore disponible pour cette version',
  },
};
