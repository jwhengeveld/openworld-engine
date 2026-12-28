// Stadsgegevens: waar de kaart (één hoogte per plek) niet klopt met de werkelijkheid. Los van three en de DOM, want de
// hulpdraad die de tegels uitpakt leest dit ook.

/** gaten in de grond, voor inritten en onderdoorgangen: [x0, x1, z0, z1] */
export const GRONDGAT = [[-129.55, -120.45, -18, 2], [-262.25, -253.75, -18, 3], [70.6, 94.2, -47.6, -39.5], [84.5, 94.2, -39.51, -33.4], [84.5, 87.75, -33.41, -12], [70.6, 87.7, -39.51, -24, 4.45]];
/** gaten in gevels en daken: [x0, x1, z0, z1, tot hoogte] */
export const PANDGAT = [[-192, -175.6, -128.6, -113, 2.7], [-129.55, -120.45, -18.5, 2, 4.1], [-262.25, -253.75, -18.5, 3, 4.1]];
/** hekken en muurtjes uit de bron die vervallen omdat er iets nauwkeurigers staat: [x0, x1, z0, z1] */
export const HEKWEG = [[84.5, 94.2, -47.6, -33.6], [1013, 1030, -1066.6, -1056.3], [1026, 1037.5, -1093, -1079.8], [1037.2, 1039.3, -1079.6, -1067.9], [1036, 1039.5, -1106.5, -1094], [1098.5, 1103.2, -1004.6, -1002.8], [1070.1, 1071, -992.6, -988]];
/** panden en muren uit de bron die vervallen omdat er een nagebouwd gebouw voor in de plaats komt (fort.js): [x0, x1, z0, z1] */
export const EIGENPAND = [[1035.6, 1058.6, -1102.8, -1071.6], [1059.6, 1076.5, -1023.5, -1009], [1119.2, 1129.2, -1186.2, -1173.2], [1101, 1110.8, -1006.1, -993.7], [1062.8, 1081.2, -992.7, -973.5]];
/** plekken die met de hand zijn ingericht: hier komen geen losse spullen uit detail.js bij */
export const INGERICHT = [[1019, 1060, -1105, -1062], [1054, 1092, -1041, -1018.5]];
/** ruimten onder de grond of onder een plein: [x0, x1, z0, z1, vloer, plafond]. Wie daar loopt of rijdt, heeft geen last van de muren erboven. */
export const HOLTE = [[-266.5, -107.5, -113.5, -17.5, -1.55, 2.25], [-130.5, -119.5, -18.5, 3.5, -1.55, 2.25], [-263, -253, -18.5, 4.5, -1.55, 2.25], [70.6, 87.7, -47.4, -24, .93, 4.15], [1039.6, 1056.9, -1095.4, -1077.4, 1.98, 4.45]];
export const inGat = (L, x, z) => { for (const g of L) if (x > g[0] && x < g[1] && z > g[2] && z < g[3]) return g; return null; };
