// De samensteller: van een nagekeken keuze naar een release. Alles gebeurt in een eigen kopie; in de werkmap verandert niets.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { copyFile, mkdir, mkdtemp, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { maakPlan, spellen as alleSpellen, steden as eigenSteden, WORTEL } from './kiezen.mjs';
import { kijkKopie, kopieerMap, kopieerSpel } from './kopie.mjs';
import { DOELEN, kijkVooraf, leesbaar, NAMEN, zoekAndroid, zoekDevkit, zoekJava } from './doelen.mjs';

export const TIJDELIJK = process.env.BOUWER_TIJDELIJK || join(WORTEL, 'work/bouwer');
export const UITVOER = join(WORTEL, 'work/releases');
export const STAPPEN = ['Nakijken', 'Kopie maken', 'Kopie nakijken', 'Klaarzetten', 'Bouwen', 'Neerzetten'];

const slak = t =>
  t
    .normalize('NFD')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
export const engineVersie = (wortel = WORTEL) =>
  JSON.parse(readFileSync(join(wortel, 'game/engine/versie.json'), 'utf8')).versie;

/** kijkt een ruwe keuze na tegen de vaste lijsten en vult hem aan. Gooit een fout in gewone woorden als er iets niet klopt */
export function maakKeuze(ruw, { magazijn, wortel = WORTEL } = {}) {
  const A = alleSpellen(wortel),
    S = [...eigenSteden(wortel), ...(magazijn?.lijst() || [])],
    rij = (v, wat) => {
      const L = typeof v === 'string' ? v.split(',').map(t => t.trim()) : v;
      if (!Array.isArray(L) || !L.length || L.some(t => typeof t !== 'string' || !t))
        throw new Error(`kies minstens één ${wat}`);
      return [...new Set(L)];
    };
  if (!DOELEN.includes(ruw.doel)) throw new Error(`onbekend doel; kies uit ${DOELEN.join(', ')}`);
  let sp = rij(ruw.spellen ?? 'alle', 'spel');
  if (sp.length === 1 && sp[0] === 'alle') sp = A.map(s => s.id);
  const vreemd = sp.find(id => !A.some(s => s.id === id));
  if (vreemd) throw new Error(`het spel "${vreemd}" bestaat niet; kies uit ${A.map(s => s.id).join(', ')}`);
  const spelInfo = A.filter(s => s.altijd || sp.includes(s.id)),
    st = rij(ruw.steden, 'stad'),
    gekozen = st.map(
      id => S.find(s => s.id === id) || fout(`de stad "${id}" is er niet; kies uit ${S.map(s => s.id).join(', ')}`)
    );
  const standaard = ruw.standaard || (gekozen.find(s => s.regel.standaard) || gekozen[0]).id;
  if (!st.includes(standaard)) fout('de stad waarin het spel begint moet een van de gekozen steden zijn');
  const naam = String(ruw.naam || gekozen.find(s => s.id === standaard).naam).trim();
  if (!/^[\p{L}\p{N}][\p{L}\p{N} -]{0,38}$/u.test(naam) || !slak(naam))
    fout('de naam mag alleen letters, cijfers, spaties en streepjes bevatten (hooguit 39 tekens)');
  const keuze = {
    doel: ruw.doel,
    naam,
    versie: engineVersie(wortel),
    spellen: spelInfo.map(s => s.id),
    spelInfo,
    steden: gekozen,
    standaard,
  };
  /** de volledige release: alles wat bij het project hoort, onder de eigen naam. Alleen die haalt later vanzelf updates op */
  keuze.vol =
    naam === 'Nieuwegein' &&
    standaard === 'nieuwegein' &&
    spelInfo.length === A.length &&
    gekozen.every(s => !s.bron) &&
    gekozen.length === S.filter(s => !s.bron).length;
  return keuze;
}
const fout = t => {
  throw new Error(t);
};

/** past desktop/package.json in de kopie aan: naam, bestandsnaam en geen updates voor een release met een eigen keuze */
export function eigenDesktop(pkg, keuze) {
  if (keuze.vol) return pkg;
  const naam = keuze.naam,
    s = slak(naam),
    b = pkg.build;
  return {
    ...pkg,
    name: `${s.toLowerCase()}-desktop`,
    productName: naam,
    version: keuze.versie,
    description: `${keuze.steden.map(c => c.naam).join(', ')} als openwereldspel.`,
    build: {
      ...b,
      appId: naam === 'Nieuwegein' ? b.appId : `app.jwh.${s.toLowerCase()}`,
      productName: naam,
      publish: null,
      mac: { ...b.mac, artifactName: s + '-${version}-mac-${arch}.${ext}' },
      dmg: { ...b.dmg, title: naam + ' ${version}' },
      win: { ...b.win, artifactName: s + '-Setup-${version}-win-${arch}.${ext}' },
      nsis: { ...b.nsis, shortcutName: naam },
    },
  };
}

