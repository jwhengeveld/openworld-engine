# Het aanbod: goedgekeurde landen, steden, spellen en uitbreidingen

Engels: [en/CATALOGUE.md](en/CATALOGUE.md).

`aanbod.json` in de hoofdmap is de lijst van landen, steden, spellen en uitbreidingen die de maker van het spel heeft goedgekeurd. Het spel haalt die lijst zelf op en laat zien wat er nog niet op het apparaat staat. Kiest de speler iets, dan haalt het spel het pakket op, kijkt het na en bewaart het, precies zoals bij een pakket dat iemand zelf toevoegt ([STADSPAKKET.md](STADSPAKKET.md)).

Het aanbod komt náást het vrije toevoegen. "Zelf toevoegen via GitHub" met `eigenaar/naam` blijft werken zoals het was; daar is geen goedkeuring voor nodig.

## Iets toevoegen of weghalen

Pas `aanbod.json` aan, leg vast en push naar `main`. Meer is er niet nodig: geen nieuwe versie van het spel, geen nieuwe app en geen bouw van de site. GitHub geeft het nieuwe bestand na hooguit een paar minuten; het spel vraagt het hooguit eens per tien minuten opnieuw.

```json
{
  "formaat": 1,
  "pakketten": [
    {
      "soort": "stad",
      "id": "nieuwegein",
      "naam": "Nieuwegein",
      "regio": "Utrecht, NL",
      "beschrijving": "Heel Nieuwegein op ware grootte.",
      "beschrijvingen": { "en": "All of Nieuwegein at full scale." },
      "pakket": "jwhengeveld/openworld-nl-nieuwegein"
    }
  ]
}
```

| Veld | Wat |
|---|---|
| `formaat` | `1`. Verplicht |
| `pakketten` | één lijst, hooguit 400 regels. Bij een korte lijst is dit de volgorde in het spel; vanaf negen steden staan ze per land, op naam, met een zoekveld erboven |
| `soort` | `land`, `stad`, `spel` of `uitbreiding`. De id van een land is `land-` met de landcode erachter ([LANDEN.md](LANDEN.md)). Staat er nog geen spel in, dan zie je in het spel ook niets van spellen. Een soort die het spel niet kent slaat het over, de rest blijft werken: zo breekt een oudere app niet als er later een soort bijkomt |
| `id` | dezelfde id als in `pack.json` van het pakket. Staat daar een andere, dan is de regel niet te kiezen |
| `naam`, `beschrijving` | gewone tekst. Het spel toont ze altijd als tekst, nooit als html; een regel met `<` of `>` valt weg |
| `regio` | de streek en dan de landcode van twee hoofdletters: `Utrecht, NL`, `Massachusetts, US`, of alleen `DK`. Het spel maakt er de naam van het land van, in de taal van de speler, en zet de steden per land bij elkaar. Zonder landcode komt een stad onder Overig |
| `beschrijvingen` | de beschrijving in andere talen: `{ "en": "…" }` |
| `volwassen` | `true` als het voor 18 jaar en ouder is. Zolang het kinderslot erop zit, is de regel nergens te zien. Zet dit gelijk met `leeftijd` in `pack.json` van het pakket |
| `pakket` | waar het pakket staat: `eigenaar/naam` (een repository op GitHub, met `@v1.2.0` voor een vast label), of het adres met https van een map waar `pack.json` in staat |

De **versie** en de **grootte** staan er met opzet niet in: die leest het spel uit `pack.json` van het pakket zelf. Een nieuwe versie van een stad vraagt dus geen wijziging hier.

Het schema voor je editor staat in [`schema/aanbod.schema.json`](schema/aanbod.schema.json). `node --test tools/test/los/aanbod.test.mjs` kijkt het bestand na tegen het schema en tegen de regels van het spel; draai dat voor je pusht.

## Wat een speler ziet

- **De eerste keer** kiest een speler in vier stappen: een land, een stad, een spel en extra's. Elke stap laat het aanbod zien, en daaronder wat anderen op GitHub hebben gezet. Later staat dit scherm onder Beheer, en op `…/spel/?begin`.
- **In het beheerscherm** (Instellingen, of de stadsnaam op het startscherm) staat op de tab Landen, Steden, Spellen of Uitbreidingen wat goedgekeurd is en er nog niet is, met de grootte en "Ophalen". Pas na "Toevoegen" wordt er iets opgehaald.
- **In het venster "Toevoegen via GitHub"** staat het aanbod bovenaan, boven de lijsten van anderen.
- **In de lichte Android-app** (zonder steden erin, zie [BOUWEN.md](BOUWEN.md)) is de tab Steden van dit scherm het eerste wat je ziet: ophalen begint meteen en daarna start het spel in die stad.

