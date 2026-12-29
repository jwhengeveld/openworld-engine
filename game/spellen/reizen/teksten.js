// Wat medereizigers in bus en tram zeggen of doen. Per aanleiding een lijst; index.js kiest wanneer, de wachtrij kiest welke.
export const TEKSTEN = {
  /** het is een tijdje stil */
  zomaar: [
    'Ik zit hier altijd. Niet op deze stoel, maar wel zo ongeveer',
    'Mijn tas heeft ook een plaats nodig. Die is ook moe',
    'Eén halte lopen had ook gekund. Maar ja, zitten',
    'Ik zoek mijn sleutels. Ik zoek ze eigenlijk altijd',
    'Vroeger was dit weiland. En daarvoor ook',
    'Ik luister niet mee hoor. Wat zei je?',
    'Als je goed luistert, hoor je de boterhammen in mijn tas',
    'Ik lees al drie weken dezelfde bladzijde',
    'Deze lijn neem ik voor mijn rust. En voor de boodschappen',
    'Het mooiste van reizen is dat een ander rijdt',
    'Ik ben op weg naar mijn zus. Zij weet nog van niets',
    'Straks eerst koffie. Dan zien we verder',
  ],
  /** geen woorden, maar je ziet het gebeuren */
  doet: [
    'Knikt langzaam in slaap',
    'Telt de haltes op de vingers van één hand',
    'Vouwt een krant op tot iets wat geen krant meer is',
    'Zwaait naar een hond op de stoep',
    'Eet een mandarijn. Iedereen weet het nu',
    'Zoekt een zakdoek en vindt een koekje',
  ],
  regen: [
    'Lekker droog hier. Dat hebben ze goed bedacht, een dak',
    'Mijn paraplu ligt thuis. Die blijft tenminste droog',
    'Het regent alleen als ik moet uitstappen. Let maar op',
    'Van binnen is regen eigenlijk best gezellig',
    'Ik stap pas uit als het droog is. Tot dinsdag dan',
  ],
  sneeuw: [
    'Sneeuw! Even vergeten we dat we ergens heen moeten',
    'Mijn sjaal is ook een deken. Slim, hè',
    'Straks een sneeuwpop. Klein, want ik heb maar één wortel',
  ],
  zon: [
    'Zonnetje erbij. Ik zit aan de goede kant',
    'Mooi weer om binnen te zitten en naar buiten te kijken',
    'Ik heb een jas mee. Dus blijft het droog',
    'Met dit licht lijkt alles net gewassen',
  ],
  avond: [
    'In het donker zie ik vooral mezelf in het raam. Dag',
    'Overal brandt licht. Ze eten vast soep',
    'De laatste keer dat ik zo laat was, was gisteren',
    'Sst. Achterin slaapt iemand. Of die doet alsof',
  ],
  ochtend: [
    'Goedemorgen. Meer heb ik nog niet',
    'Ik ben wakker. Mijn haar nog niet',
    'De ochtend is prima, alleen wat vroeg',
  ],
  spits: [
    'Druk hè. Iedereen wil weer tegelijk ergens zijn',
    'Er past altijd nog iemand bij. Zeggen ze buiten',
    'Ik sta liever. Dat zeg ik tegen mijn voeten',
  ],
  leeg: [
    'Rustig vandaag. We hebben hem bijna voor onszelf',
    'Zoveel stoelen. Ik kon niet kiezen, dus nam ik deze',
    'Met zo weinig mensen lijkt het net een taxi',
  ],
  laat: [
    'Hij is wat laat. Net als ik, dus dat komt goed uit',
    'Een paar minuten later. De wereld draait gewoon door',
    'Vertraging is gratis extra reizen',
    'Ik zeg altijd: beter laat dan lopen',
  ],
  optijd: ['Precies op tijd. Daar heb ik geen verhaal over', 'Op tijd! Nu moet ik zelf ook nog op tijd zijn'],
  /** we naderen {halte} */
  nader: [
    '{halte} alweer. De tijd vliegt, en wij rijden',
    'Is dit al {halte}? Dan zit ik goed. Of juist niet',
    '{halte}. Daar heb ik ooit een handschoen verloren',
    'Bij {halte} kijk ik altijd even naar buiten. Vaste gewoonte',
    'Nog even en dan {halte}. Ik zeg het maar vast',
  ],
  /** jij drukte op stop */
  stop: [
    'Ah, jij drukte al. Scheelt mij weer een arm',
    'Mooie druk. Ferm, maar niet overdreven',
    'Gelukkig, iemand durft',
    'Ting. Het beste geluid van de hele rit',
  ],
  nogeens: [
    'Eén keer is genoeg hoor. Hij weet het',
    'Vaker drukken helpt niet. Heb ik jaren geprobeerd',
    'Dat lampje gaat niet nog meer aan',
  ],
  blijft: [
    'Toch blijven zitten? Groot gelijk',
    'Jij drukte, en jij blijft. Dat is ook reizen',
    'Zo stoppen we nog eens ergens',
  ],
  loopt: [
    'Ga gerust zitten. De stad komt vanzelf langs',
    'Als je naar voren loopt ben je er niet eerder. Ik heb het gemeten',
    'Je loopt en je rijdt. Dat telt dubbel',
  ],
  lang: [
    'Jij gaat ook gewoon mee voor het uitzicht, hè',
    'Nog steeds hier? Dan zijn we nu bekenden',
    'Je hebt de hele stad al gezien. Bijna, er is nog een achterkant',
  ],
  wacht: [
    'Rood. Even tijd om niets te doen',
    'We staan. Ook dat hoort bij rijden',
    'Iedereen voor laten gaan, dat is pas beschaving',
  ],
  bocht: ['Hou je vast. Of hou mij vast, maar dan wel vragen', 'Bochtje. Mijn tas schuift alvast vooruit'],
  einde: [
    'Dit is het einde. Van de lijn dan',
    'Verder gaat hij niet. Wij wel, maar te voet',
    'Eindpunt. Vergeet jezelf niet',
  ],
};
/** de groet van de chauffeur of het paaltje als je instapt */
export const WELKOM = {
  bus: [
    'Ingecheckt. Ga rustig zitten',
    'Piep. De chauffeur knikt, dat is een warm welkom',
    'Ingecheckt. Vooral blijven zitten, buiten doet de rest',
  ],
};
