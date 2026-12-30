// De rest van de plaats maken terwijl er al gespeeld wordt: vak voor vak, wat dicht bij de speler ligt eerst. Draait in de hulpdraad (werker.js).
// Van elk vak staat de opdracht klaar in de opslag (bouw/a_b.bin, geschreven door bouw.js). Zo gaat het bouwen na opnieuw laden gewoon verder, zonder de kaart nog eens op te halen.
import { osmVlakken } from './bronnen.js';
const wacht = ms => new Promise(r => setTimeout(r, ms));
/** twee stukken kaart samen, elk ding één keer; wat het uitgebreide antwoord geeft gaat voor */
export function samen(O, D) {
  if (!D) return O;
  const er = new Set(D.filter(e => e.id).map(e => e.type + e.id));
  return [...O.filter(e => !er.has(e.type + e.id)), ...D];
}
/** Gebouwen en grond buiten Nederland per groep vakken: één vraag tegelijk aan OpenStreetMap, met een pauze ertussen; de laatste vier antwoorden blijven bij de hand */
export function details(P, voet = false) {
  const M = new Map();
  let rij = Promise.resolve();
  return ({ k, V }) => {
    let q = M.get(k);
    if (!q) {
      q = rij.then(() => osmVlakken(P, V, 60, voet)).catch(e => (M.delete(k), Promise.reject(e)));
      rij = q.then(
        () => wacht(1000),
        () => wacht(4000)
      );
      M.set(k, q);
      if (M.size > 4) M.delete(M.keys().next().value);
    }
    return q;
  };
}
/** zo lang mag een hele plaats duren, in seconden vanaf de start. Tot dan werkt de bouwer met meer hulpdraden; wat dan nog niet af is gaat rustiger door op de achtergrond */
export const BUDGET = 150;
/** Bouwt de vakken uit `moet` ([[a, b]]), `tegelijk` naast elkaar. maak(opdracht, osm) -> belofte met de uitkomst (vakken.js of vak.js); lees(pad) -> bytes; meer: details() voor buiten Nederland;
 *  af(a, b, uitkomst): bewaard en klaar; vol(): is de opslag vol? Dan alleen nog wat de speler nu nodig heeft.
 *  druk(): hoeveel er nu naast elkaar mogen, dat kan onderweg minder worden.
 *  Geeft { wil(lijst, dichtbij): nieuwe volgorde en hoeveel daarvan vlakbij liggen, terug(a, b): dit vak is weggegooid en moet later opnieuw, klaar: belofte } */
export function doorbouwen({
  moet,
  tegelijk,
  druk = () => tegelijk,
  maak,
  lees,
  meer,
  hier,
  af,
  vol = () => false,
  meld,
}) {
  const L = new Map(moet.map(([a, b], i) => [a + '_' + b, { a, b, i, fout: 0, straks: 0, bezig: false }]));
  let volg = [],
    dichtbij = 0,
    wek = null,
    stil = false;
  const neem = () => {
      const nu = Date.now(),
        kan = q => q && !q.bezig && q.straks < nu;
      for (const [i, [a, b]] of volg.entries()) {
        const q = L.get(a + '_' + b);
        if (kan(q) && (!vol() || i < dichtbij)) return q;
      }
      if (vol()) return null;
      return [...L.values()].filter(kan).sort((a, b) => a.i - b.i)[0];
    },
    een = async q => {
      const b = await lees(`bouw/${q.a}_${q.b}.bin`);
      if (!b) throw Object.assign(Error('geen opdracht'), { nooit: true });
      const { o, osm } = JSON.parse(new TextDecoder().decode(b));
      o.laatste = q.fout > 1; // na drie keer zonder antwoord liever een vak met gaten dan geen vak
      const D = o.groep && meer ? await meer(o.groep) : null;
      const uit = await maak(o, samen(osm, D && hier(D, o.V)));
      await af(q.a, q.b, uit);
    },
    loop = async (_, n) => {
      while (!stil) {
        if (n && n >= druk()) return;
        const q = neem();
        if (!q) {
          if (!L.size) return;
          await Promise.race([wacht(1500), new Promise(r => (wek = r))]);
          continue;
        }
        q.bezig = true;
        try {
          await een(q);
          L.delete(q.a + '_' + q.b);
        } catch (e) {
          meld?.(`vak ${q.a} ${q.b}: ${e?.message || e}`);
          if (e?.nooit || ++q.fout > 6) L.delete(q.a + '_' + q.b);
          else q.straks = Date.now() + 6000 * 2 ** q.fout; // de kaart even met rust laten
        }
        q.bezig = false;
      }
    };
  return {
    wil(l, n = 4) {
      volg = l;
      dichtbij = n;
      wek?.();
    },
    terug(a, b) {
      L.set(a + '_' + b, { a, b, i: 1e6, fout: 0, straks: 0, bezig: false });
    },
    stop() {
      stil = true;
      wek?.();
    },
    klaar: Promise.all(Array.from({ length: tegelijk }, loop)),
  };
}
