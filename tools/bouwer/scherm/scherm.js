// Het bouwscherm: keuzes links, controles en voortgang rechts. Alles van buiten komt als tekst op het scherm, nooit als opmaak.
const $ = id => document.getElementById(id);
/** maakt een element met tekst en kinderen */
const el = (soort, eig = {}, ...kind) => {
  const e = Object.assign(document.createElement(soort), eig);
  e.append(...kind);
  return e;
};
const maat = b =>
  b >= 1e9 ? `${(b / 1e9).toFixed(1).replace('.', ',')} GB` : `${Math.max(1, Math.round(b / 1e6))} MB`;

let sleutel = null,
  D = null,
  kiest = { doel: 'web', steden: new Set(), spellen: new Set(), naam: null },
  kan = false,
  bezig = false,
  beurt = 0,
  stapNu = -1;

/** stelt een vraag aan het serverdeel; de sleutel gaat mee in een kop die een andere bladzijde niet kan zetten */
async function vraag(naam, inhoud = {}) {
  const r = await fetch('/api/' + naam, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Sleutel': sleutel || '' },
    body: JSON.stringify(inhoud),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.fout || 'Dat lukte niet.');
  return j;
}
function meld(tekst, gewoon) {
  $('melding').hidden = !tekst;
  $('melding').textContent = tekst || '';
  $('melding').classList.toggle('gewoon', !!gewoon);
}

const doel = () => D.doelen.find(d => d.id === kiest.doel);
const keuze = () => ({
  doel: kiest.doel,
  steden: [...kiest.steden],
  spellen: [...kiest.spellen],
  standaard: $('standaard').value,
  naam: $('naam').value.trim() || undefined,
});

function tekenDoelen() {
  const rij = $('doelen').querySelector('.rij');
  rij.replaceChildren(
    ...D.doelen.map(d => {
      const i = el('input', { type: 'radio', name: 'doel', value: d.id, checked: d.id === kiest.doel });
      i.onchange = () => {
        kiest.doel = d.id;
        uitlegDoel();
        kijk();
      };
      return el('label', { className: 'doel' + (d.kan ? '' : ' kan-niet') }, i, el('span', { textContent: d.naam }));
    })
  );
  uitlegDoel();
}
function uitlegDoel() {
  const d = doel();
  $('doel-uitleg').hidden = d.kan;
  $('doel-uitleg').textContent = d.kan
    ? ''
    : `Kan op deze computer niet: ${d.mis.map(m => m.tekst.replace(/\.$/, '')).join('; ')}.`;
  $('switch-uitleg').hidden = d.id !== 'switch';
}
const vinkje = (aan, uit, wijzig) => {
  const i = el('input', { type: 'checkbox', checked: aan, disabled: uit });
  i.onchange = () => wijzig(i.checked);
  return i;
};
function tekenSteden() {
  $('steden')
    .querySelector('.lijst')
    .replaceChildren(
      ...D.steden.map(s => {
        const rij = el(
          'label',
          { className: 'regel' },
          vinkje(kiest.steden.has(s.id), !!s.fout, aan => {
            kiest.steden[aan ? 'add' : 'delete'](s.id);
            tekenStandaard();
            kijk();
          }),
          el('span', { textContent: s.naam }),
          el('small', { textContent: s.fout || `${s.versie}${s.buiten ? ', van buiten' : ''}` }),
          el('small', { className: 'ver', textContent: maat(s.grootte) })
        );
        if (s.buiten) {
          const weg = el('button', {
            type: 'button',
            className: 'rustig',
            textContent: 'Weghalen',
            ariaLabel: `${s.naam} weghalen`,
          });
          weg.onclick = async e => {
            e.preventDefault();
            await probeer(() => vraag('stad-weg', { id: s.id }));
            await ververs();
          };
          rij.append(weg);
        }
        return rij;
      })
    );
}
function tekenStandaard() {
  const was = $('standaard').value,
    L = D.steden.filter(s => kiest.steden.has(s.id));
  $('standaard').replaceChildren(...L.map(s => el('option', { value: s.id, textContent: s.naam })));
  if (L.some(s => s.id === was)) $('standaard').value = was;
  if (kiest.naam === null) $('naam').value = L.find(s => s.id === $('standaard').value)?.naam || '';
}
function tekenSpellen() {
  $('spellen')
    .querySelector('.lijst')
    .replaceChildren(
      ...D.spellen.map(s =>
        el(
          'label',
          { className: 'regel' },
          vinkje(s.altijd || kiest.spellen.has(s.id), s.altijd || !s.compleet, aan => {
            kiest.spellen[aan ? 'add' : 'delete'](s.id);
            kijk();
          }),
          el('span', { textContent: s.naam }),
          el('small', {
            textContent: s.reden || (s.altijd ? 'altijd' : s.volwassen ? '18+' : s.voorbeeld ? 'voorbeeld' : ''),
          })
        )
      )
    );
}

