// Een uitbreiding verandert iets in elk spel en elke stad. Dit begin zet iedereen een feestmutsje op; pas het aan of haal het weg.
// Alles wat kan staat in docs/UITBREIDINGEN.md van de engine.
import * as T from 'three';
import { GB, mensen } from 'openworld';

// een vorm maak je één keer, niet per mens of per beeld
const muts = new GB()
  .mat(0.7)
  .col([0.05, 0.2, 0.7])
  .at(0, 0.11, 0)
  .add(new T.ConeGeometry(0.11, 0.24, 12))
  .build();

mensen(uiterlijk => {
  uiterlijk.op.push({ geo: muts, bot: 'hoofd', plek: [0, 0.13, 0] });
});
