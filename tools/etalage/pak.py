"""Zet de opnamen van bak.cjs op een vel van 1024x1024 per zaak, vijf naast elkaar in een webp.
gebruik: python3 pak.py <map met .rgba> <uit.webp> [kwaliteit]"""
import sys, os, re, glob, json
import numpy as np
from PIL import Image
hier = os.path.dirname(os.path.abspath(__file__)); Z = json.load(open(hier + '/zaken.json')); m, uit = sys.argv[1:3]; q = int(sys.argv[3]) if len(sys.argv) > 3 else 82
# plek van elke opname op het vel: links, boven, breed, hoog (zelfde getallen als in shops.js)
VEL = {'l0': (8, 4, 1008, 368), 'l1': (4, 380, 688, 250), 'l2': (4, 638, 512, 186), 'l3': (700, 380, 320, 116), 'l4': (700, 504, 320, 116), 'links': (524, 638, 496, 140), 'rechts': (524, 786, 496, 140), 'vloer': (4, 828, 152, 192), 'plafond': (164, 828, 152, 192)}
def lees(soort, n):
    f = glob.glob(f'{m}/{soort}_{n}_*.rgba')[0]; w, h = map(int, re.search(r'_(\d+)x(\d+)\.rgba', f).groups()); return np.fromfile(f, np.uint8).reshape(h, w, 4)
EO = np.where(np.arange(256) / 255 <= .04045, np.arange(256) / 255 / 12.92, ((np.arange(256) / 255 + .055) / 1.055) ** 2.4)
def voor(a):
    """kleur vermenigvuldigen met dekking (in lineair licht), zodat randen bij verkleinen kloppen"""
    c = EO[a[..., :3]] * (a[..., 3:] / 255.); c = np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055); return np.dstack([(c * 255 + .5).astype(np.uint8), a[..., 3]])
L = []
for soort, *_ in Z:
    V = np.zeros((1024, 1024, 4), np.uint8); V[..., 3] = 0
    for n, (x, y, w, h) in VEL.items():
        a = lees(soort, n); a = a[:, ::-1] if n in ('rechts', 'plafond') else a
        if a.shape[0] != h or a.shape[1] != w: a = np.array(Image.fromarray(a).resize((w, h), Image.LANCZOS))
        if n in ('links', 'rechts', 'vloer', 'plafond', 'l4'): a = a.copy(); a[..., 3] = 255
        d = 4; p = np.pad(voor(a), ((d, d), (d, d), (0, 0)), 'edge'); V[y - d:y + h + d, x - d:x + w + d] = p[:, :]
    L.append(V)
K = 5; A = np.concatenate([np.concatenate(L[i:i + K] + [np.zeros_like(L[0])] * (K - len(L[i:i + K])), 1) for i in range(0, len(L), K)]); Image.fromarray(A).save(uit, quality=q, alpha_quality=80, method=5); print(len(Z), 'zaken', A.shape, os.path.getsize(uit) // 1024, 'KB')
