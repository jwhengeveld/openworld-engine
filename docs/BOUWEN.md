# Zelf een release bouwen

Met het bouwprogramma maak je op je eigen computer een release uit de engine, de spellen en de steden die jij kiest: een map voor het web, een programma voor Mac of Windows, een app voor Android of een bestand voor de Switch. Het programma werkt in een eigen kopie en laat de projectmap zoals die is. Het zet niets online.

## Beginnen

```bash
node tools/bouwer/start.mjs
```

Je browser opent met het scherm. Kies waarvoor je bouwt, welke steden en spellen erin moeten en hoe de release heet. Rechts staat of alles klopt; klik daarna op Bouwen. Het resultaat komt in `work/releases/`. Met `--uit <map>` kies je een andere map, met `--tijdelijk <map>` een andere plek voor de werkbestanden. Sluit je het venster, dan stopt het programma vanzelf.

Zonder scherm:

```bash
node tools/bouwer/bouw.mjs --lijst
node tools/bouwer/bouw.mjs --doel web --steden ijsselstein,nieuwegein --spellen vrij,race,kart
node tools/bouwer/bouw.mjs --doel mac --steden nieuwegein --spellen alle --naam "Mijn stad" --uit ~/Desktop
```

| Keuze | Betekenis |
|---|---|
| `--doel` | `web`, `mac`, `win`, `android` of `switch` |
| `--steden` | de steden, met komma's ertussen |
| `--spellen` | `alle` (zo staat het ook zonder keuze) of een lijst; Rondlopen (`vrij`) gaat altijd mee |
| `--standaard` | de stad waarin het spel begint |
| `--naam` | de naam van de release; anders heet hij naar die eerste stad |
| `--uit`, `--tijdelijk` | waar het resultaat en de werkbestanden komen |
| `--instelling <bestand>` | dezelfde namen in een JSON-bestand, zoals `{"doel": "web", "steden": ["ijsselstein"]}` |
| `--droog` | alles klaarzetten en nakijken, en de bouwopdracht alleen laten zien |
| `--bewaar` | de tijdelijke kopie laten staan |

## Wat je nodig hebt

| Doel | Nodig |
|---|---|
| Web | Node 22 of nieuwer |
| Mac, Windows | een Mac, en één keer `npm install` in `desktop/` |
| Android | een Mac, Java 17 tot 21, de Android-SDK, en één keer `npm install` in `android/` |
| Switch | devkitPro met `switch-dev` en `switch-portlibs` (daar zit `switch-curl` in), en Python met `numpy` en `Pillow` |

Een doel dat op jouw computer niet kan is grijs; kies je het toch, dan staat erbij wat er ontbreekt en hoe je dat oplost. Het programma installeert zelf niets. Bouwen vraagt tijdelijk een paar gigabyte vrije ruimte; de schatting staat bij de controles.

## Wat er in een release zit

- **Steden** bepalen de grootte. Een stad die de kaart van een andere leent, krijgt die kaart mee.
- **Spellen** weglaten maakt het menu korter, maar scheelt bijna geen ruimte. Sommige spellen delen onderdelen; die bestanden gaan dan mee zonder dat het spel in het menu staat. Prestaties van een weggelaten spel kunnen onhaalbaar zijn.
- **`game/release.json`** zegt welke steden en spellen erin zitten.
- **Updates**: een Mac- of Windows-release met een eigen keuze haalt niet vanzelf updates op, anders zou de volledige versie hem vervangen. Bouw hem opnieuw als er een nieuwe engine is.
- **Android** werkt op dezelfde manier: alleen de volledige release werkt zichzelf bij, een app met een eigen keuze houdt zijn steden en spellen. Elke Android-app heeft hetzelfde kenmerk (`app.jwh.opencity`) en kan dus niet naast een eerder geïnstalleerde versie staan.
- **Switch** (homebrew) is een eigen, eenvoudiger versie met vaste spellen. Alleen je steden tellen daar: die zitten in het programma. Andere steden haalt het startscherm op het toestel zelf op. Zonder `EIGEN=1` (dus de gewone uitgave, ook met `compileer.mjs switch`) zitten er géén steden in de `.nro`. De gewone Switch-versie werkt zichzelf bij; bouw je met `make -C switch EIGEN=1`, dan blijft het programma met jouw steden staan. Uitbrengen staat in `switch/README.md`.

Een webmap open je via een server, niet door op `index.html` te klikken:

```bash
python3 -m http.server 8200 --bind 127.0.0.1 --directory work/releases/<naam>
```

Of een Mac- of Windows-programma echt start, zie je met de vlag `--proef-verslag` achter het programma: het wacht tot het spel klaarstaat, noemt de spellen en steden die erin zitten en stopt.

Een kleine release zonder steden, die ze bij de eerste start ophaalt, kan dit programma nog niet maken. Voor het web bestaat de lichte starter (`node tools/site.mjs --licht pages`), voor Android de lichte app hieronder.

## De lichte Android-app

```bash
bash android/build-local.sh            # android/release/OpenworldEngine-Nieuwegein-<versie>-android.apk: met de steden erin
LICHT=1 bash android/build-local.sh    # android/release/OpenworldEngine-<versie>-android-licht.apk: zonder steden
```

