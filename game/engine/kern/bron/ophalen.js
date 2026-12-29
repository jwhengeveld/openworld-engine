// Bestanden van een vreemde bron halen: zonder gegevens van de speler, met een grens aan de grootte en nagekeken voordat ze iets worden.
import { haalNet } from '../cache.js';
import { GRENZEN } from './nakijken.js';

/** naar een vreemde bron gaat niets mee behalve de vraag om het bestand; en niet uit de tussenopslag van de browser, daar kan nog tien minuten het bestand van de vorige versie in staan */
const BUITEN = { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' };
/** telt mee tijdens het ophalen en breekt af zodra er meer binnenkomt dan mag */
const grens = max => {
  let n = 0;
  return k => {
    if ((n += k) > max) throw new Error('groter dan de lijst zegt');
  };
};

/** haalt pack.json op bij de eerste plek die hem heeft; geeft { lijst, bases } met die plek voorop */
export async function haalLijst(bases) {
  let fout, tekst;
  for (const [i, basis] of bases.entries())
    try {
      tekst = new TextDecoder().decode(await haalNet(basis + 'pack.json', BUITEN, grens(GRENZEN.lijst), 20000));
      return { lijst: JSON.parse(tekst), bases: [basis, ...bases.filter((_, k) => k !== i)] };
    } catch (e) {
      fout ||= e;
    }
  throw new Error(
    globalThis.navigator?.onLine === false
      ? 'er is geen internetverbinding'
      : fout instanceof SyntaxError
        ? 'pack.json is daar wel, maar niet te lezen'
        : `daar staat geen pakket. Klopt het adres, is de repository openbaar en staat pack.json in de hoofdmap? (${fout?.message || 'geen pack.json'})`
  );
}

/** haalt één bestand uit de lijst bij de eerste bron waar het klopt; `keur(regel, bytes)` geeft de reden als het niet deugt */
export async function haalBestand(bases, regel, keur) {
  let fout;
  for (const basis of bases)
    try {
      const b = await haalNet(basis + regel.pad, BUITEN, grens(regel.grootte), 30000),
        f = await keur(regel, b);
      if (f) throw new Error(f);
      return b;
    } catch (e) {
      fout = e;
    }
  throw fout;
}