let wachtT = 0;
/** draait de controles opnieuw, kort na de laatste wijziging */
function kijk() {
  if (bezig) return;
  clearTimeout(wachtT);
  kan = false;
  knoppen();
  wachtT = setTimeout(async () => {
    const nr = ++beurt;
    meld('');
    toonStand('Controles');
    if (!kiest.steden.size) return toonControles([{ naam: 'Steden', stand: 'fout', tekst: 'Kies minstens één stad.' }]);
    try {
      $('controles').classList.add('oud');
      const r = await vraag('controle', keuze());
      if (nr !== beurt || bezig) return;
      kan = r.kan;
      toonControles(r.controles);
    } catch (e) {
      if (nr === beurt)
        toonControles([{ naam: 'Keuze', stand: 'fout', tekst: e.message[0].toUpperCase() + e.message.slice(1) }]);
    }
    knoppen();
  }, 250);
}
function toonStand(t) {
  $('stand').textContent = t;
  $('controles').hidden = t !== 'Controles';
  $('stappen').hidden = $('logvak').hidden = t === 'Controles';
  if (t === 'Controles') $('resultaat').hidden = true;
}
function toonControles(L) {
  const rang = { fout: 0, 'let op': 1, goed: 2 };
  $('controles').replaceChildren(
    ...[...L]
      .sort((a, b) => rang[a.stand] - rang[b.stand])
      .map(c => {
        const uitleg = el('div', { textContent: c.tekst });
        if (c.hulp) uitleg.append(el('small', { textContent: c.hulp }));
        return el(
          'li',
          { className: c.stand.replace(' ', '') },
          el('b', { textContent: { fout: 'Mist', goed: 'Goed', 'let op': 'Let op' }[c.stand] }),
          uitleg
        );
      })
  );
}
function knoppen() {
  $('bouwen').disabled = !kan || bezig;
  $('bouwen').hidden = bezig;
  $('afbreken').hidden = !bezig;
  for (const f of $('keuze').querySelectorAll('fieldset')) f.disabled = bezig;
}
function tekenStappen(eind) {
  $('stappen').replaceChildren(
    ...D.stappen.map((n, i) => {
      const af = i < stapNu || eind === 'klaar',
        nu = i === stapNu && !eind;
      return el(
        'li',
        { className: af ? 'af' : nu ? 'nu' : '' },
        el('span', { textContent: n }),
        el('span', { textContent: af ? 'klaar' : nu ? 'bezig' : i === stapNu ? 'gestopt' : '' })
      );
    })
  );
}
const LOG = [];
function log(t) {
  LOG.push(t);
  if (LOG.length > 3000) LOG.splice(0, 500);
  const p = $('log'),
    onder = p.scrollHeight - p.scrollTop - p.clientHeight < 40;
  p.textContent = LOG.join('\n');
  if (onder) p.scrollTop = p.scrollHeight;
}

