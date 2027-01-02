// node desktop/zelfde.mjs <map> <kopie>: staat elk bestand van de map precies zo in de kopie? Zo niet, dan eindigt het met 1.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const [, , bron, kopie] = process.argv,
  fout = [];
let aantal = 0;
function kijk(pad) {
  for (const d of readdirSync(join(bron, pad), { withFileTypes: true })) {
    const p = join(pad, d.name);
    if (d.isDirectory()) kijk(p);
    else if (d.isFile()) {
      aantal++;
      let goed = false;
      try {
        goed = readFileSync(join(bron, p)).equals(readFileSync(join(kopie, p)));
      } catch {}
      if (!goed) fout.push(p);
    }
  }
}
kijk('');
console.log(`${aantal} bestanden vergeleken, ${fout.length} anders`);
for (const p of fout.slice(0, 5)) console.log('  ' + p);
process.exit(fout.length || !aantal ? 1 : 0);
