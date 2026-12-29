// De volgorde waarin de code van pakketten geladen wordt, en dus waarin uitbreidingen op elkaar werken: altijd dezelfde, hoe ze ook zijn toegevoegd.
const rang = (K, stad) => (K.meta.id === stad ? 0 : K.meta.soort === 'uitbreiding' ? 1 : 2);
/** eerst de stad, dan de uitbreidingen, dan de spelpakketten, elk op alfabet van hun id */
export const inVolgorde = (L, stad) =>
  [...L].sort((a, b) => rang(a, stad) - rang(b, stad) || (a.meta.id < b.meta.id ? -1 : a.meta.id > b.meta.id ? 1 : 0));
