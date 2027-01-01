// De stadssites in het Frans. Zelfde sleutels als in ../teksten.mjs.
const nodig = [
  'Il vous faut',
  'Un ordinateur avec une version récente de Chrome, Edge ou Safari. Le jeu utilise WebGPU, sinon WebGL 2. Un téléphone ou une tablette convient aussi, avec des images plus simples.',
];
export const fr = {
  taal: 'fr',
  naamVanTaal: 'Français',
  ookHier: 'Cette page existe aussi en français',
  jwh: 'https://jwh.app/en',
  og: 'fr_FR',
  overslaan: 'Aller au contenu',
  nav: {
    naam: 'Menu principal',
    talen: 'Langue',
    maker: 'Du même auteur',
    spel: 'À propos du jeu',
    steden: 'Autres villes',
  },

  werk: {
    kop: 'Du même auteur',
    alles: 'Tous les projets sur jwh.app',
    stukken: [
      {
        beeld: 'oefenen',
        naam: 'Learnbits.app',
        url: 'https://learnbits.app',
        adres: 'learnbits.app',
        tekst:
          'Calcul, orthographe, langue, géographie et numérique de 6 à 15 ans. Chaque enfant s’exerce à son niveau et reçoit une explication à chaque erreur.',
        alt: 'La page d’accueil de la version néerlandaise, Oefenen.app',
      },
      {
        beeld: 'xi',
        naam: 'Xi Webdesign',
        url: 'https://xiwebdesign.nl',
        adres: 'xiwebdesign.nl',
        tekst:
          'Des sites web pour les petites entreprises. Nous construisons votre site, ensuite vous cliquez sur un texte et vous le modifiez vous-même. Le site est en néerlandais.',
        alt: 'La page d’accueil de Xi Webdesign',
      },
      {
        beeld: 'doodle',
        naam: 'DoodlePortal',
        url: 'https://www.doodleportal.com',
        adres: 'doodleportal.com',
        tekst:
          'Les enfants dessinent sur papier, prennent une photo et voient peu après leur dessin nager sur le grand écran.',
        alt: 'La page d’accueil néerlandaise de DoodlePortal, avec un aquarium rempli de poissons dessinés',
      },
    ],
  },

  spel: {
    start: 'Lancer le jeu',
    download: 'Télécharger l’application',
    laadt:
      'Environ {start} sont chargés au démarrage. C’est plus beau sur un ordinateur que sur un téléphone. Le jeu lui-même est en anglais ou en néerlandais.',
    keuze: 'Images du jeu',
    pauze: 'Arrêter les images',
    terug: 'À propos du jeu et de son auteur',
    kunKop: 'Ce que vous pouvez y faire',
  },

  download: {
    kop: 'À emporter aussi',
    zip: {
      titel: 'En zip',
      tekst:
        'Pour Windows, Mac et Linux. Décompressez-le et ouvrez le fichier de démarrage de votre ordinateur. Le jeu tourne alors dans votre navigateur, depuis votre propre disque.',
      knop: 'Télécharger le zip',
      let: 'À la première ouverture, votre ordinateur peut afficher un avertissement, parce que le fichier vient d’internet. LEES MIJ.txt explique quoi faire (en néerlandais).',
    },
    desktop: {
      titel: 'Mac et Windows',
      tekst:
        'Le jeu dans sa propre fenêtre, avec de plus belles images sur un ordinateur rapide. Les nouvelles versions arrivent toutes seules. Sur un Mac, il faut une puce Apple.',
      mac: 'Pour Mac',
      win: 'Pour Windows',
    },
    mobiel: {
      titel: 'Android et Switch',
      tekst:
        'Sur Android, vous installez le jeu avec un fichier apk, sans passer par un magasin d’applications. La version Switch est plus simple et ne fonctionne que sur une console avec homebrew.',
      android: 'Pour Android',
      switch: 'Pour Switch',
    },
    web: {
      titel: 'Ou simplement dans le navigateur',
      tekst: 'Rien à télécharger. Fonctionne aussi sur Linux, iPhone et iPad.',
      knop: 'Lancer le jeu',
    },
  },

  voet: {
    knop: 'Nous contacter',
    xi: 'Site réalisé par Xi Webdesign',
    klein: [
      'Ceci est un jeu non officiel. La commune, Cityplaza, la société de transport et les magasins n’y participent pas. Les marques et les logos appartiennent à leurs propriétaires et ne servent qu’à rendre la ville reconnaissable.',
      'Réalisé avec des données ouvertes : Kadaster et PDOK (BGT, BAG, 3D Basisvoorziening et photo aérienne), AHN, et © les contributeurs d’OpenStreetMap via Overture Maps. Toutes les sources sont dans le menu du jeu, sous About.',
    ],
  },

  verder: {
    kop: 'Plus loin que {stad}',
    naar: 'Voir {buur}',
    speel: 'Jouer à {buur}',
    beeld: '{buur} dans le jeu',
    plaats: {
      titel: 'N’importe où ailleurs',
      tekst:
        'Tapez le nom d’une ville ou d’un village et le jeu le construit en quelques minutes dans votre navigateur, à partir de cartes ouvertes. La même page présente aussi des villes et des jeux partagés par d’autres.',
      knop: 'Chercher une ville',
    },
    engine: {
      titel: 'Openworld Engine',
      tekst:
        'Le programme sous ce jeu s’appelle Openworld Engine : il transforme des cartes ouvertes en une ville où l’on peut marcher et rouler. Le code est public : vous pouvez donc en faire votre propre ville ou jeu, tant que ce n’est pas commercial.',
      knop: 'Comment ça marche',
      code: 'Le code sur GitHub',
    },
  },

  weg: {
    titel: 'Cette rue n’existe pas',
    tekst: 'Ni en vrai, ni dans le jeu.',
    knop: 'Retour à l’accueil',
  },

  steden: {
    nieuwegein: {
      titel: 'Nieuwegein à taille réelle, un jeu de Jan Willem Hengeveld',
      omschrijving:
        'Toute la ville néerlandaise de Nieuwegein reconstruite en jeu dans votre navigateur : à pied, à vélo, en voiture ou aux commandes du tram. Par Jan Willem Hengeveld, aussi à l’origine de Xi Webdesign, Learnbits.app et DoodlePortal.',
      naam: 'Nieuwegein',
      lead: 'Toute la ville à taille réelle, dans votre navigateur. Marchez, pédalez, roulez et conduisez le tram.',
      buur: 'Avec le tram 21, vous passez la limite de la ville et arrivez chez la voisine : la vieille ville entourée de son canal, le moulin De Windotter et la plus haute tour des Pays-Bas.',
      download: '',
      zip: '',
      kun: [
        [
          'En route',
          'À pied, à vélo et en voiture dans tous les quartiers. Montez dans le tram ou prenez les commandes.',
        ],
        ['Magasins', 'Cityplaza de l’intérieur, avec les magasins à leur vraie place.'],
        ['Missions', 'Livrer des colis, faire un parcours à vélo contre la montre et suivre l’art dans la ville.'],
        ['Explorer', 'Des lieux à découvrir, et des secrets qui ne figurent sur aucune carte.'],
        ['Vue', 'Dans la rue, d’en haut ou en miniature. Vous changez quand vous voulez.'],
        ['Météo', 'Quatre saisons, jour et nuit, soleil, pluie, brouillard et neige.'],
        [
          'En ce moment',
          'L’heure, la météo, les trams et les bus suivent la vraie ville. Les arrêts et les panneaux d’autoroute affichent ce qu’ils affichent à cet instant.',
        ],
        nodig,
      ],
    },
    ijsselstein: {
      titel: 'IJsselstein à taille réelle, un jeu de Jan Willem Hengeveld',
      omschrijving:
        'Toute la ville néerlandaise d’IJsselstein reconstruite en jeu dans votre navigateur : longez le canal, naviguez sur la Hollandse IJssel et conduisez le tram. Par Jan Willem Hengeveld, aussi à l’origine de Xi Webdesign, Learnbits.app et DoodlePortal.',
      naam: 'IJsselstein',
      lead: 'Toute la ville à taille réelle, dans votre navigateur. Marchez, pédalez, roulez et conduisez le tram.',
      buur: 'Avec le tram 21, vous passez la limite de la ville et arrivez chez la voisine, avec Cityplaza, Fort Jutphaas et les écluses de Vreeswijk.',
      download: 'L’application commence à Nieuwegein ; IJsselstein se choisit dans le menu.',
      zip: 'IJsselstein et Nieuwegein sont toutes les deux incluses.',
      kun: [
        [
          'En route',
          'À pied, à vélo, en bateau et en voiture dans tous les quartiers. Montez dans le tram 21 ou prenez les commandes.',
        ],
        [
          'La vieille ville',
          'Le canal autour du centre, les deux églises Saint-Nicolas, la tour du château et le moulin De Windotter.',
        ],
        [
          'Missions',
          'Rapporter le battant de la grande cloche, chercher du grain pour le meunier et faire le tour du canal à vélo.',
        ],
        ['Le pylône', 'La Gerbrandytoren, plus de 366 mètres de haut. Vous pouvez en redescendre en wingsuit.'],
        ['Vue', 'Dans la rue, d’en haut ou en miniature. Vous changez quand vous voulez.'],
        ['Météo', 'Quatre saisons, jour et nuit, soleil, pluie, brouillard et neige.'],
        ['Explorer', 'Des lieux à découvrir, et des secrets qui ne figurent sur aucune carte.'],
        nodig,
      ],
    },
    woudenberg: {
      titel: 'Woudenberg à taille réelle, un jeu de Jan Willem Hengeveld',
      omschrijving:
        'Toute la commune néerlandaise de Woudenberg en jeu dans le navigateur : découvrez la Pyramide d’Austerlitz, nagez et naviguez sur le Henschotermeer et explorez la mairie, le Cultuurhuis et la Dorpskerk. Par Jan Willem Hengeveld.',
      naam: 'Woudenberg',
      lead: 'Toute la commune à taille réelle, dans votre navigateur. Marchez, pédalez, nagez, naviguez et faites la course à Woudenberg.',
      buur: 'Dans le jeu, vous pouvez aussi passer à Nieuwegein, avec Cityplaza, Fort Jutphaas et les écluses de Vreeswijk.',
      download: 'L’application commence à Nieuwegein ; Woudenberg se choisit dans le menu.',
      zip: 'Nieuwegein est incluse ; Woudenberg se télécharge comme pack de ville dans le menu.',
      kun: [
        [
          'En route',
          'À pied, à vélo, à la nage, en bateau et en voiture dans tous les quartiers de Woudenberg et les bois de Den Treek-Henschoten.',
        ],
        [
          'Pyramide & Henschotermeer',
          'La Pyramide d’Austerlitz sur le vrai relief et le lac Henschotermeer avec plages de sable, pontons, bateaux et lignes de nage.',
        ],
        [
          'Monuments',
          'Mairie et poste de police, Cultuurhuis, caserne des pompiers, Dorpskerk, château de Geerestein, domaine De Boom, écoles et commerces avec vrais logos.',
        ],
        ['Course & kart', 'Trajectoire dynamique, feux de départ, nitro en dérapage et karting avec bonus dans Woudenberg.'],
        ['Transports', 'Vraies lignes de bus U-OV (80, 82, 298, 380, 680 et 683) sur 138 arrêts.'],
        ['Vue', 'Dans la rue, d’en haut ou en miniature. Vous changez quand vous voulez.'],
        ['Météo', 'Quatre saisons, jour et nuit, soleil, pluie, brouillard et neige.'],
        nodig,
      ],
    },
  },
};
