#!/usr/bin/env python3
"""Zet de korte geluiden van het spel in één bestand (game/snd/geluid.mp3) met een lijst erbij (geluid.json).
Opnames: Kenney (www.kenney.nl), CC0. Deuntjes, staarten en lagen eronder zijn van onszelf (zie muziek.py).
KENNEY="/pad/naar/Kenney/Audio" python3 tools/klank/effecten.py"""
import glob, json, os, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import muziek as M
from muziek import SR, UIT, fl, ruis, noot
K = os.environ.get('KENNEY', '')
if not os.path.isdir(K): sys.exit('Zet KENNEY op de map Audio van de Kenney-pakketten (kenney.nl, CC0): KENNEY="/pad/naar/Kenney/Audio" python3 tools/klank/effecten.py')
def lees(p):
    """één opname, stilte eraf, op dezelfde sterkte"""
    f = glob.glob(os.path.join(glob.escape(K), p.split('/')[0], '**', glob.escape(p.split('/')[1]) + '.ogg'), recursive=True); f = [q for q in f if not os.path.basename(q).startswith('._')]
    if not f: raise SystemExit('ontbreekt: ' + p)
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f[0], '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)
    a = np.abs(x); m = a.max(); i = np.nonzero(a > m * .02)[0]; x = x[max(0, i[0] - 30):i[-1] + 400]; return x / m
def hoogte(x, r): n = int(len(x) / r); return np.interp(np.arange(n) * r, np.arange(len(x)), x)
def som(*L):
    """[(klank, sterkte, begin in s)] bij elkaar"""
    L = [(x if x.ndim == 1 else x.mean(0), v, int(t * SR)) for x, v, t in ((*l, 0)[:3] for l in L)]; u = np.zeros(max(len(x) + t for x, v, t in L))
    for x, v, t in L: u[t:t + len(x)] += x * v
    return u
def staart(d, laag, val=.3): m = int(d * SR); t = np.arange(m) / SR; return fl(ruis(m), laag, 'low') * np.exp(-t / (d * val)) * np.minimum(1, t / .01)
def galm(x, d=.9, v=.25):
    m = int(d * SR); t = np.arange(m) / SR; ir = fl(np.random.RandomState(3).uniform(-1, 1, m) * np.exp(-t * 6.9 / d), 4200, 'low', 1); ir /= np.sqrt((ir ** 2).sum()); n = len(x) + m; return np.concatenate([x, np.zeros(m)]) + np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir, n), n) * v
def kap(x, d): x = x[:int(d * SR)].copy(); m = min(len(x), int(.08 * SR)); x[-m:] *= np.linspace(1, 0, m); return x
def druk(x, k=2.): return np.tanh(x * k) / np.tanh(k)
S = {}
def leg(naam, x, v=1.): x = x if x.ndim == 1 else x.mean(0); S.setdefault(naam, []).append(x / max(1e-9, np.abs(x).max()) * v)
I, F, R, U, D, C = 'Impact Sounds/', 'Foley Sounds/', 'RPG Audio/', 'Interface Sounds/', 'Digital Audio/', 'Sci-Fi Sounds/'

