// Haalt een stad uit een andere repository, van een adres of uit een map op schijf, en bewaart haar pas als ze is nagekeken en goedgekeurd.
import { randomUUID } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import { mkdir, open, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join } from 'node:path';
import { samen } from './kopie.mjs';
import { geldigId, GRENZEN, inhoudFout, kijkLijst, leesAdres, padFout, schoneStad } from './nakijker.mjs';
import { stadUit, steden, WORTEL } from './kiezen.mjs';

const VAN_HIER = /^(127\.0\.0\.1|localhost|\[::1\])$/;

/**
 * Maakt van wat iemand opgeeft een bron: { soort, tekst, adressen } of { fout }. `adressen` zijn de plekken waar pack.json kan staan, op volgorde.
 * Naast wat het spel zelf kent (een adres of eigenaar/naam@label) mag er een map binnen de repository achter: eigenaar/naam@label:map.
 * Een map op schijf mag alleen als `map` aan staat: die mogelijkheid krijgt de bladzijde nooit.
 */
export function leesBron(invoer, { map = false } = {}) {
  const t = String(invoer || '').trim();
  if (map && isAbsolute(t)) return { soort: 'map', tekst: t, adressen: [t] };
  const m = !/^https?:/i.test(t) && /^([^:]+\/[^:]+):([^:]+)$/.exec(t),
    plek = m ? m[2].replace(/^\/|\/$/g, '') : '';
  if (plek && padFout(plek)) return { fout: `Dat is ${padFout(plek)}.` };
  try {
    const repo = !/^https?:/i.test(t),
      adressen = leesAdres(m ? m[1] : t).map(b => b + (plek ? plek + '/' : '') + 'pack.json');
    return { soort: repo ? 'github' : 'adres', tekst: t, adressen, zonderLabel: repo && !t.includes('@') };
  } catch (e) {
    return { fout: e.message.startsWith('Geef') ? `${e.message}.` : 'Dat adres klopt niet.' };
  }
}

/** haalt één bestand op met een grens aan de grootte; volgt alleen door voor de eerste lijst, en dan nooit van buiten naar deze computer */
async function haal(adres, grens, { volg = false, signaal } = {}) {
  const r = await fetch(adres, {
    redirect: volg ? 'follow' : 'error',
    cache: 'no-store',
    credentials: 'omit',
    signal: AbortSignal.any([AbortSignal.timeout(120e3), ...(signaal ? [signaal] : [])]),
  });
  if (!r.ok)
    throw new Error(r.status === 404 ? `niet gevonden: ${adres}` : `de bron gaf een fout (${r.status}) bij ${adres}`);
  const eind = new URL(r.url || adres),
    begin = new URL(adres);
  if (
    VAN_HIER.test(eind.hostname) !== VAN_HIER.test(begin.hostname) ||
    (eind.protocol !== 'https:' && !VAN_HIER.test(eind.hostname))
  )
    throw new Error('de bron stuurt door naar een adres dat niet mag');
  const delen = [];
  let n = 0;
  for await (const d of r.body) {
    n += d.length;
    if (n > grens) throw new Error(`${adres.split('/').pop()} is groter dan de bron zegt`);
    delen.push(d);
  }
  return { data: Buffer.concat(delen), adres: eind.href };
}

/** leest een bestand onder een map op schijf, zonder ooit een koppeling te volgen */
async function leesSchijf(map, pad, grens) {
  let p = map;
  for (const d of pad.split('/')) {
    p = join(p, d);
    const s = lstatSync(p, { throwIfNoEntry: false });
    if (!s) throw new Error(`${pad} ontbreekt`);
    if (s.isSymbolicLink()) throw new Error(`${pad} is een koppeling naar een andere plek`);
  }
  const f = await open(p, 'r');
  try {
    const s = await f.stat();
    if (!s.isFile()) throw new Error(`${pad} is geen gewoon bestand`);
    if (s.size > grens) throw new Error(`${pad} is te groot`);
    return await f.readFile();
  } finally {
    await f.close();
  }
}

/** het magazijn: de plek waar nagekeken steden van buiten staan, naast de tijdelijke mappen */
export class Magazijn {
  constructor(map, wortel = WORTEL) {
    this.map = join(map, 'steden');
    this.binnen = join(map, 'binnen');
    this.wortel = wortel;
  }

  /** alle toegevoegde steden, in dezelfde vorm als die van het project */
  lijst() {
    if (!existsSync(this.map)) return [];
    const uit = [];
    for (const d of readdirSync(this.map, { withFileTypes: true })) {
      if (!d.isDirectory() || !geldigId(d.name)) continue;
      try {
        const bron = JSON.parse(readFileSync(join(this.map, d.name + '.bron.json'), 'utf8'));
        const s = stadUit(
          join(this.map, d.name),
          { id: d.name, naam: bron.naam, regio: bron.regio, versie: bron.versie, beschrijving: '' },
          this.wortel,
          bron
        );
        uit.push(s);
      } catch {}
    }
    return uit;
  }

