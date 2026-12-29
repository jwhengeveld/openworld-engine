#!/usr/bin/env node
// Zet onze eigen instellingen in het door Capacitor gemaakte Android-project (android/android/), na `cap sync` en voor de bouw.
// Dat project wordt steeds opnieuw gemaakt, dus alles wat de app eigen is staat hier en in app/.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HIER = path.dirname(fileURLToPath(import.meta.url)), APP = path.join(HIER, 'android/app'), MAIN = path.join(APP, 'src/main'), RES = path.join(MAIN, 'res');
const versie = JSON.parse(fs.readFileSync(fs.existsSync(path.join(MAIN, 'assets/public/engine/versie.json')) ? path.join(MAIN, 'assets/public/engine/versie.json') : path.join(HIER, '../game/engine/versie.json'), 'utf8'));
const stad = JSON.parse(fs.readFileSync(path.join(MAIN, 'assets/public/steden/steden.json'), 'utf8')), eerste = (stad.steden || stad)[0];
const [a, b, c] = versie.versie.split('.').map(Number), code = a * 10000 + b * 100 + c;
const BLAUW = '#0b3f9e', NACHT = '#0b1424';
const schrijf = (p, t) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); };
/** vervangt, en stopt als het te vervangen stuk er niet is: dan is het sjabloon van Capacitor veranderd */
const vervang = (p, van, naar) => { const t = fs.readFileSync(p, 'utf8'), n = t.replace(van, naar); if (n === t && !t.includes(naar)) throw Error(`pas-aan: ${van} niet gevonden in ${p}`); fs.writeFileSync(p, n); };

schrijf(path.join(MAIN, 'java/app/jwh/opencity/MainActivity.java'), fs.readFileSync(path.join(HIER, 'app/MainActivity.java')));
vervang(path.join(APP, 'build.gradle'), /versionCode \d+/, `versionCode ${code}`); vervang(path.join(APP, 'build.gradle'), /versionName "[^"]*"/, `versionName "${versie.versie}"`);
vervang(path.join(MAIN, 'AndroidManifest.xml'), 'android:launchMode="singleTask"', 'android:launchMode="singleTask"\n            android:screenOrientation="sensorLandscape"\n            android:windowSoftInputMode="adjustResize"');
// onder het pictogram de stad, in de instellingen van het toestel engine en stad
vervang(path.join(RES, 'values/strings.xml'), /(<string name="app_name">)[^<]*/, `$1${versie.naam} · ${eerste.naam}`); vervang(path.join(RES, 'values/strings.xml'), /(<string name="title_activity_main">)[^<]*/, `$1${eerste.naam}`);

// pictogram: het plaatsnaambord van de desktopversie, als tekening zodat het op elk scherm scherp is
const bord = (maat, schaal) => `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="${maat}dp" android:height="${maat}dp" android:viewportWidth="${512 / schaal}" android:viewportHeight="${512 / schaal}">
  <group android:translateX="${256 / schaal - 256}" android:translateY="${256 / schaal - 256}">
    <path android:fillColor="${BLAUW}" android:pathData="M95,0H417C470,0 512,42 512,95V417C512,470 470,512 417,512H95C42,512 0,470 0,417V95C0,42 42,0 95,0Z"/>
    <path android:strokeColor="#ffffff" android:strokeWidth="22" android:fillColor="#00000000" android:pathData="M101,36H411C447,36 476,65 476,101V411C476,447 447,476 411,476H101C65,476 36,447 36,411V101C36,65 65,36 101,36Z"/>
    <path android:fillColor="#ffffff" android:pathData="M157,131H201L309,291V131H355V381H313L203,219V381H157Z"/>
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

// Het spel bewaart gelezen tegels in de opslag van de webweergave, op naam van de versie. Na een nieuwe bouw met hetzelfde versienummer
// zouden anders de oude bestanden blijven winnen: daarom eenmaal leeggooien. Voortgang, instellingen en eigen stadspakketten blijven.
const index = path.join(MAIN, 'assets/public/index.html'), stempel = `${versie.versie}-${Date.now()}`;
vervang(index, '<meta charset="utf-8">', `<meta charset="utf-8">\n<script>(function(n){try{if(localStorage.getItem('app-bouw')===n)return;var klaar=function(){localStorage.setItem('app-bouw',n)},q=indexedDB.open('nieuwegein-cache');q.onupgradeneeded=function(){q.transaction.abort()};q.onerror=klaar;q.onsuccess=function(){var d=q.result;if(d.objectStoreNames.contains('bin'))d.transaction('bin','readwrite').objectStore('bin').clear();d.close();klaar()}}catch(e){}})('${stempel}')</script>`);
// Op de achtergrond speelt de webweergave webgeluid door (motoren, stad). Daarom: elk geluidscircuit onthouden, stilzetten als de app
// uit beeld is en daarna alleen weer aanzetten wat toen liep.
vervang(index, '<meta charset="utf-8">', `<meta charset="utf-8">\n<script>(function(){var A=window.AudioContext;if(!A)return;var alle=[],stil=[];window.AudioContext=class extends A{constructor(o){super(o);alle.push(this)}};document.addEventListener('visibilitychange',function(){if(document.hidden){stil=alle.filter(function(c){return c.state==='running'});stil.forEach(function(c){c.suspend()})}else{stil.forEach(function(c){c.resume()});stil=[]}})})()</script>`);
console.log(`[android] ${versie.naam} ${versie.versie} (${code}), ${eerste.naam}`);
