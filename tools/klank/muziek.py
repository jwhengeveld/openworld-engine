#!/usr/bin/env python3
"""Maakt de muziek van het spel: elk nummer bestaat uit drie lagen (rustig, spannend, vol gas) die precies even lang zijn en naadloos rondlopen.
Alles is zelf gecomponeerd en met numpy gemaakt; er zitten geen opnames van anderen in.
python3 tools/klank/muziek.py [nummer ...]   (numpy, scipy en ffmpeg nodig; schrijft game/snd/)"""
import json, os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt

SR, UIT = 44100, os.path.join(os.path.dirname(__file__), '..', '..', 'game', 'snd')
rs = np.random.RandomState(7)
hz = lambda n: 440 * 2 ** ((n - 69) / 12)
NM = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def noot(s):
    """'F#4' -> midi"""
    if not isinstance(s, str): return s
    a = NM[s[0]]; i = 1
    if s[i] == '#': a += 1; i += 1
    elif s[i] == 'b': a -= 1; i += 1
    return a + 12 * (int(s[i:]) + 1)
def fl(x, f, soort, orde=2): return sosfilt(butter(orde, np.array(f) / (SR / 2), soort, output='sos'), x)
ruis = lambda n: rs.uniform(-1, 1, n)

# ---------- klankbronnen
def omh(n, a, d, s, r, vast):
    """aanzet, afname, aanhouden, loslaten (seconden)"""
    t = np.arange(n) / SR; e = np.minimum(1, t / max(a, 1e-4)) * (s + (1 - s) * np.exp(-np.maximum(0, t - a) / max(d, 1e-4)))
    return e * np.where(t < vast, 1, np.exp(-(t - vast) / max(r, 1e-4)))
def golf(f, n, cut, res=0., even=1., vib=0., vibf=5.5, vibt=.25, fase=None, glij=0.):
    """zaagtand uit losse boventonen met een filter dat beweegt; klinkt daardoor nooit scherp of ruizig"""
    t = np.arange(n) / SR; k0 = int(min(64, 15000 / f)); uit = np.zeros(n); ph = f * t
    if vib: ph = ph + f * vib * np.cumsum(np.sin(2 * np.pi * vibf * t) * np.minimum(1, t / vibt) ** 2) / SR
    if glij: ph = ph + f * glij * .05 * (1 - np.exp(-t / .05))
    ph = (ph + (rs.rand() if fase is None else fase)) * 2 * np.pi
    for k in range(1, max(2, k0 + 1)):
        a = (1 if k & 1 else even) / k
        if a < 1e-4: continue
        x = k * f / cut; uit += np.sin(k * ph) * a * (1 + res * np.exp(-((x - 1) / .35) ** 2)) / np.sqrt(1 + x ** 6)
    return uit
KAS = {}
def bewaar(f):
    def g(*a, **k):
        s = (f.__name__, a, tuple(sorted(k.items())))
        if s not in KAS: KAS[s] = f(*a, **k)
        return KAS[s]
    return g
@bewaar
def bas(n, d, hard=1., open_=900):
    m = int((d + .08) * SR); t = np.arange(m) / SR; f = hz(n); c = 140 + open_ * np.exp(-t / .09) * hard
    x = golf(f, m, c, .9, fase=0) * .8 + golf(f * 1.004, m, c, .5, fase=.3) * .5 + np.sin(2 * np.pi * f * t) * .9
    return np.tanh(x * 1.5) * omh(m, .004, .25, .7, .02, d) * .62
@bewaar
def pluk(n, d, open_=3200, stem=3):
    m = int((d + .30) * SR); t = np.arange(m) / SR; L = np.zeros((2, m))
    for i in range(stem):
        q = i / max(1, stem - 1) * 2 - 1; x = golf(hz(n) * 2 ** (q * .09 / 12), m, 260 + open_ * np.exp(-t / .10), .6); L += np.outer([.5 - q * .35, .5 + q * .35], x)
    return L * omh(m, .002, .16, .18, .10, d) * .5
@bewaar
def kussen(n, d, open_=1500, aan=.5):
    m = int((d + .7) * SR); t = np.arange(m) / SR; L = np.zeros((2, m)); c = open_ * (.55 + .45 * np.minimum(1, t / max(.1, d * .7)))
    for i in range(6): q = i / 5 * 2 - 1; L += np.outer([.5 - q * .45, .5 + q * .45], golf(hz(n) * 2 ** (q * .14 / 12), m, c, .1, vib=.002, vibf=4 + i * .3))
    return L * omh(m, aan, 9, 1, .22, d) * .16
@bewaar
def koper(n, d, hard=1.):
    m = int((d + .14) * SR); t = np.arange(m) / SR; L = np.zeros((2, m)); c = 350 + 3600 * hard * np.minimum(1, t / .045) * (.42 + .58 * np.exp(-t / .22))
    for i in range(4): q = i / 3 * 2 - 1; L += np.outer([.5 - q * .3, .5 + q * .3], golf(hz(n) * 2 ** (q * .08 / 12), m, c, .35, vib=.004, vibf=5.2 + i * .2, glij=-.03))
    return np.tanh(L * .8) * omh(m, .018, .30, .72, .05, d) * .42
@bewaar
def strijk(n, d, hard=1., tril=0.):
    """strijkers: kort gestreken, of trillend als tril > 0"""
    m = int((d + .20) * SR); t = np.arange(m) / SR; L = np.zeros((2, m))
    for i in range(5):
        q = i / 4 * 2 - 1; x = golf(hz(n) * 2 ** (q * .11 / 12), m, 1300 + 2600 * hard, .1, vib=.0035, vibf=5 + i * .35, vibt=.4)
        if tril: x = x * (.55 + .45 * np.sin(2 * np.pi * (tril + i * .4) * t + i * 1.7))
        L += np.outer([.5 - q * .42, .5 + q * .42], x)
    b = fl(ruis(m), [1800, 5200], 'band') * np.exp(-t / .035) * .5; L = L + b
    return (L + .5 * fl(L, [380, 760], 'band')) * omh(m, .012 if d < .5 else .09, .22 if d < .5 else 5, .45 if d < .5 else .95, .07, d) * .20
