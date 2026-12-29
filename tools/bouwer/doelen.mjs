// De doelen waarvoor gebouwd kan worden: wat ze op deze computer nodig hebben, welke opdracht ze bouwt en hoe het resultaat heet.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { statfs } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { WORTEL } from './kiezen.mjs';
import { vergelijk } from './nakijker.mjs';

const MB = 1024 * 1024,
  MAC = process.platform === 'darwin';
export const DOELEN = ['web', 'mac', 'win', 'android', 'switch'];
export const NAMEN = { web: 'Webmap', mac: 'Mac', win: 'Windows', android: 'Android', switch: 'Switch' };

const lukt = (opdracht, args) => spawnSync(opdracht, args, { stdio: 'ignore', timeout: 20e3 }).status === 0;

/** een Java waarmee de Android-bouw werkt (17 tot en met 21), of niets */
export function zoekJava() {
  const plekken = [process.env.JAVA_HOME];
  for (const v of [21, 17]) {
    plekken.push(
      `/opt/homebrew/opt/openjdk@${v}/libexec/openjdk.jdk/Contents/Home`,
      `/usr/local/opt/openjdk@${v}/libexec/openjdk.jdk/Contents/Home`
    );
    if (MAC) {
      const r = spawnSync('/usr/libexec/java_home', ['-F', '-v', String(v)], { encoding: 'utf8' });
      if (r.status === 0) plekken.push(r.stdout.trim());
    }
  }
  return plekken.find(p => {
    if (!p || !existsSync(join(p, 'release')) || !existsSync(join(p, 'bin/javac'))) return false;
    const v = +/JAVA_VERSION="(\d+)/.exec(readFileSync(join(p, 'release'), 'utf8'))?.[1];
    return v >= 17 && v <= 21;
  });
}
export const zoekAndroid = () =>
  [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    join(homedir(), 'Library/Android/sdk'),
    join(homedir(), 'Android/Sdk'),
  ].find(p => p && existsSync(join(p, 'platforms')));
export const zoekDevkit = () =>
  [process.env.DEVKITPRO, '/opt/devkitpro'].find(p => p && existsSync(join(p, 'libnx/switch_rules')));

