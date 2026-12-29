// De gesprekken van wie aan het werk is: de koopman, de bakker, de visser, de meeuw en de postbode. Vorm: zie gesprekken.js.
export const WERK = {
  koopman: [
    {
      id: 'k1',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'k2',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'k3',
      k: {
        a: [['b'], [null]],
        b: [[null]],
      },
    },
    {
      id: 'k4',
      als: m => m.keer >= 3,
      k: {
        a: [['b']],
        b: [[null, m => m.geef(2)]],
      },
    },
  ],
  bakker: [
    {
      id: 'b1',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'b2',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'b3',
      als: m => m.keer >= 2,
      k: {
        a: [
          [
            null,
            m => {
              m.zet('krentenbol', 1);
              m.geef(1);
            },
          ],
          ['b'],
        ],
        b: [[null]],
      },
    },
  ],
  visser: [
    {
      id: 'v1',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null, m => m.zet('aas', 1)]],
      },
    },
    {
      id: 'v2',
      k: {
        a: [['b']],
        b: [['c']],
        c: [[null, m => m.zet('laars', 1)]],
      },
    },
    {
      id: 'v3',
      als: m => m.weet('laars') && m.keer >= 2,
      k: {
        a: [['b'], ['c']],
        b: [
          [
            null,
            m => {
              m.zet('paar', 1);
              m.geef(5);
            },
          ],
        ],
        c: [
          [
            null,
            m => {
              m.zet('paar', 1);
              m.geef(5);
            },
          ],
        ],
      },
    },
    {
      id: 'v4',
      als: m => m.weet('paar'),
      k: {
        a: [['b']],
        b: [[null]],
      },
    },
  ],
  meeuw: [
    {
      id: 'm1',
      k: {
        a: [['b'], ['c']],
        b: [['d']],
        c: [[null]],
        d: [[null]],
      },
    },
    {
      id: 'm2',
      k: {
        a: [['b']],
        b: [[null, m => m.zet('dak', 1)]],
      },
    },
    {
      id: 'm3',
      als: m => m.keer >= 2,
      k: {
        a: [['b']],
        b: [[null, m => m.geef(1)], ['c']],
        c: [[null]],
      },
    },
    {
      id: 'm4',
      als: m => m.weet('dak'),
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
  ],
  postbode: [
    {
      id: 'p1',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'p2',
      k: {
        a: [['b'], ['c']],
        b: [[null]],
        c: [[null]],
      },
    },
    {
      id: 'p3',
      als: m => m.keer >= 2,
      k: {
        a: [['b']],
        b: [
          [
            null,
            m => {
              m.zet('brief', 1);
              m.geef(5);
            },
          ],
        ],
      },
    },
    {
      id: 'p4',
      als: m => m.weet('brief'),
      k: {
        a: [['b']],
        b: [[null]],
      },
    },
  ],
};
