#!/usr/bin/env node
// Zet onze eigen instellingen in het door Capacitor gemaakte Android-project (android/android/), na `cap sync` en voor de bouw.
// Dat project wordt steeds opnieuw gemaakt, dus alles wat de app eigen is staat hier en in app/.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { bronHosts, LIJST, lijstVanMap } from './lijst.mjs';
const HIER = path.dirname(fileURLToPath(import.meta.url)), APP = path.join(HIER, 'android/app'), MAIN = path.join(APP, 'src/main'), RES = path.join(MAIN, 'res');
const versie = JSON.parse(fs.readFileSync(fs.existsSync(path.join(MAIN, 'assets/public/engine/versie.json')) ? path.join(MAIN, 'assets/public/engine/versie.json') : path.join(HIER, '../game/engine/versie.json'), 'utf8'));
const stad = JSON.parse(fs.readFileSync(path.join(MAIN, 'assets/public/steden/steden.json'), 'utf8')), eerste = stad.licht ? null : (stad.steden || stad)[0] /* de lichte app (licht.mjs) heeft geen stad in haar naam */;
const [a, b, c] = versie.versie.split('.').map(Number), code = a * 10000 + b * 100 + c;
const BLAUW = '#0b3f9e', NACHT = '#0b1424';
const schrijf = (p, t) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); };
/** vervangt, en stopt als het te vervangen stuk er niet is: dan is het sjabloon van Capacitor veranderd. Staat er al wat het moet worden, dan is het goed */
const vervang = (p, van, naar) => { const t = fs.readFileSync(p, 'utf8'), n = t.replace(van, naar); if (n === t && !t.includes(naar) && !(van instanceof RegExp && van.test(t))) throw Error(`pas-aan: ${van} niet gevonden in ${p}`); fs.writeFileSync(p, n); };

schrijf(path.join(MAIN, 'java/app/jwh/opencity/MainActivity.java'), fs.readFileSync(path.join(HIER, 'app/MainActivity.java')));
vervang(path.join(APP, 'build.gradle'), /versionCode \d+/, `versionCode ${code}`); vervang(path.join(APP, 'build.gradle'), /versionName "[^"]*"/, `versionName "${versie.versie}"`);
vervang(path.join(MAIN, 'AndroidManifest.xml'), 'android:launchMode="singleTask"', 'android:launchMode="singleTask"\n            android:screenOrientation="sensorLandscape"\n            android:windowSoftInputMode="adjustResize"');
// onder het pictogram de stad, in de instellingen van het toestel engine en stad
vervang(path.join(RES, 'values/strings.xml'), /(<string name="app_name">)[^<]*/, `$1${eerste ? `${versie.naam} · ${eerste.naam}` : versie.naam}`); vervang(path.join(RES, 'values/strings.xml'), /(<string name="title_activity_main">)[^<]*/, `$1${eerste ? eerste.naam : versie.naam}`);

