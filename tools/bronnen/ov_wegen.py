"""Een buslijn uit de dienstregeling op het wegennet van het spel leggen: de reeks wegen die het best bij de getekende route past.
De route is een rij waarnemingen om de 8 m; elke waarneming kiest een weg binnen 25 m, en opeenvolgende keuzes moeten over het net op elkaar aansluiten
(Viterbi, zoals build-ede-bus-routes.mjs van rolandsmeenk/ede-in-3d (MIT) het doet; hier opnieuw geschreven voor ons net).
Waar het net geen weg heeft (een busbaan die ontbreekt, buiten de kaart) houdt de lijn zijn eigen tekening."""
import collections
import heapq
import numpy as np
import shapely

STAP, REIK, VRIJ = 8., 25., 6.


class Net:
    def __init__(self, edges):
        self.L, self.V, self.van, self.naar, self.tegen = [], [], [], [], []
        uit = collections.defaultdict(list)
        for e in edges:
            if e['k'] > 6:
                continue
            c = np.array(e['p'], float).reshape(-1, 3)[:, :2]
            c = c[np.r_[True, np.hypot(*np.diff(c, axis=0).T) > .01]]
            if len(c) < 2:
                continue
            for q, a, b, t in ((c, e['a'], e['b'], 0), (c[::-1], e['b'], e['a'], e['o'])):   # tegen de richting in mag een bus soms wel: duur, niet verboden
                uit[a].append(len(self.L))
                self.L.append(shapely.LineString(q))
                self.V.append(q)
                self.van.append(a)
                self.naar.append(b)
                self.tegen.append(t)
        self.uit, self.boom = uit, shapely.STRtree(self.L) if self.L else None
        self.lengte = np.array([l.length for l in self.L])
        self.ver = {}

    def verder(self, k):
        """alle wegen die binnen 70 m na het eind van weg k beginnen: {weg: (afstand, wegen ertussen)}; meteen omkeren telt niet mee"""
        if k in self.ver:
            return self.ver[k]
        D, H, klaar = {}, [(0., 0, self.naar[k], (), k)], set()
        t = 0
        while H:
            d, _, n, pad, v = heapq.heappop(H)
            if (n, v) in klaar:
                continue
            klaar.add((n, v))
            for e in self.uit[n]:
                if e == v ^ 1:
                    continue
                if e not in D or D[e][0] > d:
                    D[e] = (d, pad)
                l = d + self.lengte[e] + 40 * self.tegen[e]
                if l < 70 and len(pad) < 8:
                    t += 1
                    heapq.heappush(H, (l, t, self.naar[e], pad + (e,), e))
        self.ver[k] = D
        return D

    def leg(self, P):
        """P = de route (n x 2). Terug: (nieuwe punten, meters langs P bij elk punt, aandeel op het net)"""
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
        if self.boom is None or s[-1] < 20:
            return P, s, 0.
        S = np.append(np.arange(0, s[-1], STAP), s[-1])
        O = np.column_stack([np.interp(S, s, P[:, i]) for i in (0, 1)])
        t = np.gradient(O, axis=0)
        t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]
        pt = shapely.points(O)
        kand = [[] for _ in S]
        for i, k in self.boom.query(pt, predicate='dwithin', distance=REIK).T:
            l = self.L[k]
            u = float(shapely.line_locate_point(l, pt[i]))
            d = float(shapely.distance(shapely.line_interpolate_point(l, u), pt[i]))
            a, b = shapely.get_coordinates([shapely.line_interpolate_point(l, max(0, u - 2)), shapely.line_interpolate_point(l, min(self.lengte[k], u + 2))])
            r = (b - a) / max(np.hypot(*(b - a)), 1e-6)
            c = float(r @ t[i])
            if c > .2 or d < 6:
                kand[i].append((int(k), u, d * d / 50 + (1 - c) * 3 + 2.5 * self.tegen[k]))
        kost, vorig = [{None: VRIJ}], [{None: None}]
        kost[0].update({(k, u): e for k, u, e in kand[0]})
        vorig[0].update({q: None for q in kost[0]})
        for i in range(1, len(S)):
            w, K, B = S[i] - S[i - 1], {}, {}
            oud = sorted(kost[-1].items(), key=lambda q: q[1])
            grens = oud[0][1] + 30
            oud = [q for q in oud if q[1] < grens]
            b = min(((c + (0 if q is None else 5), q) for q, c in oud), key=lambda z: z[0])
            K[None], B[None] = b[0] + VRIJ, (b[1], ())
            for k, u, e in kand[i]:
                best, van = kost[-1].get(None, 1e9) + 5, (None, ())
                for q, c in oud:
                    if q is None or c >= best:
                        continue
                    a, v = q
                    if a == k and u >= v - 1.5:
                        d, pad = u - v, None
                    else:
                        z = self.verder(a).get(k)
                        if z is None:
                            continue
                        d, pad = self.lengte[a] - v + z[0] + u, z[1]
                    c += abs(d - w) / 4
                    if c < best:
                        best, van = c, (q, pad)
                K[(k, u)], B[(k, u)] = best + e, van
            kost.append(K)
            vorig.append(B)
        q = min(kost[-1], key=kost[-1].get)
        rij = []
        for i in range(len(S) - 1, -1, -1):
            b = vorig[i][q]
            rij.append((i, q, b[1] if b else ()))
            q = b[0] if b else None
        rij.reverse()
        X, M = [], []

        def bij(p, m):
            if not X or np.hypot(*(np.asarray(p) - X[-1])) > .05:
                X.append(np.asarray(p, float))
                M.append(m)
        oud, op = None, 0
        for i, q, pad in rij:
            if q is None:
                bij(O[i], S[i])
            else:
                op += 1
                k, u = q
                if oud is not None and pad is None:
                    delen = [(k, oud[1], u)]
                elif oud is not None:
                    delen = [(oud[0], oud[1], self.lengte[oud[0]])] + [(e, 0, self.lengte[e]) for e in pad] + [(k, 0, u)]
                else:
                    delen = [(k, u, u)]
                tot, al = sum(b - a for _, a, b in delen) or 1, 0
                for e, a, b in delen:
                    w = np.r_[0, np.cumsum(np.hypot(*np.diff(self.V[e], axis=0).T))]
                    for p, z in zip(self.V[e], w):
                        if a + .3 < z < b - .3:
                            bij(p, S[i - 1] + (al + z - a) / tot * (S[i] - S[i - 1]))
                    al += b - a
                bij(shapely.get_coordinates(shapely.line_interpolate_point(self.L[k], u))[0], S[i])
            oud = q
        return np.array(X), np.maximum.accumulate(M), op / len(S)