  /** haalt een stad binnen in een eigen lege map en kijkt haar na. Er wordt nog niets toegevoegd */
  async bekijk(bron, { engine, signaal, meld = () => {} }) {
    const kenmerk = randomUUID(),
      map = join(this.binnen, kenmerk),
      uit = { kenmerk, map, bron: bron.tekst, soort: bron.soort, fouten: [], let: [] };
    try {
      await mkdir(map, { recursive: true });
      const vanSchijf = bron.soort === 'map';
      let basis = '',
        ruw;
      if (vanSchijf) {
        if (lstatSync(bron.adressen[0]).isSymbolicLink()) throw new Error('de gekozen map is een koppeling');
        ruw = await leesSchijf(bron.adressen[0], 'pack.json', GRENZEN.lijst);
      } else {
        const r = await this.#eerste(bron.adressen, signaal);
        ruw = r.data;
        basis = r.adres.replace(/[^/]*$/, '');
      }
      let lijst;
      try {
        lijst = JSON.parse(ruw.toString('utf8'));
      } catch {
        throw new Error('pack.json is geen geldige JSON');
      }
      const k = kijkLijst(lijst, { engine, bezet: steden(this.wortel).map(s => s.id) });
      Object.assign(uit, {
        stad: k.stad,
        aantal: k.bestanden.length,
        totaal: k.totaal || 0,
        code: k.code,
        fouten: k.fouten,
        let: k.let,
      });
      if (k.soort && k.soort !== 'stad')
        uit.fouten.push(`dit is een ${k.soort}, geen stad; een speler voegt het zelf toe in het spel`);
      if (k.formaat === 2 && k.code.length)
        uit.let.push(
          'Eigen code en spellen van deze stad gaan niet mee in deze uitgave. Wie de stad zelf in het spel toevoegt krijgt ze wel.'
        );
      if (!k.stad?.maker) uit.let.push('De maker staat er niet bij.');
      if (bron.zonderLabel) uit.let.push('Zonder label krijg je de nieuwste stand, en die kan morgen anders zijn.');
      if (uit.fouten.length) return await this.#wijsAf(uit);
      for (const d of new Set(k.bestanden.map(b => dirname(b.pad)))) await mkdir(join(map, d), { recursive: true });
      let klaar = 0;
      await samen(
        k.bestanden,
        async b => {
          const data = vanSchijf
            ? await leesSchijf(bron.adressen[0], b.pad, b.grootte)
            : (await haal(basis + b.pad.split('/').map(encodeURIComponent).join('/'), b.grootte, { signaal })).data;
          const f = await inhoudFout(b, data);
          if (f) throw new Error(f);
          await writeFile(join(map, b.pad), data, { flag: 'wx', mode: 0o644 });
          if (++klaar % 25 === 0) meld(`${klaar} van ${k.bestanden.length} bestanden opgehaald`);
        },
        signaal,
        6
      );
      const s = schoneStad(JSON.parse(await readFile(join(map, 'stad.json'), 'utf8')), k.stad.id);
      uit.fouten.push(...s.fouten);
      if (uit.fouten.length) return await this.#wijsAf(uit);
      await writeFile(join(map, 'stad.json'), JSON.stringify({ ...s.stad, versie: k.stad.versie }));
      return uit;
    } catch (e) {
      signaal?.throwIfAborted();
      uit.fouten.push(e.cause?.code ? `de bron is niet te bereiken (${e.cause.code})` : e.message);
      return await this.#wijsAf(uit);
    }
  }

  /** de lijst van het eerste adres dat antwoord geeft */
  async #eerste(adressen, signaal) {
    let fout;
    for (const a of adressen)
      try {
        return await haal(a, GRENZEN.lijst, { volg: true, signaal });
      } catch (e) {
        signaal?.throwIfAborted();
        fout ||= e;
      }
    throw fout;
  }

  async #wijsAf(uit) {
    uit.fouten = [...new Set(uit.fouten)];
    await this.gooiWeg(uit);
    return uit;
  }

  /** zet een bekeken en goedgekeurde stad in het magazijn, in de plaats van een eerdere met dezelfde naam */
  async voegToe(b) {
    if (b.fouten.length || !geldigId(b.stad?.id) || !existsSync(b.map))
      throw new Error('deze stad is niet goedgekeurd');
    await mkdir(this.map, { recursive: true });
    await this.haalWeg(b.stad.id);
    await rename(b.map, join(this.map, b.stad.id));
    await writeFile(
      join(this.map, b.stad.id + '.bron.json'),
      JSON.stringify(
        {
          ...b.stad,
          adres: b.soort === 'map' ? 'een map op schijf' : b.bron,
          soort: b.soort,
          code: b.code,
          let: b.let,
        },
        null,
        2
      ) + '\n'
    );
    return b.stad.id;
  }

  async haalWeg(id) {
    if (!geldigId(id)) throw new Error('onbekende stad');
    await rm(join(this.map, id), { recursive: true, force: true });
    await rm(join(this.map, id + '.bron.json'), { force: true });
  }

  /** ruimt een bekeken stad op die niet wordt toegevoegd */
  async gooiWeg(b) {
    await rm(b.map, { recursive: true, force: true });
  }
}
