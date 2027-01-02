"""De motor: van de vormen in vorm/ (Meanwhile in Tampere, MIT, zie LICENSE) naar game/data/w_motor.bin.

Draaien vanuit deze map: UIT=<pad naar game> python3 motor.py (nodig: numpy, embreex, node, en three en meshoptimizer in ../npm).
In het bestand zitten drie detailniveaus ('0', '1', '2') en de helm van de rijder ('helm').
"""
import os, subprocess, sys, tempfile
import numpy as np

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER + '/../kit')
import kit

GAME = os.environ.get('UIT', HIER + '/../../../game')
WIEL = [dict(c=[-0.706, 0.317, 0.0], r=0.317, w=0.182, f=0), dict(c=[0.706, 0.317, 0.0], r=0.317, w=0.122, f=1)]
STUUR = [0.36, 0.93, 0.0]


def lees(d, n):
    A = np.fromfile(f'{d}/{n}.f32', '<f4').reshape(-1, 16).astype('f8')
    return A[:, :3], A[:, 3:6], A[:, 6:]


def maak(d, n, grond=0.0):
    """hoekpunten samenvoegen en de omgevingsschaduw uitrekenen; A: 0-1 uv, 2-4 kleur, 5 ruw, 6 metaal, 7 klasse, 8 functie, 9 deel, 10 schaduw"""
    P, N, A = lees(d, n)
    N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    T = np.arange(len(P)).reshape(-1, 3)
    T, ok, (P, N, A) = kit.weld(T, P, N, A, tol=[20000, 60, np.array([4096, 4096, 90, 90, 90, 60, 60, 1, 1, 1])])
    T = T[ok]
    T = T[kit.area(P, T) > 1e-9]
    s = kit.ao(P, N, P, T, 96, ground=grond, mx=0.7, fall=0.22, eps=0.002)
    A[:, 2:5] = np.sqrt(A[:, 2:5])
    return P, N, np.c_[A, s], T


def zet(G, naam, P, N, A, T):
    T, o = kit.order(T, len(P))
    a = A[o]
    G.mesh(
        naam,
        P[o],
        T,
        dict(
            n=(np.round(N[o] * 127), 8),
            u=(np.clip(np.round(a[:, :2] * 65535), 0, 65535), 16),
            c=(np.round(a[:, 2:6] * 255), 8),
            k=(np.c_[a[:, 7] * 16 + a[:, 8], a[:, 9], np.round(a[:, 6] * 255), np.round(a[:, 10] * 255)], 8),
        ),
    )


with tempfile.TemporaryDirectory() as d:
    subprocess.run(['node', HIER + '/vorm.mjs', d], check=True)
    gew = [0.3] * 3 + [0.5] * 3 + [0.6]
    eig = lambda N, A: np.c_[N, A[:, 2:5], A[:, 10] * 0.5]
    P, N, A, T = maak(d, 'fijn')
    (L0,), s = kit.lods(P, eig(N, A), gew, T, [30000], [0.004], [['Prune']])
    p, n, a, t = maak(d, 'grof')
    (L1, L2), s2 = kit.lods(p, eig(n, a), [0.1] * 7, t, [5200, 1000], [0.02, 0.08], [['Prune', 'Permissive']] * 2)
    print(s, s2)
    G = kit.NGM(naam='motor', wiel=WIEL, stuur=STUUR, lo=P.min(0).round(3).tolist(), hi=P.max(0).round(3).tolist(), tex=0)
    zet(G, '0', P, N, A, L0)
    zet(G, '1', p, n, a, L1)
    zet(G, '2', p, n, a, L2)
    zet(G, 'helm', *maak(d, 'helm', None))
    print({m['n']: (m['i'] // 3, m['v']) for m in G.h['m']}, G.save(f'{GAME}/data/w_motor.bin'), G.h['lo'], G.h['hi'])
