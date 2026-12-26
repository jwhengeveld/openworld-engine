// Het weer van dit moment, gemeten in De Bilt en Lopik-Cabauw. Bron: buienradar.nl (vrij te gebruiken met bronvermelding).
import { bron, antwoord, mis } from './_hulp.mjs';
export async function GET() {
  try { const d = await bron('https://data.buienradar.nl/2.0/feed/json', 280, 'json'), S = d.actual.stationmeasurements, s = [6260, 6348].map(i => S.find(q => q.stationid === i)).filter(Boolean), g = k => { const v = s.map(q => q[k]).filter(q => typeof q === 'number'); return v.length ? +(v.reduce((a, b) => a + b) / v.length).toFixed(1) : null; };
    return antwoord({ t: s[0].timestamp, w: s.map(q => q.weatherdescription), temp: g('temperature'), voelt: g('feeltemperature'), wind: g('windspeed'), stoot: g('windgusts'), richting: g('winddirectiondegrees'), zicht: g('visibility'), regen: g('precipitation'), zon: g('sunpower'), vocht: g('humidity'), op: d.actual.sunrise, onder: d.actual.sunset, bron: 'Buienradar.nl' }, 240);
  } catch (e) { return mis(e); }
}
