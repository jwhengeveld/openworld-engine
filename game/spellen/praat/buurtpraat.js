// Wat de acht nieuwe figuren zeggen; wie ze zijn staat in buurt.js. Zelfde vorm als de gesprekken in gesprekken.js.
// {hint} wordt een aanwijzing voor een geheim dat de speler nog niet vond. m.betaal(euro) geeft false als er te weinig geld is.
const DAG = ['Dag', null];
export const BUURTPRAAT = {
  verdwaald: [
    {
      id: 'vd1',
      k: {
        a: ['Mag ik iets vragen? Ik zoek mijn eigen huis.', ['Welke straat?', 'b'], ['Hoe ziet het eruit?', 'c']],
        b: ['Deze. Dat maakt het juist zo vervelend.', ['Loop eens een rondje', 'd']],
        c: ['Een deur, twee ramen, een dak. Zegt u het maar.', ['Dat is er hier wel een', 'd']],
        d: ['Dat zei de buurman ook. Denk ik. Als het mijn buurman was.', ['Sterkte', null, m => m.zet('zoekt', 1)]],
      },
    },
    {
      id: 'vd2',
      als: m => m.weet('zoekt'),
      k: {
        a: ['Ik heb overal aangebeld. Bij één huis deed niemand open.', ['Dan is het dat', 'b'], ['Vervelend', 'c']],
        b: ['Natuurlijk! Want ik ben niet thuis, ik sta hier. Knap van u.', ['Heeft u een sleutel?', 'd']],
        c: ['Ja. En het zag er juist zo gezellig uit.', ['Dan is het dat', 'b']],
        d: [
          'Ja. Van mijn oude huis. Bedankt, dit is voor het meedenken.',
          ['Graag gedaan', null, m => (m.zet('thuis', 1), m.geef(4))],
        ],
      },
    },
    {
      id: 'vd3',
      als: m => m.weet('thuis'),
      k: {
        a: [
          'Ik ben gisteren thuisgekomen! Prachtig huis. Alleen kon ik vanochtend mijn auto niet vinden.',
          ['Welke kleur?', 'b'],
        ],
        b: ['Fiets. Het was een fiets.', ['Ik begin overnieuw', null], DAG],
      },
    },
    {
      id: 'vd4',
      k: {
        a: [
          'Als je verdwaalt moet je blijven staan waar je bent. Ik sta hier al sinds de lunch.',
          ['En, vindt iemand u?', 'b'],
        ],
        b: ['U. Maar u komt ook nergens vandaan, zie ik.', ['Klopt', null]],
      },
    },
  ],
  limonade: [
    {
      id: 'li1',
      k: {
        a: [
          'Limonade, één euro. Met ijsblokje, als mijn moeder de vriezer open krijgt.',
          ['Doe er een', 'b', m => m.zet('glas', m.betaal(1) ? 1 : 0)],
          ['Wat zit erin?', 'c'],
        ],
        b: [
          'Alsjeblieft. Drink maar vlug, het glas is van de keuken.',
          ['Lekker', null, m => m.weet('glas') && m.extra('vaart')],
        ],
        c: ['Water, siroop en nog een ding. Dat ding is geheim. Het is ook water.', ['Eerlijk recept', null]],
      },
    },
    {
      id: 'li2',
      k: {
        a: ['Ik heb vandaag al vier euro verdiend. Drie zijn van opa.', ['Goede klant', 'b'], ['En de vierde?', 'c']],
        b: ['Hij moet nu wel heel nodig.', ['Begrijpelijk', null]],
        c: ['Ook van opa, maar hij deed een andere pet op.', ['Slim van opa', null]],
      },
    },
    {
      id: 'li3',
      als: m => m.keer >= 2,
      k: {
        a: ['Jij bent een vaste klant. Dan krijg je een stempelkaart. Ik teken hem even.', ['Hoeveel stempels?', 'b']],
        b: [
          'Honderd. Maar ik geef je er vast negenennegentig, dat rekent makkelijker.',
          ['Dan nog één', null, m => (m.zet('kaart', 1), m.extra('vaart'))],
        ],
      },
    },
    {
      id: 'li4',
      als: m => m.weet('kaart'),
      k: {
        a: [
          'Later word ik directeur. Dan mag iemand anders hier staan en eet ik de ijsblokjes op.',
          ['Een duidelijk plan', 'b'],
        ],
        b: [
          'Mijn broertje wil solliciteren. Hij is drie. Hij morst.',
          ['Neem hem aan', null],
          ['Eerst een proefdag', null],
        ],
      },
    },
  ],
  teller: [
    {
      id: 'te1',
      k: {
        a: ['Achtennegentig, negenennegentig… Wat wilde u vragen?', ['Wat telt u?', 'b'], ['Honderd!', 'c']],
        b: ['Dat ben ik vergeten bij veertig. Maar je stopt niet zomaar.', ['Doorzetter', null]],
        c: ['Hé, die was van mij. Nu moet ik opnieuw. Eén.', ['Sorry', null]],
      },
    },
    {
      id: 'te2',
      k: {
        a: [
          'Vandaag doe ik lantaarnpalen. Gisteren deed ik mensen, maar die lopen.',
          ['Hoeveel palen?', 'b'],
          ['Waarom eigenlijk?', 'c'],
        ],
        b: [
          'Meer dan gisteren. Er is er een bijgekomen, of ik heb er een gemist. Allebei nieuws.',
          ['Hou me op de hoogte', null],
        ],
        c: ['Als niemand het telt, weet niemand of het er minder worden. En dan?', ['Goed punt', null]],
      },
    },
    {
      id: 'te3',
      als: m => m.keer >= 2,
      k: {
        a: ['Ik heb u ook geteld. U bent er één.', ['Dat klopt precies', 'b']],
        b: [
          'Zie je wel. De meeste mensen beginnen dan over een middagje dat ze met zijn tweeën waren.',
          ['Ik niet', null, m => m.geef(1)],
        ],
      },
    },
    {
      id: 'te4',
      als: m => m.keer >= 3,
      k: {
        a: ['Onder ons: ik houd ook bij wat hier verstopt is. Dit staat in mijn boekje:', ['Laat zien', 'b']],
        b: ['‘{hint}.’ Meer staat er niet. Er zat jam op de bladzijde.', ['Daar kan ik iets mee', null]],
      },
    },
  ],
  uitvinder: [
    {
      id: 'ui1',
      k: {
        a: [
          'Ik heb iets uitgevonden! Een stok met een dakje, voor als het regent.',
          ['Een paraplu?', 'b'],
          ['Geniaal', 'c'],
        ],
        b: ['Zo ga ik hem niet noemen. Dat klinkt als iets dat je in de tram laat liggen.', ['Dat is het ook', null]],
        c: ['Dank u. U bent de eerste die niet meteen een ander woord noemt.', ['Welk woord?', null]],
      },
    },
    {
      id: 'ui2',
      k: {
        a: [
          'Nieuw: een machine die brood in plakken deelt. Hij is alleen groter dan de keuken.',
          ['En een mes?', 'b'],
          ['Zet hem buiten', 'c'],
        ],
        b: ['Een mes. Een mes! Hebt u daar tekeningen van?', ['Zoek maar in de la', null]],
        c: ['Dan regent het op mijn brood en moet ik eerst die stok afmaken.', ['Alles hangt samen', null]],
      },
    },
    {
      id: 'ui3',
      als: m => m.keer >= 2,
      k: {
        a: [
          'Wilt u iets testen? Het zijn schoenen die sneller lopen dan u.',
          ['Vooruit', 'b'],
          ['Ik heb al schoenen', 'c'],
        ],
        b: ['Goed vasthouden. Aan wat, dat zoek ik nog uit.', ['Daar ga ik', null, m => m.extra('vaart')]],
        c: ['Dat zeggen mensen altijd vlak voor ze worden ingehaald.', ['Door wie?', null]],
      },
    },
    {
      id: 'ui4',
      als: m => m.keer >= 3,
      k: {
        a: ['Mijn beste uitvinding is een knop waarmee je alles stil zet.', ['Druk eens', 'b']],
        b: ['…', ['Er gebeurt niets', 'c']],
        c: ['Precies. Stil hè? U krijgt van mij een aandeel in de winst.', ['Een hele euro', null, m => m.geef(1)]],
      },
    },
  ],
  keurmeester: [
    {
      id: 'kk1',
      k: {
        a: [
          'Ik keur stoeptegels. Vrijwillig. Deze krijgt een zeven.',
          ['Waarom geen acht?', 'b'],
          ['Van wie moet dat?', 'c'],
        ],
        b: ['Hij wiebelt niet, maar hij dénkt eraan. Dat zie je aan de hoek.', ['Scherp gezien', null]],
        c: ['Van niemand. Daarom doe ik het goed.', ['Respect', null]],
      },
    },
    {
      id: 'kk2',
      k: {
        a: ['Weet u hoeveel mensen er per dag op deze tegel stappen? U was nummer drie.', ['Is dat veel?', 'b']],
        b: [
          'Voor een maandag wel. De tegel ernaast heeft er nul, en die is er kapot van.',
          ['Ik stap er even op', 'c'],
        ],
        c: ['Kijk. Zo’n gebaar. Dat vergeet hij niet.', DAG],
      },
    },
    {
      id: 'kk3',
      als: m => m.keer >= 2,
      k: {
        a: [
          'Er was een collega die alleen putdeksels deed. Rare man.',
          ['Raarder dan tegels?', 'b'],
          ['Waar is hij nu?', 'c'],
        ],
        b: [
          'Een tegel is een tegel. Een putdeksel heeft een ónderkant. Daar word je anders van.',
          ['Dat verklaart veel', null],
        ],
        c: ['Beneden, denk ik. Hij heeft zijn deksel weer dichtgedaan.', ['Netjes', null]],
      },
    },
    {
      id: 'kk4',
      als: m => m.keer >= 3,
      k: {
        a: [
          'Ik heb uw manier van lopen bekeken. Gelijkmatig, weinig gesleep. Ik geef u een acht.',
          ['Eindelijk erkenning', 'b'],
        ],
        b: [
          'Er hoort een bedrag bij. Het is geen groot bedrag. De stichting ben ik zelf.',
          ['Dank aan de stichting', null, m => m.geef(3)],
        ],
      },
    },
  ],
  plekhouder: [
    {
      id: 'ph1',
      k: {
        a: ['Ik hou deze plek vrij voor mijn zwager.', ['Komt hij zo?', 'b'], ['Er is daar ook plek', 'c']],
        b: ['Hij is onderweg. Sinds dinsdag.', ['Welke dinsdag?', 'd']],
        c: ['Dat zijn plekken. Dit is dé plek. Schaduw, geen vogels, dicht bij de deur.', ['Welke deur?', 'e']],
        d: ['Dat vraagt mijn vrouw ook altijd.', ['Sterkte', null]],
        e: ['Dat zoekt hij uit als hij er is.', ['Sterkte', null]],
      },
    },
    {
      id: 'ph2',
      k: {
        a: [
          'Mijn zwager belde. Hij staat ergens een plek vrij te houden voor mij.',
          ['Dan moet u gaan', 'b'],
          ['Dan moet hij komen', 'b'],
        ],
        b: [
          'Dat hebben we besproken. We zijn er na een uur uit gekomen dat we allebei gelijk hebben.',
          ['Knap', null, m => m.zet('zwager', 1)],
        ],
      },
    },
    {
      id: 'ph3',
      als: m => m.weet('zwager'),
      k: {
        a: ['Hij is geweest! Ik was net een broodje halen.', ['Nee toch', 'b']],
        b: [
          'Er stond een briefje: ‘Jammer, geen plek.’ Ik hou hem nu vrij voor de volgende keer.',
          ['Hij boft met u', null, m => m.geef(2)],
        ],
      },
    },
    {
      id: 'ph4',
      k: {
        a: [
          'Als je lang genoeg ergens staat, vragen mensen je de weg. Ik heb vandaag vier mensen naar mijn zwager gestuurd.',
          ['Kwamen ze aan?', 'b'],
        ],
        b: ['Ik heb er niemand over gehoord. Dat is meestal goed nieuws.', ['Of niet', null], ['Vast', null]],
      },
    },
  ],
  dichter: [
    {
      id: 'di1',
      k: {
        a: [
          'Luister. ‘O stad, o straat, o stoep zo grijs…’ Verder ben ik nog niet.',
          ['…ik loop hier zonder wijs', 'b'],
          ['Er mist een eind', 'c'],
        ],
        b: [
          'Dat rijmt! Ik ging net bijna staan. Dat doe ik nooit.',
          ['Graag gedaan', null, m => (m.zet('rijm', 1), m.geef(2))],
        ],
        c: ['Er mist ook een begin. Ik ben in het midden begonnen, daar was het rustig.', ['Schrijf ze', null]],
      },
    },
    {
      id: 'di2',
      k: {
        a: ['Ik zoek een woord dat rijmt op herfst.', ['Bederft?', 'b'], ['Dat bestaat niet', 'c']],
        b: ['Bijna. In het donker, op een tochtig station, zou het kunnen.', ['Dan mag het', null]],
        c: ['Dan schrijf ik over de lente. Scheelt ook in de bladeren.', ['Verstandig', null]],
      },
    },
    {
      id: 'di3',
      als: m => m.weet('rijm'),
      k: {
        a: ['Ik heb ons gedicht voorgelezen aan een duif. Hij bleef de hele tijd.', ['En toen?', 'b']],
        b: ['Toen bleek hij te slapen. Maar wel met zijn oor naar mij toe.', ['Dat is ook luisteren', null]],
      },
    },
    {
      id: 'di4',
      als: m => m.keer >= 2,
      k: {
        a: [
          'Een geheim in één regel, luister: ‘{hint}.’ Het rijmt niet. Geheimen rijmen nooit.',
          ['Mooi toch', null],
          ['Waarop had het moeten rijmen?', 'b'],
        ],
        b: ['Op stoeprand. Alles moet op stoeprand. Ik zit al een maand vast.', ['Snoeprand', null], ['Sterkte', null]],
      },
    },
  ],
  gids: [
    {
      id: 'gi1',
      k: {
        a: ['En hier rechts ziet u… Bent u van de groep?', ['Ja', 'b'], ['Welke groep?', 'c']],
        b: [
          'Gelukkig. Dan is er één terug. De andere negentien stonden net nog hier.',
          ['Ik zoek mee', null, m => m.zet('groep', 1)],
        ],
        c: ['Dat is precies de vraag die ik om tien uur ook stelde.', ['En nu?', 'd']],
        d: [
          'Nu loop ik gewoon verder. Een goede rondleiding heeft geen publiek nodig.',
          ['Klopt', null, m => m.zet('groep', 1)],
        ],
      },
    },
    {
      id: 'gi2',
      k: {
        a: [
          'Wist u dat deze straat vroeger korter was? Toen hield hij eerder op.',
          ['Boeiend', 'b'],
          ['Dat verzint u', 'c'],
        ],
        b: ['Ik heb er nog een: die lantaarn daar is ’s nachts aan.', ['Ga door', null]],
        c: ['Een beetje. Maar u keek wel. Dat is het vak.', ['Knap', null]],
      },
    },
    {
      id: 'gi3',
      als: m => m.weet('groep'),
      k: {
        a: ['Goed nieuws. Ik heb mijn groep gezien. Slecht nieuws: ze volgden een andere gids.', ['Au', 'b']],
        b: [
          'Zij houdt een paraplu omhoog. Ik heb alleen een hand. Hoe kan ik daartegenop?',
          ['Uw hand is prima', null, m => m.geef(3)],
        ],
      },
    },
    {
      id: 'gi4',
      als: m => m.keer >= 2,
      k: {
        a: ['Voor mijn trouwste deelnemer heb ik een stop die niet in de folder staat.', ['Vertel', 'b']],
        b: [
          'Er wordt gefluisterd: ‘{hint}.’ De meeste gidsen lopen er zo voorbij. Ik ook, ik hoorde het van een duif.',
          ['Ik ga kijken', null],
        ],
      },
    },
  ],
};