# klappen, brokken en ontploffingen
for i in (0, 1, 2):
    c = lees(C + f'explosionCrunch_00{i + 1}'); d = lees(C + f'lowFrequency_explosion_00{i % 2}')
    leg('knal', kap(druk(som((hoogte(c, .82), .9), (d, 1.0), (M.dreun(2.6), .8), (staart(2.4, 900), .7, .05), (lees(I + f'impactPlate_heavy_00{i}'), .35, .02)), 2.2), 2.3))
    leg('botshard', kap(druk(galm(som((lees(I + f'impactMetal_heavy_00{i}'), .8), (hoogte(lees(I + f'impactPlate_heavy_00{i + 1}'), .8), 1), (lees(I + f'impactPunch_heavy_00{i}'), .9), (lees(I + f'impactGlass_heavy_00{i + 1}'), .55, .03), (M.trom(42, .2, 0.), .7), (lees(I + f'impactTin_medium_00{i}'), .4, .07)), .5, .3), 1.8), .95))
    leg('bots', kap(druk(som((lees(I + f'impactPlate_medium_00{i}'), .9), (lees(I + f'impactPunch_medium_00{i}'), .8), (lees(I + f'impactMetal_medium_00{i}'), .4)), 1.5), .45))
    leg('glas', kap(som((lees(I + f'impactGlass_heavy_00{i}'), .9), (lees(I + f'impactGlass_medium_00{i}'), .6, .03), (hoogte(lees(I + f'impactGlass_light_00{i}'), 1.2), .45, .11), (hoogte(lees(I + f'impactGlass_light_00{i + 1}'), 1.4), .3, .19)), .75))
    leg('hout', kap(som((lees(I + f'impactPlank_medium_00{i}'), 1), (lees(I + f'impactWood_heavy_00{i}'), .8, .015), (lees(I + f'impactWood_light_00{i}'), .4, .12)), .5))
    leg('paal', kap(galm(som((lees(I + f'impactMetal_medium_00{i}'), 1), (hoogte(lees(I + f'impactBell_heavy_00{i}'), .62), .22), (lees(I + f'impactPunch_heavy_00{i + 1}'), .6)), .6, .22), 1.0))
    leg('blik', kap(som((lees(I + f'impactTin_medium_00{i}'), 1), (lees(I + f'impactMetal_light_00{i}'), .5, .06), (hoogte(lees(I + f'impactTin_medium_00{i + 1}'), 1.2), .4, .16)), .5))
    leg('klap', kap(som((lees(I + f'impactPunch_heavy_00{i}'), 1), (lees(I + f'impactSoft_heavy_00{i}'), .6)), .35))
    leg('zacht', kap(lees(I + f'impactSoft_heavy_00{i}'), .35), .8)
    leg('drab', kap(som((lees(I + f'impactSoft_heavy_00{i + 1}'), .9), (hoogte(lees(C + 'slime_000'), .9 + i * .12), .6, .02)), .5), .85)
    leg('steen', kap(som((lees(I + f'impactMining_00{i}'), .8), (lees(F + f'stoneHit{i + 1}'), .7, .02)), .45))
# voetstappen
for g, n in (('concrete', 'steen'), ('grass', 'gras'), ('wood', 'hout'), ('snow', 'sneeuw')):
    for i in range(4): leg('stap' + n, kap(lees(I + f'footstep_{g}_00{i}'), .30), .8)
