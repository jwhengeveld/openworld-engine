// Telefoonverhalen die bij echte plekken van Nieuwegein horen, naast die uit de gegevens van de stad (missies.js zet ze achter elkaar).
const rit = (id, beller, naam, lijn, pickup, deliver, a, b, mid) => ({
  id,
  beller,
  naam,
  lijn,
  pickup,
  deliver,
  ...(mid ? { mid } : {}),
  opties: [
    { label: a, heat: 0 },
    { label: b, heat: 0, snel: true },
  ],
});
export default [
  rit(
    'ng-molen',
    'De molenaar',
    'Meel voor de molen',
    'Mijn molen draait, maar er zit niets in. Er ligt nog een zak meel bij De Batavier. Breng je die naar de Oudegeinse molen?',
    [391, -580, 'De Batavier'],
    [-228, 716, 'de Oudegeinse molen'],
    'Rustig, het is maar meel',
    'Voor de wind gaat liggen'
  ),
  rit(
    'ng-kom',
    'Theater DE KOM',
    'De snor van de hoofdrolspeler',
    'Om acht uur begint het en de hoofdrolspeler heeft zijn snor bij het zwembad laten liggen. Nee, ik weet ook niet hoe.',
    [480, 184, 'Sporthal Merwestein'],
    [62, 84, 'Theater DE KOM'],
    'We halen het wel',
    'Voor het doek opgaat'
  ),
  rit(
    'ng-sluis',
    'De sluiswachter',
    'De sleutel van de sluis',
    'Ik sta bij de Beatrixsluis en mijn sleutel ligt bij de Oude Sluis. Er wacht een boot met een heel geduldige schipper.',
    [758, 2560, 'de Oude Sluis'],
    [1869, 1450, 'de Beatrixsluis'],
    'Geduldig rijden',
    'De schipper wordt minder geduldig'
  ),
  rit(
    'ng-kasteel',
    'Juf van groep 6',
    'De kroon voor het kasteelfeest',
    'We vieren feest bij Kasteel Rijnhuizen en de kroon ligt nog in de fietsenstalling. Zonder kroon geen koning, zonder koning ruzie.',
    [84, -57, 'Fietsenstalling De Fietspomp'],
    [896, -1043, 'Kasteel Rijnhuizen'],
    'Netjes brengen',
    'Voor de ruzie begint'
  ),
  rit(
    'ng-warsenhoeck',
    'Museum Warsenhoeck',
    'Een heel oude theepot',
    'We lenen een theepot uit aan het Stadshuis. Hij is ouder dan jij en je opa samen, dus voorzichtig.',
    [-150, 588, 'Museum Warsenhoeck'],
    [44, 38, 'het Stadshuis'],
    'Stapvoets, bijna',
    'Ze hebben al thee gezet'
  ),
  rit(
    'ng-toren',
    'Bewoner hoog in de toren',
    'Boodschappen naar boven',
    'Ik woon heel hoog en de lift doet het, maar de koelkast is leeg. Haal mijn tas bij Cityplaza en bij het park ook even mijn verrekijker.',
    [-130, -20, 'Cityplaza'],
    [82, 101, 'de woontoren'],
    'Geen haast',
    'Ik heb nu honger',
    [-1, 900, 'Park Oudegein']
  ),
];