/** wat er over de open lijn binnenkomt */
function bericht(m) {
  if (m.soort === 'begin') {
    bezig = true;
    stapNu = -1;
    LOG.length = 0;
    meld('');
    $('log').textContent = '';
    $('resultaat').hidden = true;
    toonStand(`Bezig met ${D.doelen.find(d => d.id === m.doel).naam}`);
    $('logvak').open = true;
    tekenStappen();
    knoppen();
  } else if (m.soort === 'stap') {
    stapNu = m.nr;
    tekenStappen();
    log(`— ${m.naam}`);
  } else if (m.soort === 'regel') log(m.tekst);
  else if (m.soort === 'opdracht') log('> ' + m.tekst);
  else if (m.soort === 'stad') $('stad-bezig').textContent = m.tekst;
  else if (m.soort === 'klaar') {
    bezig = false;
    tekenStappen('klaar');
    toonStand('Klaar');
    const open = el('button', { type: 'button', textContent: 'Map openen' }),
      weer = el('button', { type: 'button', className: 'rustig', textContent: 'Nog een release' });
    open.onclick = () => probeer(() => vraag('map-openen'));
    weer.onclick = kijk;
    $('resultaat').replaceChildren(
      ...m.resultaten.map(r => el('p', {}, el('b', { textContent: r.naam }), ` ${maat(r.grootte)}`)),
      el('p', { textContent: `Staat in ${m.map}` }),
      el('div', { className: 'rij' }, open, weer)
    );
    $('resultaat').hidden = false;
    $('logvak').open = false;
    knoppen();
  } else if (m.soort === 'mislukt') {
    bezig = false;
    tekenStappen('gestopt');
    toonStand(m.afgebroken ? 'Afgebroken' : 'Niet gelukt');
    meld(
      m.afgebroken
        ? 'Het bouwen is afgebroken en de tijdelijke bestanden zijn opgeruimd.'
        : m.tekst[0].toUpperCase() + m.tekst.slice(1),
      m.afgebroken
    );
    knoppen();
  }
}
async function probeer(f) {
  try {
    return await f();
  } catch (e) {
    meld(e.message);
  }
}

function toonStad(r) {
  const s = r.stad,
    af = r.fouten.length > 0,
    deel = [];
  if (af)
    deel.push(
      el('p', { className: 'afgewezen', textContent: 'Deze stad komt er niet in.' }),
      el('ul', {}, ...r.fouten.map(t => el('li', { textContent: t[0].toUpperCase() + t.slice(1) })))
    );
  if (s) {
    const dl = el('dl');
    for (const [n, w] of [
      ['Naam', s.naam ? `${s.naam}${s.regio ? `, ${s.regio}` : ''}` : 'staat er niet bij'],
      ['Maker', s.maker || 'staat er niet bij'],
      ['Versie', s.versie || 'staat er niet bij'],
      ['Licentie', s.licentie || 'staat er niet bij'],
      ['Grootte', `${maat(r.totaal)}, ${r.aantal} bestanden`],
      ['Bron', r.bron],
    ])
      dl.append(el('dt', { textContent: n }), el('dd', { textContent: w }));
    deel.push(dl);
  }
  if (!af && r.let.length) deel.push(el('ul', {}, ...r.let.map(t => el('li', { textContent: t }))));
  const terug = el('button', {
    type: 'button',
    className: 'rustig',
    textContent: af ? 'Andere bron' : 'Niet toevoegen',
  });
  terug.onclick = () => {
    vraag('stad-niet').catch(() => {});
    stadStand('vraag');
  };
  const rij = el('div', { className: 'rij' }, terug);
  if (!af) {
    const ja = el('button', { type: 'button', textContent: 'Toevoegen' });
    ja.onclick = async () => {
      try {
        const { id } = await vraag('stad-toevoegen', { kenmerk: r.kenmerk });
        kiest.steden.add(id);
        $('stad').close();
        await ververs();
      } catch (e) {
        ja.replaceWith(el('p', { className: 'afgewezen', textContent: e.message }));
      }
    };
    rij.prepend(ja);
  }
  $('stad-uitslag').replaceChildren(...deel, rij);
  stadStand('uitslag');
}
function stadStand(n) {
  for (const k of ['vraag', 'bezig', 'uitslag']) $('stad-' + k).hidden = k !== n;
}
async function bekijk(inhoud) {
  $('stad-bezig').textContent = 'De stad wordt opgehaald en nagekeken.';
  stadStand('bezig');
  try {
    const r = await vraag('stad-bekijken', inhoud);
    if (r.geannuleerd) return stadStand('vraag');
    toonStad(r);
  } catch (e) {
    toonStad({ fouten: [e.message], let: [] });
  }
}

