# 3. Vliegen, vliegtuigmodel, camera's, fotostand, lucht en weer

Gelezen, niets uitgevoerd. "Berekend" en "schatting" staan erbij waar iets niet gemeten is.
Bestandsnamen zonder map slaan op de indeling van toen; die bestanden staan nu onder `game/engine/` en `game/spellen/`. Afkortingen voor de bekeken repo's:

| Kort | Repo | Licentie (LICENSE gelezen) |
|---|---|---|
| SIN | zz85__slop-singapore | MIT, Mr.doob |
| NY | mrdoob__slop-newyork | MIT, Mr.doob |
| UTR | bertt__slop-utrecht | MIT, Mr.doob |
| EDE, TOR | rolandsmeenk__ede-in-3d, johnfewell__slop-toronto | MIT, Mr.doob + John Fewell |
| SF | unable12__slop-sanfrancisco | MIT, Mr.doob + Kamil (@unable0_) |
| TAIL | felixpy__tailfin | MIT, Felix Yang (alleen de code; zie §4) |
| OSF | jeanjerome__OpenSkyFlight | MIT, jeanjerome (alleen de code; zie §4) |

## 1. Waarom ons vliegen niet fijn is (`vliegtuig.js`)
1. **Links en rechts zijn omgedraaid.** Regel 187-189: `targetRoll = -input.x*.95` en `h += -sin(roll)*turn*dt`.
   D of → geeft `input.x = +1` (input.js:10), dus h stijgt. Bij h=0 vlieg je naar +x, is rechts +z, en stijgende h gaat
   naar -z: links. De auto en de fiets doen het goed (player.js:166 en 182). Nagerekend, niet gespeeld.
   Herstel: `targetRoll = input.x*.95` en de regel voor h laten staan. Helling en bocht draaien dan samen om.
2. **Pijltjes doen twee dingen.** `input.y` bevat ook ↑/↓ (input.js:10) en `pitchKey` is ↑-↓. Dus ↑ is klimmen én vol gas,
   ↓ is duiken én remmen. De hulptekst (ui.js:114) belooft W/S gas en ↑/↓ klimmen.
3. **De muis komt nooit terug.** Regel 192: zonder toets is de neusstand `-pl.pitch*.9`, en `pl.pitch` telt alle muisbeweging op
   (player.js:187). Na één beweging blijft het toestel klimmen of duiken. `startPlane` zet `pl.pitch` niet op 0, en
   `setView` zet hem op -.12 (view.js:9): dan klimt het toestel uit zichzelf met ongeveer 4° (berekend). Muis opzij doet niets.
4. **Gamepad:** linkerstick omhoog is gas, neus alleen via de optellende rechterstick. Geen vliegindeling.
5. **Geen vluchtgevoel:** snelheid schuift naar een doelwaarde; geen zwaartekracht, energie, overtrek, start, landing of
   botsing met gebouwen. De grond geeft een stuiter met vonken.
6. **Draaivolgorde fout:** `rotation.set(roll, h, pitch, 'YXZ')` kantelt om de horizontale as in plaats van om de romp, zodat de neus
   bij klimmen in een bocht opzij wegdraait. Neus is +X, dus het moet `'YZX'` zijn.
7. **Camera** (283-299): horizon kantelt nooit, geen zoom of rondkijken, één volgstand en een cockpit zonder cockpit.
8. **Naverbrander:** `fc.scale.y` maakt de vlam dikker, niet langer; de kegel ligt langs x.

De punten 1, 2, 3, 6 en 8 zijn samen een paar regels en moeten als eerste.

## 2. Vliegmodel
### 2a. Gevoel op toetsen: TAIL `AttitudeAxis` (beste vondst voor toetsenbord)
- **Vindplaats:** TAIL `src/simulation/attitude-axis.ts:17-75`, waarden `src/config/flight-profiles.ts` (LIGHT_CRUISE rond 225-270).
- **Beter dan de onze:** wij lerpen naar een vaste hoek. Hier heeft de as een hoek, een draaisnelheid en een grens op de versnelling.
  Een tik geeft een kleine correctie, vasthouden geeft volle uitslag, en terugsturen gaat meteen snel.