Een stad die al bij het spel hoort (`game/steden/steden.json`) of al is opgehaald, staat niet nog een keer in de lijst.

## Bijwerken gaat vanzelf

Wat uit het aanbod komt werkt zichzelf bij. Het spel kijkt hooguit eens per uur, op het beginscherm of in het menu, bij elk pakket op het apparaat of er in `pack.json` een hoger nummer staat. Zo ja, dan haalt het de gewijzigde bestanden op en zet ze klaar. Bij de volgende start doet de nieuwe versie mee; onder een spel dat loopt verandert niets. Dit werkt gelijk op het web, Android, Mac en Windows.

- Wat de speler heeft uitgezet blijft uit.
- Lukt het ophalen niet, of klopt een bestand niet, dan blijft de oude versie staan.
- Op een mobiele verbinding of met databesparing haalt het spel vanzelf alleen pakketten tot 5 MB op.
- Een pakket met eigen code dat niet in het aanbod staat gaat nooit vanzelf mee. Het beheerscherm meldt dan dat er iets nieuws is, en de speler kiest.
- "Alles bijwerken" in het beheerscherm doet alles meteen.

## Een stad delen

Elke stad heeft een eigen adres. In het beheerscherm staat bij elke stad "Deel link"; je kunt hem ook zelf maken:

| Soort stad | Adres |
|---|---|
| uit het aanbod of bij het spel | `…/spel/?stad=berlijn` |
| van iemand anders, niet in het aanbod | `…/spel/?pakket=eigenaar/naam` |
| in de browser gebouwd | `…/spel/?plek=52.5163,13.3777&naam=Berlijn` |

`…/spel/` is `https://jwhengeveld.github.io/openworld-engine/spel/`, of het adres van je eigen site. Staat de stad nog niet op het apparaat van wie de link opent, dan ziet die eerst welke stad het is, van wie en hoe groot. Na "Ophalen en spelen" begint het spel er meteen. Een `id` uit het aanbod is dus een vast adres: verander hem niet meer als er links rondgaan.

## Waar het spel het haalt, en wat er mis kan gaan

1. `https://raw.githubusercontent.com/jwhengeveld/openworld-engine/main/aanbod.json`
2. lukt dat niet: `https://jwhengeveld.github.io/openworld-engine/aanbod.json`, de kopie die `tools/site.mjs --licht pages` bij het uitbrengen op de site zet.

Het bestand mag hooguit 256 kB zijn en wordt nagekeken voordat er iets van in beeld komt (`game/engine/kern/bron/aanbod.js`). Een regel die niet deugt valt weg, de rest blijft. Is er geen internet of is het bestand kapot, dan gebruikt het spel het antwoord van de vorige keer, en is dat er niet, dan is het aanbod leeg. Het spel zelf werkt in alle gevallen gewoon door.

Het aanbod zegt alleen wáár een pakket staat. Wat er binnenkomt wordt daarna nagekeken zoals elk pakket: grootte, controlegetal en inhoud van elk bestand. Goedkeuren betekent dus: jij staat in voor de maker van dat pakket. Code in een pakket kan alles wat het spel kan; zet alleen pakketten in het aanbod van iemand die je vertrouwt.

Een starter met `"pakketlijst": "uit"` (`site/bronnen/<naam>.json`) toont ook het aanbod niet.

## Op de Switch

De [Switch-versie](../switch/README.md) leest hetzelfde aanbod, maar neemt alleen `soort: "stad"`, `"land"` en `"uitbreiding"`. Bij een land en een uitbreiding leest ze `switch/lijst.json` met kleuren en keuzes, geen code (zie de README van de Switch-versie). Een stad is er te kiezen als in haar repository `switch/lijst.json` en `switch/world.bin` staan; `node tools/compileer.mjs uitgeven <stad> <map>` zet die erbij. Ze horen niet in `pack.json`. Het pakket moet voor de Switch als `eigenaar/naam` of op `raw.githubusercontent.com` of `github.io` staan.

## Proberen zonder te pushen

`?aanbod=<adres>` in het adres van het spel, of `<meta name="aanbod" content="…">` in de pagina, laat het spel een ander bestand lezen. Dat mag alleen een adres op de eigen host of op de eigen computer zijn. De proefserver geeft het bestand uit de hoofdmap:

```
node tools/serve.mjs
http://localhost:8080/?aanbod=aanbod.json
```

Een stad die al bij het spel hoort zie je daar niet in de lijst; zet er om te proberen een pakket bij dat je nog niet hebt.
