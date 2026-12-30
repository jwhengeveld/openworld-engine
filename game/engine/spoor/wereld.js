// De wereld van een treinrit: het land wordt vóór de trein gebouwd en erachter weer opgeruimd. Hij ligt ver naast de stad, zodat die gewoon kan blijven staan.
// Elke paar kilometer schuift alles terug naar hetzelfde punt: zo blijven de getallen klein en trilt er niets, hoe lang de rit ook is.
import * as T from 'three';
import { G, U, Veel } from '../kern/core.js';
import { texture } from '../kern/platen.js';
import { platGeo, plat, SRT } from '../wereld/groen/bladeren.js';
import { daken } from '../beeld/regen.js';
import { VAK, vakVan, hoekVan } from './bronnen.js';
import { Baan } from './baan.js';
import { Sporen, STUK, dwars, wanden } from './strook.js';
import { spoorStof, vorm } from './stof.js';
import { Stellen } from './stel.js';
import { Dingen } from './dingen.js';
import { Bielzen } from './bielzen.js';
import { Borden } from './borden.js';
import { stationsoort, spoornummer } from './stationsoort.js';
import { gebouwplek } from './stationsbouw.js';
import { Zelf } from './landwerk.js';
import { BAK, VER, breedte, meetEmplacement } from './emplacement.js';

/** plek van de ritwereld: zo ver naast de stad dat je er niets meer van ziet */
const DX = 16000,
  HOOG = 20,
  /** pas schuiven als de trein zo ver van het midden is, of eerder als hij toch stilstaat */
  SCHUIF = 6500,
  SCHUIF_STIL = 2500,
  NOOD = 15000;
const SOORTEN = 8;

