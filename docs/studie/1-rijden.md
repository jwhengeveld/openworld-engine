# 1. Rijden: auto, race, kart, motorgeluid, bandensporen, camera

Gelezen op 28-12-2026, alleen lezen, niets uitgevoerd. "Ons" = de map `game/` van deze repository.
Bestandsnamen zonder map slaan op de indeling van toen; die bestanden staan nu onder `game/engine/` en `game/spellen/`.
Repo-paden beginnen bij de map van elke bekeken repository (`eigenaar__naam`, zie `bronnen.md`).
**Kosten in beeldtijd en moeite zijn mijn schatting uit de code; er is niets gemeten of gespeeld.** Rijgevoel moet dus nog op het scherm getest worden.

## 0. Kort oordeel

- **Houden:** `motor.js` (beter dan elk motorgeluid in de MIT-repo's), het hele kartmodel in `kartrijden.js`, `rijmodel.js` (dat is overigens het trammodel, geen autofysica).
- **Vervangen:** het draai- en gripstuk van `carStep`, de achtervolgcamera in de auto, de bandensporen, en het denkwerk van de raceauto's.
- **Toevoegen (hebben we niet):** slipstream bij auto's, bijna-raak, geluid van tegenstanders en verkeer, windstrepen, stuurcurve en doorlopende trilling op de gamepad.
- **Beste bron:** EBonura__palermo-drive (MIT). Bijna alles daar past op onze velden `x/z/vx/vz/h`.
- **Niet gevonden:** in geen van de bekeken repo's vond ik met trefwoorden een raceauto-AI die echt inhaalt, een slipstream voor auto's of rubber-banding. Onze eigen kartcode is daar het beste voorbeeld van.

| Onderdeel | Advies |
|---|---|
| Autofysica | palermo-regels overnemen, eigen motor/bak/nitro/schade houden |
| Realistische stand | jev_fsd-model overnemen, alleen voor preset `realistisch` |
| Ophanging | eigen meting van de grond houden, veer van palermo |
| Botsingen | impulsformule van ocean-drive |
| Race-AI | zelf schrijven op basis van onze kart-AI plus rijlijn-idee |
| Motorgeluid | houden; verkeersstemmen van ocean-drive erbij |
| Bandensporen | ocean-drive overnemen |
| Camera | palermo-formules overnemen |
| Gamepad | jev_fsd-stukken overnemen |

## 1. Bandenmodel en drift

**Ons nu** (`player.js` 140-179):
- Draaisnelheid afgekapt op `grip / v * 1.22` (regel 168), handrem maal 1,65.
- Zijwaartse snelheid verdwijnt met `vs *= exp(-dt * latDrag)`, latDrag 7,2 (regels 169-170). Die afname kent geen bovengrens: bij hoge zijsnelheid levert de band onbeperkt kracht.
- De weggehaalde zijsnelheid is weg. Elke stevige bocht kost dus extra vaart, wat stroperig stuurt.
- Geen driftstand, geen hulp bij tegensturen, geen rem op doordraaien.
- Eén stap per beeld, met dt tot 0,05 s (`main.js`): het gedrag hangt licht af van de beeldsnelheid.

### 1a. Beste vondst: het "rollende bal"-model
`EBonura__palermo-drive/src/player/vehicle-sphere.js`, MIT, (c) 2026 Emanuele Bonura.
- `BASE` regel 25, soorten vanaf 26 (vrachtwagen 34, bus 35, hatchback 36), sturen 149-171, grip 173-196.
- Driftstand en invoer: `vehicle.js` 395-396 en 423-430; basisafstelling vanaf regel 54.

Kern:
```
slot     = lock / (1 + (v/12)^2)                     lock 0,72 rad
wNormaal = clamp(vf*tan(slot*stuur)/wielbasis, +-aGrip*0,95/max(|vf|,3))
grens    = tegensturen of los ? 0 : sstep(.52, 1.15, |slip|)
wDrift   = clamp(stuur*1,6*k*(1-.7*grens) - 0,9*slip*(tegen ? 1,6 : .6+.8*grens), +-2,8)
w       += (mix(wNormaal, wDrift, drift) - w) * min(1, 11*dt)
dv       = min(|vl|, min(|vl|*kG, aMax)*dt)          kG 10 -> 1,6 en aMax 12,5 -> 8,5 in drift
vl      -= teken*dv
vf      += min(0,85 * dv*|vl|/max(|vf|,1,5), dv)     zijsnelheid wordt vooruit
```
- `grens` is de tolbeveiliging: hoe dwarser de auto, hoe minder het stuur nog bijdraait, en tegensturen blijft altijd werken.
- Driftstand: gaat aan met de handrem (0,35 s vastgehouden) of bij slip > 0,42 rad zonder tegensturen; op 10/s, af 5/s.
- Handremtik geeft eenmalig 1,0 rad/s (regel 166). Voorwielen draaien zichtbaar tegen (171).
- Stuurdemping: 6,5/s opbouw, 10/s loslaten, 13/s omslaan.
- `pivot` 2,82 m laat de bus om de achteras draaien (regels 181-183): de neus zwaait wijd. Goed voor onze bussen.

**Omrekenen naar ons:** `th = h + PI/2`, `vl = -vs`, `slip = atan2(vs, vf)`, `stuur = -input.x`. Een positieve draai is in beide gevallen dezelfde kant op.
**Presets:** onze `HANDLING_PRESETS` (regels 7-13) blijven: `grip` schaalt kGrip en aGrip, `drift` schaalt wDrift en 1/kSlide.
**Nat:** vermenigvuldig kG en aMax met onze `(1 - .30*wet)`.
Kosten: verwaarloosbaar. Moeite: midden (circa 50 regels plus afstellen). **Techniek en code overnemen.**

### 1b. Gewichtsverplaatsing
- Ons: accelereren en remmen kantelen alleen het beeld, niet de grip.
- Idee uit jarvisar__citydriver2 `src/handling.js` 32-33 (geen licentiebestand gezien, **alleen idee**): laat de zijdelingse grens een paar tot twintig procent stijgen als er bij het insturen geremd wordt, en iets dalen bij vol gas. Zelf formuleren en afstellen.
- Moeite: klein, na 1a.

### 1c. Realistisch model voor één preset en voor AI
`BrendanH18__jev_fsd/static/js/sim/vehicle.js`, MIT, (c) 2026 Brendan Hallas.
- `dynamic` 616-680, `longCap` 746, `axleMu` 753, `fiala` 764, lage snelheid `kinematic` 592, waarden `CAR` 8-33.
- Fiala-band: `F = C*a - C^2*a^2/(3Fm) + C^3*a^3/(27Fm^2)`, volledig glijden vanaf `tan(a) = 3*Fm/C`.
- Asdruk met verplaatsing: `Fz_voor = m*(g*lr - ax*h)/L`; dwarsverplaatsing verlaagt de grip (12% minder bij dubbele last).
- Wrijvingscirkel per as, stap 0,01 s, onder 3 m/s kinematisch. Wegdek: droog 0,9, regen 0,55, sneeuw 0,25 (`sim/weather.js` 13-16).
- Beter dan ons: onderstuur, overstuur door remmen in de bocht en gladheid ontstaan vanzelf. Geen botslichaam of bibliotheek nodig.
- Nadeel: niet speels. Daarom alleen voor `realistisch`, niet als standaard.
- Let op: x/y met de achteras als referentie; omrekenen. De ingebouwde ABS en stabiliteitshulp zitten in `longCap`.
- Kosten: 2 tot 5 kleine stappen per beeld voor één auto, verwaarloosbaar. Moeite: midden.

### 1d. Vaste rekenstap
- Reken de auto in stappen van 1/120 s met een restant (accumulator), en interpoleer de tekening. palermo beperkt daarnaast de verplaatsing tot 0,35 m per botscontrole (`vehicle-sphere.js` 208), tegen door muren schieten.
- Doe `ground()` één keer per beeld en niet per deelstap: dat is bij ons de dure vraag.
- Moeite: klein tot midden.

## 2. Motorkracht en versnellingen

- Ons: trekkracht daalt lineair met de snelheid; de zes versnellingen zijn alleen voor geluid en teller (`player.js` 151-165).
- palermo `vehicle.js` 350: koppelkromme `r<.5: .7+.6r; r<.82: 1; daarna 1-.5*(r-.82)/.18`, met trekkracht per versnelling 9,2/7,0/5,2/4,0/3,1 m/s2 (regel 67-68), opschakelen bij 95% en 0,1 s geen trekkracht.
- Effect: je voelt het schakelen en optrekken heeft vorm. MIT, zie 1a. Kosten nihil. Moeite: klein.

## 3. Ophanging en carrosserie

- Ons: de hoogteveer wordt alleen door hobbels gevoed (regels 176-177); duiken en rollen zijn een simpele demping (rate 9, regel 179), dus zonder naveren.
- **Overnemen:** `EBonura__palermo-drive/src/player/vehicle-suspension.js` (26 regels), MIT.
  - `settleBody` regels 3-14: veer op rol en duik, frequentie 13 (lang voertuig 10, tweewieler 17), demping `1/(1+1,48*f*dt)`. Dit schiet licht door en blijft stabiel bij lange stappen.
  - `touchDown` regels 19-26: landing veert eerst in; vaartverlies `clamp((klap-8)*.04, 0, .30)`.
- Stoepranden: ocean-drive `sim.js` 568-580, een wiel dat meer dan 8 cm opstapt kost `1-0,9*stap` vaart en geeft een tik omhoog. MIT, (c) 2026 Prasenjit (StarKnightt).
- Kosten: nihil. Moeite: klein. Grootste zichtbare winst per regel code.
- Alleen als idee: NeuralVisionRacer laat elk wiel met 5 stralen voelen (`crates/splat-engine/src/wheels.rs` 1-20) tegen trillen op grove ondergrond. Voor ons te duur en niet nodig.

## 4. Botsingen

- Ons: drie cirkels, terugkaatsen met factor 1,25 (regel 172), en een willekeurige draai bij autobotsingen.
- **Overnemen:** `StarKnightt__ocean-drive/src/vehicles/sim.js` 581-609, MIT.
  - `J = -(1+e)*vn / (1/m + kn^2/I)`, `kn` = hefboom van het raakpunt; draai erbij `J*kn/I`.
  - Wrijving langs de muur afgekapt op `0,3*J` (regel 600). Kaatsing: muur 0,1, paal 0,2, auto 0,3 (39-40). Draai maximaal 3 rad/s.
  - Resultaat: een tik op de achterhoek draait de auto, een schampschot niet.
- Aanvulling: langs muren glijden. NeuralVisionRacer `drive.rs` 105 en 225-238 (Apache-2.0; het licentiebestand noemt geen naam van de houder) draait de neus met 4 rad/s per radiaal naar de muurlijn en maakt de zijgrip lichter. palermo doet iets vergelijkbaars op `vehicle-sphere.js` 98 en 131. Dit is het verschil tussen vastzitten en doorrijden in smalle straten.
- Kosten: alleen bij contact. Moeite: midden.

## 5. Tegenstanders

**Ons nu** (`race.js` 322-390):
- Mikt op het volgende punt binnen 16 m en remt pas als de neus scheef staat (regel 353). Geen vooruit remmen, geen rijlijn.
- Elastiek op verschil in **puntnummers** met ongelijke afstand, van 0,82 tot 1,24 (regel 351): merkbaar vals.
- Tegenstanders zien elkaar, het verkeer en de speler niet, en halen niet bewust in.
- `spelerPositie` (392) mengt meters en puntnummers: de getoonde plaats kan verspringen.

**Vergeleken:** bhanu2006-24__racing-game (`index.html` rond 494-545) is eenvoudiger dan ons. jawadall's `src/app/race/page.tsx` toont in mijn zoekslag geen tegenstanders. Niets om over te nemen.

**Aanpak (eigen code, ideeën uit esc5221__drive-game):** die repo heeft een MIT-bestand (bwchoi), maar afgesproken was alleen het idee over te nemen. Vindplaats `js/raceline.js` 14-60 en 103-140.
1. Route bij de start omzetten naar punten om de 2 m met booglengte `s`, wegbreedte en kromming `k`.
2. Rijlijn: schuif elk punt herhaald naar het midden van zijn buren, begrensd door de wegbreedte min 1 m. Daar enkele honderden rondes, eenmalig.
3. Snelheid: `v = sqrt(mu*g/|k|)`, daarna achteruit `v[i] <= sqrt(v[i+1]^2 + 2*rem*ds)` en vooruit hetzelfde met de trekkracht. Zij gebruiken remmen 8,8 en trekken 6,0 m/s2.
4. Rijden: stuurpunt op `5 + 0,4*v` meter vooruit, zoals onze `denkKart` (`kartrijden.js` 48).
5. Inhalen: zit er binnen `8 + 0,6*v` meter iemand voor je die langzamer is, kies dan de kant met de meeste ruimte, houd 2,2 m tussenafstand en blijf 1,5 s bij die keuze. Geen ruimte: volg op 0,8 s.
6. Verkeer telt als trage tegenstander in dezelfde regel.
7. Karakter per rijder: snelheid 0,93-1,02, remmoed, en af en toe een te late rem.
8. Elastiek op meters, zoals de karts: `clamp((sSpeler - sZelf)/260, -.07, .10)`. Nooit meer dan 10%.
9. Plaats bepalen met `ronde*lengte + s`.

- Laat tegenstanders in de buurt het model van 1a gebruiken en ver weg langs de lijn schuiven.
- Voorberekening: enkele milliseconden bij de start, spreidbaar. Per beeld: 3 tot 7 auto's, klein. Moeite: groot, maar dit bepaalt of de race leuk is.
- Bijvangst: dezelfde snelheidstabel levert een gekleurde ideale lijn als rijhulp (idee uit hetzelfde bestand, 274-312: groen, geel, rood naar benodigde remkracht).

## 6. Slipstream

- Geen bruikbare vondst in de repo's. **Eigen code hergebruiken:** `slipstroom` in `kartrijden.js` 45.
- Voor auto's schalen: 4 tot 22 m achter, minder dan 1,6 m opzij, boven 18 m/s, opladen in 1,2 s.
- Geleidelijk in plaats van een klap: luchtweerstand tot 35% lager en tot 6% meer topsnelheid, met windgeruis en lichte strepen als teken.
- Tegenstanders krijgen hetzelfde: dat maakt inhalen vanzelf mogelijk.
- Kosten: nihil. Moeite: klein.

## 7. Karts

- **Houden.** Vlakke driftlading (0,75 / 1,65 / 2,75 s), sprongetje, trucs, slipstream en AI zitten er al in, en ik vond niets beters in de MIT-repo's.
- Verbeteren met eigen middelen: inhaalregel (punt 5.5) in `denkKart`, die nu alleen `gevaar` ontwijkt; bandensporen, die nu bij karts uit staan (`fx.js` 15); geluid van de andere karts (zie 8b).
- Idee uit citydriver2 `src/drift.js` 18 en 41 (**alleen idee**): een keuze tussen drift vasthouden en drift aantikken, prettig voor jonge spelers en aanraakschermen.
- Moeite: klein per punt.

## 8. Geluid

### 8a. Eigen motor: houden
- `motor.js` rekent per cilinder met uitlaatlengte, ongelijke ontsteking, belasting, turbo en elf motortypen. palermo (`vehicle-audio.js`), ocean-drive, cconsta1 en raphael gebruiken eenvoudigere oscillatoren of lussen.
- esc5221 `js/engine-processor.js` gebruikt hetzelfde principe als wij; geen reden om te wisselen.
- Klein erbij: knetteren na gas los als reeksje, palermo `vehicle-audio.js` 117-126 (voorwaarde 154): 3 tot 6 ploffen van 50 ms, 50-180 ms uit elkaar, aflopend. MIT.

### 8b. Verkeer en tegenstanders horen
- Ons: er is één motorstem, van de speler. Rivalen, karts en verkeer maken geen motorgeluid.
- **Overnemen:** `StarKnightt__ocean-drive/src/audio/traffic.js` 1-57 en 81-140, MIT.
  - Vaste pool van 3 stemmen voor de dichtstbijzijnde auto's binnen 110 m, wisselen met een korte overgang.
  - Ontstekingstoon `toeren/30` (viercilinder) of `/15` (V8), laagdoorlaat die opent met belasting, bandengeruis.
  - Doppler: `1200*log2(343/(343-vr))` cent op alle bronnen.
  - Let op: hun Doppler gaat uit van een weg langs de z-as; bij ons het inproduct met de luisterrichting nemen.
- Tijdens races 4 stemmen, de dichtste rivaal eventueel met een tweede `motor.js`-node.
- Kosten: geluidsthread, per stem een handvol nodes; geen beeldtijd van betekenis. Moeite: midden.

### 8c. Mengen en banden
- Ons: één compressor op alles (`audio.js` 6). **Overnemen:** ocean-drive `src/audio/engine.js` 16-19: compressor (-20 dB, 2,5:1), begrenzer (-3 dB, 20:1), zachte afkapping met 2x oversampling. Voorkomt kraken bij crash plus motor plus muziek. Moeite: klein.
- Bandenpiep: ons gefilterde ruis klinkt snel als wind. palermo gebruikt een echte lus (`skid.wav`; het geluidsbestand zelf zit niet in onze kopie van de repo), volgens `assets/CREDITS.md` regel 29 CC0, van Landeplage via Kenney's Starter Kit Racing. Formule op `vehicle-audio.js` 163: `clamp((|slip|-.1)*3) * clamp(v/8) * (drift ? 1 : .35)`. Bron bij overname zelf nog nalopen. Moeite: klein.

## 9. Bandensporen, rook, stof

- Ons (`fx.js` 3 en 15): 500 stukken, alleen de achterwielen van de speler, vaste breedte, oude sporen verdwijnen in één keer, en bij elk nieuw stuk gaan de hele buffers naar de videokaart.
- **Overnemen:** `StarKnightt__ocean-drive/src/vehicles/skids.js`, MIT.
  - Ring van 2000/800/300 stukken naar kwaliteit, tijdstip per hoekpunt, 60 s uitdoven in de shader, zachte rand (`smoothstep(.55,1,|rand|)`, regel 59).
  - `LOOK` regel 14: kleur, dekking, breedte en tussenafstand per ondergrond; vlekkerig rubber (23).
  - Spoor breekt bij stoeprand, sprong > 2,5 m of ander wegdek (115).
  - Alleen nieuwe stukken uploaden met `addUpdateRange` (125).
  - Sleutel per voertuig en wiel: ook voor rivalen, karts en verkeer, in één tekenopdracht.
- **Shader:** wij hebben in `mat.js` 140 een eigen vertaler (`Vrij`) die GLSL met `main` omzet. `gl_VertexID` wordt daar ondersteund; of de `%`-berekening en het eigen mengen (`CustomBlending`) goed doorkomen is niet getest.
- Extra: doorslippen op de plaats bouwt één donkere vlek op in plaats van stapels, `1-exp(-.16*slip*last*dt)`; NeuralVisionRacer `tire_marks.rs` 190-218, Apache-2.0 (Rust, dus overschrijven naar JS).
- Rook: palermo `vehicle-smoke.js` (56 wolkjes, één upload) is zuinig, maar gebruikt Points; die zijn op WebGPU lastig groter dan 1 pixel te tekenen. Houd onze instanties en vervang `splice`/`shift` op de lijst door een vaste ring.
- Kosten: lager dan nu. Moeite: klein tot midden.

## 10. Camera en snelheidsgevoel

**Ons nu** (`player.js` 193-200):
- Volgt de neus van de auto, pas na 1,1 s zonder camera-invoer. In een drift zie je daardoor weinig van de zijkant.
- Schudden is `Math.random()` per beeld (197): ruis die met de beeldsnelheid verandert.
- Kijkhoek op twee plekken: `setFov` en nog eens tot +9,5 en +4,5 in `view.js` 27.
- Geen rol in bochten, geen wegtrilling.

**Overnemen:** palermo `src/player/vehicle.js` 872-900, MIT.
- Richting: 65% naar de rijrichting toe, `sstep(4,10,v)`, volgsnelheid 5/s.
- Kijkhoek: `basis + 11*snelheid + 10*nitro + 6*tik` met 7/s; de nitrotik dooft met 2,8/s.
- Schudden: `trauma^2*.45` als som van sinussen (41/67, 53/79, 47/71 rad/s), trauma dooft 1,6/s.
- Wegtrilling: `(.006 + .028*snelheid^2) * (1 + 1,6*nitro)`, stopt in de lucht.
- Rol: `clamp(-w*.016, +-.05)` met 8/s.
- Cockpit meeschalen met de kijkhoek (regel 910), zodat het dashboard niet uitrekt.
- Arm: bij een muur direct inkorten, langzaam terug: ocean-drive `camera.js` 20 (1,5/s).
- Zet alles op één plek en haal de extra kijkhoek uit `view.js` weg. Maak schudden instelbaar, met uit als keuze (wagenziekte).
- Kosten: nihil. Moeite: klein. Samen met 3 de snelste winst.

**Windstrepen:** hebben we niet. neon-velocity (`index.html` 455 en 646) maakt per streep een los object: idee goed, uitvoering niet. Beter: één geïnstantieerde set van 60 tot 100 dunne strepen rond de camera, langs de rijrichting, zichtbaar vanaf circa 28 m/s en bij nitro of slipstream. Eén tekenopdracht. Moeite: klein. Geen bewegingsonscherpte over het hele beeld: duurder en vaak hinderlijk.

## 11. Bijna-raak

- Ons: niet aanwezig (gezocht op `near miss` en `rakelings`).
- **Detectie overnemen:** palermo `src/traffic/close-call.js` (16 regels), MIT: tussenruimte 0,55 tot 1,2 m, met een vlugge voortoets per as. Voor ons als rechthoek in plaats van cirkel, want met onze lange bussen klopt een cirkel niet.
- **Beloning overnemen:** `salmanoo0__twelve-oclock/index.html` 3803-3807, MIT, (c) 2026 slmn_0x: `9 * nabijheid(1..3) * min(5, reeks)`, pot tot 900, 4,5 s tussen twee, botsen betaalt de helft.
- Voorwaarden toevoegen: zelf boven 14 m/s, verschil boven 7 m/s, elke auto één keer (idee uit citydriver2 `src/stunt-chain.js` 33-54).
- Geef er nitro voor, plus suizen en een korte trilling. In een schoolomgeving liever "Net langs!" dan geld.
- Kosten: alleen auto's in de buurttegel. Moeite: klein.

## 12. Gamepad

- Ons (`input.js` 5-13): dode zone, analoge pedalen en losse trillingen zijn goed. Er is geen stuurcurve, geen eigen knopindeling, geen herkenning van het soort pad.
- **Overnemen:** `BrendanH18__jev_fsd/static/js/ui/gamepad.js`, MIT:
  - `steerCurve` 49-54: `.35x + .65x^3`, fijn rond het midden en toch volle uitslag.
  - `padFamily` 189: juiste knopnamen voor Xbox, PlayStation en Nintendo.
  - Trilling op de trekkers waar dat kan (484-486).
- Racestuur met pedalen inleren: `ui/wheel.js` 34 en 66. Leuk extraatje.
- Neutrale stand eisen na menu of opnieuw verbinden (idee citydriver2 `src/gamepad.js` 57), zodat de auto niet wegschiet.
- Zelf toevoegen: doorlopende trilling uit slip en wegdek, elke 100 ms ververst.
- Kosten: nihil. Moeite: klein.

## 13. Aanbevolen volgorde

1. Camera, veer en gamepadcurve (10, 3, 12): direct voelbaar, weinig risico.
2. Rijmodel met vaste stap (1a, 1d, 2) achter een schakelaar, zodat oud en nieuw te vergelijken zijn.
3. Sporen, mengen, verkeersgeluid (9, 8).
4. Race-AI met slipstream en bijna-raak (5, 6, 11).

Voor een herbruikbare motor: zet de autofysica in een los bestand zonder three.js en zonder scherm, met `grond(x,z)`, `botsing()` en `invoer` als argumenten. ocean-drive doet dat met `sim.js`; het is dan in Node te testen en bruikbaar voor speler, rivalen en elke stad.

## 14. Top 10 (effect per moeite)

| # | Wat | Waarvandaan | Moeite |
|---|---|---|---|
| 1 | Camera: rijrichting, sinus-schudden, wegtrilling, rol, nitrotik | palermo `src/player/vehicle.js` 872-900 | klein |
| 2 | Rijmodel met begrensde grip, driftstand, tolbeveiliging | palermo `src/player/vehicle-sphere.js` 25, 149-196 | midden |
| 3 | Veer op rol en duik, landing | palermo `src/player/vehicle-suspension.js` 3-26 | klein |
| 4 | Bandensporen voor alle voertuigen | ocean-drive `src/vehicles/skids.js` | klein-midden |
| 5 | Stuurcurve, padherkenning, slip-trilling | jev_fsd `static/js/ui/gamepad.js` 49, 189, 484 | klein |
| 6 | Bijna-raak met reeks en nitro | palermo `src/traffic/close-call.js`; twelve-oclock `index.html` 3803-3807 | klein |
| 7 | Slipstream voor auto's plus windstrepen | ons `kartrijden.js` 45, eigen code | klein |
| 8 | Race-AI: rijlijn, vooruit remmen, inhalen, eerlijk elastiek | eigen code op `kartrijden.js` 48; idee esc5221 `js/raceline.js` | groot |
| 9 | Verkeer en rivalen hoorbaar, begrenzer | ocean-drive `src/audio/traffic.js`, `src/audio/engine.js` 16-19 | midden |
| 10 | Botsingen met hefboom | ocean-drive `src/vehicles/sim.js` 581-609 | midden |

Daarna: jev_fsd-bandenmodel voor `realistisch`, koppelkromme per versnelling, bandenpiep als CC0-lus.

## 15. Niet doen

- Geen volledige natuurkundemotor (Rapier, cannon) of vier stralen per wiel op 240 Hz: veel grondvragen in een hele stad, en minder speels.
- `motor.js` niet vervangen door een synth uit de repo's.
- Motoropnames uit twelve-oclock (`recordedMotor`, regels 2536-2551) niet gebruiken: herkomst van de opnames is niet vastgesteld.
- Geen code uit de alleen-idee-repo's (esc5221, jarvisar, Thimira, mauriciopoppe, rabiyajeh, shubham8111).
- Geen elastiek boven 10% en niet op puntnummers.
- Geen los object per streep of spoor (zoals neon-velocity en jawadall doen).
- Niet alles tegelijk omzetten: het rijgevoel is dan niet meer te herleiden.

## 16. Wat ik niet (volledig) heb bekeken

- Niet geopend: de bronbestanden van Thimira-Hansana, rabiyajeh, shubham8111 en mauriciopoppe (alleen meegenomen in een zoekslag op trefwoorden).
- Alleen vluchtig, met zoekopdrachten: cconsta1, lianeheidemann, raphaelaxiom, jawadall, Saikat141. Daar kan nog een klein idee in zitten.
- Voor het onderdeel verkeer: palermo `src/traffic/passing-line.js` (MIT) legt een lijn langs geparkeerde auto's via het goedkoopste pad over een raster.
- ben-gibbons-github__webgl-cyberpunk-city bevat alleen een licentie en leesmij, geen code.
- Licentie van losse geluids- en modelbestanden is alleen bekeken waar het hierboven staat. Bij palermo dekt de MIT-licentie volgens de README (regel 97) de broncode, niet de assets en kaartdata.
