# Openworld Engine — Android (Capacitor)

Deze map verpakt `game/` als native Android-app met Capacitor (`app.jwh.opencity`).

## Vereisten
- Node.js 18+
- Android Studio / Android SDK (`ANDROID_HOME` ingesteld)
- `rsync`

## Eerste keer instellen & bouwen
```bash
cd android
npm install
npm run build
```

Staat de repository op een exFAT-schijf (een externe schijf op een Mac), gebruik dan `bash android/build-local.sh`: dat bouwt op een tijdelijke schijfkopie en zet de APK in `android/release/`. Voor Windows vanaf een Mac is er `bash desktop/build-local-win.sh`.
Of centraal via de engine-compiler:
```bash
node tools/compileer.mjs android
```

## Wat de app eigen is
Het Android-project wordt door Capacitor gemaakt; `pas-aan.mjs` zet er na `cap sync` het onze in (ook beide bouwscripts doen dat):
- `app/MainActivity.java`: beeldvullend (ook naast de camera, balken komen terug met een veeg), scherm blijft aan, op de achtergrond staat alles stil (ook het webgeluid, zie `pas-aan.mjs`). De terugknop doet wat Esc in het spel doet; in het menu en op het startscherm twee keer terug om de app te verlaten. Het spel mag zelf `NG.terug()` leveren (`'esc'`, `'menu'` of `'buiten'`).
- alleen liggend, naam en versie uit `game/engine/versie.json` en `steden.json`, eigen pictogram en opstartscherm.
- na een nieuwe bouw worden de bewaarde tegels eenmaal weggegooid; voortgang en stadspakketten blijven.

Meten en kijken op een toestel (testbouw): `node tools/test/apparaat.mjs --app`.

## Losse stadsupdates (zonder nieuwe APK)
De engine en stadspakketten zijn volledig ontkoppeld:
- In de app: **Menu → Instellingen → Stad & Updates → Stadspakket laden** met de URL naar een `pack.json`.
- De bestanden worden lokaal in IndexedDB (`opencity-cache`, store `citypacks`) opgeslagen en blijven werken bij offline gebruik.
- Nieuwe engine-versies werk je apart bij via een nieuwe APK zonder dat lokaal geladen stadspakketten verloren gaan.
