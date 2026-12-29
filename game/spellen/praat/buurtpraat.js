// Wat de acht nieuwe figuren zeggen; wie ze zijn staat in buurt.js. Zelfde vorm als de gesprekken in gesprekken.js.
// De zinnen staan in taal/ onder gesprek.<id>. {hint} wordt daarin een aanwijzing voor een geheim dat de speler nog niet vond. m.betaal(euro) geeft false als er te weinig geld is.
export const BUURTPRAAT = {
  verdwaald: [
    {
      id: 'vd1',
      k: {
        a: [['b'], ['c']],
        b: [['d']],
        c: [['d']],
        d: [[null, m => m.zet('zoekt', 1)]],
      },
    },
    {
      id: 'vd2',
      als: m => m.weet('zoekt'),
      k: {
        a: [['b'], ['c']],
        b: [['d']],
        c: [['b']],
        d: [[null, m => (m.zet('thuis', 1), m.geef(4))]],
      },
    },
    {
      id: 'vd3',
      als: m => m.weet('thuis'),
      k: {
        a: [['b']],
        b: [[null], [null]],
      },
    },
    {
      id: 'vd4',
      k: {
        a: [['b']],
        b: [[null]],
      },
    },
  ],
  limonade: [
    {
      id: 'li1',
      k: {
        a: [['b', m => m.zet('glas', m.betaal(1) ? 1 : 0)], ['c']],
        b: [[null, m => m.weet('glas') && m.extra('vaart')]],
        c: [[null]],
      },
    },
    {
      id: 'li2',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'li3',
      als: m => m.keer >= 2,
      k: {
        a: [['b']],
        b: [[null, m => (m.zet('kaart', 1), m.extra('vaart'))]],
      },
    },
    {
      id: 'li4',
      als: m => m.weet('kaart'),
      k: {
        a: [['b']],
        b: [[null], [null]],
      },
    },
  ],
  teller: [
    {
      id: 'te1',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'te2',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'te3',
      als: m => m.keer >= 2,
      k: {
        a: [['b']],
        b: [[null, m => m.geef(1)]],
      },
    },
    {
      id: 'te4',
      als: m => m.keer >= 3,
      k: {
        a: [['b']],
        b: [[null]],
      },
    },
  ],
  uitvinder: [
    {
      id: 'ui1',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'ui2',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'ui3',
      als: m => m.keer >= 2,
      k: {
        a: [['b'], ['c']],
        b: [[null, m => m.extra('vaart')]],
        c: [[null]],
      },
    },
    {
      id: 'ui4',
      als: m => m.keer >= 3,
      k: {
        a: [['b']],
        b: [['c']],
        c: [[null, m => m.geef(1)]],
      },
    },
  ],
  keurmeester: [
    {
      id: 'kk1',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'kk2',
      k: {
        a: [['b']],
        b: [['c']],
        c: [[null]],
      },
    },
    {
      id: 'kk3',
      als: m => m.keer >= 2,
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'kk4',
      als: m => m.keer >= 3,
      k: {
        a: [['b']],
        b: [[null, m => m.geef(3)]],
      },
    },
  ],
  plekhouder: [
    {
      id: 'ph1',
      k: {
        a: [['b'], ['c']],
        b: [['d']],
        c: [['e']],
        d: [[null]],
        e: [[null]],
      },
    },
    {
      id: 'ph2',
      k: {
        a: [['b'], ['b']],
        b: [[null, m => m.zet('zwager', 1)]],
      },
    },
    {
      id: 'ph3',
      als: m => m.weet('zwager'),
      k: {
        a: [['b']],
        b: [[null, m => m.geef(2)]],
      },
    },
    {
      id: 'ph4',
      k: {
        a: [['b']],
        b: [[null], [null]],
      },
    },
  ],
  dichter: [
    {
      id: 'di1',
      k: {
        a: [['b'], ['c']],
        b: [[null, m => (m.zet('rijm', 1), m.geef(2))]],
        c: [[null]],
      },
    },
    {
      id: 'di2',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'di3',
      als: m => m.weet('rijm'),
      k: {
        a: [['b']],
        b: [[null]],
      },
    },
    {
      id: 'di4',
      als: m => m.keer >= 2,
      k: {
        a: [[null], ['b']],
        b: [[null], [null]],
      },
    },
  ],
  gids: [
    {
      id: 'gi1',
      k: {
        a: [['b'], ['c']],
        b: [[null, m => m.zet('groep', 1)]],
        c: [['d']],
        d: [[null, m => m.zet('groep', 1)]],
      },
    },
    {
      id: 'gi2',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'gi3',
      als: m => m.weet('groep'),
      k: {
        a: [['b']],
        b: [[null, m => m.geef(3)]],
      },
    },
    {
      id: 'gi4',
      als: m => m.keer >= 2,
      k: {
        a: [['b']],
        b: [[null]],
      },
    },
  ],
};