@bewaar
def gitaar(n, d, dicht=True):
    m = int((d + .05) * SR); t = np.arange(m) / SR; L = []
    for kant in (0, 1):
        x = sum(golf(hz(n + i) * 2 ** ((rs.rand() - .5) * .12 / 12), m, 1600 * np.exp(-t / .07) + 500 if dicht else 3800) * v for i, v in ((0, 1), (7, .8), (12, .55)))
        x = np.tanh(x * (5 if dicht else 7)); x = fl(fl(x, 95, 'high'), 4300, 'low', 4); x += .5 * fl(x, [900, 2400], 'band'); L.append(x)
    return np.array(L) * omh(m, .002, .07 if dicht else 1.6, .05 if dicht else .6, .02, d) * .33
@bewaar
def zang(n, d, scherp=1.):
    """de melodiestem: twee blokgolven met een beetje zaagtand en late vibrato"""
    m = int((d + .22) * SR); t = np.arange(m) / SR; c = 700 + 2300 * scherp * (.6 + .4 * np.exp(-t / .2)); a = golf(hz(n) * 1.003, m, c, .3, .25, vib=.006, glij=-.035); b = golf(hz(n) * .997, m, c, .3, .6, vib=.006, glij=-.035)
    return np.array([a + b * .55, a * .55 + b]) * omh(m, .012, .5, .75, .07, d) * .30
@bewaar
def orgel(n, d):
    m = int((d + .05) * SR); t = np.arange(m) / SR; f = hz(n); x = sum(v * np.sin(2 * np.pi * f * k * t + k) for k, v in ((.5, .5), (1, 1), (2, .7), (3, .45), (4, .3), (6, .15), (8, .12)))
    return np.tanh(x * .7) * omh(m, .004, .2, .7, .015, d) * .26
@bewaar
def staaf(n, d=.5, hard=1.):
    m = int(1.0 * SR); t = np.arange(m) / SR; f = hz(n); x = np.sin(2 * np.pi * f * t) * np.exp(-t / .30) + .45 * hard * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t / .07) + .2 * hard * np.sin(2 * np.pi * f * 9.6 * t) * np.exp(-t / .02)
    return x * np.minimum(1, t / .001) * .42
@bewaar
def klok(n, d=3., vals=0.):
    m = int(d * SR); t = np.arange(m) / SR; f = hz(n) * (1 + vals); x = sum(v * np.sin(2 * np.pi * f * k * t) * np.exp(-t / (d * q)) for k, v, q in ((.5, .3, .5), (1, 1, .34), (1.19, .5, .25), (1.5, .3, .2), (2, .5, .2), (2.74, .3, .12), (3.76, .2, .08)))
    return x * np.minimum(1, t / .002) * .3
@bewaar
def toets(n, d=1.6, hard=.8):
    m = int((d + .3) * SR); t = np.arange(m) / SR; f = hz(n); x = sum(np.sin(2 * np.pi * f * k * np.sqrt(1 + .0006 * k * k) * t) * np.exp(-t * (1.1 + k * .55)) * hard ** (k - 1) / k for k in range(1, 12))
    return x * omh(m, .003, 9, 1, .12, d) * .42

# ---------- slagwerk
@bewaar
def trom(laag=46, d=.34, klik=1.):
    m = int(d * SR); t = np.arange(m) / SR; f = laag + 150 * np.exp(-t / .018) + 40 * np.exp(-t / .07); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (d * .42)) + klik * .35 * fl(ruis(m), 2500, 'high') * np.exp(-t / .004)
    return np.tanh(x * 1.9) * np.minimum(1, (d - t) / .03) * .92
@bewaar
def snaar(d=.24, hoog=1.):
    m = int(d * SR); t = np.arange(m) / SR; x = np.sin(2 * np.pi * (185 * t + 9 * (1 - np.exp(-t / .02)))) * np.exp(-t / .07) * .8 + fl(ruis(m), [900, 9000], 'band') * np.exp(-t / (.085 * hoog)) * .95 + fl(ruis(m), [5000, 11000], 'band', 1) * np.exp(-t / .03) * .22
    return np.tanh(x * 1.3) * np.minimum(1, (d - t) / .02) * .40
@bewaar
def klap(d=.26):
    m = int(d * SR); t = np.arange(m) / SR; e = sum(np.where(t >= q, np.exp(-(t - q) / (.010 if q < .03 else .075)), 0) for q in (0, .011, .022, .031)); return fl(ruis(m), [850, 5200], 'band') * e * .6
@bewaar
def bekken(d=.05, f=7200, v=0):
    m = int((d * 4 + .02) * SR); t = np.arange(m) / SR; x = fl(ruis(m), f, 'high', 3) + .4 * sum(np.sign(np.sin(2 * np.pi * q * t)) for q in (5330, 6170, 7990, 9210)) * .25; return fl(x, 6000, 'high') * np.exp(-t / d) * .30
@bewaar
def slag(d=2.4):
    m = int(d * SR); t = np.arange(m) / SR; return np.array([fl(ruis(m), [3200, 10500], 'band', 1) for _ in (0, 1)]) * np.exp(-t / (d * .2)) * np.minimum(1, t / .004) * .30
@bewaar
def pauk(f=70, d=1.1, hard=1.):
    m = int(d * SR); t = np.arange(m) / SR; x = np.sin(2 * np.pi * np.cumsum(f * (1 + .5 * np.exp(-t / .03))) / SR) * np.exp(-t / (d * .28)) + .4 * np.sin(2 * np.pi * f * 1.58 * t) * np.exp(-t / .12) + .5 * hard * fl(ruis(m), [200, 2400], 'band') * np.exp(-t / .03)
    return np.tanh(x * 1.7) * .75
@bewaar
def dreun(d=3.):
    """filmdreun: diep, met een lange staart"""
    m = int(d * SR); t = np.arange(m) / SR; x = np.sin(2 * np.pi * np.cumsum(34 + 60 * np.exp(-t / .12)) / SR) * np.exp(-t / (d * .3)) * 1.2; L = np.array([fl(ruis(m), 420, 'low') for _ in (0, 1)]) * np.exp(-t / (d * .22)) * 1.4 + fl(ruis(m), [500, 3000], 'band') * np.exp(-t / .06) * .5; return np.tanh(L + x) * .8
def aanloop(d, f0=400, f1=7000):
    """ruis die aanzwelt naar de volgende maat"""
    m = int(d * SR); t = np.arange(m) / m; L = []
    for _ in (0, 1):
        x = ruis(m); r = np.zeros(m)
        for i in range(8): a, b = i / 8, (i + 1) / 8; fc = f0 * (f1 / f0) ** ((a + b) / 2); r += fl(x, [fc * .7, min(20000, fc * 1.5)], 'band') * np.clip(1 - np.abs(t - (a + b) / 2) * 8, 0, 1)
        L.append(r)
    return np.array(L) * t ** 2 * .55

