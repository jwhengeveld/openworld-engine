// Zoekpatronen met \p{L} (elke letter) en familie: de V8 in Brewser heeft geen taaltabellen, en dan is zo'n patroon een schrijffout die het hele spel tegenhoudt.
// Hier worden ze uitgeschreven tot gewone reeksen. webversie.mjs maakt de tabel op de computer; het spel gebruikt hem ook voor code uit een pakket.

/** de reeksen van één soort teken, zoals ze in een patroon met de u-vlag staan; alleen op een computer mét taaltabellen */
export function reeksen(soort) {
  const is = new RegExp(`\\p{${soort}}`, 'u'),
    teken = n => (n > 0xffff ? `\\u{${n.toString(16)}}` : `\\u${n.toString(16).padStart(4, '0')}`),
    uit = [];
  for (let n = 0, van = -1; n <= 0x110000; n++) {
    const ja = n < 0x110000 && is.test(String.fromCodePoint(n));
    if (ja && van < 0) van = n;
    if (ja || van < 0) continue;
    uit.push(teken(van) + (n - 1 > van ? '-' + teken(n - 1) : ''));
    van = -1;
  }
  return uit.join('');
}
/** de soorten die in deze code voorkomen */
export const soortenIn = code => [...zonderUitleg(code).matchAll(/\\p\{([\w=]+)\}/g)].map(m => m[1]);
const zonderUitleg = code => code.replace(/^\s*(\/\/|\*).*$/gm, '');

/** schrijft \p{…} uit; tabel = { L: reeksen('L'), … }. Een soort die niet in de tabel staat geeft een fout in plaats van een stil scherm. */
export function zonderTabellen(code, tabel) {
  if (!code.includes('\\p{')) return code;
  return code
    .split('\n')
    .map(regel => {
      if (!regel.includes('\\p{') || /^\s*(\/\/|\*)/.test(regel)) return regel;
      return regel.replace(/\\p\{([\w=]+)\}/g, (_, soort, plek) => {
        const r = tabel[soort];
        if (!r) throw new Error(`het patroon \\p{${soort}} kan niet op de Switch`);
        // binnen [ … ] kaal, erbuiten met eigen haken
        const voor = regel.slice(0, plek).replace(/\\./g, '');
        return voor.lastIndexOf('[') > voor.lastIndexOf(']') ? r : `[${r}]`;
      });
    })
    .join('\n');
}
