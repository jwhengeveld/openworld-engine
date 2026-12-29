// Wat er aan de deur en binnen gezegd wordt. Een regel toevoegen mag gewoon: er wordt willekeurig gekozen. Houd het kort en vriendelijk.
export const T_ = {
  /** niemand doet open */
  weg: [
    'Niemand thuis.',
    'Er doet niemand open. Wel blaft er iets.',
    'Niemand. Alleen de kat kijkt je aan door het raam.',
    'Geen gehoor. Op de mat ligt nog de krant van gisteren.',
    'Niemand thuis. Het pakketje ligt bij de buren, zegt een briefje.',
    'De bel doet het, de bewoner niet.',
  ],
  /** het is nacht */
  slaapt: [
    'Alles is donker. Iedereen slaapt.',
    'Boven hoor je gesnurk. Kom morgen maar terug.',
    'Er gaat een lampje aan. En weer uit.',
    'Iedereen slaapt. Je belt expres niet nog een keer.',
  ],
  /** de bewoner doet open */
  open: [
    'Hallo! Kom binnen, let niet op de rommel.',
    'Ja? O, gezellig. Kom erin.',
    'Je bent de eerste vandaag. Kom binnen.',
    'Voeten vegen graag. Kom verder.',
    'Ik dacht dat je de pizza was. Kom toch maar binnen.',
    'Kom binnen, de koffie is bijna klaar.',
    'De deur klemt een beetje. Zo. Kom erin.',
    'Bezoek! Dan zet ik de stofzuiger maar weer weg.',
  ],
  /** het huis staat leeg */
  leeg: [
    'De deur staat op een kier.',
    'Er hangt een briefje: "Verf nat, deur open".',
    'Niemand, maar de deur is niet op slot.',
  ],
  /** wat iemand binnen zegt als je hem aanspreekt */
  praat: [
    'Pas op de kleine teen. Die salontafel staat daar al jaren verkeerd.',
    'Wij wonen hier nu elf jaar. De verhuisdozen zijn bijna leeg.',
    'De afstandsbediening is kwijt. Al sinds dinsdag.',
    'Neem een koekje. Een.',
    'Boven is het nog rommeliger. Daarom laat ik je niet naar boven.',
    'De planten zijn echt. Op een na.',
    'Ik kijk alleen naar het weerbericht. Vier keer per dag.',
    'De buren hebben een nieuwe schutting. We zeggen er niets van.',
    'Als je de wasmachine hoort: die loopt weg. Gewoon terugduwen.',
    'Achterom kun je zo de tuin in.',
    'Dat schilderij heb ik zelf gekocht.',
    'Er staat thee. Of er stond thee.',
    'Ik zit hier pas even. Een uur of drie.',
    'De trap kraakt bij de vierde tree. Zo weet ik wie er te laat thuis is.',
  ],
  oud: [
    'Vroeger was dit allemaal weiland. En dat was ook niet alles.',
    'Deze televisie doet het nog prima. Je moet hem alleen even de tijd geven.',
    'Wil je een pepermuntje? Ze zijn van dit jaar.',
    'Die klok loopt achter. Ik ook.',
  ],
  student: [
    'Die afwas is van mijn huisgenoot. Die heb ik niet, maar toch.',
    'We eten vandaag pasta. Gisteren ook. Morgen waarschijnlijk ook.',
    'Dit is geen rommel, dit is een systeem.',
    'Ik heb morgen tentamen. Dus ik ruim nu op.',
  ],
  kind: [
    'Niet op het kleed! Dat is lava.',
    'Ik mag nog tien minuten opblijven.',
    'Heb jij mijn knuffel gezien?',
    'Papa zegt dat hij kan koken.',
  ],
  /** als je weggaat */
  dag: ['Tot ziens!', 'Doe je de deur goed dicht?', 'Leuk dat je er was.', 'Dag! Pas op het stoepje.'],
};
const vorig = {};
/** een regel uit lijst `soort`, nooit twee keer achter elkaar dezelfde */
export function regel(soort) {
  const L = T_[soort];
  let i;
  do i = (Math.random() * L.length) | 0;
  while (L.length > 1 && i === vorig[soort]);
  vorig[soort] = i;
  return L[i];
}