# ---------- een nummer
class Laag:
    def __init__(s, st): s.st = st; s.x = np.zeros((2, st.n)); s.z = np.zeros((2, st.n)); s.e = np.zeros((2, st.n))
    def leg(s, x, tel, v=1., pan=0., galm=0., echo=0.):
        """zet een klank op een tel; wat over het eind loopt komt vooraan terug, zodat de lus naadloos is"""
        if x.ndim == 1: x = np.outer([np.cos((pan + 1) * np.pi / 4) * 1.414, np.sin((pan + 1) * np.pi / 4) * 1.414], x)
        elif pan: x = x * np.array([[min(1, 1 - pan)], [min(1, 1 + pan)]])
        i = int(round(tel * 60 / s.st.bpm * SR)) % s.st.n; x = x[:, :s.st.n] * v; m = x.shape[1]; a = min(m, s.st.n - i)
        for b, k in ((s.x, 1), (s.z, galm), (s.e, echo)):
            if k: b[:, i:i + a] += x[:, :a] * k; b[:, :m - a] += x[:, a:] * k
        return s
    def patroon(s, klank, p, maten, v=1., **k):
        """'X..x' per zestiende; X hard, x gewoon, o zacht"""
        for i in maten:
            for j, c in enumerate(p.replace(' ', '').replace('|', '')):
                if c != '.': s.leg(klank, i * 4 + j / 4 + (s.st.swing if j & 1 else 0), v * {'X': 1, 'x': .74, 'o': .40}[c], **k)
        return s
    def wijs(s, f, tekst, tel, v=1., over=0, los=.94, **k):
        """'E5:1.5 -:.5 G5' noten met duur in tellen"""
        d = 1.
        for w in tekst.split():
            n, _, q = w.partition(':'); d = float(q) if q else d
            if n != '-': s.leg(f(noot(n) + over, round(d * 60 / s.st.bpm * los, 4)), tel, v, **k)
            tel += d
        return s
