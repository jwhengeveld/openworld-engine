# Een stad als pakket

Een stad kan in een eigen repository staan. Een speler voegt haar toe met alleen een adres; het spel haalt de bestanden dan rechtstreeks daar op en bewaart ze op het apparaat van de speler. Er zit geen server tussen.

## In het kort

```
node tools/compileer.mjs uitgeven ijsselstein ../mijn-stad     # maakt de map, met lijst, licentie en bladzijde
node tools/compileer.mjs nakijken ../mijn-stad                 # kijkt na wat het spel ook nakijkt
```

Zet de inhoud van die map in een nieuwe openbare repository, zet daar GitHub Pages aan (Settings, Pages, Deploy from a branch, `main`, map `/`), en geef het adres door: `eigenaar/naam`.

In het spel: Instellingen, "Bijwerken of iets toevoegen". Dit mag je invullen:

| Invoer | Waar het spel kijkt |
|---|---|
| `eigenaar/naam` | `https://eigenaar.github.io/naam/`, en lukt dat niet: raw.githubusercontent.com |
| `eigenaar/naam@v1.0.0` | precies dat label via jsDelivr, en lukt dat niet: raw.githubusercontent.com |
| `https://…/pack.json` of `…/stad.json` | die map |

Een eigen host mag ook, als hij https gebruikt en `access-control-allow-origin: *` meestuurt.

## Wat erin zit

```
pack.json      de lijst: verplicht
stad.json      naam, plek en venster van de stad: verplicht (docs/ENGINE.md, "Wat er in stad.json kan")
data/          de kaartbestanden uit de pijplijn
```

`pack.json`:

| Veld | Wat |
|---|---|
| `formaat` | `1` |
| `id` | kleine letters, cijfers en streepjes; niet de naam van een stad die bij het spel hoort |
| `naam`, `regio`, `maker` | gewone tekst, zonder opmaak |
| `versie` | bijvoorbeeld `1.0.0`; hoog hem op bij elke wijziging |
| `engineMin` | de laagste versie van de engine waar de stad mee werkt |
| `licentie`, `bronvermelding` | onder welke licentie de gegevens vallen en wie genoemd moet worden |
| `bestanden` | voor elk bestand `pad`, `grootte` in bytes en `hash`: de eerste 16 tot 64 tekens van de SHA-256 |

De lijst maak je niet met de hand: `uitgeven` rekent hem uit.

## Wat mag en wat niet

Een stad van een ander is niet te vertrouwen. Daarom laadt het spel alleen gegevens, en kijkt het alles na voordat er iets wordt opgeslagen (`game/engine/kern/bron/nakijken.js`).

- Soorten: `json`, `bin`, `png`, `jpg`, `jpeg`, `webp`, `glb`, `mp3`, `txt` en `md`. Geen html, svg, css of wasm.
- Grenzen: 25 MB per bestand, 300 MB en 6000 bestanden per stad, 4 MB voor de lijst.
- Paden blijven binnen de map: geen `..`, geen adres, geen schijfletter, geen verborgen bestanden.
- Grootte, controlegetal en de eerste bytes van elk bestand moeten kloppen. Klopt er één niet, dan wordt er niets geïnstalleerd en blijft de vorige versie staan.
- **Geen JavaScript.** Code naast `stad.json` (`stad.js`) blijft achter; de speler ziet dat er staat dat nagebouwde gebouwen kunnen ontbreken. Code tussen de gegevens keurt het pakket af. Uit `stad.json` verdwijnen de verwijzingen naar code en naar andere adressen.

Eigen code van een stad draait alleen als de maker van een starter die stad vertrouwt en meebouwt: haar `id` staat dan bij `vertrouwd` in `site/bronnen/<naam>.json`, en de code gaat bij het bouwen mee (`node tools/site.mjs --licht <naam> --stad-map <map>`). Tijdens het spelen wordt nooit code van elders geladen.

## Een nieuwe versie

Hoog `versie` in `stad.json` op, draai `uitgeven` naar dezelfde map en push. De map houdt haar `.git` en je eigen bestanden. Een speler krijgt de nieuwe versie aangeboden en haalt alleen de bestanden op die veranderd zijn. Bied je ook een vast label aan (`@v1.1.0`), maak dan een tag; een tag verander je daarna niet meer.

GitHub Pages geeft na een push nog hooguit tien minuten oude bestanden. Wie juist dan bijwerkt krijgt te zien dat een bestand niet klopt; de oude stad blijft gewoon werken en later lukt het wel.

## Waar je het neerzet

| Plek | Grenzen | Geschikt voor |
|---|---|---|
| GitHub Pages | site tot 1 GB; richtlijn 100 GB verkeer per maand | de eerste keus voor een stad |
| jsDelivr | weigert in de praktijk een repository boven 50 MB (gemeten december 2026: losse bestanden van de engine gaven 403); geen grens aan verkeer | alleen voor een kleine stad. Voor de engine en voor Nieuwegein is dit geen bruikbare uitwijk |
| raw.githubusercontent.com | bedoeld voor losse bestanden, vraagt bij drukte om rust | laatste uitwijk |

Bronnen: [grenzen van GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), [jsDelivr op GitHub](https://github.com/jsdelivr/jsdelivr#restrictions) (nagekeken in december 2026).

## Licentie van de gegevens

Wie een stad uitgeeft zorgt zelf dat de gegevens gedeeld mogen worden. Kaartgegevens van OpenStreetMap vallen onder de ODbL en vragen om naamsvermelding; BGT, BAG en AHN zijn vrij te gebruiken. `uitgeven` zet de bronnen uit `stad.json` in `pack.json`, `README.md` en `NOTICE`; vul aan wat ontbreekt.
