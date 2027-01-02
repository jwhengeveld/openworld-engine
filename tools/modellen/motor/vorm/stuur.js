// De voorvork met koplamp, stuur en spiegels, en de helm van de rijder.
import { TorusGeometry } from 'three';
import { motorcycleFit as fit } from './maten.js';
import {
  oval,
  rod,
  box,
  axle,
  tube,
  skin,
  caseBlack,
  ink,
  rubber,
  steel,
  alloy,
  gold,
  paint,
  machined,
  glass,
  enamel,
  disc,
  nut,
} from './basis.js';

const { PI, cos, sin } = Math;
const { radius, front, grip } = fit;

export function steering(add, detail) {
  // Upper and lower yokes carry the inverted forks. Both stanchions have
  // the same rake and offset as the steering pivot used by the rig.
  for (const s of [-1, 1]) {
    const x = s * 0.112;
    const stem = y => [x, y, front - (y - radius) * fit.rake];
    const section = (a, b, r, c, m) => add(rod(r, stem(a), stem(b)), c, m);
    section(0.541, 0.954, 0.03, 0xb88945, machined);
    section(0.535, 0.559, 0.034, caseBlack);
    section(0.534, 0.54, 0.028, ink);
    section(0.561, 0.567, 0.031, gold, machined);
    section(0.663, 0.707, 0.036, caseBlack);
    section(0.908, 0.948, 0.036, caseBlack);
    section(0.947, 0.957, 0.027, alloy, machined);
    if (detail) {
      add(
        nut(0.017, 0.012)
          .rotateX(-0.434)
          .translate(...stem(0.959)),
        gold,
        machined
      );
      section(0.965, 0.969, 0.007, 0x596e7e, machined);
      add(
        tube(
          0.005,
          [s * 0.081, 0.415, 0.6],
          [s * 0.128, 0.478, 0.571],
          [s * 0.151, 0.631, 0.519],
          [s * 0.139, 0.881, 0.379],
          [s * 0.15, 1.016, 0.375]
        ),
        ink
      );
    }
    add(rod(0.014, [x, 0.841, 0.48], [s * 0.18, 0.849, 0.542]), caseBlack);
    add(box(0.073, 0.025, 0.038, 0.012).translate(s * 0.181, 0.849, 0.551), ink);
    add(box(0.064, 0.015, 0.013, 0.006).translate(s * 0.181, 0.849, 0.568), 0xff8b18, enamel);
    {
      add(rod(0.014, [0, 0.997, 0.327], [s * grip[0], grip[1], grip[2]]), ink);
      add(rod(0.009, [s * 0.232, grip[1], 0.266], [s * 0.449, 1.232, 0.368]), caseBlack);
      add(
        box(0.216, 0.11, 0.056, 0.027)
          .rotateY(s * 0.37)
          .translate(s * 0.463, 1.241, 0.362),
        caseBlack
      );
      add(axle(0.021, 0.141).translate(s * grip[0], grip[1], grip[2]), rubber);
    }
  }
  for (const y of [0.687, 0.929]) {
    const z = front - (y - radius) * fit.rake;
    add(
      box(0.232, 0.04, 0.074, 0.018)
        .rotateX(-0.434)
        .translate(0, y, z - 0.015),
      caseBlack
    );
    add(
      box(0.117, 0.044, 0.089, 0.02)
        .rotateX(-0.434)
        .translate(0, y - 0.012, z - 0.052),
      ink
    );
  }
  // Projector bowl with a thin LED ring, a brow and a split optical lens.
  const lamp = (r, z, h, c, m) =>
    add(
      disc(r, h, detail ? 44 : 24)
        .rotateX(PI / 2)
        .translate(0, 0.808, z),
      c,
      m
    );
  add(oval(0.105, 0.103, 0.119).translate(0, 0.808, 0.53), caseBlack);
  lamp(0.112, 0.563, 0.082, ink);
  lamp(0.11, 0.607, 0.012, steel, machined);
  lamp(0.103, 0.613, 0.015, caseBlack);
  lamp(0.094, 0.621, 0.009, 0x243241, glass);
  lamp(0.051, 0.628, 0.006, 0x71899a, glass);
  add(oval(0.041, 0.041, 0.016).translate(0, 0.808, 0.631), 0x445667, glass);
  add(box(0.185, 0.021, 0.039, 0.008).translate(0, 0.808, 0.632), caseBlack);
  add(box(0.177, 0.024, 0.092, 0.012).rotateX(0.19).translate(0, 0.918, 0.555), paint, enamel);
}

export function headlight(add) {
  add(new TorusGeometry(0.088, 0.004, 6, 44).translate(0, 0.808, 0.628), 0xe2edec);
  add(box(0.159, 0.006, 0.004).translate(0, 0.808, 0.652), 0xf3f3df);
}

export function helmet(add) {
  // One continuous shell wraps around the chin. The curved visor tapers
  // towards its two pivots and sits just proud of the eye opening.
  const sections = [
    [-0.049, 0.093, -0.059, 0.175],
    [-0.04, 0.114, -0.091, 0.199],
    [-0.018, 0.126, -0.118, 0.211],
    [0.023, 0.134, -0.135, 0.201],
    [0.052, 0.137, -0.143, 0.19],
    [0.094, 0.139, -0.143, 0.179],
    [0.142, 0.137, -0.136, 0.169],
    [0.183, 0.123, -0.115, 0.15],
    [0.216, 0.094, -0.08, 0.111],
    [0.236, 0.057, -0.047, 0.082],
    [0.245, 0.001, 0.012, 0.014],
  ];
  add(
    skin(
      sections.length,
      40,
      (i, j) => {
        const [y, w, back, nose] = sections[i],
          a = (j * PI) / 20;
        return [
          -w * sin(a),
          y + (i < 4 ? (4 - i) * 0.006 * (1 - cos(a)) : 0),
          (back + nose + (nose - back) * cos(a)) / 2,
        ];
      },
      false,
      true
    ),
    caseBlack,
    enamel
  );
  add(
    skin(6, 29, (i, j) => {
      const a = 1.55 * (j / 14 - 1),
        t = i / 5,
        w = 0.143 + 0.004 * sin(PI * t);
      return [-w * sin(a), 0.045 + 0.103 * t + (0.032 - 0.058 * t) * sin(a) ** 2, 0.021 + (0.186 - 0.024 * t) * cos(a)];
    }),
    0x354854,
    glass
  );
  for (const s of [-1, 1]) {
    add(axle(0.023, 0.011).translate(s * 0.144, 0.099, 0.022), ink);
    add(axle(0.014, 0.014).translate(s * 0.144, 0.099, 0.022), steel, machined);
    add(
      tube(
        0.004,
        [s * 0.041, 0.205, 0.117],
        [s * 0.049, 0.224, 0.059],
        [s * 0.052, 0.232, 0.003],
        [s * 0.055, 0.204, -0.081],
        [s * 0.057, 0.15, -0.12],
        [s * 0.051, 0.084, -0.135]
      ),
      paint,
      enamel
    );
    add(
      box(0.032, 0.014, 0.049, 0.006)
        .rotateX(0.56)
        .translate(s * 0.056, 0.203, 0.091),
      ink
    );
  }
  add(box(0.15, 0.021, 0.047, 0.01).rotateX(-0.37).translate(0, 0.166, -0.109), ink);
  add(box(0.074, 0.033, 0.019, 0.009).rotateX(-0.19).translate(0, 0.007, 0.201), ink);
  for (const y of [0.002, 0.012]) add(box(0.052, 0.003, 0.004).translate(0, y, 0.211), steel);
}
