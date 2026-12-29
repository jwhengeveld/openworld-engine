# Besturing en controllers

Alles wat de speler doet, loopt over **acties**. Een actie heeft de naam van de toets waar zij op het toetsenbord onder zit (`KeyE`, `Space`, `ShiftLeft`), of is analoog: `gas rem op neer vuur richt zoomIn zoomUit`. Toetsenbord, aanraakknoppen en controllers geven dezelfde acties door; een spel ziet het verschil niet.

## De bestanden

| Bestand in `engine/kern/invoer/` | Wat |
|---|---|
| `padtabel.js` | Welke controller is het, en welk knopnummer zit op welke plek. |
| `pad.js` | Wie zit er vast, wat is er ingedrukt, welke werd het laatst gebruikt, wie speelt met welke. |
| `gevoelig.js` | Dode zone, stuurcurve, trekkers en draaisnelheid van het beeld. Alleen rekenwerk. |
| `indeling.js` | De gewone indeling per manier van bewegen. |
| `acties.js` | Van knop naar actie, met de indeling van het spel en de ruilingen van de speler. |
| `samen.js` | Samen op één scherm: elke controller zijn eigen auto. |
| `tril.js` | Trillen. |
| `focus.js` | Menu's bedienen met kruisje, stick en pijltjestoetsen. |
| `knopbeeld.js`, `knopbeeld.css` | Tekent de knoppen in beeld, in de vorm van de controller die in gebruik is. |

Bij de spellen horen `spellen/knoppen.js` (de tabel per spel), `spellen/scherm/controller.js` (het scherm Controller), `spellen/scherm/focuslagen.js` (welke schermen er zijn) en `spellen/scherm/padspel.js` (aansluiten, wegvallen, trillen bij wat er gebeurt).

## Plekken, geen letters

Een knop heet naar zijn plek: `onder rechts links boven`, `L R ZL ZR`, `LS RS`, `min plus`, `op neer naarlinks naarrechts`. A en B zitten op een Switch-controller andersom dan op een Xbox-controller. Schrijf daarom voor bevestigen en teruggaan `ja` en `nee`: die volgen het merk. De speler kan ze op het scherm Controller omdraaien.

Een losse Joy-Con telt als een dwars gehouden controller. Hij heeft geen trekkers en geen tweede stick: `voorLos()` in `indeling.js` zet gas en rem op de ronde knoppen. In een menu zijn die vier knoppen het kruisje zolang je SL vasthoudt.

## Eigen knoppen voor een spel

Een spel zonder eigen regels krijgt de gewone indeling. Een meegeleverd spel zet zijn afwijkingen in `KNOPPEN` in `spellen/knoppen.js`. Een spel uit een pakket geeft hetzelfde op in zijn `spel.js`:

```js
knoppen: {
  auto: {                          // lopen, kijker, zwemmen, auto, fiets, boot, reizen, tram, vliegen, drone, of alles
    id: 'taxi', naam: 'Taxi',      // id: ruilingen van de speler horen bij deze indeling
    k: {
      links: ['KeyX', 'Meter aan'],  // plek: [actie, uitleg]
      naarlinks: null,             // deze knop doet hier niets
    },
  },
},
```

Verder kan erin: `stick: 'loop' | 'stuur' | 'vlieg'`, en `alleen: true` als de gewone indeling helemaal niet geldt. De uitleg komt vanzelf in beeld en op het scherm Controller. Geef steeds hetzelfde object terug, geen nieuw per beeld.

## Toetsen in teksten

- In html: `<p data-uitleg="ja:Kiezen,nee:Terug"></p>` wordt een regel met knopplaatjes als er een controller in gebruik is.
- In een zin: `knopOf('E')` uit `acties.js` geeft de naam van de knop op dit apparaat.
- Schrijf nooit een vaste letter van een controller in een tekst.

## Menu's

De focuslaag werkt op gewone knoppen, velden en links. Een nieuw scherm hoeft er niets voor te doen als het een `<dialog>` is; een ander scherm meld je aan met `laag({ naam, el, terug })`. Een scherm kan bijsturen:

| Kenmerk | Betekenis |
|---|---|
| `data-begin` | Hier begint de aandacht. |
| `data-volg` | In deze keuzerij verandert links en rechts meteen de keuze. |
| `data-verder` | Op het scherm: selector van de knop die bevestigen indrukt als je op een gekozen keuze staat. |
| `data-tabs` | Op het scherm: selector van de tabbladen voor L en R. |
| `data-eerst` | Deze keuze pas maken bij bevestigen, omdat er een vraag of opnieuw laden achter zit. |
| `data-vrij` | Dit element slaat de aandacht over. |

Links en rechts veranderen een schuif, keuzelijst of keuzerij. Vasthouden herhaalt. Een keuzelijst en een tekstveld krijgen een eigen lijst en toetsenbord in beeld. Zolang een scherm alles overneemt, bereikt geen knop het spel, ook niet als hij bij het sluiten nog ingedrukt is.

## Trillen

`tril(sterk, zwak, ms, trekker)` met waarden van 0 tot 1. De speler stelt de kracht in of zet het uit. Een zachte tik onderbreekt nooit een harde klap.

## Testen zonder controller

- `node --test tools/test/los/controller.test.mjs` rekent de tabellen, het gevoel en de indelingen na.
- `node tools/test/rook.mjs --controller` speelt met een nepcontroller, loopt elk scherm af met alleen het kruisje en meldt wat onbereikbaar is.
- In de browserconsole: laad `tools/test/nepcontroller.js` en gebruik `nep.erbij('switch')`, `nep.stick(0, -1)`, `nep.druk('ZR', 500)`.

## Te voet: de camerastanden

`V` (controller: rechterstick indrukken, aanraken: Beeld) gaat te voet langs: achter je, over je schouder, uit eigen ogen, uit eigen ogen breed, uit eigen ogen met je lijf. Met een wapen in de hand is er geen stand met lijf. In een voertuig wisselt dezelfde toets tussen buiten en binnen. Vooruit is in elke stand de kant waar de camera naar kijkt.

Uit eigen ogen kijkt de muis direct (rauwe beweging waar de browser dat kan) en trek je sneller op en sta je sneller stil. `Z` (controller: kruisje omlaag) is hurken zolang je vasthoudt. Bij Instellingen: gevoeligheid van de muis, omhoog en omlaag omdraaien, beeldhoek en lichte loopdeining (uit bij 'Minder beweging'). Het rekenwerk staat in `engine/speler/kijkstand.js`, de muisvergrendeling in `engine/kern/invoer/muis.js`.
