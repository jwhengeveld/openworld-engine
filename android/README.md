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

Staat de repository op een exFAT-schijf (een externe schijf op een Mac), gebruik dan `bash android/build-local.sh`: dat bouwt op een tijdelijke schijfkopie en zet de APK in `android/release/`. Met `LICHT=1` ervoor bouwt hetzelfde script (en ook `build-android.sh`) [de lichte app](#de-lichte-app). Voor Windows vanaf een Mac is er `bash desktop/build-local-win.sh`.
Of centraal via de engine-compiler:
```bash
node tools/compileer.mjs android
```

## Wat de app eigen is
Het Android-project wordt door Capacitor gemaakt; `pas-aan.mjs` zet er na `cap sync` het onze in (ook beide bouwscripts doen dat):
- `app/MainActivity.java`: beeldvullend (ook naast de camera, balken komen terug met een veeg), scherm blijft aan, op de achtergrond staat alles stil (ook het webgeluid, zie `pas-aan.mjs`). De terugknop doet wat Esc in het spel doet; in het menu en op het startscherm twee keer terug om de app te verlaten. Het spel mag zelf `NG.terug()` leveren (`'esc'`, `'menu'` of `'buiten'`).
- alleen liggend, naam en versie uit `game/engine/versie.json` en `steden.json`, eigen pictogram en opstartscherm.
Meten en kijken op een toestel (testbouw): `node tools/test/apparaat.mjs --app`.

## De app werkt zichzelf bij
De APK is een schil met een volledige versie van het spel erin. Je installeert hem één keer; een nieuwe engine, nieuwe spellen en nieuwe steden haalt de app daarna zelf op. Zonder internet speelt hij gewoon met wat hij heeft.

**Bij het starten** kiest de schil per bestand: is het veranderd sinds de APK, dan komt het uit de eigen opslag van de app (`files/spel/`), anders uit de APK. Een versie is een lijst van paden met hun SHA-256; wisselen is één regel in `stand.txt`. Er draait dus altijd een hele versie, nooit een mengsel.

**Zoeken** doet het spel zelf, op het beginscherm en in het menu, hooguit eens per zes uur, of met Instellingen → Bijwerken of iets toevoegen → Nu zoeken. Het haalt alleen op wat anders is. Tijdens het spelen staat het ophalen stil; wat binnen is blijft bewaard. Een nieuwe versie gaat pas in bij de volgende start of met "Nu opnieuw starten".

| Situatie | Wat de app doet |
|---|---|
| tot 30 MB, op wifi | ophalen zonder te vragen |
| groter, of mobiel internet | melden, en wachten op de knop Ophalen |
| "Vanzelf bijwerken" uit | alleen zoeken als je het vraagt |
| bestand klopt niet, of het uitbrengen loopt nog | niets veranderen, later opnieuw proberen |
| nieuwe versie start drie keer achter elkaar niet, of hangt vier minuten in beeld | terug naar de vorige versie (of die uit de APK), met een melding; die versie komt alleen nog op verzoek |
| opgehaalde bestanden zijn weg of beschadigd | de versie uit de APK |
| er is een nieuwe APK geïnstalleerd | beginnen bij de versie in die APK; wat al opgehaald was telt nog mee |

Voortgang, instellingen en toegevoegde pakketten staan ergens anders en veranderen niet mee. "Opslag wissen" in de instellingen van Android wist alles; dan speelt weer de versie uit de APK.

Een stad werkt ook los bij: staat er in haar eigen repository (`BRON.steden` in `lijst.mjs`: Nieuwegein en IJsselstein) een `pack.json` van formaat 2 met een hoger nummer, dan haalt de app alleen die stad. Pakketten die de speler zelf toevoegde staan in hetzelfde scherm. Vanzelf gaan daarvan alleen steden zonder eigen code die nu niet in gebruik zijn; code van een ander werkt pas bij na een druk op de knop.

| Bestand | Wat het doet |
|---|---|
| `app/Versies.java` | bewaren, nakijken, wisselen en terugvallen (gewone Java, met toetsen) |
| `app/Schil.java` | wat het spel aan de schil kan vragen |
| `app/MainActivity.java` | per bestand kiezen, en kijken of het spel start (`window.ready` en `window.ngErr`) |
| `lijst.mjs` | de lijst in de APK en die online; ook nakijken en proefversies |
| `licht.mjs` | haalt de steden uit de kopie van het spel, voor de lichte app |
| `../game/engine/kern/bron/app.js`, `appversie.js` | zoeken, kiezen en ophalen; verandert mee met het spel |
| `../game/spellen/scherm/bijwerken/` | het scherm |

De toetsen: `node --test tools/test/los/appbij.test.mjs`.

## De lichte app
`LICHT=1 bash android/build-local.sh` maakt `android/release/OpenworldEngine-<versie>-android-licht.apk`. `licht.mjs` haalt daarvoor uit de kopie van `game/` de steden weg (de proefstad blijft) en zet `"licht": true` in `steden/steden.json`; `game/` zelf verandert niet. De volle APK blijft daarnaast bestaan.

| Wat | Hoe het in de lichte app gaat |
|---|---|
| eerste start | geen stad, dus het keuzescherm (`game/spellen/scherm/kiesstad.js`): een stad uit het [aanbod](../docs/AANBOD.md) met de grootte erbij, een eigen plaats bouwen, of iets van iemand anders toevoegen |
| een stad ophalen | als pakket, in de webweergave: nagekeken en bewaard in IndexedDB, dezelfde weg als in de browser ([STADSPAKKET.md](../docs/STADSPAKKET.md)). Niet via de schil: `Schil.java` en `Versies.java` zijn hiervoor niet veranderd |
| volgende start | de stad of plaats waar je het laatst speelde (`game/engine/kern/beginstad.js`) |
| zonder internet | een opgehaalde stad speelt gewoon; op het keuzescherm staat een melding met "Opnieuw proberen" |
| engine en spellen bijwerken | zoals in de volle app, via de schil |
| steden bijwerken | nooit via de schil: in `app-lijst.json` staat `"licht": true` en `bron.steden` is leeg, en `kiesVersie` neemt dan geen stad mee uit de lijst van de uitgever. De app houdt ook haar eigen `steden/steden.json`. Een opgehaalde stad werkt bij als pakket, in hetzelfde scherm |
| opslag vol | het ophalen stopt met een melding, er blijft niets half staan; een stad die er al was blijft werken. Tijdens het wisselen is ongeveer twee keer de grootte van de stad nodig; het keuzescherm kijkt dat vooraf na |

Opgehaalde steden staan in de opslag van de webweergave, niet in `files/spel/`. "Opslag wissen" in de instellingen van Android haalt ze weg, "Cache wissen" niet. Android ruimt deze opslag niet vanzelf op zolang de app geïnstalleerd is; de webweergave mag per app een groot deel van de vrije ruimte gebruiken, dus een stad van 100 MB past zolang het toestel ruimte heeft.

De lichte en de volle APK hebben hetzelfde kenmerk (`app.jwh.opencity`) en dezelfde sleutel. De ene installeert over de andere heen; voortgang en opgehaalde steden blijven staan. Na de volle over de lichte speelt de stad uit de APK; een eerder opgehaald pakket met dezelfde naam blijft ongebruikt in de opslag staan tot je het bij Instellingen verwijdert.

De toetsen: `node --test tools/test/los/lichtapp.test.mjs tools/test/los/aanbod.test.mjs`.

## Uitbrengen
Zie ook [docs/BOUWEN.md](../docs/BOUWEN.md#een-nieuwe-versie-voor-de-android-app).

1. Verhoog de versie in `game/engine/versie.json`, en van elke stad die veranderde in `stad.json`, `pack.json` en `steden.json`. Zonder hoger nummer ziet de app niets.
2. Leg vast, zet het label `v<versie>` en push beide. Het label is de uitwijk als GitHub Pages hapert.
3. Start op GitHub de actie "Openbare starter (GitHub Pages)", met dat label als bron. Die maakt met `node tools/site.mjs --licht pages` ook `app/overzicht.json`, `app/lijst.<hash>.json` en `app/b/`.
4. Kijk na: `node android/lijst.mjs toets`. Zegt hij dat bestanden niet kloppen, wacht dan tien minuten (GitHub bewaart oude antwoorden) en probeer het nog eens. De app doet intussen niets.

Een nieuwe APK bouwen hoeft dan niet, maar zet er bij een release toch een bij: nieuwe spelers beginnen dan meteen bij de laatste versie, en de knop "Nieuwe app downloaden" wijst naar de nieuwste release.

Terugdraaien kan niet door een oude versie terug te zetten, want de app gaat nooit naar een lager nummer. Breng de oude inhoud uit met een hoger nummer.

**Mensen met de APK van 2.4.0 of ouder** hebben dit nog niet: hun app zoekt alleen in zichzelf en meldt dus nooit iets. Zij moeten nog één keer zelf een nieuwe APK installeren, over de oude heen; hun voortgang blijft staan. Zet dat in de tekst bij de release.

## De schil verandert (nieuwe APK nodig)
Alleen voor iets wat het spel niet zelf kan: een andere Capacitor, een plugin, een recht, een nieuwe Android-versie of een ander adres in `BRON`. Verhoog dan `VERSIE` in `app/Schil.java`. Heeft het spel die nieuwe schil echt nodig, zet dan hetzelfde getal bij `"schil"` in `game/engine/versie.json`; `pas-aan.mjs` stopt als dat hoger is dan de schil zelf. Een oudere app blijft dan op de engine die hij heeft, werkt zijn steden nog bij, en toont "Er is een nieuwe versie van de app" met een knop naar de release. De app installeert zelf geen APK's.

**Onderteken elke APK met dezelfde sleutel.** `build-local.sh` maakt een debug-APK met de sleutel uit `~/.android/debug.keystore`. Met een andere sleutel weigert Android hem over de oude heen en moet de speler de app eerst weghalen, met zijn voortgang. Maak dus een reservekopie van dat bestand.

Wat tussen oude en nieuwe versies gelijk moet blijven: de opdrachten in `Schil.java`, `window.ready` en `window.ngErr`, en de vorm van `app/overzicht.json`. Verhoog `DB_VER` in `game/engine/kern/cache.js` alleen als het echt moet: na een terugval kan de vorige versie een nieuwere opslag niet openen.

## Waar het vertrouwen op rust
De app haalt alleen iets van adressen die in de APK staan: `jwhengeveld.github.io` en de repositories van `jwhengeveld` op raw.githubusercontent.com, over https en zonder doorverwijzingen. De schil slaat niets op waarvan de SHA-256 niet klopt en gebruikt nooit een pad van buiten als bestandsnaam.

De hashes beschermen tegen fouten en halve uitgaven, niet tegen iemand die in het GitHub-account zelf kan: lijst en code komen van dezelfde plek, en bijgewerkte code kan alles wat de app kan. Bescherm dat account met tweestapsverificatie en laat alleen vertrouwde mensen Pages uitbrengen.

## Een update proberen op een telefoon
Bouw een proefapp die op je eigen computer kijkt, en maak een nagemaakte nieuwere versie. Breng die APK nooit uit.

```bash
SCHIL_BRON=http://127.0.0.1:8210/ bash android/build-local.sh
node android/lijst.mjs proef work/appproef/een 9.0.0
STUK=1 node android/lijst.mjs proef work/appproef/stuk 9.1.0      # start expres niet
SCHIL=99 node android/lijst.mjs proef work/appproef/schil 9.2.0   # vraagt een nieuwere app
python3 -m http.server 8210 --bind 127.0.0.1 --directory work/appproef/een
adb reverse tcp:8210 tcp:8210
```

De proefapp heeft hetzelfde kenmerk als de echte. Installeer daarna de gewone APK eroverheen; dat begint vanzelf weer bij de versie uit die APK.
