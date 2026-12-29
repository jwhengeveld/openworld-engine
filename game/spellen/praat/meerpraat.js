// Nog twee of drie gesprekken voor elke vaste figuur uit gesprekken.js. Zelfde opzet; ze komen achter de lijst van die figuur.
// De zinnen staan in taal/ onder gesprek.<id>.
export const MEER = {
  koopman: [
    {
      id: 'k5',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'k6',
      als: m => m.keer >= 2,
      k: {
        a: [['b'], ['b']],
        b: [['c']],
        c: [[null, m => m.geef(1)]],
      },
    },
  ],
  bakker: [
    {
      id: 'b4',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'b5',
      als: m => m.keer >= 2,
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
  ],
  visser: [
    {
      id: 'v5',
      k: {
        a: [['b'], ['c']],
        b: [['c']],
        c: [[null]],
      },
    },
    {
      id: 'v6',
      als: m => m.keer >= 3,
      k: {
        a: [['b']],
        b: [[null]],
      },
    },
  ],
  meeuw: [
    {
      id: 'm5',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'm6',
      als: m => m.keer >= 3,
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [['b']],
      },
    },
  ],
  postbode: [
    {
      id: 'p5',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'p6',
      als: m => m.keer >= 3,
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
  ],
  kind: [
    {
      id: 'n5',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null, m => m.geef(1)]],
      },
    },
    {
      id: 'n6',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [['d']],
        d: [[null]],
      },
    },
  ],
  wachter: [
    {
      id: 'w5',
      k: {
        a: [['b']],
        b: [[null]],
      },
    },
    {
      id: 'w6',
      als: m => m.keer >= 2,
      k: {
        a: [['b']],
        b: [[null]],
      },
    },
  ],
  oma: [
    {
      id: 'o5',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null, m => m.geef(1)]],
      },
    },
    {
      id: 'o6',
      als: m => m.keer >= 3,
      k: {
        a: [['b']],
        b: [[null]],
      },
    },
  ],
  muzikant: [
    {
      id: 'mu5',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null, m => m.geef(1)]],
      },
    },
    {
      id: 'mu6',
      als: m => m.keer >= 2,
      k: {
        a: [['b']],
        b: [[null]],
      },
    },
  ],
  hondenbaas: [
    {
      id: 'h5',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'h6',
      als: m => m.keer >= 2,
      k: {
        a: [['b']],
        b: [[null]],
      },
    },
  ],
  toerist: [
    {
      id: 't4',
      k: {
        a: [['b'], ['b']],
        b: [[null]],
      },
    },
    {
      id: 't5',
      als: m => m.keer >= 2,
      k: {
        a: [['b']],
        b: [[null, m => m.geef(2)]],
      },
    },
  ],
  nachtbraker: [
    {
      id: 'na4',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'na5',
      als: m => m.keer >= 2,
      k: {
        a: [['b'], [null]],
        b: [[null]],
      },
    },
  ],
};