/** wat dit doel op deze computer nodig heeft: [{ naam, ok, tekst, hulp }]. Is er één niet in orde, dan kan het doel hier niet */
export function gereedschap(doel, wortel = WORTEL) {
  const uit = [],
    zet = (naam, ok, tekst, hulp) => uit.push({ naam, ok: !!ok, tekst, hulp: ok ? undefined : hulp });
  const node = +process.versions.node.split('.')[0];
  zet('Node', node >= 22, `Node ${process.versions.node}`, 'Zet Node 22 of nieuwer op deze computer (nodejs.org).');
  if (doel === 'web') return uit;
  if (doel !== 'switch')
    zet(
      'Mac',
      MAC,
      MAC ? 'Deze computer is een Mac' : 'Dit bouwscript werkt alleen op een Mac',
      'Bouw deze release op een Mac.'
    );
  if (!MAC && doel !== 'switch') return uit;
  if (doel === 'mac' || doel === 'win') {
    const er =
      existsSync(join(wortel, 'desktop/node_modules/.bin/electron-builder')) &&
      existsSync(join(wortel, 'desktop/node_modules/electron-updater'));
    zet(
      'Electron',
      er,
      er ? 'De bouwgereedschappen van Electron staan klaar' : 'De bouwgereedschappen van Electron ontbreken',
      'Open een terminal in de map desktop en typ: npm install'
    );
    zetSchijf('/Volumes/NgBuild', zet);
  }
  if (doel === 'android') {
    const cap = existsSync(join(wortel, 'android/node_modules/.bin/cap')),
      java = zoekJava(),
      sdk = zoekAndroid();
    zet(
      'Capacitor',
      cap,
      cap ? 'Capacitor staat klaar' : 'Capacitor ontbreekt',
      'Open een terminal in de map android en typ: npm install'
    );
    zet(
      'Java',
      java,
      java ? 'Java 17 tot 21 gevonden' : 'Er is geen Java 17 tot 21; nieuwer of ouder werkt niet',
      'Installeer Java 21, bijvoorbeeld met: brew install openjdk@21'
    );
    zet(
      'Android-SDK',
      sdk,
      sdk ? 'De Android-SDK is gevonden' : 'De Android-SDK ontbreekt',
      'Installeer Android Studio en open het één keer, of zet ANDROID_HOME op de map van de SDK.'
    );
    zetSchijf('/Volumes/NgAndroid', zet);
  }
  if (doel === 'switch') {
    const dk = zoekDevkit(),
      kit = dk && existsSync(join(dk, 'portlibs/switch/lib/libcurl.a')),
      py = lukt('python3', ['-c', 'import numpy, PIL']);
    zet(
      'devkitPro',
      kit,
      kit
        ? 'devkitPro met libnx en curl staat klaar'
        : dk
          ? 'devkitPro mist het pakket switch-curl'
          : 'devkitPro ontbreekt op deze computer',
      dk
        ? 'Typ: dkp-pacman -S switch-curl'
        : 'Installeer devkitPro met de pakketten switch-dev en switch-portlibs (devkitpro.org), of laat de Switch-versie op GitHub bouwen.'
    );
    zet(
      'Python',
      py,
      py ? 'Python met numpy en Pillow staat klaar' : 'Python mist numpy of Pillow',
      'Typ: python3 -m pip install numpy Pillow'
    );
  }
  return uit;
}
/** de bouwscripts koppelen hun tijdelijke schijf met geweld los: is hij in gebruik, dan is er een andere bouw bezig */
function zetSchijf(plek, zet) {
  const vrij = !existsSync(plek);
  zet(
    'Werkschijf',
    vrij,
    vrij ? 'De tijdelijke werkschijf is vrij' : `Er is al een bouw bezig (${plek} is in gebruik)`,
    'Wacht tot die klaar is, of werp de schijf uit als er niets meer loopt.'
  );
}

/** geschatte grootte van het resultaat en de ruimte die het bouwen vraagt, in bytes */
export function schatting(doel, spel, cluster = 4096, aantal = 0) {
  const kopie = spel + aantal * Math.min(cluster, 262144) * 0.6;
  // gemeten aan echte releases: het spel wordt ingepakt ongeveer 0,93 keer zo groot, en daar komt de motor van het doel bij
  if (doel === 'web') return { resultaat: spel, nodig: kopie };
  if (doel === 'switch') return { resultaat: 8 * MB, nodig: kopie + 40 * MB };
  const grof = cluster > 65536 ? 1 : 0;
  if (doel === 'android')
    return { resultaat: spel * 0.93 + 9 * MB, nodig: kopie + (grof ? 500 : 80) * MB + 2.2 * 1024 * MB };
  return {
    resultaat: spel * 0.93 + (doel === 'mac' ? 110 : 92) * MB,
    nodig: kopie + (grof ? 2400 : 900) * MB + 2 * 1024 * MB,
  };
}

export async function ruimte(map) {
  let p = map;
  while (!existsSync(p)) p = join(p, '..');
  const s = await statfs(p);
  return { vrij: s.bavail * s.bsize, cluster: s.bsize };
}

const getal = b =>
  b >= 1000 * MB ? `${(b / 1e9).toFixed(1).replace('.', ',')} GB` : `${Math.max(1, Math.round(b / 1e6))} MB`;
export { getal as leesbaar };