class Stuk:
    helder = .42
    def __init__(s, naam, bpm, maten, galm=1.8, swing=0.): s.naam, s.bpm, s.maten, s.swing = naam, bpm, maten, swing; s.n = int(round(maten * 240 / bpm * SR)); s.galm = galm; s.L = [Laag(s) for _ in range(3)]
    def ronde(s, x, ir): m = s.n; k = np.zeros(m); 
    def zaal(s, x, d):
        m = min(s.n, int(d * 1.6 * SR)); t = np.arange(m) / SR; uit = []
        for c in (0, 1):
            r = np.random.RandomState(40 + c); ir = np.zeros(s.n); q = r.uniform(-1, 1, m) * np.exp(-t * 6.9 / d); q = fl(q, 5200, 'low', 1) * np.minimum(1, t / .012); ir[:m] = q / np.sqrt((q ** 2).sum()); uit.append(np.fft.irfft(np.fft.rfft(x[c]) * np.fft.rfft(ir), s.n))
        return np.array(uit)
    def echo(s, x, tel=.75, terug=.42):
        d = int(tel * 60 / s.bpm * SR); uit = np.zeros_like(x); v = 1.
        for i in range(1, 7): v *= terug if i > 1 else 1; uit += np.roll(x if i & 1 else x[::-1], d * i, 1) * v
        return np.array([fl(q, [300, 5200], 'band', 1) for q in uit]) * .5
    def pomp(s, maten, p='X...X...X...X...', diep=.55, terug=.20):
        """alles even wegduwen onder de grote trom"""
        g = np.ones(s.n); m = int(terug * SR); w = 1 - diep * (1 - np.linspace(0, 1, m) ** .7)
        for i in maten:
            for j, c in enumerate(p):
                if c != '.': a = int(round((i * 4 + j / 4) * 60 / s.bpm * SR)); q = min(m, s.n - a); g[a:a + q] = np.minimum(g[a:a + q], w[:q])
        s.g = g
    def klaar(s, balans=(1, 1, 1), luid=.158):
        P = []
        for l, b in zip(s.L, balans):
            l.x = np.array([q - .38 * fl(q, [210, 520], 'band', 1) for q in l.x]); l.z = np.array([fl(q, 220, 'high', 1) for q in l.z])  # ruimte in het midden, en geen galm op het laag
            x = l.x + s.zaal(l.z, s.galm) * .9 + s.echo(l.e); x = x * getattr(s, 'g', 1) if not getattr(l, 'vrij', False) else x
            if hasattr(l, 'slagw'): x = x + l.slagw.x + s.zaal(l.slagw.z, .9) * .8
            P.append(np.array([fl(q, 30, 'high') - .28 * fl(q, 105, 'low', 1) + s.helder * fl(q, 2600, 'high', 1) for q in x]) * b)  # iets minder dreun, iets meer glans
        tot = sum(P); r = np.sqrt((tot ** 2).mean()); g = luid / r; tot = tot * g; e = np.maximum(np.abs(tot).max(0), 1e-6); lim = .93  # samen begrenzen, zodat de lagen bij elkaar nooit kraken
        w = int(.006 * SR); from_ = np.minimum(1, lim / e); from scipy.ndimage import minimum_filter1d, uniform_filter1d
        gg = uniform_filter1d(minimum_filter1d(from_, w * 2, mode='wrap'), w, mode='wrap'); P = [p * g * gg for p in P]
        os.makedirs(UIT, exist_ok=True); rand = int(.25 * SR); info = {'d': s.n / SR, 'bpm': s.bpm, 'n': sum(np.abs(p).max() > 1e-4 for p in P).item()}
        for i, p in enumerate(P):
            if np.abs(p).max() < 1e-4: continue
            q = np.concatenate([p[:, -rand:], p, p[:, :rand]], 1).T.astype('<f4'); f = os.path.join(UIT, f'{s.naam}-{i + 1}.mp3')
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-ac', '1' if i == 2 else '2', '-c:a', 'libmp3lame', '-b:a', '72k' if i == 2 else '104k', f], input=q.tobytes(), check=True)
        if os.environ.get('PROEF'): q = sum(P).T.astype('<f4'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', os.path.join(os.environ['PROEF'], s.naam + '.wav')], input=q.tobytes(), check=True)
        print(s.naam, f'{s.n / SR:.2f}s', 'piek %.2f' % np.abs(sum(P)).max(), 'rms', ' '.join('%.3f' % np.sqrt((p ** 2).mean()) for p in P), 'begrensd %.0f%%' % (100 * (from_ < .98).mean()), flush=True); return s.naam, info
def drums(st, i): l = st.L[i]; l.slagw = getattr(l, 'slagw', None) or Laag(st); return l.slagw
R = range

# ---------- de nummers
def race():
    """144 slagen, e klein: rollende bas, gitaar en een melodie die pas in de laatste ronde helemaal losgaat"""
    s = Stuk('race', 144, 32); a, b, c = s.L; A = [('E', 40, (64, 67, 71)), ('C', 36, (64, 67, 72)), ('G', 43, (62, 67, 71)), ('D', 38, (62, 66, 69)), ('E', 40, (64, 67, 71)), ('C', 36, (64, 67, 72)), ('A', 45, (64, 69, 72)), ('B', 35, (63, 66, 71))]; B = [('C', 36, (64, 67, 72)), ('D', 38, (66, 69, 74)), ('E', 40, (67, 71, 76)), ('E', 40, (67, 71, 76)), ('C', 36, (64, 67, 72)), ('D', 38, (66, 69, 74)), ('G', 43, (67, 71, 74)), ('B', 35, (66, 71, 75))]
    d = drums(s, 0); alle = R(32); d.patroon(trom(), 'X...X...X...X.o.', alle, .95); d.patroon(bekken(.035), 'o.x.o.x.o.x.o.xo', alle, .55, pan=.25); d.patroon(snaar(), '....X.......X...', [m for m in alle if m % 8 != 7], .62, galm=.16); d.patroon(snaar(), '....X..x.x.xXxXX', [7, 15, 23, 31], .55, galm=.16)
    for q in (0, 16): d.leg(slag(), q * 4, .5, galm=.2)
    for i, (_, g, ak) in enumerate(A + B):
        for m in (0, 1):
            t0 = (i * 2 + m) * 4
            for j, w in enumerate('X.xxo.xxX.xxo.xX' if m else 'X.xxo.xxX.xxx.xx'):
                if w != '.': a.leg(bas(g + (12 if j in (6, 14) else 0), .11, 1. if w == 'X' else .7), t0 + j / 4, .62)
            for j in R(8): a.leg(pluk((ak * 2)[[0, 1, 2, 1, 0, 2, 1, 2][j]] + (12 if j in (2, 5) else 0), .10, 2200), t0 + j / 2, .20, pan=(j % 2 - .5) * .8, echo=.35, galm=.1)
    e = drums(s, 1); e.patroon(bekken(.02, 8200), 'xoxoxoxoxoxoxoxo', alle, .42, pan=-.3); e.patroon(bekken(.16), '..x...x...x...x.', R(16, 32), .50, pan=.15); e.patroon(klap(), '....X.......X...', alle, .46, galm=.22)
    for i, (_, g, ak) in enumerate(A + B):
        r = g if g >= 38 else g + 12; r = r if r < 47 else r - 12
        for m in (0, 1):
            t0 = (i * 2 + m) * 4
            for j, w in enumerate('X.oox.ooX.oox.oo'):
                if w != '.': b.leg(gitaar(r, .30 if w == 'X' and m == 0 and j == 0 else .10, not (w == 'X' and j == 0)), t0 + j / 4, .50 if w == 'X' else .34)
        for n in ak: b.leg(kussen(n, 7.6 * 60 / 144, 1900, .08), i * 8, .30, galm=.3)
        for q in (0, 1.5, 3): [b.leg(koper(n, .16), i * 8 + 4 + q, .20, galm=.3) for n in ak]
    b.wijs(zang, 'E5:1.5 G5:1.5 C6:1 B5:2 G5:2 A5:1.5 F#5:1.5 D5:1 A5:3 F#5:1 G5:3 F#5:1 E5:3 D5:1 E5:6 -:2 E5:1.5 G5:1.5 C6:1 B5:2 C6:2 D6:1.5 A5:1.5 F#5:1 A5:2 D6:2 B5:3 A5:1 G5:2 D6:2 D#6:4 B5:2 F#5:2', 64, .27, galm=.3, echo=.3)
    f = drums(s, 2); f.patroon(pauk(92, .5), '......x...x...x.', alle, .42, pan=-.4, galm=.2); f.patroon(pauk(120, .4), '...x.......x....', alle, .36, pan=.4, galm=.2); f.patroon(trom(50, .2), '..x...x...x...x.', alle, .34)
    for q in (0, 8, 16, 24): f.leg(slag(), q * 4, .55, galm=.2); f.leg(dreun(2.2), q * 4, .30)
    for q in (7, 15, 23, 31): c.leg(aanloop(4 * 60 / 144), q * 4, .42)
    for i, (_, g, ak) in enumerate(A + B):
        for m in (0, 1):
            for j in R(16): c.leg(pluk(ak[(j * 2 + j // 4) % 3] + 12 * (1 + (j % 4 == 3)), .06, 4200, 2), (i * 2 + m) * 4 + j / 4, .10 if j % 4 else .16, echo=.2, pan=(j % 2 - .5) * 1.2)
    c.wijs(zang, 'B4:.75 E5:.75 G5:.5 F#5:1 E5:1 B4:.75 E5:.75 G5:.5 A5:2 G5:.75 E5:.75 C5:.5 E5:1 G5:1 C6:3 B5:1 D5:.75 G5:.75 B5:.5 A5:1 G5:1 D5:.75 G5:.75 B5:.5 D6:2 A5:.75 F#5:.75 D5:.5 F#5:1 A5:1 F#5:4', 0, .25, galm=.35, echo=.25)
    c.wijs(zang, 'B4:.75 E5:.75 G5:.5 F#5:1 E5:1 B5:.75 A5:.75 G5:.5 B5:2 C6:.75 B5:.75 G5:.5 E5:1 G5:1 C6:3 D6:1 E6:1.5 D6:1.5 C6:1 A5:3 C6:1 B5:1.5 A5:1.5 F#5:1 D#5:2 F#5:1 B5:1', 32, .25, galm=.35, echo=.25)
    c.wijs(zang, 'E5:1.5 G5:1.5 C6:1 B5:2 G5:2 A5:1.5 F#5:1.5 D5:1 A5:3 F#5:1 G5:3 F#5:1 E5:3 D5:1 E5:6 -:2 E5:1.5 G5:1.5 C6:1 B5:2 C6:2 D6:1.5 A5:1.5 F#5:1 A5:2 D6:2 B5:3 A5:1 G5:2 D6:2 D#6:4 B5:2 F#5:2', 64, .20, over=-12, galm=.3, echo=.2)
    s.pomp(alle, 'X...X...X...X...', .50, .19); return s.klaar((.85, 2.0, 1.75))

def kart():
    """156 slagen, vrolijk en brutaal: orgel op de tegentel, springende bas, blazers en een marimba; de derde laag is voor de laatste ronde"""
    s = Stuk('kart', 156, 32, 1.2, swing=.03); a, b, c = s.L; K = {'G': (43, (59, 62, 67)), 'C': (48, (60, 64, 67)), 'D': (50, (62, 66, 69)), 'E': (40, (59, 64, 67)), 'A': (45, (60, 64, 69)), 'F': (41, (60, 65, 69)), 'B': (47, (59, 63, 66))}; V = 'G G C C G E A D G G C C F D G G C C G G A A D D C C G E A D G D'.split()
    d = drums(s, 0); alle = R(32); d.patroon(trom(52, .26), 'X.....x.X...o...', alle, .85); d.patroon(snaar(.18), '....X.......X..o', [m for m in alle if m % 8 != 7], .55, galm=.10); d.patroon(snaar(.18), 'X..X..X.X.x.XxXX', [7, 15, 23, 31], .46, galm=.10); d.patroon(bekken(.03), 'x.o.x.o.x.o.x.oo', alle, .5, pan=.3)
    for q in (0, 16): d.leg(slag(1.6), q * 4, .42)
    for m, k in enumerate(V):
        g, ak = K[k]; t0 = m * 4
        for q, n, l in ((0, 0, .20), (.75, 0, .10), (1, 12, .10), (1.5, 7, .14), (2, 0, .2), (2.75, 10 if k == 'G' else 12, .10), (3, 7, .14), (3.5, 5 if k == 'G' else 7, .12)): a.leg(bas(g + n - (12 if g + n > 57 else 0), l, .9, 1300), t0 + q, .80)
        for q in (.5, 1.5, 2.5, 3.5): [a.leg(orgel(n, .09), t0 + q, .34, pan=-.25, galm=.08) for n in ak]
    M1 = 'D5:.5 G5 B5 G5 A5:.75 B5:.25 A5:.5 G5 D5:.5 G5 B5 D6 B5:1 G5 E5:.5 G5 C6 G5 B5:.75 C6:.25 B5:.5 A5 G5:1.5 E5:.5 C5:2 D5:.5 G5 B5 G5 A5:.75 B5:.25 A5:.5 G5 B5:.5 A5 G5 E5 G5:1 B5 C6:.5 B5 A5 G5 E5:1 A5 F#5:.5 A5 D6 C6 A5:1 F#5'
    M2 = 'D5:.5 G5 B5 G5 A5:.75 B5:.25 A5:.5 G5 D5:.5 G5 B5 D6 G6:1 D6 C6:.5 E6 D6 C6 B5:.75 C6:.25 B5:.5 A5 G5:1.5 A5:.5 G5:1 E5 F5:.5 A5 C6 A5 F6:1 C6 D6:.5 C6 A5 F#5 D5:1 F#5 G5:.5 G5 -:.5 B5 D6:.5 -:.5 G6:1 G5:1 -:3'
    b.wijs(staaf, M1, 0, .40, galm=.12, echo=.1, pan=.1); b.wijs(staaf, M2, 32, .40, galm=.12, echo=.1, pan=.1); b.wijs(koper, M1, 0, .13, over=-12, los=.7, galm=.15); b.wijs(koper, M2, 32, .15, over=-12, los=.7, galm=.15)
    M3 = 'E6:1.5 D6:.5 C6:1 G5 E5:.5 G5 C6 E6 D6:1 C6 B5:1.5 A5:.5 B5:1 D6 G5:.5 B5 D6 G6 D6:2 C6:1.5 B5:.5 A5:1 E5 A5:.5 B5 C6 E6 C6:1 A5 D6:1 -:.5 D6 E6:.5 D6 C6 A5 F#5:.5 A5 C6 D6 F#6:1 D6'
    M4 = 'E6:1.5 D6:.5 C6:1 G5 C6:.5 D6 E6 G6 E6:1 C6 D6:1.5 B5:.5 G5:1 B5 E6:.5 D6 B5 G#5 E5:1 B5 C6:.5 B5 A5 C6 E6:1 A6 F#6:.5 E6 D6 C6 A5:.5 F#5 D5 F#5 G5:.5 B5 D6 G6 -:.5 F#6 G6 -:.5 A5:.5 C6 D6 F#6 A6:1 -:1'
    b.wijs(koper, M3, 64, .30, over=-12, los=.8, galm=.2); b.wijs(koper, M4, 96, .30, over=-12, los=.8, galm=.2); b.wijs(staaf, M3, 64, .24, galm=.12); b.wijs(staaf, M4, 96, .24, galm=.12)
    for m, k in enumerate(V):
        if m % 4 == 3: [b.leg(koper(n + 12, .12), m * 4 + q, .20, galm=.2) for n in K[k][1] for q in (2, 2.75, 3.5)]
    e = drums(s, 1); e.patroon(klap(), '....x.......x...', alle, .35, galm=.12); e.patroon(bekken(.02, 9000), '.o.x.o.x.o.x.o.x', alle, .45, pan=-.35)
    f = drums(s, 2); f.patroon(bekken(.05, 6000), 'xoXoxoXoxoXoxoXo', alle, .45); f.patroon(trom(56, .16), '..x...x...x...x.', alle, .40); f.patroon(staaf(96, .1), 'x..x..x.x..x..x.', alle, .12, pan=.5)
    for m, k in enumerate(V):
        for j in (2, 3, 6, 10, 11, 14): c.leg(pluk(K[k][1][(j + j // 3) % 3] + 12, .05, 3000, 2), m * 4 + j / 4, .22, pan=.5)
        for j in R(8): c.leg(bas(K[k][0] + (12 if j & 1 and K[k][0] < 46 else 0), .09, 1., 1800), m * 4 + j / 2, .36)
        [c.leg(koper(n, .10), m * 4 + q, .20, galm=.15) for n in K[k][1] for q in ((0, .75, 1.5) if m % 2 else (0,))]
    for q in (15, 31): c.leg(aanloop(4 * 60 / 156), q * 4, .4)
    return s.klaar((.85, 1.9, 1.7))

def ster():
    """korte lus voor de burgemeesterskroon: alles glimt en gaat dubbel zo snel"""
    s = Stuk('ster', 176, 8, 1.0); a, b, c = s.L; alle = R(8); d = drums(s, 0); d.patroon(trom(54, .22), 'X...X...X...X...', alle, .85); d.patroon(klap(), '....X.......X...', alle, .5); d.patroon(bekken(.05), '..X...X...X...X.', alle, .6); d.patroon(bekken(.02, 9000), 'xoxoxoxoxoxoxoxo', alle, .4)
    for m, (g, ak) in enumerate([(41, (65, 69, 72)), (43, (67, 71, 74)), (45, (69, 72, 76)), (48, (67, 72, 76)), (41, (65, 69, 72)), (43, (67, 71, 74)), (48, (72, 76, 79)), (48, (72, 76, 79))]):
        for j in R(8): a.leg(bas(g + (12 if j & 1 else 0), .10, 1., 1500), m * 4 + j / 2, .55)
        for j in R(16): a.leg(staaf(ak[j % 3] + 12 * (1 + (j // 3) % 2), .1), m * 4 + j / 4, .26, pan=np.sin(j) * .6, echo=.15, galm=.1)
        for q in (0, 1.5, 3): [a.leg(koper(n, .13), m * 4 + q, .24, galm=.15) for n in ak]
    for l in (b, c): l.leg(np.zeros(100), 0)
    return s.klaar()

def jacht():
    """130 slagen, d klein: politie achter je aan. Eerst alleen een hartslag van bas, dan trommels en blazers, dan paniek"""
    s = Stuk('jacht', 130, 32); a, b, c = s.L; alle = R(32); V = [(38, (62, 65, 69)), (38, (62, 65, 70)), (34, (62, 65, 70)), (36, (60, 64, 67)), (38, (62, 65, 69)), (41, (60, 65, 69)), (43, (62, 67, 70)), (45, (61, 64, 69))] * 2
    d = drums(s, 0); d.patroon(trom(44, .30), 'X.....x...X.....', alle, .80); d.patroon(bekken(.025), 'x.oox.oox.oox.oo', alle, .55, pan=.2); d.patroon(bekken(.02, 5200), '....x.......x...', alle, .5, pan=-.3, galm=.3)
    for i, (g, ak) in enumerate(V):
        for m in (0, 1):
            t0 = (i * 2 + m) * 4
            for j, n in enumerate((0, 0, 12, 0, 0, 10, 0, 12, 0, 0, 12, 0, 7, 0, 10, 12)): a.leg(bas(g + n, .085, 1. if j % 4 == 0 else .65, 700), t0 + j / 4, .60 if j % 4 == 0 else .46)
        a.leg(kussen(ak[0] - 12, 7.5 * 60 / 130, 700, 1.0), i * 8, .30, galm=.3)
        for j in (3, 11, 19, 27): a.leg(pluk(ak[j % 3] + 12, .08, 2400), i * 8 + j / 4, .24, pan=.5 if j % 2 else -.5, echo=.7, galm=.2)
    e = drums(s, 1); e.patroon(snaar(.26), '....X.......X...', [m for m in alle if m % 8 != 7], .70, galm=.2); e.patroon(snaar(.2), 'x.x.X.x.xxxxXXXX', [15, 31], .42, galm=.25); e.patroon(pauk(90, .5), 'x.x.X.x.xxxxXXXX', [7, 23], .55, galm=.25); e.patroon(pauk(78, .6), 'x..x..x.....x..x', alle, .44, pan=-.3, galm=.15); e.patroon(pauk(104, .5), '..........x..x..', alle, .40, pan=.35, galm=.15)
    for q in R(0, 32, 8): e.leg(slag(), q * 4, .5); e.leg(dreun(2.6), q * 4, .4)
    for i, (g, ak) in enumerate(V):
        t0 = i * 8
        for q, l in ((0, .40), (2.5, .12), (3, .12), (4.5, .3)): [b.leg(koper(n, l), t0 + q, .25, galm=.35) for n in (*ak, g + 12)]
        for j in R(16): b.leg(strijk((ak[0], ak[1], ak[0], ak[2])[j % 4], .12), t0 + j / 2, .30 if j % 4 == 0 else .22, galm=.2, pan=-.2)
    b.wijs(koper, 'D4:3 F4:1 E4:2 D4:2 A4:4 -:4 Bb4:3 A4:1 F4:4 E4:4 -:4 D4:3 F4:1 E4:2 D4:2 C5:4 A4:4 Bb4:2 A4:2 G4:4 A4:6 C#5:2', 0, .46, galm=.4)
    b.wijs(koper, 'D5:3 F5:1 E5:2 D5:2 Bb4:3 D5:1 A4:4 D5:3 F5:1 A5:2 G5:2 F5:3 E5:1 E5:2 C#5:2', 64, .46, galm=.4)
    b.wijs(koper, 'D5:3 F5:1 E5:2 D5:2 Bb4:3 D5:1 C5:4 D5:3 E5:1 F5:2 A5:2 Bb5:3 A5:1 A5:4', 96, .46, galm=.4)
    f = drums(s, 2); f.patroon(bekken(.02, 8500), 'xxxxxxxxxxxxxxxx', alle, .42, pan=-.2); f.patroon(trom(50, .2), 'x.x.....x.x...x.', alle, .42); f.patroon(bekken(.14), '..x...x...x...x.', alle, .45, pan=.2)
    for i, (g, ak) in enumerate(V):
        for m in (0, 1):
            for j in R(16): c.leg(strijk((ak[2], ak[2] + 1, ak[2], ak[1])[j % 4] + 12, .06, 1.), (i * 2 + m) * 4 + j / 4, .34 if j % 4 == 0 else .24, galm=.2)
        for r in (12, 24): c.leg(strijk(ak[0] + r, 7.7 * 60 / 130, 1., 9.), i * 8, .20, galm=.4)
    for q in (7, 15, 23, 31): c.leg(aanloop(4 * 60 / 130), q * 4, .5)
    s.pomp(alle, 'X.....X...X.....', .35, .18); return s.klaar((1, .95, .85))

def zombie():
    """96 slagen, bijna geen muziek: een lage toon, verre klokken en iets dat over een snaar schraapt. Daarna een hartslag, en pas in de golf de trommels"""
    s = Stuk('zombie', 96, 24, 4.2); a, b, c = s.L; alle = R(24); a.vrij = True; t4 = 60 / 96; V = [(36, 'C'), (36, 'C'), (37, 'D'), (36, 'C'), (32, 'G'), (31, 'G')]
    for i, (g, _) in enumerate(V):
        for n, v in ((g - 12, .34), (g, .42), (g + 7, .16), (g + 13, .08)): a.leg(kussen(n, 15.5 * t4, 420, 2.5), i * 16, v, galm=.35)
        for n in ((g + 24, g + 25, g + 30) if i % 2 else (g + 27, g + 28)): a.leg(strijk(n + 12, 7 * t4, .25, 6.5), i * 16 + 7, .085, galm=1.2, pan=(-.5 if n % 2 else .5))
    a.wijs(lambda n, d: toets(n, 3.2, .55), 'C5:3 Eb5:1 Db5:4 -:8 G5:1 Gb5:3 C5:4 -:8 C5:3 Eb5:1 E5:4 -:8', 4, .22, galm=1.3, echo=.4); a.wijs(lambda n, d: toets(n, 3.2, .55), 'Ab4:3 C5:1 B4:4 -:8 Gb5:1 F5:3 Db5:4 -:8 C5:2 B4:2 Ab4:4', 52, .22, galm=1.3, echo=.4)
    for q, n in ((0, 48), (30, 47), (48, 48), (78, 43)): a.leg(klok(n, 5.), q, .30, galm=1.4)
    for q in (13, 41, 66, 90):  # schrapen: ruis door een smal filter dat langzaam zakt
        m = int(2.6 * SR); t = np.arange(m) / m; x = golf(1, m, 1) * 0; f = 1900 - 900 * t + 120 * np.sin(t * 40); x = np.sin(2 * np.pi * np.cumsum(f) / SR + 2.2 * np.sin(2 * np.pi * np.cumsum(f * .503) / SR)) * (.5 + .5 * np.sin(2 * np.pi * np.cumsum(17 + 14 * t) / SR)) * np.sin(np.pi * t) ** 2; a.leg(fl(x, 900, 'high'), q, .030, pan=.7 if q % 4 else -.7, galm=2.2)
    d = drums(s, 1)
    for m in alle:
        for q, v in ((0, 1.), (.55, .62), (2, .9), (2.55, .55)): d.leg(trom(40, .42, .15), m * 4 + q, v * .80)
        if m % 4 == 3: d.leg(pauk(58, 1.6), m * 4 + 3, .5, galm=.5); d.leg(pauk(58, 1.6), m * 4 + 3.5, .65, galm=.5)
    for i, (g, _) in enumerate(V):
        for m in R(4):
            for j, n in enumerate((0, 0, 1, 0, 0, 3, 1, 0)): b.leg(strijk(g + 12 + n, .17, .35), i * 16 + m * 4 + j / 2, .56 if j in (0, 5) else .40, galm=.25, pan=-.15); (j in (0, 3, 5)) and b.leg(bas(g, .16, .4, 500), i * 16 + m * 4 + j / 2, .30)
    for q in (44, 92): b.leg(aanloop(4 * t4, 200, 3000), q, .22, galm=.3)
    e2 = drums(s, 1); e2.patroon(pauk(120, .35), '..x..x....x..x.x', R(8, 12), .30, pan=.5, galm=.6); e2.patroon(pauk(150, .3), 'x.....x...x.....', R(16, 24), .26, pan=-.5, galm=.6)
    e = drums(s, 2); e.patroon(pauk(62, .9), 'X..x..X...x.X...', alle, .74, pan=-.2, galm=.3); e.patroon(pauk(88, .7), '......x..x....xx', alle, .55, pan=.35, galm=.3); e.patroon(snaar(.3), '........X.......', alle, .62, galm=.45); e.patroon(bekken(.03, 5200), 'x.x.x.x.x.x.x.xx', alle, .40)
    for m, v in ((0, .6), (6, .35), (12, .6), (15, .3), (20, .5)): e.leg(dreun(2.4), m * 4, v)
    for i, (g, _) in enumerate(V):
        for m in R(4):
            for j, w in enumerate('X..X..X.X..X.xxx'):
                if w != '.': c.leg(gitaar(g + (1 if j > 12 else 0), .16, True), i * 16 + m * 4 + j / 4, .42)
        for n in (g + 36, g + 37, g + 42): c.leg(strijk(n - 12, 7.6 * t4, .5, 11.), i * 16, .14, galm=.5); c.leg(strijk(n - 11, 7.6 * t4, .5, 12.), i * 16 + 8, .16, galm=.5)
        for q in (0, 6, 10): [c.leg(koper(g + r, .55), i * 16 + q, .30, galm=.6) for r in (12, 13, 19)]
    return s.klaar((1, .85, .85), .135)

def hulp():
    """124 slagen, a klein: een tikkende klok en strijkers die blijven lopen; de derde laag is voor de laatste seconden"""
    s = Stuk('hulp', 124, 24, 2.2); a, b, c = s.L; alle = R(24); t4 = 60 / 124; V = [(45, (69, 72, 76)), (45, (69, 72, 77)), (41, (69, 72, 77)), (46, (70, 74, 77)), (45, (69, 72, 76)), (38, (69, 74, 77)), (40, (68, 71, 76)), (40, (68, 71, 74)), (41, (69, 72, 77)), (46, (70, 74, 77)), (38, (69, 74, 77)), (40, (68, 71, 76))]
    d = drums(s, 0); d.patroon(staaf(100, .1), 'X...o...x...o...', alle, .16, pan=.3); d.patroon(staaf(93, .1), '....x.......x...', alle, .14, pan=-.3); d.patroon(trom(44, .3), 'X..x....x.x.....', alle, .74); d.patroon(pauk(110, .4), '..........x.xxxx', [m for m in alle if m % 4 == 3], .5, galm=.3); d.patroon(bekken(.018, 8000), 'o.x.o.x.o.x.o.xo', alle, .4)
    for i, (g, ak) in enumerate(V):
        for m in (0, 1):
            for j in R(8): a.leg(strijk((ak[0], ak[1], ak[2], ak[1])[j % 4] - 12, .15, .6), (i * 2 + m) * 4 + j / 2, .50 if j % 4 == 0 else .36, galm=.25, pan=-.25)
            for q, l in ((0, .5), (1.5, .2), (2.5, .5)): a.leg(bas(g - (12 if g > 44 else 0), l, .6, 500), (i * 2 + m) * 4 + q, .50)
    e = drums(s, 1); e.patroon(pauk(66, .9), 'X.....x...X..x..', alle, .62, pan=-.2, galm=.3); e.patroon(pauk(94, .6), '....x..x....x..x', alle, .50, pan=.3, galm=.3); e.patroon(snaar(.2), '....x.......x..o', alle, .42, galm=.25)
    for q in R(0, 24, 8): e.leg(slag(), q * 4, .42); e.leg(dreun(2.6), q * 4, .42)
    for i, (g, ak) in enumerate(V):
        for n in ak: b.leg(kussen(n - 12, 7.6 * t4, 1500, .15), i * 8, .30, galm=.35)
        for q in (0, 3, 6): [b.leg(koper(n - 12, .22), i * 8 + q, .30, galm=.35) for n in (*ak, g)]
    b.wijs(strijk, 'A4:.5 A4 -:1 C5:.5 B4 -:1 A4:.5 A4 -:1 E5:2 A4:.5 A4 -:1 F5:.5 E5 -:1 C5:4 F5:.5 F5 -:1 E5:.5 C5 -:1 A4:4 Bb4:.5 D5 -:1 F5:2 E5:1 D5 C5 Bb4 A4:.5 A4 -:1 C5:.5 B4 -:1 E5:4 F5:.5 E5 -:1 D5:2 A5:4 G#5:3 E5:1 B4:4 D5:2 E5 F5 E5 F5:.5 F5 -:1 A5:.5 G5 -:1 F5:4 Bb5:3 A5:1 F5:2 D5 A5:.5 F5 -:1 D5:2 F5:4 E5:2 G#5 B5:4', 0, .50, galm=.5, pan=.15)
    f = drums(s, 2); f.patroon(bekken(.02, 8500), 'xoxoxoxoxoxoxoxo', alle, .5); f.patroon(trom(48, .22), 'x...x...x...x...', alle, .55); f.patroon(staaf(105, .1), 'x.x.x.x.x.x.x.x.', alle, .10)
    for i, (g, ak) in enumerate(V):
        for m in (0, 1):
            for j in R(16): c.leg(strijk((ak[2], ak[0], ak[1], ak[0])[j % 4] + 12, .07, 1.), (i * 2 + m) * 4 + j / 4, .40 if j % 4 == 0 else .26, galm=.25)
        c.leg(strijk(ak[2] + 12, 7.6 * t4, 1., 10.), i * 8, .24, galm=.4)
    return s.klaar((1, .95, .85))

def vlucht():
    """104 slagen, wijd en licht: voor boven de daken"""
    s = Stuk('vlucht', 104, 24, 3.4); a, b, c = s.L; alle = R(24); t4 = 60 / 104; V = [(38, (62, 66, 69, 76)), (43, (62, 67, 71, 74)), (47, (62, 66, 71, 73)), (45, (61, 64, 69, 71)), (43, (62, 67, 71, 74)), (38, (62, 66, 69, 76)), (40, (64, 67, 71, 74)), (45, (62, 64, 69, 73)), (43, (62, 67, 71, 78)), (45, (64, 69, 73, 76)), (47, (62, 66, 71, 74)), (45, (61, 64, 69, 76))]
    for i, (g, ak) in enumerate(V):
        for n in ak: a.leg(kussen(n, 7.8 * t4, 1700, 1.1), i * 8, .30, galm=.5)
        a.leg(kussen(g, 7.8 * t4, 600, .3), i * 8, .62, galm=.1)
        for j in R(16): a.leg(staaf((*ak, *(n + 12 for n in ak))[(j * 3) % 8], .3, .4), i * 8 + j / 2, .20 if j % 4 else .28, pan=np.sin(j * 1.3) * .7, echo=.5, galm=.5)
    d = drums(s, 1); d.patroon(trom(48, .3, .5), 'X.....x...x.....', [m for m in alle if m % 4 < 3], .55); d.patroon(trom(48, .3, .5), 'X..x..x...x..xx.', [m for m in alle if m % 4 == 3], .55); d.patroon(bekken(.03), 'o.o.x.o.o.o.x.o.', alle, .42, pan=.25); d.patroon(klap(), '....x.......x...', alle, .25, galm=.6)
    b.wijs(strijk, 'A5:3 F#5:1 D5:4 B5:3 A5:1 G5:4 F#5:3 B5:1 C#6:4 A5:6 E5:2 B5:3 D6:1 B5:4 A5:3 F#5:1 D6:4 B5:3 G5:1 E5:4 A5:4 C#6:4 D6:3 B5:1 G5:4 C#6:3 E6:1 C#6:4 D6:3 C#6:1 B5:4 A5:8', 0, .50, galm=.9, echo=.15)
    for i, (g, ak) in enumerate(V):
        for q, l in ((0, 1.4), (1.5, .4), (3, .8), (4, 1.4), (5.5, .4), (7, .8)): b.leg(bas(g if g < 45 else g - 12, l * t4, .4, 400), i * 8 + q, .62)
    e = drums(s, 2); e.patroon(pauk(74, .9), 'x..x..x...x.x...', alle, .50, galm=.4, pan=-.2); e.patroon(snaar(.24), '....X.......X...', alle, .46, galm=.4); e.patroon(bekken(.02, 8500), 'xoxoxoxoxoxoxoxo', alle, .4)
    for i, (g, ak) in enumerate(V):
        for q in (0, 3, 4.5): [c.leg(koper(n, .5), i * 8 + q, .20, galm=.5) for n in ak]
        for j in R(32): c.leg(pluk(ak[(j * 5 // 2) % 4] + 12, .07, 3200), i * 8 + j / 4, .15, echo=.3, galm=.2)
    return s.klaar((1, .9, .8), .13)

ALLE = dict(race=race, kart=kart, ster=ster, jacht=jacht, zombie=zombie, hulp=hulp, vlucht=vlucht)
if __name__ == '__main__':
    p = os.path.join(UIT, 'muziek.json'); I = json.load(open(p)) if os.path.exists(p) else {}
    for n in sys.argv[1:] or ALLE: k, v = ALLE[n](); I[k] = v; KAS.clear()
    json.dump(I, open(p, 'w'), indent=0, sort_keys=True)