# deuren, sloten, wapens in de hand
for i in (1, 2): leg('autodeur', kap(som((lees(I + f'impactSoft_heavy_00{i}'), 1), (hoogte(lees(I + f'impactPlate_medium_00{i}'), .7), .45), (lees(R + 'metalLatch'), .35, .035)), .4))
leg('deuropen', kap(lees(R + 'doorOpen_1'), .9)); leg('deurdicht', kap(lees(R + 'doorClose_1'), .65)); leg('grendel', kap(lees(R + 'metalLatch'), .4)); leg('klik', kap(lees(R + 'metalClick'), .3)); leg('riem', kap(lees(R + 'beltHandle1'), .5))
# lucht, water en motor
for i in (1, 4, 6): leg('zwaai', lees(F + f'woosh{i}'))
for i in (3, 7): leg('suis', lees(F + f'woosh{i}'))
for i in (1, 3): x = lees(F + f'sinkWater{i}'); t = np.arange(len(x)) / SR; leg('plons', kap(galm(som((hoogte(x, .8)[:len(x)] * np.exp(-t / .30), 1), (M.trom(60, .25, 0.), .5), (staart(.7, 2600, .25), .6, .02)), .5, .2), 1.3))
for i in (1, 2, 3): leg('druppel', kap(lees(F + f'drip{i}'), .3), .7)
v = lees(C + 'thrusterFire_000'); t = np.arange(int(1.35 * SR)) / SR; leg('turbo', druk(som((v[:len(t)] * np.minimum(1, t / .02) * np.exp(-t / .5), 1), (lees(F + 'woosh7'), .6), (M.golf(70, len(t), 300 + 1400 * np.exp(-t / .3), .7, glij=2.) * np.exp(-t / .35), .35)), 1.6))
# een lus voor de nitro: het eind vloeit over in het begin
v = lees(C + 'thrusterFire_002')[int(.8 * SR):int(3.6 * SR)]; m = int(.8 * SR); q = np.linspace(0, 1, m); w = v[:-m].copy(); w[:m] = w[:m] * np.sqrt(q) + v[-m:] * np.sqrt(1 - q); leg('nitrolus', w)
# kart: voorwerpen
leg('kist', kap(som((lees(I + 'impactGlass_medium_002'), .8), (lees(I + 'impactGlass_light_003'), .5, .05), *[(M.staaf(noot('G5') + n, .3), .45, i * .045) for i, n in enumerate((0, 4, 7, 12, 16))]), .75))
leg('rol', kap(lees(U + 'tick_002'), .1), .7); leg('gekregen', kap(som(*[(M.staaf(noot('C6') + n), .8, i * .07) for i, n in enumerate((0, 7, 12))]), .7))
for i, n in enumerate((0, 2, 4)): leg('munt', kap(som((M.klok(noot('B5') + n, .5), .5), (M.klok(noot('E6') + n, .9), 1, .065), (lees(R + 'handleCoins2'), .16)), .55), .8)
leg('tol', kap(som(*[(M.golf(520 * .86 ** i, int(.10 * SR), 2200, .4) * np.hanning(int(.10 * SR)), .8, i * .085) for i in range(8)], (lees(I + 'impactTin_medium_003'), .7), (lees(I + 'impactGeneric_light_001'), .6, .4)), .9))
leg('spring', kap(som((lees(F + 'woosh4'), .8), (hoogte(lees(D + 'phaseJump1'), .7), .25)), .4)); leg('landing', kap(som((lees(I + 'impactSoft_heavy_003'), 1), (lees(I + 'impactPlate_light_001'), .4, .01), (lees(I + 'impactMetal_light_002'), .25, .03)), .35))
for i in range(3): leg(f'lading{i + 1}', kap(som((M.golf(440 * 1.35 ** i, int(.25 * SR), 3800, .6, glij=1.5) * np.exp(-np.arange(int(.25 * SR)) / SR / .08), .7), (lees(I + f'impactMetal_light_00{i}'), .5)), .3), .8)
leg('gooi', som((lees(F + 'woosh2'), 1))); leg('klein', kap(lees(D + 'phaserDown2'), .6)); leg('blij', kap(lees(U + 'confirmation_002'), .6))
t = np.arange(int(3.2 * SR)) / SR; leg('donder', druk(som((fl(ruis(len(t)), [300, 6000], 'band') * np.exp(-t / .05), 1), (fl(ruis(len(t)), 240, 'low') * np.exp(-t / .9) * (1 + .7 * np.sin(t * 13) * np.exp(-t / 1.5)) * 3, 1, .03), (lees(C + 'lowFrequency_explosion_000'), .8, .02)), 1.6))
# menu en meldingen
leg('knop', kap(lees(U + 'click_002'), .15), .7); leg('kies', kap(lees(U + 'select_002'), .3), .7); leg('terug', kap(lees(U + 'back_002'), .3), .7); leg('goed', kap(lees(U + 'confirmation_001'), .6), .8); leg('fout', kap(lees(U + 'error_004'), .5), .7)
def tel(n, d): return som((M.zang(noot(n), d), .8), (M.staaf(noot(n) + 12), .5), (M.trom(50, .2), .5))
leg('tel', kap(tel('G4', .16), .42)); leg('start', kap(som((tel('G5', .6), 1), (M.koper(noot('G4'), .6), .5), (M.koper(noot('D5'), .6), .5), (M.slag(1.6), .35)), 1.1))
# korte deuntjes: (noot, tel, duur) met blazers, trommel en een staart
def deun(naam, bpm, wijs, akk=(), slagen=(), instr=M.koper, d=3., over=0, v=.9):
    b = 60 / bpm; L = [(instr(noot(n) + over, q * b), .55, t * b) for n, t, q in wijs] + [(M.kussen(noot(n), q * b, 2400, .02), .5, t * b) for n, t, q in akk] + [(M.koper(noot(n) , min(.5, q * b)), .22, t * b) for n, t, q in akk] + [(x, w, t * b) for x, w, t in slagen]; leg(naam, kap(galm(druk(som(*L), .9), 1.3, .28), d), v)