In de lichte app zitten de engine, alle spellen, de modellen en het geluid, maar geen stad (alleen de kleine proefstad). Bij de eerste start kiest de speler een stad uit het [aanbod](AANBOD.md), bouwt een eigen plaats, of voegt een stad of spel van iemand anders toe. Een gekozen stad wordt één keer opgehaald, nagekeken en bewaard zoals elk pakket ([STADSPAKKET.md](STADSPAKKET.md)); de app onthoudt waar je het laatst speelde. Engine en spellen werken zichzelf bij zoals in de volle app, maar daar komt nooit vanzelf een stad bij.

De twee APK's hebben hetzelfde kenmerk en dezelfde sleutel: de ene installeert over de andere heen, voortgang en opgehaalde steden blijven staan. Zet bij een release allebei de bestanden; de downloadpagina herkent de lichte aan `licht` in de naam. Meer in [android/README.md](../android/README.md#de-lichte-app).

## Een nieuwe versie voor de Android-app

De volledige Android-app installeer je één keer; een nieuwe engine, nieuwe spellen en nieuwe steden haalt hij zelf op bij GitHub Pages. (De lichte app haalt zo alleen engine en spellen op; haar steden zijn pakketten.) Uitbrengen gaat zo:

1. Verhoog `versie` in `game/engine/versie.json` en van elke stad die veranderde.
2. Leg vast, zet het label `v<versie>` en push beide.
3. Start op GitHub de actie "Openbare starter (GitHub Pages)" met dat label als bron.
4. Kijk na of alles er staat: `node android/lijst.mjs toets`.

De app neemt een versie pas in gebruik als elk bestand klopt met de lijst, en de lijst met het overzicht. Tijdens het uitbrengen kan er dus niets half binnenkomen. Een nieuwe APK is alleen nodig als de app zelf verandert, zoals een plugin of een recht.

Wie nog de APK van 2.4.0 of ouder heeft, krijgt niets vanzelf: die app kan dit nog niet. Die mensen installeren nog één keer een nieuwe APK over de oude heen; hun voortgang blijft staan. Alles over terugvallen, de schilversie, ondertekenen en proberen op een telefoon staat in [android/README.md](../android/README.md#de-app-werkt-zichzelf-bij).

## Een stad van iemand anders

Klik op "Stad van buiten toevoegen", of typ:

```bash
node tools/bouwer/bouw.mjs --stad-erbij eigenaar/naam@v1.0.0
node tools/bouwer/bouw.mjs --stad-erbij eigenaar/naam@v1.0.0:map/van/de/stad
node tools/bouwer/bouw.mjs --stad-erbij https://voorbeeld.nl/stad/pack.json
node tools/bouwer/bouw.mjs --stad-erbij /pad/naar/een/map
node tools/bouwer/bouw.mjs --stad-weg <stad>
```

Je ziet eerst de maker, versie, licentie, grootte en waarschuwingen. De stad komt er pas bij als jij dat goed vindt. Gebruik een label: zonder label krijg je de nieuwste stand, en die kan morgen anders zijn.

De stad moet dezelfde vorm hebben als de steden in `game/steden/`, met een `pack.json` waarin van elk bestand de grootte en het controlegetal staan. `node tools/compileer.mjs uitgeven <stad> <map>` maakt zo'n pakket. Het programma let op het volgende:

- Alleen gegevens gaan mee, nooit JavaScript. Nagebouwde gebouwen, opdrachten en eigen spellen van die stad ontbreken dus. Wie de stad in het spel zelf toevoegt krijgt ze wel.
- Alleen een stad, geen los spel of bundel, met bekende soorten bestanden. De grenzen staan in [STADSPAKKET.md](STADSPAKKET.md#wat-mag-en-wat-niet).
- Een pad dat buiten de map van de stad wijst, een koppeling, of een controlegetal dat niet klopt: dan komt de hele stad er niet in.
- Een stad met dezelfde naam (id) als een stad van het project wordt geweigerd.

De licentie moet je zelf nalezen. Staat er geen licentie bij, vraag dan de maker of je de stad mag verspreiden.

## Hoe het in elkaar zit

| Bestand in `tools/bouwer/` | Wat het doet |
|---|---|
| `bouw.mjs`, `start.mjs` | beginnen zonder en met scherm |
| `kiezen.mjs` | welke spellen en steden er zijn, en welke bestanden bij een keuze horen |
| `kopie.mjs` | de kopie maken en nakijken of alle invoer klopt |
| `doelen.mjs` | gereedschap, grootte en schijfruimte per doel |
| `samenstellen.mjs` | de stappen van keuze tot resultaat |
| `bronnen.mjs`, `nakijker.mjs` | steden van buiten; de regels zelf staan in `game/engine/kern/bron/nakijken.js` |
| `server.mjs`, `scherm/` | de bladzijde en het deel dat haar bedient |

Het scherm draait alleen op deze computer (127.0.0.1), op een willekeurige poort en met een geheim dat één keer werkt. De bladzijde kan alleen kiezen uit vaste lijsten; ze stuurt nooit een opdracht of een pad. Er loopt één bouw tegelijk. Afbreken ruimt de kopie op.

De toetsen: `node --test tools/test/los/bouwer.test.mjs`.
