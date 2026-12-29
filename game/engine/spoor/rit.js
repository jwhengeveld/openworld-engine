// Een treinrit in beeld: jouw trein, de trein die je tegemoet komt, het uitzicht uit het raam of de cabine, het geluid en de schermen.
// Wat de speler kan kiezen en wat er op het scherm staat regelt het spel dat hem gebruikt.
import * as T from 'three';
import { G, clamp } from '../kern/core.js';
import { GB, propMat } from '../bouw/geo.js';
import { live } from '../kern/live.js';
import { input } from '../kern/input.js';
import { pl } from '../speler/player.js';
import { sfx, speak } from '../geluid/audio.js';
import { stapRail } from '../ov/railklank.js';
import { tekenvel, meter } from '../ov/meters.js';
import { RitWereld } from './wereld.js';
import { Loop } from './loop.js';
import { SOORT, CABINE, COUPE } from './stel.js';

export const ZICHT = ['raam', 'voorin', 'buiten'];
const SMOEL = { raam: 'Uit het raam', voorin: 'Voorin', buiten: 'Van buiten' };
export const zichtNaam = z => SMOEL[z];
export const klok = min => {
  const m = ((Math.floor(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
const hoek = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Rit {
  constructor(scene) {
    this.wereld = new RitWereld(scene);
    const { stellen, groep } = this.wereld;
    // ---- schermen: een in de coupé, een in de cabine
    this.info = tekenvel(640, 224);
    this.tafel = tekenvel(640, 300);
    const s1 = new T.Mesh(new T.PlaneGeometry(1.0, 0.35), this.info.mat);
    s1.position.set(COUPE.L / 2 - 1.3, 3.1, 0);
    s1.rotation.y = -Math.PI / 2;
    const s2 = new T.Mesh(new T.PlaneGeometry(1.08, 0.506), this.tafel.mat);
    s2.rotation.y = -Math.PI / 2;
    const k = new T.Group();
    k.position.set(CABINE.scherm[0] + 0.1, CABINE.scherm[1] - 0.02, CABINE.scherm[2]);
    k.rotation.z = -0.42;
    s2.position.x = -0.06;
    k.add(s2);
    stellen.binnen.add(s1);
    stellen.cabine.add(k);
    // ---- het sein bij het vertrek: één paal die meereist naar de volgende halte
    const lamp = kl => {
        const b = new GB().mat(0.3, 0, 2).col(kl);
        b.at(-0.13, 0, 0, 0, 0, Math.PI / 2).cyl(0.1, 0.1, 0.05, 12);
        return new T.Mesh(b.build(), propMat());
      },
      p = new GB().mat(0.6).col([0.2, 0.21, 0.22]);
    p.at(0, 1.6, 0).cyl(0.07, 0.09, 4, 8);
    p.col([0.03, 0.03, 0.03]).at(0, 3.75, 0).rbox(0.16, 1.2, 0.5, 0.06, 2);
    this.sein = new T.Mesh(p.build(), propMat());
    this.rood = lamp([1, 0.03, 0.02]);
    this.groen = lamp([0.03, 1, 0.25]);
    this.rood.position.y = 3.45;
    this.groen.position.y = 4.05;
    this.sein.castShadow = true;
    this.sein.add(this.rood, this.groen);
    this.sein.visible = false;
    groep.add(this.sein);
    this.P = {};
    this.Q = {};
    this.open = false;
  }
  /** o: { kaart, weg, haltes, soort, zelf, minuut: vertrektijd in minuten, eind: naam op het bord } */
  begin(o) {
    const w = this.wereld;
    w.begin(o.kaart, o.weg, o.haltes);
    this.o = o;
    this.loop = new Loop(w.baan, w.st, o.soort, !!o.zelf);
    this.minuut = o.minuut;
    this.zicht = o.zelf ? 'voorin' : 'raam';
    this.open = true;
    this.gereed = false;
    this.tegen = null;
    this.tegenT = 25;
    this.schermT = 0;
    this.tafelT = 0;
    this.belT = 0;
    this.omroepen = new Set();
    this.wachtT = 0;
    this.terug = { x: pl.x, y: pl.y, z: pl.z, h: pl.h, yaw: pl.yaw, pitch: pl.pitch };
    Object.assign(pl, { mode: 'trein', show: false, vx: 0, vz: 0, vy: 0, v: 0, fp: false });
    this.kijkRecht();
  }
  /** de blik terug naar waar je normaal kijkt */
  kijkRecht() {
    const h = this.wereld.baan.op(this.loop.s - 30).h - Math.PI / 2;
    pl.yaw = h + (this.zicht === 'raam' ? -1.28 : this.zicht === 'buiten' ? 0.5 : 0);
    pl.pitch = this.zicht === 'buiten' ? -0.16 : -0.05;
    this.h0 = null;
  }
  anderZicht(z = ZICHT[(ZICHT.indexOf(this.zicht) + 1) % 3]) {
    this.zicht = z;
    this.kijkRecht();
  }
  einde(terug = true) {
    if (!this.open) return;
    this.open = false;
    this.wereld.einde();
    this.sein.visible = false;
    if (terug && this.terug) Object.assign(pl, this.terug);
    if (pl.mode === 'trein') Object.assign(pl, { mode: 'walk', show: true, v: 0, vy: 0 });
  }
  /** nu op de klok, in minuten van de dag */
  get nu() {
    return this.minuut + this.loop.t / 60;
  }
  plek(s, uit, v = 0) {
    return this.wereld.plek(s, uit, v);
  }
  /** elk beeld, tussen de speler en de camera in */
  stap(dt, cam) {
    if (!this.open) return;
    if (pl.mode !== 'trein') return this.einde(false);
    const { wereld: w, loop: L } = this;
    /* de wereld eromheen moet er staan voor je iets ziet; lukt dat niet dan rijden we toch */ if (!this.gereed) {
      this.wachtT += dt;
      if ((w.dekking > 0.9 && this.wachtT > 0.6) || this.wachtT > 25) this.gereed = true;
    }
    /* in de trein is het zo laat als op de stationsklok */ if (!live.aan) G.hour = (this.nu / 60) % 24;
    if (this.gereed)
      L.stap(
        dt,
        this.o.zelf ? { hendel: this.hendel || 0, nood: !!input.hb || !!this.noodknop, nat: G.wet || 0 } : { nat: 0 }
      );
    w.stap(dt, L.s, L.v);
    this.tegenligger(dt);
    this.teken(cam, dt);
    w.bomen(dt, cam.position);
    this.schermen(dt);
    this.overwegbel(dt);
    this.roepOm();
  }
  teken(cam, dt) {
    const { wereld: w, loop: L } = this,
      st = w.stellen,
      soort = this.o.soort,
      plek = (s, u) => w.plek(s, u),
      in_ = this.zicht === 'raam' ? 1 : this.zicht === 'voorin' ? 0 : -1;
    st.begin();
    const bak = st.zet(soort, L.s, 1, plek, in_);
    if (this.tegen) st.zet(this.tegen.soort, this.tegen.s, -1, (s, u) => w.plek(s, u, this.tegen.v0));
    st.klaar();
    st.binnen.visible = in_ === 1;
    st.cabine.visible = in_ === 0;
    if (bak) {
      const tril = G.set?.rust ? 0 : Math.min(1, L.v / 30);
      bak.y += Math.sin(G.time * 5.1) * 0.006 * tril + Math.sin(G.time * 12.7) * 0.0018 * tril;
      st.leg(in_ ? st.binnen : st.cabine, bak);
      const ex = in_ ? -1.0 : CABINE.oog[0] - 10.5 + SOORT[soort].bak / 2,
        ey = in_ ? 2.42 : CABINE.oog[1],
        ez = in_ ? 0.93 : CABINE.oog[2],
        c = Math.cos(bak.h),
        s = Math.sin(bak.h);
      if (!in_) {
        /* de cabine is gemaakt voor een bak van 21 meter; bij een langere schuift hij mee naar voren */ const d = SOORT[soort].bak / 2 - 10.5; // prettier-ignore
        st.cabine.position.x += c * d;
        st.cabine.position.z -= s * d;
      }
      if (this.h0 != null) pl.yaw += hoek(bak.h - this.h0);
      this.h0 = bak.h;
      cam.position.set(bak.x + c * ex + s * ez, bak.y + ey + Math.sin(bak.hel) * ex, bak.z - s * ex + c * ez);
      cam.rotation.set(pl.pitch, pl.yaw, Math.sin(G.time * 3.1) * 0.0012 * tril, 'YXZ');
      w.dak = [bak.x, bak.z, bak.h, SOORT[soort].bak / 2, 1.5, bak.y + 3.9];
    } else {
      const m = w.plek(L.s - Math.min(46, L.lang / 2), this.P),
        cp = Math.cos(pl.pitch),
        R = 40;
      if (this.h0 != null) pl.yaw += hoek(m.h - this.h0);
      this.h0 = m.h;
      cam.position.set(m.x + Math.sin(pl.yaw) * cp * R, Math.max(w.grond + 1.6, m.y + 3 - Math.sin(pl.pitch) * R), m.z + Math.cos(pl.yaw) * cp * R); // prettier-ignore
      cam.rotation.set(pl.pitch, pl.yaw, 0, 'YXZ');
      /* onder de grond kijk je vanaf het pad naast het spoor naar de kop van de trein */
      if (w.baan.brug(L.s + 14)?.diep || w.baan.brug(L.s - 8)?.diep) {
        const a = w.plek(L.s + 15, this.P, -2.3);
        cam.position.set(a.x, a.y + 2.5, a.z);
        const b = w.plek(L.s - 5, this.P);
        cam.lookAt(b.x, b.y + 1.9, b.z);
      }
      w.dak = null;
    }
    const p = w.plek(L.s, this.Q);
    Object.assign(pl, { x: p.x, y: p.y, z: p.z, h: p.h, v: 0, vx: 0, vz: 0, vy: 0, show: false });
    // ---- sein
    const h = L.bij >= 0 ? L.haltes[L.bij] : L.volgende;
    this.sein.visible = !!h && L.volg <= L.haltes.length && h !== L.haltes.at(-1);
    if (this.sein.visible) {
      const q = w.plek(h.s + Math.max(h.half + 16, L.lang / 2 + 14), this.P, -2.9);
      this.sein.position.set(q.x, q.y - 0.7, q.z);
      this.sein.rotation.y = q.h;
      const g = L.bij >= 0 ? L.groen : false;
      this.rood.visible = !g;
      this.groen.visible = g;
    }
  }
  /** af en toe komt er een trein voorbij op het andere spoor */
  tegenligger(dt) {
    const { wereld: w, loop: L } = this,
      spoor = s => {
        const o = w.sporen.op(s);
        return o.length > 1 ? (o.find(v => v > 1) ?? null) : null;
      };
    if (!this.tegen) {
      if ((this.tegenT -= dt) > 0 || !this.gereed) return;
      const ver = w.licht ? 1200 : 2100,
        s = L.s + ver,
        v0 = spoor(s);
      this.tegenT = 6;
      if (v0 == null || s > w.baan.L - 100) return;
      const n = Math.random(),
        soort = n < 0.45 ? 'sprinter' : n < 0.85 ? 'intercity' : 'goederen';
      this.tegen = {
        soort,
        s,
        v0,
        v: Math.min(SOORT[soort].top / 3.6, w.baan.mag(s)) * 0.85,
        lang: SOORT[soort].bak * SOORT[soort].n,
      };
      return;
    }
    const q = this.tegen;
    q.s -= q.v * dt;
    q.v += clamp(Math.min(SOORT[q.soort].top / 3.6, w.baan.mag(q.s)) * 0.85 - q.v, -0.7 * dt, 0.3 * dt);
    const v0 = spoor(q.s);
    if (v0 != null) q.v0 = v0;
    const langs = q.s < L.s + 8 && q.s + q.lang > L.s - L.lang;
    if (langs && !q.gehoord) {
      q.gehoord = true;
      sfx.trein?.(1);
    }
    if (q.s + q.lang < L.s - 700 || v0 == null || q.s < 0) {
      this.tegen = null;
      this.tegenT = 30 + Math.random() * 70;
    }
  }
  overwegbel(dt) {
    this.belT -= dt;
    if (this.belT > 0) return;
    this.belT = 0.55;
    const s = this.loop.s - (this.zicht === 'raam' ? SOORT[this.o.soort].bak * 1.5 : 10);
    for (const o of this.wereld.baan.overwegen)
      if (Math.abs(o - s) < 90) {
        sfx.overweg?.((1 - Math.abs(o - s) / 90) * (this.zicht === 'buiten' ? 1 : 0.5));
        return;
      }
  }
  /** omroep: na vertrek en vlak voor de halte */
  roepOm() {
    const L = this.loop,
      h = L.volgende;
    if (!h || L.bij >= 0 || !this.gereed) return;
    const rest = h.kop - L.s,
      zeg = (k, t) => {
        if (this.omroepen.has(k)) return;
        this.omroepen.add(k);
        sfx.gong?.();
        setTimeout(() => this.open && speak(t), 700);
        this.gezegd = { t, tot: G.time + 6 };
      },
      eind = L.volg === L.haltes.length - 1;
    if (rest < 900 && L.v > 4 && this.o.kaart.keerpunt(h.st))
      zeg('b' + L.volg, 'Deze trein keert hier om en rijdt daarna verder.');
    else if (rest < 900 && L.v > 4)
      zeg('b' + L.volg, eind ? `We naderen ${h.naam}. Dit is het eindpunt van deze trein.` : `We naderen ${h.naam}.`);
    else if (rest > 1600 && L.v > 14)
      zeg('a' + L.volg, `Volgend station: ${h.naam}. Deze trein rijdt naar ${this.o.eind}.`);
  }
  schermen(dt) {
    if (Math.floor(this.nu) % 1440 !== this.wereld.borden.min) this.wereld.borden.klok(Math.floor(this.nu) % 1440);
    const L = this.loop,
      h = L.volgende || L.haltes.at(-1);
    if (this.zicht === 'raam' && (this.schermT -= dt) < 0) {
      this.schermT = 0.5;
      const v = this.info;
      v.vlak(0, 0, 640, 224, '#0c2f34');
      v.vlak(0, 0, 640, 52, '#efe6cf');
      v.tekst(`${this.o.lijn || SOORT[this.o.soort].naam} naar ${this.o.eind}`, 18, 37, 28, '#0c2f34', 480);
      v.tekst(klok(this.nu), 622, 37, 30, '#0c2f34', 120, 'right', true);
      const eerst = Math.max(0, L.bij >= 0 ? L.bij : L.volg);
      L.haltes.slice(eerst, eerst + 4).forEach((q, i) => {
        const y = 92 + i * 38;
        v.tekst(klok(this.minuut + q.aan / 60), 18, y, i ? 24 : 29, i ? '#abbdc8' : '#fbf6e6', 110, 'left', true);
        v.tekst(q.naam, 130, y, i ? 24 : 29, i ? '#abbdc8' : '#fbf6e6', 370);
      });
      v.tekst(`${Math.round(L.v * 3.6)} km/u`, 622, 210, 24, '#abbdc8', 140, 'right', true);
      v.map.needsUpdate = true;
    }
    if (this.zicht === 'voorin' && (this.tafelT -= dt) < 0) {
      this.tafelT = 0.12;
      const v = this.tafel,
        mag = L.mag * 3.6,
        lager = L.straks(1500);
      v.vlak(0, 0, 640, 300, '#101a22');
      meter(v, 150, 166, Math.round(L.v * 3.6), mag, 160, 120);
      v.tekst(klok(this.nu), 622, 40, 34, '#f3f8fa', 130, 'right', true);
      v.tekst(h.naam, 350, 104, 30, '#f3f8fa', 280);
      const rest = Math.max(0, h.kop - L.s);
      v.tekst(L.bij >= 0 ? `vertrek ${klok(this.minuut + L.haltes[L.bij].af / 60)}` : rest > 950 ? `${(rest / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(rest / 5) * 5} m`, 350, 146, 30, '#6ae6c1', 280); // prettier-ignore
      v.tekst(`aankomst ${klok(this.minuut + h.aan / 60)}`, 350, 180, 22, '#abbdc8', 280);
      if (lager) v.tekst(`straks ${Math.round(lager.v * 3.6)} over ${lager.d} m`, 350, 214, 22, '#ffc05c', 280);
      // hendel: groen naar boven is rijden, geel naar beneden is remmen
      v.vlak(350, 236, 280, 14, '#2b3a45');
      const k = this.o.zelf ? this.hendel || 0 : L.trek - L.rem;
      v.vlak(k > 0 ? 490 : 490 + 140 * k, 236, 140 * Math.abs(k), 14, k > 0 ? '#6ae6c1' : '#ffc05c');
      v.vlak(489, 230, 2, 26, '#f3f8fa');
      v.tekst(
        L.bij >= 0 ? (L.open ? 'Deuren open' : 'Deuren dicht') : L.nood ? 'NOODREM' : '',
        350,
        284,
        22,
        '#abbdc8',
        280
      );
      v.map.needsUpdate = true;
    }
  }
  /** het geluid komt als laatste, na dat van de trams in de stad */
  klank(dt) {
    if (!this.open || !this.gereed) return;
    const L = this.loop,
      b = this.wereld.baan;
    stapRail(
      dt,
      {
        zicht: this.zicht === 'raam' ? 'binnen' : this.zicht === 'voorin' ? 'cabine' : 'buiten',
        v: L.v,
        trek: L.trek * 0.8,
        rem: L.rem * 0.7,
        bocht: b.bocht(L.s) * 1.5,
        deuren: L.deuren,
        kant: 1,
        afstand: 14,
        nat: G.wet || 0,
        sneeuw: 0,
        brug: !!b.brug(L.s),
      },
      G.time
    );
  }
}
