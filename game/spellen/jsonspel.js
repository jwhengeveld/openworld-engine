// Een spel zonder code: een JSON-pakket met punten op de kaart (langs alle punten, verzamelen, tijdrit of verkennen).
import * as T from 'three';
import { STAD } from '../engine/kern/stad.js';
import { G, ground } from '../engine/kern/core.js';
import { addMoney } from '../engine/kern/voortgang.js';
import { START, pl, applyHandlingPreset, enterCar } from '../engine/speler/player.js';
import { cars, makeCar } from '../engine/leven/actors.js';
import { setWeather } from '../engine/beeld/sky.js';
import { zetLive } from '../engine/kern/live.js';
import { nearest, CARS, startWeg } from '../engine/wereld/net.js';
import { sfx } from '../engine/geluid/audio.js';
import { ui } from '../engine/kern/melding.js';
import { klok } from './deel.js';
import { modeScene } from './modes.js';
import { t } from './taal/index.js';

// ---- Declaratieve JSON-modusrunner (checkpoint / verzamel / tijdrit / verken)
export const jsonRunner = {
  active: false,
  def: null,
  punten: [],
  mesh: null,
  gehaald: 0,
  tijd: 0,
  limiet: null,
  klaar: false,
  bouwPunten(def) {
    const n = def.aantal || 6;
    const bron = [];
    for (const p of STAD.plekken || []) {
      if (Array.isArray(p) && typeof p[2] === 'number' && typeof p[3] === 'number') {
        bron.push([p[2], p[3], p[1] || t('eigen.punt')]);
      }
    }
    const pts = [];
    const voegToe = (x, z, naam) => {
      const q = nearest(x, z, CARS, 85);
      const px = q ? q.x : x,
        pz = q ? q.z : z;
      if (pts.some(o => Math.hypot(o.x - px, o.z - pz) < 28)) return false;
      const py = ground(px, pz, 8).h;
      pts.push({ x: px, y: py, z: pz, naam, done: false });
      return true;
    };
    for (const [x, z, nm] of bron) {
      if (pts.length >= n) break;
      voegToe(x, z, nm);
    }
    let hoek = 0;
    while (pts.length < n && hoek < 40) {
      const r = 75 + (hoek % 4) * 55;
      const a = hoek * 1.15;
      voegToe(START[0] + Math.cos(a) * r, START[1] + Math.sin(a) * r, `Punt ${pts.length + 1}`);
      hoek++;
    }
    return pts;
  },
  teken() {
    if (this.mesh && modeScene) {
      modeScene.remove(this.mesh);
      this.mesh = null;
    }
    if (!modeScene || !this.punten.length) return;
    const g = new T.Group();
    const ringGeo = new T.TorusGeometry(4.2, 0.32, 8, 28);
    const kleur = this.def?.type === 'verzamel' ? 0xffd028 : 0x22e8ff;
    this.punten.forEach((p, i) => {
      const mat = new T.MeshBasicMaterial({ color: i === 0 ? 0xff6ad5 : kleur, transparent: true, opacity: 0.88 });
      const m = new T.Mesh(ringGeo, mat);
      m.position.set(p.x, p.y + 3.2, p.z);
      m.rotation.y = i * 0.7;
      p.mesh = m;
      g.add(m);
    });
    this.mesh = g;
    modeScene.add(g);
  },
  start(def) {
    this.stop();
    this.active = true;
    this.def = def;
    this.gehaald = 0;
    this.tijd = 0;
    this.limiet = def.tijdLimiet ?? null;
    this.klaar = false;
    if (def.uur != null) {
      zetLive(false);
      G.hour = Number(def.uur) % 24;
    }
    if (def.weer) setWeather(String(def.weer), true);
    if (def.auto) {
      applyHandlingPreset('supercar');
      const q = startWeg();
      const c = makeCar({
        type: def.auto,
        col: [0.08, 0.72, 0.95],
        x: q.x,
        z: q.z,
        y: ground(q.x, q.z, 2.5).h,
        h: q.h,
        state: 'park',
        gestolen: true,
      });
      cars.add(c);
      enterCar(c);
      pl.nitro = 1;
    }
    this.punten = this.bouwPunten(def);
    this.teken();
    ui.toast(t('eigen.haal', { naam: def.naam, n: this.punten.length }), 'mode');
  },
  stop() {
    this.active = false;
    this.def = null;
    this.punten = [];
    if (this.mesh && modeScene) {
      modeScene.remove(this.mesh);
      this.mesh = null;
    }
  },
  update(dt) {
    if (!this.active || this.klaar) return;
    this.tijd += dt;
    if (this.limiet != null && this.tijd >= this.limiet) {
      this.klaar = true;
      sfx.bad?.();
      G.big?.(t('eigen.tijdOm'), t('eigen.vanGehaald', { n: this.gehaald, tot: this.punten.length }), 'race');
      return;
    }
    const seq = this.def?.type === 'checkpoint' || this.def?.type === 'tijdrit';
    for (let i = 0; i < this.punten.length; i++) {
      const p = this.punten[i];
      if (p.done) continue;
      if (p.mesh) {
        p.mesh.rotation.y += dt * 1.6;
        p.mesh.scale.setScalar(seq && i === this.gehaald ? 1 + Math.sin(G.time * 6) * 0.08 : 0.9);
      }
      if (seq && i !== this.gehaald) continue;
      if (Math.hypot(pl.x - p.x, pl.z - p.z) < 9.5) {
        p.done = true;
        if (p.mesh) p.mesh.visible = false;
        this.gehaald++;
        sfx.checkpoint?.();
        if (this.gehaald >= this.punten.length) {
          this.klaar = true;
          const bel = this.def?.beloning ?? 200;
          if (bel) addMoney(bel);
          sfx.win?.();
          G.big?.(
            t('eigen.gehaald', { naam: this.def.naam }),
            t('eigen.erbij', { tijd: klok(this.tijd, true), bel }),
            'win'
          );
        }
      }
    }
  },
  markers() {
    if (!this.active) return [];
    const seq = this.def?.type === 'checkpoint' || this.def?.type === 'tijdrit';
    return this.punten
      .filter((p, i) => !p.done && (!seq || i >= this.gehaald))
      .map((p, i) => ({
        x: p.x,
        z: p.z,
        r: i === 0 && seq ? 7.5 : 5.5,
        c: i === 0 && seq ? '#ff6ad5' : '#22e8ff',
        s: '#0b2233',
        tx: String(i + 1),
      }));
  },
  hud() {
    if (!this.active) return null;
    const d = this.def;
    const over = this.limiet != null ? Math.max(0, this.limiet - this.tijd) : this.tijd;
    return {
      icoon: d?.icoon || 'race',
      groot: this.gehaald,
      eenheid: t('eigen.van', { n: this.punten.length }),
      t: this.klaar ? t('eigen.klaar') : d?.naam || t('eigen.modus'),
      s: d?.type === 'verzamel' ? t('eigen.verzamel') : t('eigen.ring'),
      rechts: { groot: klok(over, true), s: this.limiet != null ? t('eigen.rest') : t('eigen.verstreken') },
      toets: this.klaar ? ['I', t('eigen.weer')] : null,
    };
  },
};