/** de vaste opdrachten per doel: { opdracht, args, map, env }. Er komt nooit tekst van buiten in, behalve de nagekeken naam en versie bij de Switch */
export function opdrachten(keuze, kopie) {
  if (keuze.doel === 'mac')
    return [{ opdracht: 'bash', args: [join(kopie, 'desktop/build-local.sh')], map: join(kopie, 'desktop') }];
  if (keuze.doel === 'win')
    return [{ opdracht: 'bash', args: [join(kopie, 'desktop/build-local-win.sh')], map: join(kopie, 'desktop') }];
  if (keuze.doel === 'android')
    return [
      {
        opdracht: 'bash',
        args: [join(kopie, 'android/build-local.sh')],
        map: join(kopie, 'android'),
        env: { JAVA_HOME: zoekJava() || '', ANDROID_HOME: zoekAndroid() || '' },
      },
    ];
  if (keuze.doel === 'switch') {
    const maak = doel => ({
      opdracht: 'make',
      args: [doel, `APP_TITLE=${keuze.naam} 3D`, `APP_VERSION=${keuze.versie}`, 'EIGEN=1'], // eigen keuze: werkt zichzelf niet bij naar de gewone uitgave
      map: join(kopie, 'switch'),
      env: { DEVKITPRO: zoekDevkit() || '/opt/devkitpro' },
    });
    return [maak('all'), maak('nsp-kit')];
  }
  return [];
}