// pictogram: het logo van de engine (site/merk/logo.svg: kaartspeld met wereldbol en speelknop), als tekening zodat het op elk scherm scherp is
const bord = (maat, schaal) => `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="${maat}dp" android:height="${maat}dp" android:viewportWidth="${512 / schaal}" android:viewportHeight="${512 / schaal}">
  <group android:translateX="${256 / schaal - 256}" android:translateY="${256 / schaal - 256}">
    <path android:fillColor="${BLAUW}" android:pathData="M95,0H417C470,0 512,42 512,95V417C512,470 470,512 417,512H95C42,512 0,470 0,417V95C0,42 42,0 95,0Z"/>
    <path android:fillColor="#ffffff" android:pathData="M256,70c-80,0 -144,62 -144,140c0,100 144,232 144,232s144,-132 144,-232c0,-78 -64,-140 -144,-140z"/>
    <path android:fillColor="${BLAUW}" android:pathData="M156,212a100,100 0 1,0 200,0a100,100 0 1,0 -200,0Z"/>
    <path android:strokeColor="#6fa3ff" android:strokeWidth="9" android:fillColor="#00000000" android:pathData="M210,212a46,100 0 1,0 92,0a46,100 0 1,0 -92,0ZM156,212h200M170,162h172M170,262h172"/>
    <path android:fillColor="#f4b91d" android:pathData="M228,158v108l98,-54z"/>
  </group>
</vector>
`;
for (const d of fs.readdirSync(RES)) { if (/^mipmap/.test(d)) fs.rmSync(path.join(RES, d), { recursive: true }); else if (/^drawable/.test(d)) for (const f of ['splash.png', 'ic_launcher_foreground.xml', 'ic_launcher_background.xml']) fs.rmSync(path.join(RES, d, f), { force: true }); }
fs.rmSync(path.join(RES, 'values/ic_launcher_background.xml'), { force: true });
schrijf(path.join(RES, 'drawable/bord.xml'), bord(108, 1));
schrijf(path.join(RES, 'drawable/bord_voor.xml'), bord(108, .52)); // ruim binnen het ronde of vierkante masker van het toestel
for (const n of ['ic_launcher', 'ic_launcher_round']) {
  schrijf(path.join(RES, `mipmap-anydpi/${n}.xml`), bord(48, .92));
  schrijf(path.join(RES, `mipmap-anydpi-v26/${n}.xml`), `<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n  <background android:drawable="@color/bord"/>\n  <foreground android:drawable="@drawable/bord_voor"/>\n</adaptive-icon>\n`);
}
// opstartscherm: het bord op het donkerblauw van het laadscherm, zonder witte flits ertussen
schrijf(path.join(RES, 'values/kleuren.xml'), `<resources>\n  <color name="bord">${BLAUW}</color>\n  <color name="nacht">${NACHT}</color>\n</resources>\n`);
schrijf(path.join(RES, 'drawable/splash.xml'), `<layer-list xmlns:android="http://schemas.android.com/apk/res/android">\n  <item android:drawable="@color/nacht"/>\n  <item android:width="96dp" android:height="96dp" android:gravity="center" android:drawable="@drawable/bord"/>\n</layer-list>\n`);
vervang(path.join(RES, 'values/styles.xml'), '<item name="android:background">@drawable/splash</item>', '<item name="android:background">@drawable/splash</item>\n        <item name="windowSplashScreenBackground">@color/nacht</item>\n        <item name="windowSplashScreenAnimatedIcon">@drawable/bord_voor</item>');
vervang(path.join(RES, 'values/styles.xml'), '<item name="android:background">@null</item>', '<item name="android:background">@null</item>\n        <item name="android:windowBackground">@color/nacht</item>');

// Zichzelf bijwerken: de lijst van alle bestanden in deze APK, en de enige adressen waar de schil iets van mag halen (lijst.mjs, app/Versies.java).
// SCHIL_BRON=http://127.0.0.1:8210/ maakt een proefapp die op je eigen computer kijkt; die mag je nooit uitbrengen.
const PUBLIC = path.join(MAIN, 'assets/public'), lijst = await lijstVanMap(PUBLIC, process.env.SCHIL_BRON);
const schil = +/int VERSIE = (\d+)/.exec(fs.readFileSync(path.join(HIER, 'app/Schil.java'), 'utf8'))[1];
if ((versie.schil || 1) > schil) throw Error(`pas-aan: engine ${versie.versie} vraagt schil ${versie.schil}, in app/Schil.java staat ${schil}`);
schrijf(path.join(PUBLIC, LIJST), JSON.stringify(lijst));
schrijf(path.join(RES, 'values/schil.xml'), `<resources>\n  <string-array name="schil_bronnen">\n${bronHosts(lijst.bron).map(b => `    <item>${b}</item>\n`).join('')}  </string-array>\n</resources>\n`);
for (const f of ['Versies.java', 'Schil.java']) schrijf(path.join(MAIN, 'java/app/jwh/opencity', f), fs.readFileSync(path.join(HIER, 'app', f)));
if (!fs.readFileSync(path.join(MAIN, 'AndroidManifest.xml'), 'utf8').includes('ACCESS_NETWORK_STATE')) vervang(path.join(MAIN, 'AndroidManifest.xml'), '</manifest>', '    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />\n</manifest>'); // zonder vraag aan de gebruiker: is dit mobiel internet?
if (process.env.SCHIL_BRON?.startsWith('http:')) vervang(path.join(MAIN, 'AndroidManifest.xml'), '<application', '<application\n        android:usesCleartextTraffic="true"');
if (process.env.SCHIL_BRON) console.log(`[android] PROEFAPP: haalt bijwerkingen van ${process.env.SCHIL_BRON}. Niet uitbrengen.`);
console.log(`[android] ${versie.naam} ${versie.versie} (${code}), ${eerste ? eerste.naam : 'licht: zonder steden'}`);