T, P, B = M.trom(), M.pauk(80, .8), M.slag(2.2)
deun('gewonnen', 150, [('G4', 0, .4), ('C5', .5, .4), ('E5', 1, .4), ('G5', 1.5, .9), ('E5', 2.5, .4), ('G5', 3, 2.6)], [(n, 0, 1.4) for n in ('C4', 'E4', 'G4')] + [(n, 1.5, 1.4) for n in ('F4', 'A4', 'C5')] + [(n, 3, 3) for n in ('C4', 'G4', 'C5', 'E5')], [(T, .7, 0), (T, .7, 1.5), (P, .6, 2.5), (T, .9, 3), (B, .5, 3)], d=3.0)
deun('verloren', 104, [('G4', 0, .9), ('F#4', 1, .9), ('F4', 2, .9), ('E4', 3, 2)], [(n, 3, 2) for n in ('C3', 'Eb4', 'G4')], [(P, .6, 3)], d=3.0)
deun('ronde', 176, [('D5', 0, .4), ('D5', .5, .4), ('D5', 1, .4), ('G5', 1.5, .9), ('F#5', 2.5, .4), ('G5', 3, .4), ('A5', 3.5, 2)], [(n, 3.5, 1.6) for n in ('D4', 'A4', 'D5')], [(P, .5, t) for t in (0, .5, 1, 1.5, 2.5, 3)] + [(B, .5, 3.5)], d=2.2)
deun('klaar', 140, [('E5', 0, .4), ('G5', .5, .4), ('C6', 1, 1.6)], [(n, 1, 1.6) for n in ('C4', 'E4', 'G4')], [(T, .5, 1)], instr=M.pluk, d=1.8)
deun('record', 168, [('C5', 0, .25), ('E5', .25, .25), ('G5', .5, .25), ('C6', .75, .25), ('E6', 1, .25), ('G6', 1.25, 1.6)], (), [(B, .35, 1.25)], instr=lambda n, d: M.staaf(n, .5), d=1.6)
deun('golf', 80, [('C3', 0, 2.6), ('Db3', 0, 2.6), ('Gb3', .02, 2.6)], [(n, 0, 2.6) for n in ('C2', 'C3')], [(M.dreun(3.2), 1., 0), (P, .8, .75), (P, .9, 1.)], d=3.4)
deun('rust', 72, [('C5', 0, 1), ('Eb5', 1, 1), ('D5', 2, 2)], [(n, 0, 3) for n in ('C3', 'G3', 'Eb4')], (), instr=lambda n, d: M.toets(n, 2.4, .5), d=3.6, v=.7)

if __name__ == '__main__':
    marge = int(.05 * SR); baan, lijst, n = [np.zeros(int(.2 * SR))], {}, int(.2 * SR); baan[0][int(.1 * SR)] = 1; baan[0][int(.1 * SR) + 1] = -1  # tik op 0,1 s: daaraan meet het spel hoeveel de decoder verschuift
    for k, L in S.items():
        lijst[k] = []
        for x in L: x = np.clip(x, -1, 1) * .9; lijst[k].append([round(n / SR, 4), round(len(x) / SR, 4)]); baan += [x, np.zeros(marge)]; n += len(x) + marge
    x = np.concatenate(baan).astype('<f4'); os.makedirs(UIT, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', os.path.join(UIT, 'geluid.mp3')], input=x.tobytes(), check=True)
    json.dump(lijst, open(os.path.join(UIT, 'geluid.json'), 'w'), separators=(',', ':'))
    print(len(S), 'geluiden,', sum(map(len, S.values())), 'varianten,', round(n / SR, 1), 's,', os.path.getsize(os.path.join(UIT, 'geluid.mp3')) // 1000, 'kB')
