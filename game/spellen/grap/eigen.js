// Wat een stad zelf aan leesteksten en geheimen meebrengt. Een stad vult deze lijsten tijdens het laden (steden/<naam>/fun.js); grap.js gebruikt ze bij het bouwen.
/** leesteksten bij een plek van de stad: [plek uit stad.json, soort ('plaquette', 'briefje', 'verboden'), tekst, nummer: 0 is het dichtstbij] */
export const EIGEN_TEKST = [];
/** eigen geheimen: { id, naam, tip, zin, euro, toets(c, m) }, dezelfde vorm als in teksten/geheimen.js met de toets erbij (zie toetsen.js) */
export const EIGEN_GEHEIM = [];