- **Kern, in stappen van 1/120 s:**
  ```
  t = min(1, (vastgehouden + h/2) / ramp);  gezag = .38 + .62*t*t*(3-2t)
  herstel = clamp(-as*hoek / 8°, 0, 1)            // tegen de helling in: direct volle snelheid
  maxRate = rate * max(gezag, herstel);  doel = as * maxHoek
  gewenst = clamp((doel - hoek)*gain, ±maxRate)
  drate   = clamp(damp(p, gewenst, 1/lag, h) - p, ±versnelling*h)
  hoek   += (p + p_nieuw)/2 * h
  ```
  Loslaten: met `autoLevel` terug naar 0 op 78% van de snelheid; zonder houdt hij `hoek + p|p|/(2a)` vast (remweg vooruit berekend).
- **Waarden klein toestel:** rol 30° max, 22°/s, 88°/s², ramp .52, gain 3,2, lag .068. Neus +27/-21°, 22°/s, 76°/s², ramp .48,
  gain 3,4, lag .075. Factor voor traag/gewoon/vlug: .7 / 1 / 1,25.
- **Voor ons (eigen voorstel, nog af te stellen):** sport rol 55°, 95°/s, 380°/s², ramp .30; jet 65°, 130°/s; dubbeldekker 50°, 80°/s.
- **Kosten:** verwaarloosbaar. **Moeite:** klein.

### 2b. Gecoördineerde bocht: TAIL `lateral-control.ts:60-88`
- Bochtsnelheid = `9,81 * (1/cos helling) * sin(helling) / max(45, v)`, dus g·tan(helling)/v. Richtingsroer: pedaal gedempt 8/s,
  neusuitslag 5/s, `roer = .18*rolroer + .65*pedaal`.
- **Let op de schaal:** echt gevlogen geeft 45° bij 45 m/s een straal van ruim 200 m. Wij draaien nu op ongeveer 40 m.
  Voorstel: maal 2 (straal ongeveer 100 m), als één instelbaar getal per toestel. Berekend, niet gespeeld.
- **Moeite:** klein.

### 2c. Energie, overtrek, starten en landen: SIN `js/jet-flight.js` (307 regels, zuivere JS zonder three)
- **Beter dan de onze:** alles wat bij §1.5 ontbreekt zit erin, plus een test (`tests/jet-flight.test.mjs`).
- **Kern (225-285):**
  ```
  rolsnelheid = rol * 3,4 * clamp((v-20)/80, .25, 1)
  n0 = cos(klim);  met assist: n0 = cos(klim)/max(.5, cos helling)       // hoogte vanzelf vasthouden in de bocht
  assist, geen rol, |helling| < .45: helling -= helling*min(1, 1,4h)     // vanzelf recht
  nVraag = n0 + stick*(9-n0)   of   n0 + |stick|*(-3-n0)
  nVleugel = (v/vOvertrek)² * lichtheid;  n = clamp(nVraag, ±nVleugel);  overtrokken = nVraag > n+.02
  versnelling = n*G*boven - G*y;  alleen het deel dwars op de baan draait de neus, met |dwars|/max(v,20)
  glijden = clamp(1 - v/(.45*vOvertrek), 0, 1): neus zakt met 1,6 rad/s, toestel daalt met G*glijden
  dv = stuwkracht - 8,8e-5*v²*(1 + .8*wielen + 1,6*rem) - .012*G*n²*(150/max(v,60))² - G*klimrichting
  ```
- **Starten/landen (198-224, 286-300):** sturen op de grond .45*clamp(1-v/90,.08,1); neus los boven 72 m/s, vrij boven 78 m/s
  met neus > .1 rad. Zachte landing: wielen > .9, daalsnelheid < 7 m/s, helling < .3 rad en beperkte neusstand; anders crash.
- **Wielen vanzelf:** uit onder 250 m en 115 m/s, in boven 30 m en 95 m/s, in 2,5 s.
- **Botsen:** `js/controllers.js:1007-1056`, stappen van 1/120 s met gebouwtoets per stap; na 3,2 s weer in de lucht op +450 m.
- **Aanpassen:** de getallen horen bij een F-15 en zijn te snel voor onze stad. Voorstel (niet gevlogen): overtrek 18 m/s sport,
  28 jet, 14 dubbeldekker; kruissnelheid ongeveer onze huidige 38/62/30; g-grens +4/-1,5. Weerstand dan opnieuw kiezen
  zodat stuwkracht bij kruisgas gelijk is aan de weerstand. **Assist standaard aan**; bij SIN staat hij standaard uit (155).
