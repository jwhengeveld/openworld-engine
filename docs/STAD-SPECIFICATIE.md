# Specificatie voor een uitgewerkte stad

Hiermee bestel je een gedetailleerde stad, bij een mens of bij een agent. Kopieer het deel onder de streep, vul in wat je weet en laat de rest leeg. Wat leeg blijft vraagt de uitvoerder, of hij kiest het gewone en zegt dat erbij.

Er is ook een vorm die een programma kan lezen: `specificatie.json`, met [schema](schema/specificatie.schema.json) en een [ingevuld voorbeeld](schema/specificatie.voorbeeld.json). De kopjes en de sleutels zijn dezelfde. Zet het bestand op `tools/uitwerking/<id>.specificatie.json`; dan staan je wensen als afvinkpunten bij de fasen:

```
python3 tools/stadstatus.py <id>
```

Eisen die het programma zelf kan zien (is de plek er, zijn er genoeg races) worden "ok" of "MIST". De rest staat er als "kijk": daar moet iemand naar kijken.

De uitvoerder werkt volgens [STAD-UITWERKEN.md](STAD-UITWERKEN.md); de opdrachttekst voor een agent staat in [STAD-AGENT.md](STAD-AGENT.md).

---

## 1. De stad

- **Naam en id** (`naam`, `id`; de id is kleine letters en streepjes en verandert nooit meer):
- **Opdrachtgever** (`maker`; beantwoordt vragen en keurt):
- **Voor wie** (`voor`; bijvoorbeeld inwoners, een school, een jubileum):

## 2. Gebied (`gebied`)

- **Midden** (`plek`: breedte, lengte):
- **Grootte** (`km`: breedte en hoogte in kilometers; twee bij twee is een goed begin):
- **Rand** (`rand`: `venster` is een rechthoek, `gemeente` is de gemeentegrens):

## 3. Detail per wijk (`wijken`)

| Niveau | Wat je krijgt |
|---|---|
| 1 | wat de kaart geeft: vorm, hoogte, daken, straten, water, bomen |
| 2 | nagelopen: daken, gevelsoort, groen en straatmeubilair kloppen op het oog |
| 3 | ook winkels en puien met de goede naam op de goede gevel |
| 4 | ook nagebouwde gebouwen en binnenruimtes |

| Wijk of straat (`naam`) | Niveau (`niveau`) | Let op (`let`) |
|---|---|---|
| | | |

## 4. Herkenbare plekken (`plekken`)

Tien of meer. Waar herkent een inwoner het aan?

| Plek (`naam`) | Waar (`waar`) | Uitwerking (`uitwerking`) | Herkenbaar aan (`herkenbaar`) |
|---|---|---|---|
| | | `kaart`, `gevel`, `nagebouwd` of `binnen` | |

## 5. Winkels (`winkels`)

- **Straten en centra die moeten kloppen** (`straten`):
- **Wat er niet in mag** (`weg`):
- **Wie levert of keurt de lijst** (`lijst`):

## 6. Openbaar vervoer (`ov`)

- **Lijnen die moeten rijden** (`lijnen`, bijvoorbeeld "tram 20", "bus 74"):
- **Bijzonderheden** (`let`: haltes, viaducten, stations):

## 7. Spellen (`spellen`)

- **Spellen die er zeker in moeten** (`vast`, met de id's uit `game/spellen/`):
- **Eigen spellen** (`eigen`): per spel naam, idee in twee zinnen, voor wie, en wanneer het gelukt is.

## 8. Toon en grappen (`toon`)

- **Toon** (`tekst`):
- **Grappen, bijnamen, verhalen die iedereen kent** (`grappen`):
- **Talen** (`talen`):

## 9. Wat niet mag (`niet`)

Bijvoorbeeld: een plek die gevoelig ligt, een naam die er niet in hoort, een grap die niet kan.

## 10. Bronnen (`bronnen`)

- **Mag** (`mag`; eigen foto's: waar staan ze?):
- **Mag niet** (`magNiet`):

Altijd verboden: beelden van Google, foto's van anderen zonder toestemming, logo's zonder toestemming, verzonnen feiten.

## 11. Klaar als (`oplevering`)

Meetbaar. Vul de getallen aan of laat de voorgestelde staan.

| Punt | Sleutel | Voorstel |
|---|---|---|
| herkenbare plekken met tekst | `plekken` | 10 |
| nagebouwde gebouwen | `nagebouwd` | 0 |
| titelbeelden | `titelbeelden` | 3 |
| straatraces | `races` | 3 |
| kartbanen | `kartbanen` | 3 |
| sterren | `sterren` | 10 |
| beelden per seconde op het afgesproken apparaat, drukste plek | `beeldenPerSeconde` | 30 |
| apparaat waarop dat gemeten wordt | `apparaat` | |
| grootte van het pakket in MB, hooguit | `megabytes` | 300 |

En altijd: elke fase van het draaiboek is afgetekend, de rooktest is goed, `nakijken` van het pakket geeft geen fouten, geen open vragen, en de opdrachtgever heeft elk spel gespeeld.

## 12. Extra afvinkpunten (`punten`)

Per fase van het draaiboek, bijvoorbeeld bij `water`: "de ophaalbrug bij de haven klopt van onderen".

## 13. Uitgeven (`uitgeven`)

- **Repository** (`repository`: `eigenaar/naam`, of leeg als het nog niet openbaar mag):
- **Licentie per onderdeel** (`licentie`):
- **In de lijst van anderen** (`openbaar`: ja of nee):

De uitvoerder zet niets online. Dat doet de opdrachtgever, of hij vraagt het er uitdrukkelijk bij.
