// Logboek, prestaties, beloningen, dagdoelen en de regels onder een uitslag. Namen van beloningen staan ook midden in een zin (dan met een kleine letter).
export default {
  logboek: 'Logboek',
  niveau: 'Niveau {n}',
  van: '{nu} van {doel}',
  ervaring: '{n} ervaring',
  plusErvaring: '+{n} ervaring',
  punten: '{n} punten',
  gehaald: 'Gehaald',
  prestatie: 'Prestatie',
  tab: {
    vandaag: 'Vandaag',
    prestaties: 'Prestaties',
    vrij: 'Vrijspelen',
    records: 'Records',
    plekken: 'Plekken',
  },
  kop: {
    rijbewijs: 'Rijbewijs op zak: bekijken',
    verdiend: '{xp} verdiend in {stad}.',
    verdiendAlle: '{xp} verdiend in {stad}, {alles} in alle steden samen.',
    prestaties: {
      one: '{n} prestatie.',
      other: '{n} prestaties.',
    },
  },
  verder: 'Verder spelen',
  speel: 'Speel {spel}',
  dagKop: 'Vandaag',
  weekKop: 'Deze week',
  bijna: 'Bijna',
  allesBinnen: 'Alles van vandaag is binnen. Morgen staat er weer iets nieuws.',
  morgen: 'Morgen staan er drie andere. Sla je een dag over, dan mis je niets.',
  rang: {
    1: 'makkelijk',
    2: 'lastig',
    3: 'zeldzaam',
  },
  doorzetten: 'Doorzetten',
  rondlopen: 'Rondlopen',
  stand: '{al} van {totaal}.',
  standVerborgen: '{al} van {totaal}. {n} zijn verborgen: die kom je vanzelf tegen.',
  groepKop: '{groep} ({nu} van {doel})',
  gehaaldOp: 'Gehaald op {datum}',
  gaf: 'Gaf: {wat}',
  geeft: 'Geeft: {wat}',
  nodig: 'Prestatie: {naam}',
  verborgen: 'verborgen',
  vanafNiveau: 'Vanaf niveau {n}',
  plek: {
    geen: 'Deze stad heeft nog geen plekken om te ontdekken. Speel Rondlopen, dan komen ze.',
    stand: '{al} van {totaal} plekken in {stad} ontdekt.',
    dicht: 'Nog niet ontdekt',
    route: 'Route',
  },
  record: {
    geen: 'Nog geen records. Elk spel dat je uitspeelt zet er een neer.',
    onderweg: 'Onderweg, alle steden',
    perStad: 'Per stad',
    gelopen: 'Gelopen',
    gefietst: 'Gefietst',
    gereden: 'Gereden',
    gezwommen: 'Gezwommen',
    race: 'Straatrace',
    kart: 'Karten',
    ov: 'Tram en bus',
    rijles: 'Rijles',
    buiten: 'Buitenspelen',
    politie: 'Politie',
    brandweer: 'Brandweer',
    sloop: 'Slopen',
    drone: 'Fotodrone',
    vleugelpak: 'Vleugelpak',
    vliegen: 'Vliegen',
    tram: 'Tram {lijn}',
    bus: 'Bus {lijn}',
    terug: '{lijn}, terug',
    rijbewijs: 'Rijbewijs',
    pas: '{datum}, {n} punten',
    tik: 'Tikkertje',
    bevries: 'Bevriestikkertje',
    ketting: 'Kettingtikkertje',
    verstop: 'Verstoppertje',
    vlag: 'Vlaggenroof',
    middag: 'Speelmiddag',
    dienst: 'Beste dienst',
    cijfer: 'Beste cijfer',
    meeste: 'Meeste punten',
    poortjes: 'Poortjes',
    sport: 'Ringen, sportvliegtuig',
    jet: 'Ringen, straaljager',
    heli: 'Ringen, helikopter',
    sterren: 'Sterrenronde',
    drift: 'Langste drift',
    sprong: 'Verste sprong',
    fiets: 'Langst doorgefietst',
    snelheid: 'Hoogste snelheid',
  },
  meld: {
    pil: 'Logboek: nog {xp} ervaring tot niveau {n}',
    meer: 'Nog meer nieuws',
    meerAantal: '{n} dingen erbij',
    meerWaar: 'Alles staat in je logboek',
    vrij: 'Vrijgespeeld: {wat}',
    ingehaald: 'Wat je al deed telt mee. Kijk in het menu bij Logboek',
    ingehaaldPrestaties: {
      one: 'Wat je al deed telt mee: {n} prestatie. Kijk in het menu bij Logboek',
      other: 'Wat je al deed telt mee: {n} prestaties. Kijk in het menu bij Logboek',
    },
    nieuweDag: 'Er staan nieuwe dagdoelen in je logboek',
    omhoog: 'Niveau omhoog',
    gaDoor: 'Ga zo door in {stad}',
    dag: 'Dagdoel gehaald',
    week: 'Weekopdracht gehaald',
  },
  uit: {
    niveau: 'Nu niveau {n}',
    nog: 'Niveau {n}, nog {xp}',
    meer: 'En nog {n} in je logboek',
    dagdoel: 'Dagdoel',
    probeer: 'Probeer nu: {spel}',
    waarom: 'Dagdoel: {doel}',
    nieuw: 'Deze speelde je nog niet',
  },
  dag: {
    loop_m: 'Loop 1,5 kilometer',
    fiets_m: 'Fiets 3 kilometer',
    bezoek: 'Ga langs 3 bekende plekken',
    ster: 'Vind 2 gouden sterren',
    pakket: 'Rond een pakketronde af',
    opdracht: 'Rond 2 opdrachten af',
    eend: 'Bekijk 3 eenden van dichtbij',
    zwem_m: 'Zwem 40 meter',
    auto_m: 'Rijd 5 kilometer',
    taxi: 'Breng 2 taxiklanten weg',
    grap_gelezen: 'Lees 5 nieuwe briefjes of bordjes',
    grap_kabouters: 'Vind de vijf kabouters van vandaag',
    gesprek: 'Maak 3 gesprekjes',
    race_klaar: 'Rijd een straatrace uit',
    race_podium: 'Haal het podium in een straatrace',
    kart_klaar: 'Rijd een kartrace uit',
    kart_podium: 'Haal het podium bij het karten',
    halte: 'Bedien 5 haltes met tram of bus',
    ov_rit: 'Rijd een lijn uit',
    les_klaar: 'Rijd een rijles uit',
    les_foutloos: 'Rijd een les zonder fouten',
    buiten_potje: 'Speel 2 spelletjes buiten',
    buiten_win: 'Win een spelletje buiten',
    pol_zaak: 'Los 2 zaken op bij de politie',
    brand_melding: 'Blus 2 branden',
    ambu_patient: 'Breng 2 patiënten naar het ziekenhuis',
    ring: 'Vlieg door 6 ringen',
    landing: 'Doe een landing',
    foto_gemaakt: 'Maak 3 drone-foto’s',
    sprong: 'Maak een sprong in het vleugelpak',
    sloop_ronde: 'Speel een rondje slopen',
    bez_klaar: 'Rond een bezorgdienst af',
  },
  week: {
    verschillend: 'Speel 5 verschillende spellen',
    meters: 'Leg 25 kilometer af, hoe je maar wilt',
    bezoek: 'Ga langs 15 bekende plekken',
    opdracht: 'Rond 10 opdrachten of klussen af',
    loop_m: 'Loop 6 kilometer',
  },
  loonsoort: {
    lak: {
      naam: 'Lak voor je auto',
      uitleg: 'Geldt in Rondlopen. Met B spuit je nog steeds wat anders.',
    },
    fiets: {
      naam: 'Kleur van je fiets',
      uitleg: 'Geldt in Rondlopen, zodra je opstapt.',
    },
    kleding: {
      naam: 'Kleding',
      uitleg: 'Geldt in Rondlopen.',
    },
    bel: {
      naam: 'Fietsbel',
      uitleg: 'Met H, of de knop Bel.',
    },
    toeter: {
      naam: 'Toeter',
      uitleg: 'Met H, of de knop Claxon.',
    },
    titel: {
      naam: 'Naambordje',
      uitleg: 'Staat bovenaan je logboek.',
    },
  },
  loon: {
    lak: {
      standaard: 'Zoals je hem vindt',
      tompouce: 'Tompouceroze',
      boter: 'Boterbloem',
      drop: 'Dropzwart',
      polder: 'Polderblauw',
      dijk: 'Dijkgroen',
      sinaas: 'Sinaasappel',
      goud: 'Goud',
      deuk: 'Schadegrijs',
      brandweerrood: 'Bluswaterrood',
    },
    fiets: {
      standaard: 'Zoals hij in het rek staat',
      tomaat: 'Tomatenrood',
      mint: 'Mintgroen',
      oranje: 'Oranje',
      hemel: 'Hemelsblauw',
      roze: 'Suikerspin',
    },
    kleding: {
      standaard: 'Je eigen kleren',
      regenjas: 'Gele regenjas',
      boswachter: 'Boswachter',
      nacht: 'Nachtblauw',
      feest: 'Feestoranje',
      burgemeester: 'Burgemeesterspak',
      fluor: 'Fluorhesje',
    },
    bel: {
      standaard: 'Gewone bel',
      piep: 'Piepje',
      gong: 'Stationsgong',
      kwak: 'Kwakbel',
    },
    toeter: {
      standaard: 'Gewone toeter',
      piep: 'Bescheiden piep',
      gong: 'Aankondiging',
      gak: 'Ganzentoeter',
      kwak: 'Eendentoeter',
    },
    titel: {
      standaard: 'Nieuwkomer',
      buur: 'Buurtgenoot',
      stoep: 'Stoepkenner',
      rotonde: 'Rotondekenner',
      wijk: 'Wijkwandelaar',
      gids: 'Stadsgids',
      ereburger: 'Ereburger',
      bord: 'Wandelend straatnaambord',
      kwak: 'Eendenfluisteraar',
      nacht: 'Nachtbraker',
      tijd: 'Meester van de dienstregeling',
      blus: 'Droogmaker',
    },
  },
  prest: {
    'eerste-stappen': {
      naam: 'Eerste stappen',
      tekst: 'Loop 500 meter.',
    },
    wandelaar: {
      naam: 'Wandelaar',
      tekst: 'Loop 10 kilometer.',
    },
    avondvierdaagse: {
      naam: 'Avondvierdaagse in één jas',
      tekst: 'Loop 40 kilometer.',
    },
    trapper: {
      naam: 'Trappers',
      tekst: 'Fiets 2 kilometer.',
    },
    tourrijder: {
      naam: 'Ronde van de wijk',
      tekst: 'Fiets 25 kilometer.',
    },
    rondje: {
      naam: 'Rondje om de kerk, en nog een',
      tekst: 'Fiets 5 kilometer zonder te stoppen.',
    },
    chauffeur: {
      naam: 'Eerste ritje',
      tekst: 'Rijd 3 kilometer in een auto.',
    },
    kilometervreter: {
      naam: 'Kilometervreter',
      tekst: 'Rijd 100 kilometer.',
    },
    tweehonderd: {
      naam: 'Dat kan niet goed zijn',
      tekst: 'Haal 200 km per uur.',
    },
    'natte-voeten': {
      naam: 'Natte voeten',
      tekst: 'Ga zwemmen.',
    },
    baantjes: {
      naam: 'Baantjes trekken',
      tekst: 'Zwem 400 meter.',
    },
    regenzwem: {
      naam: 'Nat was je toch al',
      tekst: 'Ga in de regen zwemmen.',
    },
    regenmens: {
      naam: 'Geen paraplu nodig',
      tekst: 'Loop 1 kilometer in de regen.',
    },
    sneeuw: {
      naam: 'Eerste sneeuw',
      tekst: 'Loop 300 meter terwijl het sneeuwt.',
    },
    nachtbraker: {
      naam: 'Nachtbraker',
      tekst: 'Loop 1 kilometer tussen middernacht en vijf uur.',
    },
    hoogte: {
      naam: 'Zonder hoogtevrees',
      tekst: 'Sta te voet meer dan 20 meter boven de grond.',
    },
    bankzitter: {
      naam: 'Even niks',
      tekst: 'Blijf een hele minuut stilstaan. Mag ook.',
    },
    schipper: {
      naam: 'Schipper',
      tekst: 'Vaar 1 kilometer.',
    },
    'eend-een': {
      naam: 'Kwak',
      tekst: 'Bekijk een eend van dichtbij.',
    },
    'eend-veel': {
      naam: 'Eendenfluisteraar',
      tekst: 'Bekijk 25 eenden van dichtbij.',
    },
    gans: {
      naam: 'Ga jij maar eerst',
      tekst: 'Sta oog in oog met een gans.',
    },
    beleefd: {
      naam: 'Goede dag samen',
      tekst: 'Groet 20 keer iemand.',
    },
    belletje: {
      naam: 'Tring',
      tekst: 'Bel 25 keer op de fiets.',
    },
    'plek-een': {
      naam: 'Hé, dat ken ik',
      tekst: 'Ontdek je eerste plek.',
    },
    'plek-tien': {
      naam: 'Plaatsbekend',
      tekst: 'Ontdek 10 plekken.',
    },
    'plek-veel': {
      naam: 'Levende plattegrond',
      tekst: 'Ontdek 30 plekken.',
    },
    'ster-een': {
      naam: 'Sterretje',
      tekst: 'Vind je eerste gouden ster.',
    },
    sterronde: {
      naam: 'Tien uit tien',
      tekst: 'Maak een sterrenronde af.',
    },
    sterrenkijker: {
      naam: 'Sterrenkijker',
      tekst: 'Maak drie sterrenrondes af.',
    },
    kunst: {
      naam: 'Kunstliefhebber',
      tekst: 'Vind 5 kunstwerken.',
    },
    pakket: {
      naam: 'Bezorger',
      tekst: 'Rond een pakketronde af.',
    },
    postbode: {
      naam: 'Die kent de brievenbussen',
      tekst: 'Rond 15 pakketrondes af.',
    },
    opdracht: {
      naam: 'Aan het werk',
      tekst: 'Rond een opdracht af.',
    },
    'opdracht-veel': {
      naam: 'Buurtheld',
      tekst: 'Rond 25 opdrachten af.',
    },
    'opdracht-meer': {
      naam: 'Onmisbaar',
      tekst: 'Rond 100 opdrachten af.',
    },
    praatje: {
      naam: 'Een praatje',
      tekst: 'Maak een gesprekje.',
    },
    praatgraag: {
      naam: 'Praatgraag',
      tekst: 'Maak 25 gesprekjes.',
    },
    taxi: {
      naam: 'Waarheen?',
      tekst: 'Breng 5 taxiklanten weg.',
    },
    geheim: {
      naam: 'Er is meer',
      tekst: 'Vind een geheim.',
    },
    'geheim-tien': {
      naam: 'Neus voor verborgen dingen',
      tekst: 'Vind 10 geheimen.',
    },
    'geheim-veel': {
      naam: 'Je kijkt overal achter',
      tekst: 'Vind 25 geheimen.',
    },
    lezer: {
      naam: 'Even lezen',
      tekst: 'Lees 5 verschillende briefjes, bordjes of krijtborden.',
    },
    'lezer-veel': {
      naam: 'Wie wat leest',
      tekst: 'Lees 40 verschillende teksten in de stad.',
    },
    'lezer-alles': {
      naam: 'De hele stad uitgelezen',
      tekst: 'Lees 120 verschillende teksten in de stad.',
    },
    'zelfde-tekst': {
      naam: 'Dat stond er de vorige keer ook',
      tekst: 'Lees drie keer dezelfde tekst.',
    },
    'kabouter-een': {
      naam: 'Een, twee, drie, vier, vijf',
      tekst: 'Tel de vijf kabouters die elke dag ergens anders staan.',
    },
    'kabouter-veel': {
      naam: 'Ze herkennen je',
      tekst: 'Tel de vijf kabouters op vijf verschillende dagen.',
    },
    schopper: {
      naam: 'Alles is een bal',
      tekst: 'Schop 50 keer tegen iets wat op straat ligt.',
    },
    opruimer: {
      naam: 'Alles weer recht',
      tekst: 'Zet 10 omgevallen dingen weer overeind.',
    },
    doelpunt: {
      naam: 'Zonder keeper',
      tekst: 'Schop een bal in een doeltje of tussen twee pionnen door.',
    },
    'doelpunt-veel': {
      naam: 'Clubtopscorer',
      tekst: 'Maak 20 doelpunten op straat of op het veld.',
    },
    'raak-gegooid': {
      naam: 'Van een afstandje',
      tekst: 'Gooi 5 dingen in een prullenbak.',
    },
    bezoek: {
      naam: 'Even langs',
      tekst: 'Ga 5 keer bij iemand naar binnen.',
    },
    visserslatijn: {
      naam: 'Zo groot was hij',
      tekst: 'Haal 5 keer iets uit het water met een hengel.',
    },
    uitdager: {
      naam: 'Uitdaging gewonnen',
      tekst: 'Versla iemand op de rit die hij je stuurde.',
    },
    instapper: {
      naam: 'Even meerijden',
      tekst: 'Rijd mee met een bus of tram.',
    },
    'vaste-reiziger': {
      naam: 'Vaste reiziger',
      tekst: 'Rijd 25 kilometer mee met bus en tram.',
    },
    'hele-lijn': {
      naam: 'Tot het eindpunt',
      tekst: 'Blijf zitten van de eerste tot de laatste halte.',
    },
    lijnenkenner: {
      naam: 'Lijnenkenner',
      tekst: 'Zit in tien verschillende lijnen.',
    },
    'alle-trams': {
      naam: 'Alle trams gehad',
      tekst: 'Zit in elke tramlijn van de stad.',
    },
    banktester: {
      naam: 'Zitvlees',
      tekst: 'Zit op 10 verschillende bankjes voor je weer naar huis gaat.',
    },
    'race-eerste': {
      naam: 'Aan de streep',
      tekst: 'Rijd een straatrace uit.',
    },
    'race-winst': {
      naam: 'Eerste plaats',
      tekst: 'Win een straatrace.',
    },
    'race-record': {
      naam: 'Sneller dan jezelf',
      tekst: 'Verbeter je eigen racetijd.',
    },
    'race-tien': {
      naam: 'Vaste klant op de startlijn',
      tekst: 'Win 10 straatraces.',
    },
    'kart-eerste': {
      naam: 'In het zitje',
      tekst: 'Rijd een kartrace uit.',
    },
    'kart-winst': {
      naam: 'Snor in de wind',
      tekst: 'Win een kartrace.',
    },
    'kart-beker': {
      naam: 'Beker mee naar huis',
      tekst: 'Win een hele kartbeker.',
    },
    samen: {
      naam: 'Samen op de bank',
      tekst: 'Speel samen op één scherm.',
    },
    'les-eerste': {
      naam: 'Eerste les',
      tekst: 'Rijd een rijles uit.',
    },
    'les-foutloos': {
      naam: 'Niets aan te merken',
      tekst: 'Rijd een les zonder fouten.',
    },
    'les-park': {
      naam: 'Er past nog een fiets naast',
      tekst: 'Parkeer een hele les zonder fouten.',
    },
    'les-alle': {
      naam: 'Alle lessen gehad',
      tekst: 'Rijd elke les een keer uit.',
    },
    rijbewijs: {
      naam: 'Met een pasfoto',
      tekst: 'Haal je rijbewijs.',
    },
    'examen-top': {
      naam: 'De examinator zwijgt',
      tekst: 'Haal 100 punten op het examen.',
    },
    'buiten-eerste': {
      naam: 'Buiten tot het eten',
      tekst: 'Speel een spelletje buiten.',
    },
    'buiten-tik': {
      naam: 'Niet te pakken',
      tekst: 'Win een potje tikkertje.',
    },
    'buiten-verstop': {
      naam: 'Gevonden',
      tekst: 'Win een potje verstoppertje.',
    },
    'buiten-vlag': {
      naam: 'Vlag binnen',
      tekst: 'Win een potje vlaggenroof.',
    },
    'buiten-middag': {
      naam: 'Hele middag buiten',
      tekst: 'Speel een speelmiddag uit.',
    },
    'buiten-veel': {
      naam: 'Grasvlekken',
      tekst: 'Win 15 spelletjes buiten.',
    },
    'ov-eerste': {
      naam: 'Instappen maar',
      tekst: 'Rijd een lijn uit.',
    },
    'ov-optijd': {
      naam: 'Op de seconde',
      tekst: 'Kom bij elke halte van een rit op tijd aan.',
    },
    'ov-zacht': {
      naam: 'Niemand morste koffie',
      tekst: 'Rijd een lijn met 90% soepel rijden.',
    },
    'ov-halte': {
      naam: 'Haltekenner',
      tekst: 'Bedien 50 haltes.',
    },
    'pol-eerste': {
      naam: 'Agent in opleiding',
      tekst: 'Los een zaak op bij de politie.',
    },
    'pol-dienst': {
      naam: 'Dienst erop',
      tekst: 'Draai een politiedienst uit.',
    },
    'brand-eerste': {
      naam: 'Spuiten maar',
      tekst: 'Blus een brand op tijd.',
    },
    'brand-perfect': {
      naam: 'Droog is anders',
      tekst: 'Haal alle meldingen van een brandweerdienst op tijd.',
    },
    'brand-veel': {
      naam: 'Ervaren blusser',
      tekst: 'Blus 20 branden.',
    },
    'ambu-eerste': {
      naam: 'Ziekenvervoer',
      tekst: 'Breng een patiënt naar het ziekenhuis.',
    },
    'ambu-top': {
      naam: 'Topdienst',
      tekst: 'Rijd een topdienst op de ambulance.',
    },
    ring: {
      naam: 'Door de hoepel',
      tekst: 'Vlieg door je eerste ring.',
    },
    ringronde: {
      naam: 'Alle ringen',
      tekst: 'Vlieg de hele ringenronde.',
    },
    landing: {
      naam: 'Netjes neergezet',
      tekst: 'Haal 85 punten bij een landing.',
    },
    foto: {
      naam: 'Kiekje',
      tekst: 'Maak een foto met de drone.',
    },
    fotograaf: {
      naam: 'Stadsfotograaf',
      tekst: 'Maak 8 foto’s met de drone.',
    },
    'bez-eerste': {
      naam: 'Eerste ronde',
      tekst: 'Rond een bezorgdienst af.',
    },
    'bez-krant': {
      naam: 'Alles in de bus',
      tekst: 'Bezorg een krantenwijk zonder één misworp.',
    },
    'bez-reeks': {
      naam: 'Op dreef',
      tekst: 'Lever tien keer achter elkaar goed af.',
    },
    'bez-route': {
      naam: 'Kortste weg',
      tekst: 'Rijd de kortste pakketronde die er is.',
    },
    'bez-warm': {
      naam: 'Nog dampend',
      tekst: 'Haal drie sterren met maaltijden zonder één koude.',
    },
    'bez-alle': {
      naam: 'Drie petten',
      tekst: 'Haal een ster in alle drie de bezorgdiensten.',
    },
    sprong: {
      naam: 'Naar beneden',
      tekst: 'Maak een sprong in het vleugelpak.',
    },
    'sprong-midden': {
      naam: 'Midden in de roos',
      tekst: 'Land precies in het midden van het doel.',
    },
    sloop: {
      naam: 'Oeps',
      tekst: 'Speel een rondje slopen.',
    },
    'sloop-hoog': {
      naam: 'De verzekering belt',
      tekst: 'Haal 5.000 punten met slopen.',
    },
    omver: {
      naam: 'Paaltje geraakt',
      tekst: 'Rijd 50 dingen omver.',
    },
    'vijf-spellen': {
      naam: 'Proeverij',
      tekst: 'Speel vijf verschillende spellen.',
    },
    'alle-spellen': {
      naam: 'Overal geweest',
      tekst: 'Speel elk spel van deze stad een keer.',
    },
    'dag-een': {
      naam: 'Lijstje afgevinkt',
      tekst: 'Haal een dagdoel.',
    },
    'dag-veel': {
      naam: 'Goede gewoonte',
      tekst: 'Haal 25 dagdoelen.',
    },
    week: {
      naam: 'Een goede week',
      tekst: 'Haal een weekopdracht.',
    },
    'niveau-vijf': {
      naam: 'Op gang',
      tekst: 'Bereik niveau 5.',
    },
    'niveau-vijftien': {
      naam: 'Stevig gevorderd',
      tekst: 'Bereik niveau 15.',
    },
    'niveau-dertig': {
      naam: 'Straatnaambord waardig',
      tekst: 'Bereik niveau 30.',
    },
    zombie: {
      naam: 'Ze lopen ook zo raar',
      tekst: 'Overleef vijf golven.',
    },
    gta: {
      naam: 'Niets gezien',
      tekst: 'Rond een klus af in de geheime modus.',
    },
    'ng-molen': {
      naam: 'Draait nog',
      tekst: 'Ga langs de Oudegeinse molen.',
    },
    'ng-forten': {
      naam: 'Liniewacht',
      tekst: 'Bezoek Fort Jutphaas, Fort De Batterijen en de Plofsluis.',
    },
    'ng-sluizen': {
      naam: 'Sluiswachter',
      tekst: 'Bezoek drie sluizen.',
    },
    'ng-alles': {
      naam: 'Ereburger',
      tekst: 'Ontdek alle plekken van Nieuwegein.',
    },
  },
};