export class RitWereld {
  constructor(scene) {
    this.scene = scene;
    this.groep = new T.Group();
    this.groep.visible = false;
    scene.add(this.groep);
    this.licht = !!G.q?.simpel;
    this.stof = spoorStof();
    this.stellen = new Stellen(this.groep);
    this.dingen = new Dingen(this.groep);
    this.bielzen = new Bielzen(this.groep);
    this.borden = new Borden();
    // het verre weiland, ook onder de vakken die nog niet binnen zijn
    this.ver = new T.Mesh(vlakte(), this.stof);
    this.ver.receiveShadow = true;
    this.ver.position.y = HOOG - 3.4;
    this.groep.add(this.ver);
    this.boomNabij(scene);
    // een leeg bord en een lege boom, zodat hun materiaal al tijdens het laden klaarstaat
    const b = new T.Mesh(this.borden.vorm([{ soort: '', tekst: '', p: [0, 0, 0], h: 0, b: 0.01, hg: 0.01 }]), this.borden.mat); // prettier-ignore
    this.groep.add(b);
    if (this.bosM)
      this.groep.add(new T.Mesh(platGeo(new Float32Array([0, 0, 0, 0.01]), new Float32Array(4)), this.bosM));
    this.vakken = new Map();
    this.stukken = new Map();
    this.nr = 0;
    this.wacht = new Map();
    this.teller = { verzoeken: 0, bytes: 0, uitOpslag: 0 };
    this.open = false;
    this.dak = null;
    const oud = daken.rijdt;
    daken.rijdt = zet => {
      oud?.(zet);
      if (this.dak) zet(...this.dak);
    };
  }
  /** de bomen van dichtbij delen vorm en materiaal met die van de stad */
  boomNabij(scene) {
    this.bosM = G.bos?.[0]?.material || null;
    const L = [];
    scene.traverse(o => {
      if (o.isVeel && o.layers.mask & 16) L.push(o);
    });
    this.nabij = [];
    const cap = this.licht ? 14 : 44;
    let j = 0;
    for (let s = 0; s < SOORTEN; s++) {
      if (s === 5) continue;
      const ms = L.slice(j, (j += 2)).map(o => {
        const v = new Veel(o.geometry, o.material, cap, { kleur: true });
        v.layers.enable(4);
        this.groep.add(v);
        return v;
      });
      if (ms.length === 2) this.nabij[s] = ms;
    }
    this.boomT = 0;
  }
  /** materiaal voor verre bomen in een stad die zelf geen bomen heeft */
  async laad() {
    if (this.bosM) return;
    const m = G.mobile ? 1024 : 2048,
      [a, b, c] = await Promise.all([
        texture('tex/imp.webp', { clamp: true, max: m, aniso: 1 }),
        texture('tex/imp_n.webp', { clamp: true, linear: true, max: 1024, aniso: 1 }),
        texture('tex/imp_kaal.webp', { clamp: true, max: m, aniso: 1 }),
      ]);
    this.bosM ||= plat({ tI: { value: a }, tIN: { value: b }, tK: { value: c } }, false);
  }
  werkers() {
    if (this.w) return;
    this.w = ['land', 'spoor'].map(() => {
      const w = typeof Worker === 'undefined' ? new Zelf() : new Worker(new URL('./landwerker.js', import.meta.url), { type: 'module' }); // prettier-ignore
      w.onmessage = e => {
        const f = this.wacht.get(e.data.nr);
        this.wacht.delete(e.data.nr);
        if (e.data.teller?.verzoeken) this.teller = e.data.teller;
        else if (e.data.teller?.uitOpslag) this.teller = { ...this.teller, uitOpslag: e.data.teller.uitOpslag };
        if (e.data.fout) console.warn('spoor: ' + e.data.fout);
        f?.(e.data);
      };
      w.onerror = e => console.warn('spoor: hulpdraad', e.message);
      return w;
    });
  }
  vraag(i, o, f) {
    const nr = ++this.nr;
    this.wacht.set(nr, f);
    this.w[i].postMessage({ ...o, nr });
  }
  /** kaart: Spoorkaart; weg: { via, stukken }; haltes: stationsnummers waar de trein stopt */
  begin(kaart, weg, haltes, soort = '') {
    this.einde();
    this.werkers();
    this.laad();
    const baan = (this.baan = new Baan(kaart, weg, new Set(haltes)));
    const st = baan.stations.map((q, i) => {
      const soort = stationsoort(kaart, q.i),
        p = baan.op(q.s),
        nr = {};
      for (const k of [1, -1])
        nr[k] = spoornummer(kaart, q.i, p.x - Math.sin(p.h) * 1.7 * k, p.y + Math.cos(p.h) * 1.7 * k);
      return {
        s: q.s,
        i,
        naam: q.naam,
        groot: kaart.stations[q.i].t,
        half: Math.min(170, Math.max(70, soort.lang / 2)),
        soort,
        nr,
        keerpunt: kaart.keerpunt(q.i),
      };
    });
    this.sporen = new Sporen(baan, st);
    /* de andere sporen en perrons van elk station, van de kaart; onder de grond niet */ st.forEach((q, i) => {
      q.onder = !!baan.brug(q.s)?.tunnel;
      if (!q.onder && !q.keerpunt)
        q.plan = meetEmplacement(kaart.emplacement(baan.stations[i].i), baan, q.s, this.sporen, q);
    });
    this.st = st;
    this.borden.teken([...new Set(st.map(q => q.naam))], baan.borden.map(b => String(b.v / 10)), { eind: st.at(-1).naam, soort, via: st.length > 2 ? st[Math.floor(st.length / 2)].naam : '' }); // prettier-ignore
    /* ruimte voor het stationsgebouw en het plein: daar komen geen huizen of bomen uit de kaart */ this.vrij =
      st.flatMap(q => {
        if (q.keerpunt) return [];
        const p = baan.op(q.s),
          g = gebouwplek(q, this.sporen.op(q.s)),
          v = g.v0 + g.diep + g.plein + (q.groot >= 230 ? 14 : 0),
          E = breedte(q.plan, 90),
          o = { x: p.x, y: p.y, h: p.h };
        return [
          { ...o, lang: Math.max(18, g.lang + 14) + 4, a: g.k > 0 ? g.v0 - 2 : -v, b: g.k > 0 ? v : 2 - g.v0 },
          ...(q.onder ? [] : [{ ...o, lang: Math.min(q.half, 90) * 2, a: E[0], b: E[1] }]),
          /* en ook niets op de andere sporen en perrons, tot aan het eind van het emplacement */
          ...(q.plan?.breed || []).flatMap(([a, b], i) => {
            const t = q.s - VER + i * BAK;
            if ((a > -3 && b < 3) || t < 0 || t > baan.L) return [];
            const z = baan.op(t);
            return [{ x: z.x, y: z.y, h: z.h, lang: BAK + 4, a: a - 2, b: b + 2 }];
          }),
        ];
      });
    /* waar het spoor naar een tunnel afdaalt moet het land weg: vierhoeken van tien meter lang */ this.bak =
      baan.bakken.flatMap(({ a, b }) => {
        const L = [];
        for (let s = a; s < b - 0.01; s += 10) {
          const P = [s, Math.min(b, s + 10)].map(t => {
            const p = baan.op(t);
            return wanden(this.sporen, t).map(v => [p.x - Math.sin(p.h) * v, p.y + Math.cos(p.h) * v]);
          });
          L.push([P[0][1], P[1][1], P[1][0], P[0][0]]);
        }
        return L;
      });
    this.w[1].postMessage({
      wat: 'lijn',
      weg: { via: weg.via, stukken: weg.stukken },
      haltes: [...haltes],
      stations: st,
    });
    this.ronde = (this.ronde || 0) + 1;
    this.open = this.groep.visible = true;
    const p = baan.op(0);
    this.midden = [p.x, p.y];
    this.verWas = '';
    this.t = 0;
    this.dekking = 0;
  }
  einde() {
    for (const v of this.vakken.values()) this.gooi(v);
    for (const v of this.stukken.values()) this.gooi(v);
    this.vakken.clear();
    this.stukken.clear();
    this.wacht.clear();
    this.dingen.zet([], HOOG);
    this.bielzen.weg();
    this.stellen.begin();
    this.stellen.klaar();
    this.stellen.binnen.visible = this.stellen.cabine.visible = false;
    for (const ms of this.nabij) ms?.forEach(m => m.klaar(0));
    this.open = this.groep.visible = false;
    this.dak = null;
  }
  gooi(v) {
    for (const m of v.ms || []) {
      this.groep.remove(m);
      m.geometry.dispose();
    }
    v.ms = null;
    v.weg = true;
  }
  /** plek op de lijn in de wereld, `v` meter naar links van het eigen spoor */
  plek(s, uit = {}, v = 0) {
    const p = this.baan.op(s, uit),
      x = p.x - v * Math.sin(p.h),
      y = p.y + v * Math.cos(p.h);
    uit.y = HOOG + p.z;
    uit.x = DX + x - this.midden[0];
    uit.z = this.midden[1] - y;
    return uit;
  }
  /** de lijn binnen een vak, om de tien meter, gerekend vanaf de hoek van het vak; NaN waar hij het vak verlaat */
  lijnIn(k, r) {
    const [x0, y0] = hoekVan(k, r),
      B = this.baan,
      L = [];
    let was = false;
    for (let i = 0; i < B.x.length; i++) {
      const x = B.x[i] - x0,
        y = B.y[i] - y0,
        in_ = x > -400 && y > -400 && x < VAK + 400 && y < VAK + 400;
      if (in_) L.push(x, y, B.h[i]);
      else if (was) L.push(NaN, NaN, NaN);
      was = in_;
    }
    return new Float64Array(L);
  }
  /** welke vakken zijn nodig rond s */
  nodig(s) {
    const uit = new Map(),
      p = {},
      R = this.licht ? 260 : 520,
      voor = this.licht ? 2200 : 3400;
    for (let d = -700; d <= voor; d += 200) {
      if (s + d < -700 || s + d > this.baan.L + 700) continue;
      this.baan.op(s + d, p);
      for (const [a, b] of [
        [0, 0],
        [R, 0],
        [-R, 0],
        [0, R],
        [0, -R],
      ]) {
        // prettier-ignore
        const [k, r] = vakVan(p.x + a, p.y + b),
          n = k + ',' + r;
        if (!uit.has(n)) uit.set(n, { k, r, d: Math.abs(d) + (a || b ? 300 : 0) });
      }
    }
    return uit;
  }
  vrijIn(k, r) {
    const [x0, y0] = hoekVan(k, r);
    return this.vrij
      .map(q => ({ ...q, x: q.x - x0, y: q.y - y0 }))
      .filter(q => q.x > -300 && q.y > -300 && q.x < VAK + 300 && q.y < VAK + 300);
  }
  bakIn(k, r) {
    const [x0, y0] = hoekVan(k, r);
    return this.bak
      .filter(q => q[0][0] > x0 - 400 && q[0][1] > y0 - 400 && q[0][0] < x0 + VAK + 400 && q[0][1] < y0 + VAK + 400)
      .map(q => q.map(([x, y]) => [x - x0, y - y0]));
  }
  /** de grote stations in de buurt van een vak: daar is de grond bestraat */
  stadIn(k, r) {
    const [x0, y0] = hoekVan(k, r);
    return this.st
      .filter(q => q.groot >= 230)
      .map(q => ({ ...this.baan.op(q.s), r: q.groot >= 480 ? 650 : 380 }))
      .map(p => [p.x - x0, p.y - y0, p.r]);
  }
  haalVak(q) {
    const v = { k: q.k, r: q.r, ms: null, t: performance.now(), ronde: this.ronde },
      naam = q.k + ',' + q.r;
    this.vakken.set(naam, v);
    const opties = {
        ver: this.licht ? 520 : 1500,
        licht: this.licht,
        deel: this.licht ? 2 : 4,
        vrij: this.vrijIn(q.k, q.r),
        bak: this.bakIn(q.k, q.r),
        stad: this.stadIn(q.k, q.r),
      },
      neem = m => {
        if (v.weg || v.ronde !== this.ronde || !m.land) return;
        if (v.ms) {
          /* het echte land komt alsnog binnen: alleen inruilen als je er nog niet bij bent */ if (
            this.afstand(v) < 1500
          )
            return;
          this.gooi(v);
          v.weg = false;
        }
        this.zetVak(v, m);
      };
    v.vraag = nood => this.vraag(0, { wat: 'land', k: q.k, r: q.r, lijn: this.lijnIn(q.k, q.r), opties, nood }, neem);
    v.vraag(false);
  }
  afstand(v) {
    const p = this.baan.op(this.s || 0),
      [x, y] = hoekVan(v.k, v.r);
    return Math.max(x - p.x, p.x - x - VAK, y - p.y, p.y - y - VAK, 0);
  }
  zetVak(v, m) {
    const [x0, y0] = hoekVan(v.k, v.r);
    v.x0 = x0;
    v.y0 = y0;
    v.land = m.land;
    v.bron = m.bron;
    v.ms = m.land.vel.filter(Boolean).map(q => {
      const o = new T.Mesh(vorm(q), this.stof);
      o.castShadow = o.receiveShadow = true;
      return o;
    });
    m.land.vel = null;
    const B = m.land.bomen,
      n = B.length / 7;
    if (n && this.bosM) {
      v.A = new Float32Array(n * 4);
      v.B = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) v.B.set([B[i * 7 + 3], B[i * 7 + 5], B[i * 7 + 4], B[i * 7 + 6]], i * 4);
      this.legBomen(v);
      const o = new T.Mesh(platGeo(v.A, v.B), this.bosM);
      o.matrixAutoUpdate = false;
      o.castShadow = o.receiveShadow = true;
      o.layers.enable(1);
      o.layers.enable(4);
      o.isBos = true;
      v.ms.push(o);
    }
    this.legVak(v);
    for (const o of v.ms) this.groep.add(o);
    this.dingVuil = true;
    this.boomT = 0;
  }
  legBomen(v) {
    const B = v.land.bomen,
      x = DX + v.x0 - this.midden[0],
      z = this.midden[1] - v.y0;
    for (let i = 0, j = 0; i < B.length; i += 7, j += 4) {
      v.A[j] = x + B[i];
      v.A[j + 1] = HOOG - 0.05;
      v.A[j + 2] = z + B[i + 1];
      v.A[j + 3] = B[i + 2];
    }
  }
  legVak(v) {
    v.x = DX + v.x0 - this.midden[0];
    v.z = this.midden[1] - v.y0;
    for (const o of v.ms) if (!o.isBos) o.position.set(v.x, HOOG, v.z);
  }
  haalStuk(n) {
    const v = { n, ms: null, ronde: this.ronde };
    this.stukken.set(n, v);
    const wegen = [];
    for (const s of this.baan.overwegen)
      if (s >= n * STUK && s < (n + 1) * STUK) {
        const p = this.baan.op(s);
        let b = null,
          d = 26;
        for (const q of this.vakken.values()) {
          const O = q.land?.overweg;
          for (let i = 0; O && i < O.length; i += 4) {
            const e = Math.hypot(O[i] + q.x0 - p.x, O[i + 1] + q.y0 - p.y);
            if (e < d) {
              d = e;
              b = [O[i + 2], O[i + 3]];
            }
          }
        }
        const a = b ? b[0] - p.h - Math.PI / 2 : 0;
        wegen.push({ s, dh: Math.atan(Math.tan(a)), b: b ? Math.max(3, Math.min(11, b[1])) : 5.4 });
      }
    this.vraag(1, { wat: 'spoor', n, wegen, licht: this.licht }, m => {
      if (v.weg || v.ronde !== this.ronde || !m.stuk) return;
      const o = new T.Mesh(vorm(m.stuk.vel), this.stof);
      o.castShadow = o.receiveShadow = true;
      v.ms = [o];
      if (m.stuk.borden.length) v.ms.push(new T.Mesh(this.borden.vorm(m.stuk.borden), this.borden.mat));
      v.x0 = m.stuk.x0;
      v.y0 = m.stuk.y0;
      this.legStuk(v);
      for (const q of v.ms) this.groep.add(q);
    });
  }
  legStuk(v) {
    for (const o of v.ms) o.position.set(DX + v.x0 - this.midden[0], HOOG, this.midden[1] - v.y0);
  }
  schuif(p) {
    this.midden = [Math.round(p.x), Math.round(p.y)];
    for (const v of this.vakken.values())
      if (v.ms) {
        this.legVak(v);
        if (v.A) {
          this.legBomen(v);
          const o = v.ms.find(q => q.isBos);
          o.geometry.attributes.iA.needsUpdate = true;
          o.geometry.boundingSphere.center.set(v.x + VAK / 2, HOOG + 8, v.z - VAK / 2);
          o.geometry.boundingSphere.radius = VAK;
        }
      }
    for (const v of this.stukken.values()) if (v.ms) this.legStuk(v);
    this.dingVuil = true;
    this.boomT = 0;
    this.schoof = true;
    this.verWas = '';
    this.verschoven = (this.verschoven || 0) + 1;
  }
  /** elk beeld, vóór de camera: s is waar de kop van de trein is */
  stap(dt, s, v) {
    if (!this.open) return;
    this.s = s;
    const p = this.baan.op(s),
      weg = Math.hypot(p.x - this.midden[0], p.y - this.midden[1]);
    if (weg > SCHUIF || (v < 0.1 && weg > SCHUIF_STIL)) this.schuif(p);
    if ((this.t -= dt) < 0) {
      this.t = 0.2;
      this.bijwerken(s);
    }
    if (this.dingVuil) {
      this.dingVuil = false;
      this.dingen.zet([...this.vakken.values()].filter(q => q.ms), HOOG); // prettier-ignore
    }
    this.dingen.stap(G.time);
    this.bielzen.stap(
      s,
      this.sporen,
      (q, uit, k) => this.plek(q, uit, k),
      q => this.baan.op(q),
      this.schoof
    );
    this.schoof = false;
    const X = Math.round((p.x - this.midden[0]) / 1000) * 1000,
      Z = Math.round((this.midden[1] - p.y) / 1000) * 1000;
    if (this.verWas !== X + ',' + Z) {
      this.verWas = X + ',' + Z;
      this.ver.position.set(DX + X, this.ver.position.y, Z);
    }
    /* het verre weiland zakt als er een tunnel aankomt, anders ligt het dwars door de buis */
    const diep = this.baan.bakken.some(q => q.a < s + 2600 && q.b > s - 900) || this.baan.bruggen.some(q => q.diep && q.a < s + 2600 && q.b > s - 900); // prettier-ignore
    this.ver.position.y += (HOOG - (diep ? 9.6 : 3.4) - this.ver.position.y) * Math.min(1, dt * 2);
  }
  bijwerken(s) {
    const N = this.nodig(s),
      nu = performance.now();
    for (const [n, v] of this.vakken)
      if (!N.has(n)) {
        if (this.afstand(v) < 900) continue;
        this.gooi(v);
        this.vakken.delete(n);
        this.dingVuil = true;
      } else if (!v.ms && !v.nood && nu - v.t > NOOD) {
        v.nood = true;
        v.vraag(true);
      }
    let bezig = 0;
    for (const v of this.vakken.values()) if (!v.ms) bezig++;
    for (const q of [...N.values()].sort((a, b) => a.d - b.d)) {
      if (bezig >= 4) break;
      if (this.vakken.has(q.k + ',' + q.r)) continue;
      this.haalVak(q);
      bezig++;
    }
    // ---- stukken spoor: pas als het land eronder er is, want de wegen over het spoor komen daaruit
    const voor = this.licht ? 1300 : 2300,
      a = Math.floor((s - 620) / STUK),
      b = Math.floor((s + voor) / STUK);
    for (const [n, v] of this.stukken)
      if (n < a - 1 || n > b + 1) {
        this.gooi(v);
        this.stukken.delete(n);
      }
    let q = 0;
    for (const v of this.stukken.values()) if (!v.ms) q++;
    let klaar = 0,
      alles = 0;
    for (const d of volgorde(a, b, Math.floor(s / STUK))) {
      const o = this.baan.op((d + 0.5) * STUK),
        [k, r] = vakVan(o.x, o.y),
        dicht = Math.abs((d + 0.5) * STUK - s) < 700;
      if (dicht) alles++;
      const h = this.stukken.get(d);
      if (h) {
        if (h.ms && dicht) klaar++;
        continue;
      }
      if (q >= 3 || !this.vakken.get(k + ',' + r)?.ms) continue;
      this.haalStuk(d);
      q++;
    }
    /** hoeveel van de directe omgeving er staat, 0 tot 1 */ this.dekking = alles ? klaar / alles : 0;
  }
  /** na de camera: de bomen vlakbij krijgen echte takken */
  bomen(dt, oog) {
    if (!this.open || (this.boomT -= dt) > 0) return;
    this.boomT = 0.22;
    const R = U.uNear.value + 14,
      n = new Array(SOORTEN).fill(0);
    for (const v of this.vakken.values()) {
      if (!v.A || !v.ms || oog.x < v.x - R || oog.x > v.x + VAK + R || oog.z > v.z + R || oog.z < v.z - VAK - R)
        continue;
      const A = v.A,
        B = v.B;
      for (let i = 0; i < A.length; i += 4) {
        const dx = A[i] - oog.x,
          dz = A[i + 2] - oog.z;
        if (dx * dx + dz * dz > R * R) continue;
        const s = B[i + 2] | 0,
          ms = this.nabij[s];
        if (!ms || n[s] >= ms[0].cap) continue;
        const j = n[s]++;
        for (const m of ms) {
          m.zet(j, A[i], A[i + 1], A[i + 2], B[i + 1], B[i], A[i + 3]);
          m.A[j * 16 + 3] = SRT(s);
          m.K.fill(B[i + 3], j * 3, j * 3 + 3);
        }
      }
    }
    this.nabij.forEach((ms, s) => ms?.forEach(m => m.klaar(n[s])));
  }
  /** hoogte van het land, voor wie erboven zweeft */
  get grond() {
    return HOOG;
  }
  dwars(p, v, y) {
    const D = dwars(p, 0, 0);
    return D(v, y);
  }
}
function* volgorde(a, b, m) {
  for (let i = m; i <= b; i++) yield i;
  for (let i = m - 1; i >= a; i--) yield i;
}
function vlakte() {
  const R = 9000,
    n = 12,
    p = [],
    N = [],
    c = [],
    s = [],
    I = [];
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const x = -R + (2 * R * i) / n,
        z = -R + (2 * R * j) / n;
      p.push(x, 0, z);
      N.push(0, 1, 0);
      c.push(0.085, 0.115, 0.045);
      s.push(1, x, z);
      if (i < n && j < n) {
        const q = j * (n + 1) + i;
        I.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2);
      }
    }
  return vorm({ p: new Float32Array(p), n: new Float32Array(N), c: new Float32Array(c), s: new Float32Array(s), i: new Uint32Array(I) }); // prettier-ignore
}
