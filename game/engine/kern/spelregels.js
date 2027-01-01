// Wat het lopende spel aan de engine opgeeft. De engine kent geen spellen bij naam: ze kijkt alleen naar deze eigenschappen.
// Een spel zet ze in spel.js onder `regels` (zie docs/SPELLEN.md); wat het weglaat, krijgt de gewone waarde hieronder.

/** de gewone waarden, zoals bij vrij rondlopen */
const GEWOON = {
  /** je blijft de hele tijd in je auto: E laat je niet uitstappen */
  autoVast: false,
  /** hoe snel de nitro zich vanzelf vult, in delen per seconde */
  nitroTempo: 0.05,
  /** nitro raakt niet op */
  nitroVol: false,
  /** hoe de meters eruitzien: 'bord' (verkeersborden) of 'race' (schuine letters) */
  hud: 'bord',
  /** hard rijden voelt ook hard: de camera zit lager en dichter op de auto, de zijkanten vervagen en het licht is warmer */
  snelbeeld: false,
  /** de drone is het spel zelf: P haalt hem niet terug */
  droneVast: false,
  /** staat in de cabine van de tram een knop "Cabine verlaten" in beeld? Uit als het spel dat in zijn eigen menu heeft */
  cabineKnop: true,
  /** functie achter "Nog een keer" bij de uitslag van een tramrit, of niets */
  ritOpnieuw: null,
  /** wie auto's anders laat meenemen dan gewoon instappen in een geparkeerde auto: { mag(auto), tekst(auto), pak(auto) }; pak geeft de snelheid terug waarmee je wegrolt */
  autos: null,
  /** een toestel om mee te vliegen (pl.mode 'plane'): { stap(dt), camera(dt, cam, zetFov), actie() }; actie hoort bij de spatiebalk */
  toestel: null,
  /** liggen er losse voorwerpen in de stad die je kunt schoppen en oppakken? */
  spul: true,
  /** kun je bij huizen aanbellen en naar binnen? */
  deuren: true,
  /** slaat een harde klap of ontploffing een gat in een gevel? (effect/breuk.js) */
  breekt: false,
  /** eigen besturing en camera voor een voertuig: { stap(dt), camera(dt, cam, zetFov), dicht: Set van toetsen die niets mogen doen, motor: soort motorgeluid,
      aanraak: { vuur, richt, rem, extra } met de tekst op die aanraakknoppen }. Maak hem met eigenVoertuig() uit engine/speler/voertuig.js */
  besturing: null,
};

/** de regels die nu gelden; de engine leest ze, een spel mag ze tijdens het spelen bijstellen */
export const regels = { ...GEWOON };

/** bij het begin van een spel: alles terug naar gewoon, met daaroverheen wat dit spel opgeeft */
export function zetRegels(van) {
  Object.assign(regels, GEWOON, van);
}
