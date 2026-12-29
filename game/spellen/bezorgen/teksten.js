// Wat klanten en de baas zeggen in Bezorgen: kort, vriendelijk en droog. Per soort gehusseld, zodat je niet steeds hetzelfde hoort.
const Z = {
  krant: [
    'Precies bij de koffie. Keurig.',
    'Raak. De kat had hem al bijna.',
    'De krant ligt, de dag kan beginnen.',
    'Mooie boog. Daar mag je voor oefenen.',
    'Ik zag niks, ik hoorde alleen "plof".',
    'Netjes. Nu nog de kruiswoordpuzzel.',
    'Voor zeven uur. Zeldzaam en gewaardeerd.',
    'Hij zit erin. Mijn man gelooft het niet.',
    'Dank! Ik lees vooral het weer.',
    'Zo zacht heb ik hem nog nooit gekregen.',
    'De brievenbus zegt dank u.',
    'Eindelijk een krant zonder deuk.',
  ],
  mis: [
    'Die ligt nu bij de buxus.',
    'Bijna. De heg is nu goed op de hoogte.',
    'De stoep heeft ook recht op nieuws.',
    'Mis. De tuinkabouter kijkt verbaasd.',
    'Net ernaast. De wind, zullen we zeggen.',
    'Die landde in een plas. Het weerbericht klopt.',
    'Te vroeg gegooid. Nog een keer?',
    'De krant is even gaan liggen.',
  ],
  iemand: [
    'Hé, ik heb al een abonnement.',
    'Dank, maar ik lees hem liever zelf open.',
    'Goed gemikt. Alleen verkeerde persoon.',
    'Ik ben geen brievenbus, al lijk ik soms zo.',
    'Gelukkig is het de dunne maandageditie.',
    'Is dit nou thuisbezorgen?',
  ],
  pak: [
    'Daar is hij. Ik had de deurbel al drie keer getest.',
    'Een pakje! Ik weet niet meer wat erin zit.',
    'Fijn. Ik stond al een uur bij het raam.',
    'Netjes op tijd, netjes aan de deur.',
    'Dank je. De doos is voor de kat.',
    'Is dit mijn nieuwe tuinslang? Vast wel.',
    'Heerlijk, een verrassing van mezelf.',
    'Zet maar neer. Nee, toch in mijn handen.',
    'U bent sneller dan mijn neef.',
    'Mooi. De buren mogen nu niet meer raden.',
    'Heel en droog. Meer vraag ik niet.',
    'Eindelijk mijn tweede sok.',
  ],
  breek: [
    'Niets rammelt. Ik ben onder de indruk.',
    'De theekopjes hebben het overleefd.',
    'Heel! Oma zal trots zijn.',
    'De lamp doet het nog. Zij in elk geval.',
  ],
  stuk: [
    'Hij rammelt. Vroeger was het één vaas.',
    'Het is nu een puzzel. Ook leuk.',
    'Een kleine deuk. Dat heet karakter.',
    'Daar zat vast iets breekbaars in. Zat.',
  ],
  heet: [
    'Nog dampend. Jij krijgt een dikke fooi.',
    'Heet! Ik blaas al op voorhand.',
    'Zo snel had ik de tafel nog niet gedekt.',
    'Ruikt geweldig. De buren komen ook kijken.',
    'Recht uit de pan in mijn gang.',
    'Dat is nog eens avondeten op tijd.',
  ],
  lauw: [
    'Lauw, maar lekker.',
    'Handwarm. Precies goed voor wie haast heeft.',
    'De magnetron krijgt ook een kans.',
    'Niet meer dampend, wel welkom.',
  ],
  koud: ['Koud. Dan noemen we het een salade.', 'Ik heb intussen boterhammen gemaakt.', 'Afgekoeld, maar je bent er.'],
  park: [
    'Keurig geparkeerd. De wijkagent knikt.',
    'Netjes langs de kant. Zo hoort het.',
    'Mooi recht. Daar kan een schoolklas langs.',
  ],
  scheef: [
    'Geparkeerd, zullen we maar zeggen.',
    'De bus staat. Meer is er niet over te zeggen.',
    'Scheef, maar met overtuiging.',
  ],
  nat: [
    'De sproeier had jou ook op de lijst.',
    'Gratis douche. De kranten vinden het minder.',
    'Verfrissend. Je sokken denken er anders over.',
  ],
  hond: [
    'Woef! Deze hond wil de sportpagina.',
    'Woef. Vrij vertaald: mag ik mee?',
    'De hond rent mee voor de gezelligheid.',
  ],
};
const rest = {};
/** een zin van deze soort, pas weer dezelfde als ze allemaal geweest zijn */
export function zin(s) {
  const L = rest[s]?.length ? rest[s] : (rest[s] = [...Z[s]]);
  return L.splice((Math.random() * L.length) | 0, 1)[0];
}
export const GERECHT = [
  'pannenkoeken',
  'tomatensoep met balletjes',
  'een ovenschotel',
  "loempia's",
  'friet met appelmoes',
  'een kaasplankje',
  'nasi met een eitje',
  'warme broodjes',
  'stamppot',
  'een appeltaart',
  'groentecurry',
  'poffertjes',
];
export const DIENSTNAAM = { krant: 'Krantenwijk', pakket: 'Pakketten', maaltijd: 'Maaltijden' };
