// Waar het laden is. Een schil kan meeluisteren (NG_STAP): de Switch schrijft het op, zodat na een crash te zien is bij welk onderdeel het stopte.
/** het laden begint nu aan dit onderdeel */
export const stap = naam => globalThis.NG_STAP?.(naam);
