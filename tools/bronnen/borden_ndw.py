"""NDW Verkeersborden API v5 client + RVV-mapping (openbare Nederlandse overheidsdata)."""
import json
import urllib.parse
import urllib.request

NDW_BORDEN_URL = 'https://data.ndw.trafficdata.nl/api/rest/static-road-data/traffic-signs/v5/current-state'

# Koppeling van RVV-bordcodes naar compacte engine-bordtypen
RVV_NAAR_TYPE = {
    'A1': 'snelheid',
    'A2': 'einde_snelheid',
    'B1': 'voorrang',
    'B3': 'voorrang_kruispunt',
    'B6': 'haaientanden',
    'B7': 'stop',
    'C1': 'gesloten',
    'C2': 'eenrichting_in',
    'C3': 'eenrichting',
    'D2': 'verplicht_rijrichting',
    'E1': 'parkeerverbod',
    'E4': 'parkeren',
    'G5': 'woonerf',
    'G11': 'fietspad',
    'J37': 'gevaar',
    'L2': 'zebra',
}


def map_rvv(code):
    """Zet een RVV-code (bijv. 'A01-50' of 'B07') om naar een engine-bordtype."""
    if not code:
        return None
    s = str(code).strip().upper().replace('0', '', 1) if len(str(code)) >= 3 and str(code)[1] == '0' else str(code).strip().upper()
    basis = s.split('-')[0]
    return RVV_NAAR_TYPE.get(basis)


def haal_ndw_borden(gemeente=None, rvv_codes=None, timeout=30):
    """Haal actuele verkeersborden op via de NDW API v5 (geeft [] terug bij netwerkfout)."""
    params = {}
    if gemeente:
        params['townCode'] = gemeente
    if rvv_codes:
        params['rvvCode'] = ','.join(rvv_codes)
    url = NDW_BORDEN_URL + ('?' + urllib.parse.urlencode(params) if params else '')
    req = urllib.request.Request(url, headers={'User-Agent': 'OpenworldEngine/2.0', 'Accept': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            data = json.loads(r.read().decode('utf-8'))
            return data if isinstance(data, list) else data.get('features', data.get('trafficSigns', []))
    except Exception as e:
        print(f'[borden_ndw] NDW-fout: {e}')
        return []
