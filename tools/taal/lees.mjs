// Leest alle vaste teksten uit een js-bestand, zonder afhankelijkheden: [{ regel, van, tot, soort, tekst, delen, voor, na }].
// `soort` is 'vast' ('…' of "…") of 'sjabloon' (`…`); in `tekst` staat een ingevuld stuk van een sjabloon als {…}, in `delen` de code ervan.
const WOORD = /[\w$]/,
  VOOR_REGEX =
    /(?:^|[=(,;:!&|?{}[\]+\-*%~^<>]|\b(?:return|typeof|case|in|of|delete|void|throw|new|else|do|yield|await))$/;

const TEKENS = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' };
/** de tekst zoals hij in beeld komt: ontsnapte tekens omgezet */
const ontsnapt = s =>
  s.replace(/\\(?:u\{([0-9a-f]+)\}|u([0-9a-f]{4})|x([0-9a-f]{2})|(\r?\n)|(.))/gi, (_, a, b, c, nl, t) =>
    a || b || c ? String.fromCodePoint(parseInt(a || b || c, 16)) : nl ? '' : (TEKENS[t] ?? t)
  );

export function leesTeksten(bron) {
  const uit = [];
  let i = 0,
    regel = 1,
    code = ''; // de code tot hier zonder commentaar, alleen het laatste stuk

  const schuif = n => {
    for (; n > 0; n--) if (bron[i++] === '\n') regel++;
  };
  const erbij = s => (code = (code + s).slice(-160));

  /** leest code tot het einde, of tot de sluithaak van een ${…} */
  function loop(inSjabloon) {
    let diep = 0;
    while (i < bron.length) {
      const c = bron[i],
        d = bron[i + 1];
      if (c === '/' && d === '/') {
        while (i < bron.length && bron[i] !== '\n') i++;
      } else if (c === '/' && d === '*') {
        const e = bron.indexOf('*/', i + 2);
        schuif((e < 0 ? bron.length : e + 2) - i);
      } else if (c === "'" || c === '"') vast(c);
      else if (c === '`') sjabloon();
      else if (c === '/' && VOOR_REGEX.test(code.trimEnd())) {
        let vak = false;
        i++;
        while (i < bron.length && (bron[i] !== '/' || vak) && bron[i] !== '\n') {
          if (bron[i] === '\\') i++;
          else if (bron[i] === '[') vak = true;
          else if (bron[i] === ']') vak = false;
          i++;
        }
        i++;
        while (WOORD.test(bron[i] || '')) i++;
        erbij('/r/');
      } else {
        if (inSjabloon && c === '}' && !diep) return;
        if (c === '{') diep++;
        if (c === '}') diep--;
        erbij(c);
        schuif(1);
      }
    }
  }
  function vast(q) {
    const van = i,
      r = regel,
      voor = code;
    i++;
    const b = i;
    while (i < bron.length && bron[i] !== q && bron[i] !== '\n') i += bron[i] === '\\' ? 2 : 1;
    const ruw = bron.slice(b, i);
    i++;
    uit.push({
      regel: r,
      van,
      tot: i,
      soort: 'vast',
      tekst: ontsnapt(ruw),
      delen: [],
      voor,
      na: bron.slice(i, i + 40),
    });
    erbij("''");
  }
  function sjabloon() {
    const van = i,
      r = regel,
      voor = code,
      plek = uit.length;
    let tekst = '',
      stuk = ++i;
    const delen = [];
    while (i < bron.length && bron[i] !== '`') {
      if (bron[i] === '\\') schuif(2);
      else if (bron[i] === '$' && bron[i + 1] === '{') {
        tekst += ontsnapt(bron.slice(stuk, i)) + '{…}';
        i += 2;
        const b = i;
        code = '{';
        loop(true);
        delen.push(bron.slice(b, i));
        stuk = ++i;
      } else schuif(1);
    }
    tekst += ontsnapt(bron.slice(stuk, i));
    i++;
    uit.splice(plek, 0, { regel: r, van, tot: i, soort: 'sjabloon', tekst, delen, voor, na: bron.slice(i, i + 40) });
    code = voor;
    erbij("''");
  }
  loop(false);
  return uit;
}