async function ververs() {
  D = await vraag('gegevens');
  for (const id of [...kiest.steden]) if (!D.steden.some(s => s.id === id)) kiest.steden.delete(id);
  tekenSteden();
  tekenStandaard();
  kijk();
}

/** de open lijn: valt die weg, dan is het bouwprogramma gestopt */
async function luister() {
  try {
    const r = await fetch('/api/stroom', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Sleutel': sleutel },
      body: '{}',
    });
    if (!r.ok) throw new Error();
    const lees = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let rest = '';
    for (;;) {
      const { value, done } = await lees.read();
      if (done) break;
      const L = (rest + value).split('\n');
      rest = L.pop();
      for (const t of L) if (t) bericht(JSON.parse(t));
    }
  } catch {}
  document.body.replaceChildren(
    el('header', {}, el('h1', { textContent: 'Het bouwprogramma is gestopt' })),
    el('form', {}, el('p', { textContent: 'Start het opnieuw met: node tools/bouwer/start.mjs' }))
  );
}

async function begin() {
  const geheim = location.hash.slice(1);
  history.replaceState(null, '', '/');
  sleutel = sessionStorage.getItem('sleutel');
  if (geheim) {
    sleutel = (await vraag('openen', { geheim })).sleutel;
    sessionStorage.setItem('sleutel', sleutel);
  }
  D = await vraag('gegevens');
  luister();
  $('engine').textContent = `Engine ${D.engine}`;
  kiest.steden = new Set([D.steden.find(s => !s.proef)?.id].filter(Boolean));
  kiest.spellen = new Set(D.spellen.filter(s => s.compleet && !s.voorbeeld).map(s => s.id));
  if (!doel().kan) kiest.doel = D.doelen.find(d => d.kan).id;
  tekenDoelen();
  tekenSteden();
  tekenStandaard();
  tekenSpellen();
  $('alle').onclick = $('geen').onclick = e => {
    kiest.spellen = new Set(e.target.id === 'alle' ? D.spellen.filter(s => s.compleet).map(s => s.id) : []);
    tekenSpellen();
    kijk();
  };
  $('naam').oninput = () => {
    kiest.naam = $('naam').value.trim() || null;
    kijk();
  };
  $('standaard').onchange = () => {
    tekenStandaard();
    kijk();
  };
  $('keuze').onsubmit = e => e.preventDefault();
  $('bouwen').onclick = () => probeer(() => vraag('bouw', keuze()));
  $('afbreken').onclick = () => probeer(() => vraag('afbreken'));
  $('stoppen').onclick = () => probeer(() => vraag('stoppen'));
  $('erbij').onclick = () => {
    stadStand('vraag');
    $('stad').showModal();
  };
  $('bekijk').onclick = () => bekijk({ bron: $('bron').value });
  $('bron').onkeydown = e => e.key === 'Enter' && $('bekijk').click();
  $('map').onclick = () => bekijk({ map: true });
  $('stad').querySelector('.dicht').onclick = () => $('stad').close();
  $('stad').onclose = () => {
    if (!$('stad-bezig').hidden) vraag('afbreken').catch(() => {});
    else vraag('stad-niet').catch(() => {});
  };
  if (D.bezig === 'bouw') {
    bezig = true;
    toonStand('Bezig');
    knoppen();
  } else kijk();
}
begin().catch(e => {
  meld(e.message);
  $('keuze').hidden = true;
  $('controles').hidden = true;
});
