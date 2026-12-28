# Open City Engine v2 — Android (Capacitor)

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
Of centraal via de engine-compiler:
```bash
node tools/compileer.mjs android
```

## Losse stadsupdates (zonder nieuwe APK)
De engine en stadspakketten zijn volledig ontkoppeld:
- In de app: **Menu → Instellingen → Stad & Updates → Stadspakket laden** met de URL naar een `pack.json`.
- De bestanden worden lokaal in IndexedDB (`opencity-cache`, store `citypacks`) opgeslagen en blijven werken bij offline gebruik.
- Nieuwe engine-versies werk je apart bij via een nieuwe APK zonder dat lokaal geladen stadspakketten verloren gaan.
