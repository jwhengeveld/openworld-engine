// De gesprekken van wie buiten rondhangt: Noor, de wachter, mevrouw Bakema, de muzikant, Sjaak, de toerist en de nachtbraker. Vorm: zie gesprekken.js.
export const BUITEN = {
  kind: [
    {
      id: 'n1',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'n2',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'n3',
      k: {
        a: [['b'], ['b'], ['c']],
        b: [[null]],
        c: [
          [
            null,
            m => {
              m.zet('slim', 1);
              m.geef(3);
            },
          ],
        ],
      },
    },
    {
      id: 'n4',
      als: m => m.weet('slim'),
      k: {
        a: [['b']],
        b: [[null]],
      },
    },
  ],
  wachter: [
    {
      id: 'w1',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'w2',
      als: m => m.weet('ov'),
      k: {
        a: [['b']],
        b: [[null], ['c']],
        c: [[null]],
      },
    },
    {
      id: 'w3',
      k: {
        a: [['b'], [null]],
        b: [[null]],
      },
    },
    {
      id: 'w4',
      als: m => m.keer >= 3,
      k: {
        a: [['b']],
        b: [[null, m => m.geef(1)]],
      },
    },
  ],
  oma: [
    {
      id: 'o1',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'o2',
      k: {
        a: [['b']],
        b: [[null]],
      },
    },
    {
      id: 'o3',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'o4',
      als: m => m.keer >= 2,
      k: {
        a: [['b'], [null]],
        b: [[null, m => m.verzoek('duif')], [null]],
      },
    },
  ],
  muzikant: [
    {
      id: 'mu1',
      k: {
        a: [['b'], [null]],
        b: [[null, m => m.zet('liedje', 1)], ['c']],
        c: [[null]],
      },
    },
    {
      id: 'mu2',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'mu3',
      als: m => m.weet('liedje'),
      k: {
        a: [['b']],
        b: [[null, m => m.geef(2)]],
      },
    },
  ],
  hondenbaas: [
    {
      id: 'h1',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'h2',
      k: {
        a: [['b']],
        b: [[null]],
      },
    },
    {
      id: 'h3',
      als: m => m.keer >= 2,
      k: {
        a: [['b']],
        b: [
          [
            null,
            m => {
              m.zet('stok', 1);
              m.geef(1);
            },
          ],
        ],
      },
    },
  ],
  toerist: [
    {
      id: 't1',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 't2',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 't3',
      k: {
        a: [['b'], ['c']],
        b: [[null, m => m.geef(2)]],
        c: [[null]],
      },
    },
  ],
  nachtbraker: [
    {
      id: 'na1',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'na2',
      k: {
        a: [['b']],
        b: [[null]],
      },
    },
    {
      id: 'na3',
      als: m => m.keer >= 2,
      k: {
        a: [['b']],
        b: [[null, m => m.geef(3)]],
      },
    },
  ],
};