- **Assen:** SIN neus +z, linkervleugel +x; wij neus +x. Reken intern in hun assenstelsel en zet alleen bij het tekenen om.
- **Kosten:** verwaarloosbaar, behalve de botsing: gebruik onze `muren()` met straal 12. **Moeite:** midden.

### 2d. Muis: OSF `js/flight/MouseAim.js` (203 regels)
- **Idee:** de muis verplaatst een richtpunt in de wereld, een "instructeur" vliegt de neus ernaartoe. Lost §1.3 op: stopt de muis,
  dan komt het toestel vanzelf recht te liggen op de nieuwe koers.
- **Kern (117-186), eenvoudige vorm die voor ons genoeg is:**
  ```
  opzij = koersfout * cos(richtpitch);  helling* = clamp(10*opzij, ±60°)
  rol   = clamp(1,6*(helling*-helling) - .15*rolsnelheid, ±1)
  neus  = clamp(6*neusfout - 1,6*neussnelheid, ±1)
  ```
  Onder 8° afwijking rechtop sturen, boven 20° eerst rollen en dan trekken. Dat laatste kunnen wij weglaten.
- Toetsen gaan voor; zolang je die gebruikt volgt het richtpunt de neus (`SimulatedFlight.js`, `step`). Teken een klein rondje op het richtpunt.
- **Moeite:** klein tot midden.

### 2e. Invoer
- **Voorstel toetsen:** ←→ en A/D bocht, ↑↓ neus, W/S gashendel die blijft staan (.5 per seconde, zoals OSF `LEVER_RATE`), Shift naverbrander,
  L recht trekken, Spatie rook. In vliegstand moet `input.y` dus alleen W/S lezen. ↑ blijft klimmen; keuze "omgekeerd" via `G.set.inv`.
- **Gamepad:** linkerstick bocht en neus, RT/LT gas, rechterstick rondkijken, RB/LB roer, Y camera. Dode zone .12 (TAIL
  `src/simulation/gamepad-input.ts:23-31`) of .15 met kromme `x^1,6` (OSF `js/constants/controls.js`, `ControlInputs.js:281`).
- SIN zet stick en trekkers net zo (`js/gamepad-controls.js`, `update`) en onderdrukt knoppen die nog ingedrukt zijn bij wisselen van voertuig.
- OSF dempt toetsen: .3 s naar vol, .08 s terug (`SimulatedFlight.js`, `KEY_STICK_TIME`). Niet stapelen met 2a.
- **Moeite:** klein.

## 3. Helikopter en drone
- **Besturing:** SIN `js/controllers.js:1535-1586`. Dezelfde kern in NY 1401, UTR 2124, EDE 2172, TOR 1669, SF 1154.
  - vooruit 24 m/s² tot 52 m/s (achteruit 60%), loslaten `v *= 1-1,8dt`; verticaal 22 m/s² tot 16 m/s, loslaten 3,5
  - gieren 1,45 rad/s; zichtbare neus `v/52*.24`, helling `gier*.28`, beide met 5/s; zweven `sin(2,6t)*.18 m`
- **Varianten:** SF en TOR vliegen 32 m/s en 52 met Shift. EDE en TOR landen op daken. SF toetst de grond op 5 punten onder de rotor
  en heeft een zacht plafond boven de grond. Neem die drie samen.
- **Onze drone** (player.js:191) heeft geen traagheid: hij staat in één beeld op 11 of 38 m/s. Geef hem dezelfde vorm met eigen getallen
  (voorstel: 14 m/s² tot 11, met Shift 38; loslaten 2,5; neus en helling tot .2 rad; camera via gimbal: 25% van de helling). **Moeite:** klein.
