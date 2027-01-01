// De steden met een eigen startpagina. Eén bouw bedient alle adressen: de eerste stad staat op /, de andere op /<id>/ (vercel.json stuurt hun adres daarheen).
// Een stad erbij: een regel hier, haar teksten in teksten.mjs, haar beelden in tools/beelden.json, haar naam in merk/bord.json en een regel in vercel.json.

/** adres = waar de pagina online staat, deel = het plaatje voor wie de link deelt, buur = de stad waar de pagina naar verwijst, beeld = hoe die stad op andere pagina's staat */
export const STADSITES = [
  {
    id: 'nieuwegein',
    naam: 'Nieuwegein',
    adres: 'https://nieuwegein.jwh.app',
    map: '/',
    spel: '/spel/',
    deel: 'deel.jpg',
    icoon: '/icoon.svg',
    buur: 'ijsselstein',
    beeld: 'opening',
  },
  {
    id: 'ijsselstein',
    naam: 'IJsselstein',
    adres: 'https://ijsselstein.jwh.app',
    map: '/ijsselstein/',
    spel: '/spel/?stad=ijsselstein',
    deel: 'deel-ijsselstein.jpg',
    icoon: '/icoon-ijsselstein.svg',
    buur: 'nieuwegein',
    beeld: 'ij-opening',
  },
  {
    id: 'woudenberg',
    naam: 'Woudenberg',
    adres: 'https://woudenberg.jwh.app',
    map: '/woudenberg/',
    spel: '/spel/?stad=woudenberg',
    deel: 'deel-woudenberg.jpg',
    icoon: '/icoon-woudenberg.svg',
    buur: 'nieuwegein',
    beeld: 'wb-opening',
  },
];
/** de uitlegpagina van de engine */
export const STARTER = 'https://jwhengeveld.github.io/openworld-engine/';
