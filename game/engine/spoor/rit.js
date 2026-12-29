// Een treinrit in beeld: jouw trein, de trein die je tegemoet komt, het uitzicht uit het raam of de cabine, het geluid en de schermen.
// Wat de speler kan kiezen en wat er op het scherm staat regelt het spel dat hem gebruikt.
import * as T from 'three';
import { getal } from '../kern/taal/taal.js';
import { G, clamp } from '../kern/core.js';
import { GB, propMat } from '../bouw/geo.js';
import { live } from '../kern/live.js';
import { input } from '../kern/input.js';
import { pl } from '../speler/player.js';
import { sfx, speak } from '../geluid/audio.js';
import { stapRail } from '../ov/railklank.js';
import { treinscherm } from './cabine.js';
import { RitWereld } from './wereld.js';
import { Loop } from './loop.js';
import { SOORT, TYPE, CABINE, COUPE } from './stel.js';
import { typesVan, lengte, stelnummer } from './soorten.js';
import { regelVan } from './bak.js';
import { t as tekst } from '../taal/index.js';

export const ZICHT = ['raam', 'voorin', 'buiten'];
export const zichtNaam = z => tekst('rit.zicht.' + z);
export const klok = min => {
  const m = ((Math.floor(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
const hoek = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Rit {
  constructor(scene) {
    this.wereld = new RitWereld(scene);
    const { stellen, groep } = this.wereld;
    // ---- het scherm in de coupé
    this.info = treinscherm(640, 224);
    this.infoVlak = new T.Mesh(new T.PlaneGeometry(1.0, 0.35), this.info.mat);
    this.infoVlak.rotation.y = -Math.PI / 2;
    stellen.binnen.add(this.infoVlak);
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
  /** o: { kaart, weg, haltes, soort, zelf, minuut: vertrektijd in minuten, eind: naam op het bord, stel: { type, n }, zit: 'boven' of 'beneden' } */
  begin(o) {
    const w = this.wereld;
    w.begin(o.kaart, o.weg, o.haltes, SOORT[o.soort].naam);
    this.o = o;
    this.loop = new Loop(w.baan, w.st, o.soort, !!o.zelf, o.stel);
    // ---- de trein zelf, waar je zit en wat je tegen kunt komen
    const { type } = this.loop.stel,
      B = w.stellen.bakken,
      binnen = w.stellen.zit(type),
      een = L => L[Math.floor(Math.random() * L.length)];
    this.type = TYPE[type];
    this.zitY = this.type.zit?.[o.zit] ?? this.type.zit?.boven ?? 0;
    this.regel = [o.eind, stelnummer(type, o.minuut)];
    this.infoVlak.position.set(binnen.userData.L / 2 - 1.3, 3.1, 0);
    binnen.add(this.infoVlak);
    this.kanTegen = [een(typesVan('sprinter')), een(typesVan('intercity'))];
    for (const t of [type, ...this.kanTegen]) B.klaarzetten(t);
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
    /* de koers van nu; de trein draait daarna verder en de blik draait mee */ this.h0 = this.wereld.baan.op(this.loop.s - 30).h; // prettier-ignore
    const h = this.h0 - Math.PI / 2;
    pl.yaw = h + (this.zicht === 'raam' ? -1.12 : this.zicht === 'buiten' ? Math.PI + 0.34 : 0);
    pl.pitch = this.zicht === 'buiten' ? -0.15 : -0.05;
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
  /** aan welke kant het perron ligt: 1 rechts, -1 links */
  kant() {
    const s = this.loop.s - this.loop.lang / 2;
    return this.wereld.st.find(q => Math.abs(q.s - s) < q.half + 60)?.kant === 1 ? -1 : 1;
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
      { type, n } = L.stel,
      plek = (s, u) => w.plek(s, u),
      in_ = this.zicht === 'raam' ? 1 : this.zicht === 'voorin' ? 0 : -1;
    st.begin(cam.position);
    const bak = st.zet(type, n, L.s, 1, plek, {
        sla: in_,
        open: L.deuren * this.kant(),
        regel: regelVan(...this.regel),
      }),
      q = this.tegen;
    if (q) st.zet(q.type, q.n, q.s, -1, (s, u) => w.plek(s, u, q.v0), { regel: q.regel });
    st.klaar();
    st.binnen.visible = in_ === 1;
    st.cabine.visible = in_ === 0;
    if (bak) {
      /* de cabine is gemaakt voor een bak van 21 meter, en de coupé voor een gewone vloer: ze schuiven mee met het type */
      const model = in_ ? st.binnen : st.cabine,
        dx = in_ ? 0 : bak.L / 2 - 10.5 - this.type.diep,
        dy = in_ ? this.zitY : this.type.hoog,
        ex = in_ ? COUPE.oog[0] + model.userData.dx : CABINE.oog[0] + dx,
        ey = (in_ ? COUPE.oog[1] : CABINE.oog[1]) + dy,
        ez = in_ ? COUPE.oog[2] : CABINE.oog[2],
        c = Math.cos(bak.h),
        s = Math.sin(bak.h);
      st.leg(model, bak);
      model.position.x += c * dx;
      model.position.y += dy + Math.sin(bak.hel) * dx;
      model.position.z -= s * dx;
      if (this.h0 != null) pl.yaw += hoek(bak.h - this.h0);
      this.h0 = bak.h;
      cam.position.set(bak.x + c * ex + s * ez, bak.y + ey + Math.sin(bak.hel) * ex, bak.z - s * ex + c * ez);
      cam.rotation.set(pl.pitch, pl.yaw, 0, 'YXZ');
      w.dak = [bak.x, bak.z, bak.h, bak.L / 2, 1.5, bak.y + 3.9 + Math.max(0, dy)];
    } else {
      const m = w.plek(L.s - 9, this.P),
        cp = Math.cos(pl.pitch),
        R = 19;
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
      const r = Math.random(),
        type = r < 0.45 ? this.kanTegen[0] : r < 0.85 ? this.kanTegen[1] : 'goederen',
        N = TYPE[type].n,
        n = N[Math.floor(Math.random() * N.length)];
      this.tegen = {
        type,
        n,
        s,
        v0,
        v: Math.min(TYPE[type].top / 3.6, w.baan.mag(s)) * 0.85,
        lang: lengte(type, n),
        regel: type === 'goederen' ? 0 : regelVan(w.st[0].naam, stelnummer(type, s)),
      };
      return;
    }
    const q = this.tegen;
    q.s -= q.v * dt;
    q.v += clamp(Math.min(TYPE[q.type].top / 3.6, w.baan.mag(q.s)) * 0.85 - q.v, -0.7 * dt, 0.3 * dt);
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
    const s = this.loop.s - (this.zicht === 'raam' ? this.type.kop + this.type.mid / 2 : 10);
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
    if (rest < 900 && L.v > 4 && this.o.kaart.keerpunt(h.st)) zeg('b' + L.volg, tekst('rit.keert'));
    else if (rest < 900 && L.v > 4)
      zeg('b' + L.volg, eind ? tekst('rit.naderEind', { stad: h.naam }) : tekst('rit.nader', { stad: h.naam }));
    else if (rest > 1600 && L.v > 14) zeg('a' + L.volg, tekst('rit.volgende', { stad: h.naam, eind: this.o.eind }));
  }
  schermen(dt) {
    if (Math.floor(this.nu) % 1440 !== this.wereld.borden.min) this.wereld.borden.klok(Math.floor(this.nu) % 1440);
    const L = this.loop,
      h = L.volgende || L.haltes.at(-1);
    if (this.zicht === 'raam' && (this.schermT -= dt) < 0) {
      this.schermT = 0.5;
      const v = this.info;
      v.vlak(0, 0, 640, 224, '#0a2a63');
      v.vlak(0, 0, 640, 52, '#f4f6f8');
      v.tekst(
        tekst('rit.naar', { lijn: this.o.lijn || SOORT[this.o.soort].naam, stad: this.o.eind }),
        18,
        37,
        28,
        '#0a2a63',
        480
      );
      v.tekst(klok(this.nu), 622, 37, 30, '#0a2a63', 120, 'right', true);
      const eerst = Math.max(0, L.bij >= 0 ? L.bij : L.volg);
      L.haltes.slice(eerst, eerst + 4).forEach((q, i) => {
        const y = 92 + i * 38;
        v.tekst(klok(this.minuut + q.aan / 60), 18, y, i ? 24 : 29, i ? '#b9c9e4' : '#ffffff', 110, 'left', true);
        v.tekst(q.naam, 130, y, i ? 24 : 29, i ? '#b9c9e4' : '#ffffff', 370);
      });
      v.tekst(`${Math.round(L.v * 3.6)} km/u`, 622, 210, 24, '#b9c9e4', 140, 'right', true);
      v.map.needsUpdate = true;
    }
    if (this.zicht !== 'voorin') return;
    const k = this.o.zelf ? this.hendel || 0 : L.trek - L.rem,
      bij = L.bij >= 0 ? L.haltes[L.bij] : null;
    this.wereld.stellen.bediening.stand(dt, k, G.wet || 0);
    if ((this.tafelT -= dt) > 0) return;
    this.tafelT = 0.12;
    const lager = L.straks(1500),
      rest = Math.max(0, h.kop - L.s),
      eerst = L.haltes.indexOf(h) + 1;
    this.wereld.stellen.bediening.teken({
      kop: bij ? tekst('rit.nuIn') : tekst('rit.station'),
      klok: klok(this.nu),
      naam: (bij || h).naam,
      afstand: bij ? '' : rest > 950 ? `${getal(rest / 1000, 1)} km` : `${Math.round(rest / 5) * 5} m`,
      aankomst: bij ? `vertrek ${klok(this.minuut + bij.af / 60)}` : `aankomst ${klok(this.minuut + h.aan / 60)}`,
      haltes: L.haltes
        .slice(bij ? eerst - 1 : eerst, (bij ? eerst - 1 : eerst) + 2)
        .map(q => [klok(this.minuut + q.aan / 60), q.naam]),
      v: Math.round(L.v * 3.6),
      mag: Math.round(L.mag * 3.6),
      straks: lager ? [Math.round(lager.v * 3.6), lager.d] : null,
      trek: Math.round(k * 50) / 50,
      deuren: L.deuren > 0.02,
      nood: !!L.nood,
    });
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