- **Model helikopter:** NY `js/helicopter.js` (514 regels), code met `LoftGeometry` uit three/addons (romp 142, kap 154, staart 177-208, ski's 229-247).
  Ramen en lak uit een TSL-materiaal, dus één materiaal.
- **Rotorschijf:** NY `js/helicopter.js:288-370`, `createRotorDisc`: per punt de dekking die een blad tijdens de belichting heeft.
  Hoofdrotor 4 bladen, straal 4,905 m, 5,2 omw/s. Geen flikkerende bladen. **Zelfde functie voor onze propeller** (2-3 bladen, straal 1,2 m).
  Hun `transparentEffectMRT` hoort bij hun pijplijn en moet eruit of vervangen. **Moeite:** klein. **Kosten:** 1 tekenopdracht per rotor.
- **Geluid rotor:** SIN `js/audio-synthesis.js:97-131`: 64 bladslagen in een buffer, met drukpuls, lage romp (52 Hz) en ruis.

## 4. Vliegtuigmodel
**Nu:** dozen. Jet: romp en "deltavleugels" zijn `BoxGeometry`, propeller is één balk, elk onderdeel een eigen mesh en veel materialen.

### Beste vondst: SIN `js/jet-model.js` (827 regels)
- **Herkomst:** volledig in code gebouwd, ongeveer 3.500 driehoeken, "no model files to download or license" (kop van het bestand). MIT, Mr.doob.
- **Bouwstenen:** `Parts` met loft/cap/merge (33-102), `section` = doorsnede als superellips (104), `surface` = spits toelopende, bolle vleugel
  uit een plattegrond (124), `tube` (152), `box` (164). Romp uit een tabel met doorsneden (218-320).
- **Afwerking:** alles in één mesh met hoekpuntkleuren, lak met naden in TSL (360), vlam met schokruiten (388, 687),
  kap (492), cockpit met CanvasTexture-paneel (553, 660), bewegend stabilo (321) en inklapbaar landingsgestel (332), knipperlicht.
- **Voor ons:** de bouwers (33-175, zo'n 140 regels) als algemene module, en daarmee drie eigen toestellen uit tabellen:
  sport (ongeveer 10 rompringen, vleugel met opstaande tippen, wielkappen, glazen kap), jet en dubbeldekker (stijlen en spandraden met `tube`).
- **Niet meenemen:** kleuren, embleem en serienummer van de luchtmacht van Singapore (401-478). Eigen fantasielak.
- **Doel (voorstel):** 2.000-4.000 driehoeken, 3-5 tekenopdrachten: romp, glas, propellerschijf, roeren, lampen.
- **Bewegende roeren:** het hoogteroer volgt de stick met 8/s (SIN `controllers.js:1055`); rolroeren op dezelfde manier toevoegen.
- **Kosten:** lager dan nu door minder meshes (schatting). **Moeite:** midden tot groot.

### Modellen van derden: licenties
- **OSF Rafale:** gemaakt door pjedvaj, CGTrader "Royalty Free License" (README.md:302-306); hun docs zeggen dat het bestand niet verder
  verspreid mag worden (`docs/gameplay-roadmap.md:594`). Staat niet in de repo. **Niet gebruiken.**
- **TAIL:** toestellen zijn zelf gemaakt in Blender (`docs/third-party.md:47-51`), maar in deze kopie staan geen GLB's, alleen Python-bronnen in `studio/`.
  Het zijn bestaande types met merknamen; merken vallen buiten MIT (regel 61). **Geen bron voor ons.**
- **TAIL geluid** "Airplane - Piper - Engine Test.wav": stereostereo op freesound, CC BY 4.0 (regel 36). Mag alleen met naamsvermelding; niet nodig.

## 5. Strepen, rook, vlam
- **Vleugeltipstrepen:** SIN `js/jet-effects.js:12-94`: 2 linten van 64 punten, 2,2 s, breedte .12 naar 1,02 m, één tekenopdracht.
  Damp = `clamp((g-3,8)/2,5, 0, 1)` (`controllers.js:1091`), dus pas bij hard trekken. Voor ons met g tot 4: drempel 2, bereik 1,2 (voorstel).
- **Airshowrook:** zelfde bestand 128-258: 160 punten om de .1 s (16 s spoor), lint naar de camera, halve breedte `.6 + √leeftijd*11 m`,
  alle sporen in één mesh. Bij ons is het nu een reeks losse `puff`s van 2,2 s. Rood, wit, blauw past hier goed. **Moeite:** klein tot midden.
- **Kosten:** 1-2 tekenopdrachten, een paar honderd hoekpunten per beeld bijwerken (schatting).

## 6. Camera's
- **Volgcamera: SIN `js/cameras.js:527-604` (`updateJetView`).** De camera heeft een eigen draaiing die het toestel volgt:
  ```
  qs.slerp(qToestel, 1-exp(-3,2dt))
  plek = qs * (0, hoogte*zoom, -(afstand*zoom + min(10, v*.02)));  kijkpunt = qs * (0, 1,6, 20)
  boven = normaliseer(lerp(qs*Y, wereld-Y, .25))                 // horizon kantelt 75% mee
  fov  += clamp((v-60)*.05, 0, 16), gevolgd met 3/s
  ```
  De jet staat op afstand 24, hoogte 5,5 (`controllers.js:937-938`). Voor sport: afstand 14, hoogte 3,4 (voorstel).
- **Rustiger variant:** TAIL `src/camera/chase-orbit.ts:46-60`: helling maar 26% mee, gedempt met 4,2/s; slepen om rond te kijken en daarna vanzelf terug.
  Maak het percentage een instelling: 26% rustig, 75% levendig. Dat helpt spelers die snel misselijk worden.
- **Meer standen:** vleugelcamera (TAIL `src/config/camera-profiles.ts:58`: oog -7,95/1,32/2,35, fov 50), naast het toestel
  (SIN `preset 'action'`: 15/1,2/-12), cockpit waarin de camera volledig meedraait (SIN 566-582, fov 74, hoofd zakt iets bij g).
- **Voorbijvliegcamera:** geen bruikbare kant-en-klare gevonden in SIN. Eigen: vast punt 60 m vooruit en 15 m opzij, kijken naar het toestel, na 5 s opnieuw.
- **Onder de grond:** houd de camera boven `ground()+1,2`. **Kosten:** geen. **Moeite:** klein.

## 7. Meters in beeld
- **Nu:** koersband en hoogte (hud.js:88-93) plus snelheid. Geen helling, klimsnelheid, gasstand of waarschuwing.
- **SIN `js/jet-hud.js` (234 regels):** canvas met hellingsladder, koersband, baanmarkering, gasbalk met naverbrander (194-210) en
  waarschuwingen: OVERTREK, en OPTREKKEN als `klim < -15 en hoogte/-klim < 5 s` (212-215). Achter het toestel tonen zij bewust alleen gas en waarschuwingen.
- **Advies:** dat overnemen. Buitencamera: huidige band + gasbalk + klimpijl + waarschuwing; in de cockpit de hellingsladder. Teksten in het Nederlands.
  Overal in dezelfde stijl als onze andere meters. **Kosten:** canvas hooguit 30x per seconde verversen. **Moeite:** klein tot midden.

## 8. Geluid
- **Nu:** autotoon op `52 + v*1,6` Hz (audio.js:113): hoger bij snelheid, niet bij gas.
- **Jet:** SIN `js/audio-synthesis.js:500-543`. Vier lagen, `spoel = min(1, gas/.8)`, `brander = (gas-.8)/.2`:
  - gebulder: volume `.07+.26*spoel+.14*brander`, laagdoorlaat `350+1300*spoel+900*brander` Hz
  - brander: ruis onder 150 Hz, volume `.8*brander`; fluittoon: `2200+1600*spoel` Hz
  - wind: volume `min(.22, v/1400)`, band `600+min(2400, 6v)` Hz
- **Eenvoudiger, met richting:** OSF `js/audio/EngineSound.js` (171 regels): fluit vooral van voren, gebulder van achteren, cockpit gedempt op 900 Hz.
- **Propeller:** TAIL `src/audio/airframe.ts` moduleert windruis met een "hak"-toon op `toeren/20` Hz (3 bladen); wind en overtrekpiep in
  `src/audio/engine-synth.ts:256-321, 433-465` (piep 2140 + 4280 Hz). Wind volgt `v²`. Bij 2.400 toeren dus 120 Hz.
- **Voor onze schaal:** in de windformule `v/1400` vervangen door ongeveer `v/350` (voorstel), want wij vliegen vier keer zo langzaam.
- **Moeite:** klein. **Kosten:** alleen audiodraad.

## 9. Lucht, mist, wolken
- **Onze lucht is goed en blijft.** SkyMesh met wolken, nevel in vier richtingskleuren (sky.js:15), wolkenschaduw (mat.js:35, 45), regen en sneeuw.
- **Wat ontbreekt: hoogte in de nevel.** Die hangt nu alleen van afstand af, dus van 280 m hoog is de stad even wazig als op straat, en je kunt niet boven mist uitstijgen.
- **SF `js/lighting.js:224-285` (`createAerialFogNode`):**
  ```
  gem = (exp(-ya/H) - exp(-yb/H)) * H/(yb-ya);  H = 900 m;  tau = dichtheid*afstand*gem;  mist = 1-exp(-tau²)
  ```
  plus een mistlaag met top op ongeveer 200 m en een zachte rand van 80 m, exact over de kijklijn opgeteld.
- **Voor ons:** `gem` als factor op `mist.d` in de bestaande `fogNode`; vier kleuren blijven. H 250-400 m voor een platte stad; bij weer "mist" een laag
  met top op 40-60 m, zodat torens en vliegtuig erbovenuit komen (voorstel).
- **Gemeten door SF** (`docs/perf-log.md`, laatste tabel): slechtste mediaan **0,852 ms** op hun machine, met de mistlaag, in de nabewerking.
  Hun eerdere versie kostte 1,7-4,3 ms. Alleen `gem` is een paar bewerkingen en past in onze fogNode. **Moeite:** klein.
- **Volumetrische wolken:** OSF marcheert tot 256 stappen + 6 naar het licht, met 1 op 16 pixels per beeld (`js/constants/clouds.js`); TAIL tot 132 stappen
  (`src/atmosphere/atmosphere-uniforms.ts:23`) op .49-.89 van de resolutie, met 3D-opslagtexturen in rekenshaders (`cloud-volume.ts`), dus niet op onze WebGL2-terugval.
  Geen meting op een GTX 10 gevonden; OSF's eigen snelheidsmeting draaide zonder wolken (BENCHMARKS.md:208). **Niet doen.**
- **Goedkoop alternatief (eigen idee):** 30-60 instanced wolkenkaarten op 350-600 m, alleen in vliegstand, zacht uitgefaded bij de camera. Ons plafond (280 m) kan dan naar 700 m.

## 10. Ver weg en hoog
- **Nu:** volledige tegels binnen 300-480 m (`QUALITY.nabij`, render.js:5-8), verder `verreStad` in blokken van 1.250 m (world.js:205) en `verreGrond`.
  `stroom` (world.js:194-200) meet alleen horizontaal en kijkt 1,5 s vooruit. Hoogte telt niet mee; `G.nabij` bestaat als ingang maar wordt nergens gezet.
- **SIN `js/city-tiles.js:330-333`:** straal = `clamp(basis + hoogte*12, basis, 12000)`. Dat kan bij hen met lichte tegels.
  **Voor ons juist omgekeerd:** boven 80 m zijn interieurs, stoepspullen en gras onzichtbaar. Voorstel: `G.nabij = lerp(q.nabij, .6*q.nabij, smoothstep(80, 220, hoogte))`
  en de vooruitblik naar 3 s. Eerst controleren dat `verreStad` van 80 m hoog niet zichtbaar wisselt.
- **Afkappen op 3D-afstand:** SIN `js/scene-culling.js:17-19, 324-332`: elk klein ding verdwijnt voorbij `max(300, maat*1100)` m, met de hoogte in de afstand.
  Een paal van .5 m vervalt dus op 550 m. In vliegstand kan de factor omlaag naar 600 (voorstel).
- **Bomen:** SIN `city-tiles.js:104-129`: 90 driehoeken tot 300 m, 26 tot 1.000 m, 8 tot 2.300 m; vanaf 1.300 m geleidelijk minder, tot 45%. De hoogte telt mee (470).
- **Schaduwbereik:** SF `lighting.js:351-356`: `far = clamp(260 + hoogte*1,6, 300, 720)`. Bij ons hangt `maxFar` in 3D aan de kwaliteit (140-620, view.js:34), niet aan hoogte: op "laag" heeft het vliegtuig
  boven 140 m geen stadsschaduw. In vliegstand meebewegen en het aantal cascades gelijk houden. **Moeite:** klein.

## 11. Fotostand
- **Nu:** wel een "fotodrone", maar ik vond geen knop die een foto maakt (gezocht op `toBlob`, `toDataURL`, fotostand, fotomodus).
- **TAIL `src/capture/flight-shutter.ts:68-105`:** eerst zelf een beeld tekenen, daarna meteen `canvas.toBlob` in dezelfde taak; anders is het WebGPU-canvas leeg.
  Leuk extra: `onLightningFrame` drukt af op het moment van een bliksemflits (vanaf .36).
- **`prepareCapture` (10-60):** eerst wachten tot de kaart rond de camera geladen is. Bij ons: `await stroomKlaar(x, z)` (world.js:203).
- **`photo-layout.ts`:** uitsnede 16:9 en collage van vier foto's als JPEG .95.
- **EDE verrekijker** (`js/cameras.js:36, 107, 158`): fov 16, kijkgevoeligheid maal .3. Dezelfde regel voor zoomen in de drone.
- **Voorstel:** in de drone: scrollen = fov 15-90, Q/E = horizon kantelen, H = beeld leeg, Enter = foto downloaden. Tijd stilzetten kan apart. **Moeite:** klein.

## 12. Volgorde van bouwen
1. Fouten uit §1 (1, 2, 3, 6, 8), toetsen en gamepad (§2e), volgcamera (§6). Dit lost de meeste klachten over de besturing op.
2. 2a + 2b als eigen `vlucht.js` zonder three, met tests: rechts sturen verlaagt h, loslaten komt recht, hoogteverlies in een bocht van 45° onder 5 m.
3. Bouwers uit jet-model.js + drie eigen toestellen + propellerschijf + strepen en rook.
4. 2c (overtrek, botsen, landen), muis 2d, meters, geluid. Daarna helikopter, drone, hoogtenevel, fotostand.

## 13. Top 10 op effect per moeite
1. Omgedraaide besturing, dubbele pijltjes, klevende muis en draaivolgorde herstellen (§1). Klein.
2. Volgcamera met kantelende horizon (§6). Klein.
3. `AttitudeAxis` + gecoördineerde bocht (§2a, 2b). Klein.
4. Vliegindeling voor gamepad en vaste gashendel (§2e). Klein.
5. Bouwers uit jet-model.js, drie eigen toestellen (§4). Midden tot groot, grootste winst in beeld.
6. Propeller- en rotorschijf (§3). Klein.
7. Linten voor rook en tipstrepen (§5). Klein tot midden.
8. Energie, overtrek, landen en botsen, assist aan (§2c). Midden.
9. Hoogtenevel (§9). Klein.
10. Helikopterwaarden, ook voor de drone, plus fotoknop (§3, §11). Klein.

Net erbuiten: muisrichtpunt (§2d), geluidslagen (§8), waarschuwingen (§7), `nabij` en schaduw op hoogte (§10).

## 14. Niet doen
- **Volumetrische wolken** van OSF of TAIL: geen bewijs voor 60 fps op een GTX 10, en TAIL's versie werkt niet op WebGL2.
- **Het Rafale-model** van OSF: licentie verbiedt verder verspreiden. Ook geen TAIL-toestellen met merknamen.
- **Embleem, serienummer en kleuren** van de luchtmacht van Singapore overnemen.
- **Het volledige vliegmodel van OSF** (`FlightModel.js`, 439 regels): te zwaar en te streng voor een spel boven een stad.
- **De getallen van de F-15** ongewijzigd overnemen: bij 170 m/s ben je zo de stad uit.
- **Assist standaard uit** zetten, zoals SIN doet.
- **Laadstraal vergroten met hoogte** zoals SIN: onze tegels zijn daar te zwaar voor.
- **Overschalgeluid en vertraagd geluid** (SIN `js/jet-acoustics.js`): leuk voor een overvliegende straaljager, niet voor de speler zelf.
- **Onze lucht vervangen.** Alleen hoogte toevoegen.

## 15. Niet nagegaan
Niets is gespeeld of gemeten op onze machine; alle voorstelwaarden moeten worden afgesteld. TAIL's laadstappen op hoogte (`world-constants.ts:50-62`)
gaan over terreinkaarten van 9-28 km en zijn hier niet bruikbaar. Van TOR, EDE, SF en UTR zijn alleen besturing, camera of nevel gelezen.