/** voert een opdracht uit in een eigen groep, zodat afbreken ook alles stopt wat het script zelf startte */
export function voerUit({ opdracht, args, map, env }, { signaal, regel }) {
  return new Promise((goed, slecht) => {
    signaal?.throwIfAborted();
    const p = spawn(opdracht, args, {
      cwd: map,
      env: { ...process.env, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: true,
    });
    const stop = () => {
      const naar = s => {
        try {
          process.kill(-p.pid, s);
        } catch {}
      };
      naar('SIGTERM');
      setTimeout(() => naar('SIGKILL'), 15e3).unref();
    };
    signaal?.addEventListener('abort', stop, { once: true });
    for (const s of [p.stdout, p.stderr]) {
      let rest = '';
      s.setEncoding('utf8');
      s.on('data', d => {
        const L = (rest + d).split(/\r?\n|\r/);
        rest = L.pop().slice(-4000);
        for (const t of L) if (t.trim()) regel(t.slice(0, 1000));
      });
      s.on('end', () => rest.trim() && regel(rest.slice(0, 1000)));
    }
    p.on('error', slecht);
    p.on('close', code => {
      signaal?.removeEventListener('abort', stop);
      if (signaal?.aborted) slecht(signaal.reason);
      else if (code)
        slecht(new Error(`het bouwscript stopte met een fout (${code}); kijk in het logboek wat er misging`));
      else goed();
    });
  });
}

/** zet naast game/ wat het doel nodig heeft */
async function zetKlaar(keuze, kopie, { wortel, signaal, regel, droog }) {
  const { doel } = keuze;
  for (const f of ['LICENSE', 'NOTICE']) await copyFile(join(wortel, f), join(kopie, f));
  if (doel === 'mac' || doel === 'win') {
    const over = p => ['release', 'dist', ...(droog ? ['node_modules'] : [])].includes(p);
    regel(
      droog
        ? 'Proef: de gereedschappen van Electron blijven weg uit de kopie'
        : 'De gereedschappen van Electron komen mee (dit duurt even)'
    );
    await kopieerMap(join(wortel, 'desktop'), join(kopie, 'desktop'), { over, signaal });
    const p = join(kopie, 'desktop/package.json');
    await writeFile(p, JSON.stringify(eigenDesktop(JSON.parse(await readFile(p, 'utf8')), keuze), null, 2) + '\n');
  } else if (doel === 'android') {
    const over = p => ['release', 'android', ...(droog ? ['node_modules'] : [])].includes(p);
    await kopieerMap(join(wortel, 'android'), join(kopie, 'android'), { over, signaal });
  } else if (doel === 'switch') {
    await kopieerMap(join(wortel, 'switch'), join(kopie, 'switch'), {
      over: p => /^(romfs|build|nsp_staging|out_nsp)$/.test(p) || /\.(nro|elf|nacp|zip)$/.test(p),
      signaal,
    });
    await mkdir(join(kopie, 'switch/romfs/cities'), { recursive: true });
    await copyFile(join(wortel, 'switch/romfs/spel.json'), join(kopie, 'switch/romfs/spel.json'));
    for (const s of keuze.steden) {
      const uit = join(kopie, 'switch/romfs/cities', s.id, 'world.bin');
      await voerUit(
        { opdracht: 'python3', args: ['-B', join(kopie, 'switch/tools/export_map.py'), '--stad', s.id], map: kopie },
        { signaal, regel }
      );
      if ((await readFile(uit)).toString('latin1', 0, 4) !== 'NGW1')
        throw new Error(`de Switch-kaart van ${s.naam} is mislukt`);
    }
  }
}

/** de bestanden die het bouwen opleverde, met de naam die ze in de uitvoermap krijgen */
async function resultaten(keuze, kopie) {
  const s = `${slak(keuze.naam)}-${keuze.versie}`,
    in_ = async (map, re) =>
      (await readdir(join(kopie, map)))
        .filter(n => re.test(n) && !n.startsWith('.'))
        .map(n => [join(kopie, map, n), n]);
  if (keuze.doel === 'web') return [[join(kopie, 'game'), `${s}-web`]];
  if (keuze.doel === 'mac') return in_('desktop/release', keuze.vol ? /mac/ : /\.(dmg|zip)$/);
  if (keuze.doel === 'win') return in_('desktop/release', keuze.vol ? /win|latest\.yml/ : /\.exe$/);
  if (keuze.doel === 'android') return (await in_('android/release', /\.apk$/)).map(([p]) => [p, `${s}-android.apk`]);
  return [
    [join(kopie, 'switch/nieuwegein.nro'), `${s}-switch.nro`],
    [join(kopie, 'switch/nsp_staging'), `${s}-switch-nsp`],
  ];
}

const maat = async p => {
  const s = await stat(p);
  if (!s.isDirectory()) return s.size;
  let n = 0;
  for (const d of await readdir(p)) n += await maat(join(p, d));
  return n;
};
const vrijeNaam = (map, naam) => {
  const [, voor, na] = /^(.*?)((?:\.[a-z]+){0,2})$/.exec(naam);
  let n = naam;
  for (let i = 2; existsSync(join(map, n)); i++) n = `${voor}-${i}${na}`;
  return n;
};
async function verplaats(van, naar) {
  try {
    await rename(van, naar);
  } catch (e) {
    if (e.code !== 'EXDEV') throw e;
    if ((await stat(van)).isDirectory()) await kopieerMap(van, naar);
    else await copyFile(van, naar);
  }
}
const sha256 = p =>
  new Promise((goed, slecht) => {
    const h = createHash('sha256');
    createReadStream(p)
      .on('data', d => h.update(d))
      .on('end', () => goed(h.digest('hex')))
      .on('error', slecht);
  });

/** één bouw tegelijk, ook als het bouwprogramma twee keer open staat */
async function slot(tijdelijk) {
  const p = join(tijdelijk, 'bezig');
  for (let i = 0; i < 2; i++) {
    try {
      await writeFile(p, String(process.pid), { flag: 'wx' });
      return () => rm(p, { force: true });
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      const pid = +(await readFile(p, 'utf8').catch(() => 0));
      let leeft = pid > 0;
      if (leeft)
        try {
          process.kill(pid, 0);
        } catch (f) {
          leeft = f.code === 'EPERM';
        }
      if (leeft) throw new Error('er is al een bouw bezig; wacht tot die klaar is');
      await rm(p, { force: true });
    }
  }
  throw new Error('er is al een bouw bezig; wacht tot die klaar is');
}

/** koppelt de tijdelijke schijf los die een afgebroken bouwscript liet staan, maar alleen als die uit onze eigen map komt */
function ruimSchijf(werk) {
  if (process.platform !== 'darwin') return;
  const t = spawnSync('hdiutil', ['info'], { encoding: 'utf8' }).stdout || '';
  for (const blok of t.split(/^=+$/m)) {
    const beeld = /^image-path\s*:\s*(.+)$/m.exec(blok)?.[1],
      plek = /(\/Volumes\/Ng(?:Build|Android))\s*$/m.exec(blok)?.[1];
    if (beeld?.includes(`/${basename(werk)}/`) && plek)
      spawnSync('hdiutil', ['detach', plek, '-force'], { stdio: 'ignore' });
  }
}

/**
 * Bouwt een release. `meld` krijgt { soort: 'stap' | 'regel' | 'controles' | 'opdracht', … }.
 * Met `droog` stopt hij vlak voor het zware bouwscript en laat hij de kopie staan.
 */
export async function bouw(
  keuze,
  {
    uit = UITVOER,
    tijdelijk = TIJDELIJK,
    wortel = WORTEL,
    droog = false,
    bewaar = false,
    signaal,
    meld = () => {},
  } = {}
) {
  const regel = tekst => meld({ soort: 'regel', tekst }),
    stap = i => (signaal?.throwIfAborted(), meld({ soort: 'stap', nr: i, naam: STAPPEN[i] }));
  await mkdir(tijdelijk, { recursive: true });
  const los = await slot(tijdelijk);
  let werk;
  try {
    stap(0);
    const plan = maakPlan({ spellen: keuze.spellen, steden: keuze.steden, wortel }),
      v = await kijkVooraf(keuze, plan, { tijdelijk, uit, wortel });
    meld({ soort: 'controles', ...v });
    // op de proef mag gereedschap ontbreken: dan zie je toch wat er zou gebeuren
    const GEREEDSCHAP = ['Mac', 'Electron', 'Capacitor', 'Java', 'Android-SDK', 'devkitPro', 'Werkschijf'];
    const mis = v.controles.filter(c => c.stand === 'fout' && !(droog && GEREEDSCHAP.includes(c.naam)));
    if (mis.length) throw new Error(mis.map(c => c.tekst).join('; '));

    stap(1);
    werk = await mkdtemp(join(tijdelijk, `kopie-${keuze.doel}-`));
    const kopie = join(werk, 'project');
    await kopieerSpel({ naar: kopie, keuze, plan, wortel, signaal, meld: regel });
    regel(`Kopie: ${plan.bestanden.length} bestanden, ${leesbaar(plan.grootte)}`);
    if (plan.gebleven.length)
      regel(
        `${plan.gebleven.length} bestanden van niet gekozen spellen gaan mee omdat gedeelde onderdelen ze gebruiken; die spellen staan niet in het menu`
      );

    stap(2);
    const mist = kijkKopie(join(kopie, 'game'), keuze);
    if (mist.length) throw new Error(`de kopie is niet heel: ${mist.slice(0, 5).join('; ')}`);
    regel(`Alle invoer klopt; steden: ${keuze.steden.map(s => s.id).join(', ')}; begint in ${keuze.standaard}`);

    stap(3);
    await zetKlaar(keuze, kopie, { wortel, signaal, regel, droog });

    stap(4);
    const O = opdrachten(keuze, kopie);
    for (const o of O) {
      const tekst = [...Object.entries(o.env || {}).map(([k, w]) => `${k}=${w}`), o.opdracht, ...o.args].join(' ');
      meld({ soort: 'opdracht', tekst });
      if (!droog) await voerUit(o, { signaal, regel });
    }
    if (!O.length) regel('Voor de webmap is geen bouwscript nodig');
    if (droog) {
      regel(`Proef klaar. De kopie staat in ${kopie}`);
      return { droog: true, kopie, opdrachten: O, grootte: plan.grootte, controles: v.controles };
    }

    stap(5);
    await mkdir(uit, { recursive: true });
    const R = [];
    for (const [van, naam] of await resultaten(keuze, kopie)) {
      const n = vrijeNaam(uit, naam),
        doel = join(uit, n);
      await verplaats(van, doel);
      const map = (await stat(doel)).isDirectory();
      R.push({ naam: n, pad: doel, grootte: await maat(doel), ...(map ? {} : { sha256: await sha256(doel) }) });
    }
    if (!R.length) throw new Error('het bouwscript was klaar, maar er is geen release gevonden');
    if (keuze.doel === 'web')
      for (const f of ['LICENSE', 'NOTICE']) await copyFile(join(wortel, f), join(R[0].pad, f + '.txt'));
    for (const r of R) regel(`${r.naam}: ${leesbaar(r.grootte)}`);
    return { map: uit, resultaten: R };
  } finally {
    try {
      if (werk) {
        ruimSchijf(werk);
        if (!droog && !bewaar) await rm(werk, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
      }
    } finally {
      await los();
    }
  }
}
export { NAMEN };
