# Het aanbod: goedgekeurde steden en spellen

`aanbod.json` in de hoofdmap is de lijst van steden en spellen die de maker van het spel heeft goedgekeurd. Het spel haalt die lijst zelf op en laat zien wat er nog niet op het apparaat staat. Kiest de speler iets, dan haalt het spel het pakket op, kijkt het na en bewaart het, precies zoals bij een pakket dat iemand zelf toevoegt ([STADSPAKKET.md](STADSPAKKET.md)).

Het aanbod komt náást het vrije toevoegen. "Stad of spel van iemand anders toevoegen" met `eigenaar/naam` blijft werken zoals het was; daar is geen goedkeuring voor nodig.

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
      "pakket": "jwhengeveld/openworld-nieuwegein"
    }
  ]
}
```

| Veld | Wat |
|---|---|
| `formaat` | `1`. Verplicht |
| `pakketten` | één lijst, hooguit 120 regels. De volgorde is de volgorde in het spel |
| `soort` | `stad` of `spel`. Staat er nog geen spel in, dan zie je in het spel ook niets van spellen. Een soort die het spel niet kent slaat het over, de rest blijft werken: zo breekt een oudere app niet als er later een soort bijkomt |
| `id` | dezelfde id als in `pack.json` van het pakket. Staat daar een andere, dan is de regel niet te kiezen |
| `naam`, `regio`, `beschrijving` | gewone tekst. Het spel toont ze altijd als tekst, nooit als html; een regel met `<` of `>` valt weg |
| `beschrijvingen` | de beschrijving in andere talen: `{ "en": "…" }` |
| `pakket` | waar het pakket staat: `eigenaar/naam` (een repository op GitHub, met `@v1.2.0` voor een vast label), of het adres met https van een map waar `pack.json` in staat |

De **versie** en de **grootte** staan er met opzet niet in: die leest het spel uit `pack.json` van het pakket zelf. Een nieuwe versie van een stad vraagt dus geen wijziging hier.

Het schema voor je editor staat in [`schema/aanbod.schema.json`](schema/aanbod.schema.json). `node --test tools/test/los/aanbod.test.mjs` kijkt het bestand na tegen het schema en tegen de regels van het spel; draai dat voor je pusht.

## Wat een speler ziet

- **In de keuzelijst met steden** (startscherm en Instellingen) staat elke goedgekeurde stad die er nog niet is als "… ophalen…". Dat opent het venster met naam, maker, versie en grootte; pas na "Toevoegen" wordt er iets opgehaald.
- **Bij Instellingen**, "Bijwerken of iets toevoegen", staat onder de pakketten die er al zijn wat er goedgekeurd is en nog niet op het apparaat staat, steden en spellen.
- **In het venster "Stad of spel toevoegen"** staat het aanbod bovenaan, onder "Goedgekeurd door de maker van het spel", boven de lijsten van anderen.
- **In de lichte Android-app** (zonder steden erin, zie [BOUWEN.md](BOUWEN.md)) is het aanbod het eerste scherm: kies een stad, bouw een eigen plaats, of voeg iets van iemand anders toe.

Een stad die al bij het spel hoort (`game/steden/steden.json`) of al is opgehaald, staat niet nog een keer in de lijst. Een opgehaalde stad werkt bij zoals elk pakket: staat er in haar `pack.json` een hoger nummer, dan biedt het spel de nieuwe versie aan.

## Waar het spel het haalt, en wat er mis kan gaan

1. `https://raw.githubusercontent.com/jwhengeveld/openworld-engine/main/aanbod.json`
2. lukt dat niet: `https://jwhengeveld.github.io/openworld-engine/aanbod.json`, de kopie die `tools/site.mjs --licht pages` bij het uitbrengen op de site zet.

Het bestand mag hooguit 64 kB zijn en wordt nagekeken voordat er iets van in beeld komt (`game/engine/kern/bron/aanbod.js`). Een regel die niet deugt valt weg, de rest blijft. Is er geen internet of is het bestand kapot, dan gebruikt het spel het antwoord van de vorige keer, en is dat er niet, dan is het aanbod leeg. Het spel zelf werkt in alle gevallen gewoon door.

Het aanbod zegt alleen wáár een pakket staat. Wat er binnenkomt wordt daarna nagekeken zoals elk pakket: grootte, controlegetal en inhoud van elk bestand. Goedkeuren betekent dus: jij staat in voor de maker van dat pakket. Code in een pakket kan alles wat het spel kan; zet alleen pakketten in het aanbod van iemand die je vertrouwt.

Een starter met `"pakketlijst": "uit"` (`site/bronnen/<naam>.json`) toont ook het aanbod niet.

## Op de Switch

De [Switch-versie](../switch/README.md) leest hetzelfde aanbod, maar neemt alleen `soort: "stad"`. Een stad is er te kiezen als in haar repository `switch/lijst.json` en `switch/world.bin` staan; `node tools/compileer.mjs uitgeven <stad> <map>` zet die erbij. Ze horen niet in `pack.json`. Het pakket moet voor de Switch als `eigenaar/naam` of op `raw.githubusercontent.com` of `github.io` staan.

## Proberen zonder te pushen

`?aanbod=<adres>` in het adres van het spel, of `<meta name="aanbod" content="…">` in de pagina, laat het spel een ander bestand lezen. Dat mag alleen een adres op de eigen host of op de eigen computer zijn. De proefserver geeft het bestand uit de hoofdmap:

```
node tools/serve.mjs
http://localhost:8080/?aanbod=aanbod.json
```

Een stad die al bij het spel hoort zie je daar niet in de lijst; zet er om te proberen een pakket bij dat je nog niet hebt.