/** alle controles vóór het bouwen. `keuze` komt uit maakKeuze (samenstellen.mjs) en is dan al op vorm nagekeken */
export async function kijkVooraf(keuze, plan, { tijdelijk, uit, wortel = WORTEL }) {
  const L = gereedschap(keuze.doel, wortel).map(g => ({
      naam: g.naam,
      stand: g.ok ? 'goed' : 'fout',
      tekst: g.tekst,
      hulp: g.hulp,
    })),
    zet = (naam, stand, tekst, hulp) => L.push({ naam, stand, tekst, hulp });
  const oud = keuze.steden.filter(s => vergelijk(keuze.versie, s.engineMin) < 0),
    stuk = keuze.steden.filter(s => s.fout);
  for (const s of stuk) zet('Steden', 'fout', `${s.naam}: ${s.fout}`);
  for (const s of oud)
    zet(
      'Steden',
      'fout',
      `${s.naam} vraagt engine ${s.engineMin}, hier staat ${keuze.versie}`,
      'Werk de engine bij, of laat deze stad weg.'
    );
  if (!stuk.length && !oud.length)
    zet(
      'Steden',
      'goed',
      `${keuze.steden.map(s => s.naam).join(', ')} ${keuze.steden.length > 1 ? 'passen' : 'past'} bij engine ${keuze.versie}`
    );
  for (const s of keuze.steden) {
    for (const t of s.let) zet('Steden', 'let op', t[0].toUpperCase() + t.slice(1));
    if (s.leent) zet('Steden', 'let op', `${s.naam} leent de kaart van ${s.leent}; die gaat mee`);
  }
  if (keuze.doel === 'switch') {
    zet(
      'Spellen',
      'let op',
      'De Switch heeft een eigen, eenvoudiger versie met vaste spellen; je keuze telt daar niet'
    );
    if (keuze.steden.length > 64)
      zet('Steden', 'fout', 'De Switch-versie kan hooguit 64 steden aan', 'Vink steden uit.');
    for (const s of keuze.steden) {
      const L2 = [...s.bestanden.map(b => b.pad), ...(s.geleend || []).map(b => 'data/' + b.pad)];
      if (!L2.includes('data/net.bin') || !L2.includes('data/basis.bin'))
        zet('Steden', 'fout', `${s.naam} mist de kaart die de Switch nodig heeft`, 'Laat deze stad weg.');
    }
  } else {
    const kapot = keuze.spelInfo.filter(s => !s.compleet);
    for (const s of kapot) zet('Spellen', 'fout', `${s.naam}: ${s.reden}`);
    if (!kapot.length)
      zet('Spellen', 'goed', `${keuze.spellen.length} ${keuze.spellen.length === 1 ? 'spel' : 'spellen'} compleet`);
    for (const s of keuze.spelInfo)
      if (
        s.heeft &&
        !keuze.steden.some(c => (Array.isArray(c.stad?.[s.heeft]) ? c.stad[s.heeft].length : c.stad?.[s.heeft]))
      )
        zet(
          'Spellen',
          'let op',
          `${s.naam} staat straks niet in het menu: geen van de gekozen steden heeft wat het nodig heeft`
        );
  }
  const r = await ruimte(tijdelijk),
    s = schatting(keuze.doel, plan.grootte, r.cluster, plan.bestanden.length),
    r2 = await ruimte(uit);
  zet('Grootte', 'goed', `De release wordt ongeveer ${getal(s.resultaat)}`);
  if (r.vrij < s.nodig)
    zet(
      'Schijfruimte',
      'fout',
      `Bouwen vraagt ongeveer ${getal(s.nodig)}, er is ${getal(r.vrij)} vrij`,
      'Maak ruimte vrij, of kies met --tijdelijk een andere schijf.'
    );
  else if (r2.vrij < s.resultaat * 1.2)
    zet('Schijfruimte', 'fout', `In de uitvoermap is nog maar ${getal(r2.vrij)} vrij`, 'Maak ruimte vrij.');
  else zet('Schijfruimte', 'goed', `Bouwen vraagt ongeveer ${getal(s.nodig)}, er is ${getal(r.vrij)} vrij`);
  return { controles: L, kan: !L.some(c => c.stand === 'fout'), schatting: s };
}
