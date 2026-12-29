// Maakt code kleiner voor de lichte starter: commentaar en inspringen eraf, verder blijft elke letter staan. Regels blijven regels, licenties blijven staan.
import { stripTypeScriptTypes } from 'node:module';

const WOORD = /[\w$]/,
  // na deze woorden begint met / een zoekpatroon, na elk ander woord een deling
  VOOR_PATROON = new Set(
    'return typeof case in of delete void throw new else do instanceof await yield default extends'.split(' ')
  );

/** wie iets gemaakt heeft en onder welke licentie blijft erbij staan */
const BLIJFT = /^\/\*!|@license|@preserve|©|\(c\) ?\d|copyright|\bMIT\b|\bCC[ -]?(BY|0)|licen[sct]/i;

/** geeft de code zonder commentaar en inspringen */
export function zonderCommentaar(t) {
  const diep = []; // open accolades van ${...}: hoeveel gewone accolades er daarbinnen open staan
  const klaar = []; // regels die af zijn
  let uit = '', // de regel waar we nu in zitten
    i = 0,
    vorig = '', // het laatste teken dat meetelt
    woord = '';
  const neem = n => {
    uit += t.slice(i, n);
    i = n;
  };
  const letterlijk = () => {
    // vanaf ` of } tot het eind van dit stuk van de sjabloontekst
    let k = i + 1;
    for (; k < t.length; k++) {
      if (t[k] === '\\') k++;
      else if (t[k] === '`') break;
      else if (t[k] === '$' && t[k + 1] === '{') {
        diep.push(0);
        neem(k + 2);
        vorig = '{';
        return;
      }
    }
    neem(k + 1);
    vorig = '`';
  };
  while (i < t.length) {
    const c = t[i],
      d = t[i + 1];
    if (c === '/' && d === '/') {
      const e = t.indexOf('\n', i),
        n = e < 0 ? t.length : e;
      if (BLIJFT.test(t.slice(i, n))) uit += t.slice(i, n);
      i = n;
    } else if (c === '/' && d === '*') {
      const e = t.indexOf('*/', i + 2) + 2,
        stuk = t.slice(i, e);
      if (BLIJFT.test(stuk)) uit += stuk;
      else if (stuk.includes('\n')) {
        klaar.push(uit); // telt voor de taal als een nieuwe regel
        uit = '';
      } else uit += ' ';
      i = e;
    } else if (c === '"' || c === "'") {
      let k = i + 1;
      while (t[k] !== c) k += t[k] === '\\' ? 2 : 1;
      neem(k + 1);
      vorig = c;
    } else if (c === '`') letterlijk();
    else if (c === '}' && diep.at(-1) === 0) {
      diep.pop();
      letterlijk();
    } else if (
      c === '/' &&
      (/[(,=:[!&|?{;+\-*%~^<>]/.test(vorig) || !vorig || (WOORD.test(vorig) && VOOR_PATROON.has(woord)))
    ) {
      let k = i + 1,
        vak = false;
      for (; t[k] !== '/' || vak; k++) {
        if (t[k] === '\\') k++;
        else if (t[k] === '[') vak = true;
        else if (t[k] === ']') vak = false;
      }
      neem(k + 1);
      vorig = ')';
    } else if (WOORD.test(c)) {
      let k = i + 1;
      while (k < t.length && WOORD.test(t[k])) k++;
      woord = vorig === '.' ? '' : t.slice(i, k);
      neem(k);
      vorig = 'a';
    } else {
      if (c === '\n') {
        // lege regels en inspringen weg
        uit = uit.trimEnd();
        if (uit) klaar.push(uit);
        uit = '';
        i++;
        while (t[i] === ' ' || t[i] === '\t') i++;
        continue;
      }
      if (diep.length) {
        if (c === '{') diep[diep.length - 1]++;
        else if (c === '}') diep[diep.length - 1]--;
      }
      if (!/\s/.test(c)) vorig = c;
      uit += c;
      i++;
    }
  }
  klaar.push(uit);
  return klaar.join('\n');
}

/** de kleinere code, of het origineel als de uitkomst geen geldige code meer is */
export function klein(tekst, naam = '') {
  try {
    const uit = zonderCommentaar(tekst);
    stripTypeScriptTypes?.(uit); // leest de code in en geeft een fout als er iets niet klopt
    return uit;
  } catch (e) {
    console.warn(`let op: ${naam} blijft zoals het is (${String(e.message).split('\n')[0]})`);
    return tekst;
  }
}
