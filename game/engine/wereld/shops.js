// Winkels: welke winkel waar zit, welke pui en inrichting erbij hoort, en de puien bouwen.
import * as T from 'three';
import { Hash, G, U, patch, hash2, clamp, taak, weesTaak, tk, vakken, wegSeg, addSeg, ground } from '../kern/core.js';
import { GB } from '../bouw/geo.js';
import { opTegel, afTegel } from './world.js';
import { inSpiegel, inVloer } from '../beeld/spiegel.js';
import { buildInside } from './binnen.js';
import { meldWoningen } from './woning/woning.js';
import { nabij, stoep } from './stoep.js';
import { WK, laadLogos, logoVel, heeftLogo, Letters } from '../bouw/logo.js';
import { lin, LAK, BAK, SPUL, Bak } from './pui/bak.js';
import {
  MAHONIE,
  LIJST,
  isStraat,
  puiMaat,
  halPui,
  ruilPui,
  eikPui,
  straatPui,
  gewoonPui,
  raadSoort,
  raadPui,
} from './pui/puien.js';
import { BIJ, BIJDOEN, winkel } from './pui/etalage.js';
import { abord, vlag } from './pui/delen.js';
import { namen } from './pui/naam.js';
import { opVak } from './vakken.js';
export { Bak, bakMat, kleurStof } from './pui/bak.js';
export { puiMaat } from './pui/puien.js';

export { inside, enterShop, exitShop, inCollide, toW, toL } from './binnen.js';
/** soort winkel -> [soort in het spel, omschrijving, opname achter de ruit] */
const SRT = {
  winkel: ['winkel', 'Winkel'],
  kleding: ['kleding', 'Mode'],
  super: ['super', 'Supermarkt'],
  drogist: ['drogist', 'Drogisterij'],
  eten: ['eten', 'Restaurant'],
  cafe: ['cafe', 'Café'],
  kapper: ['kapper', 'Kapper'],
  balie: ['balie', 'Dienstverlening'],
  gym: ['gym', 'Sportschool'],
  elektro: ['elektro', 'Elektronica'],
  boeken: ['boeken', 'Boeken en tijdschriften'],
  warenhuis: ['warenhuis', 'Warenhuis', 'winkel'],
  optiek: ['optiek', 'Opticien'],
  bakker: ['bakker', 'Bakkerij'],
  bloemen: ['bloemen', 'Bloemen'],
  sport: ['sport', 'Sportwinkel'],
  wonen: ['wonen', 'Wonen'],
  dieren: ['dieren', 'Dierenwinkel', 'wonen'],
  speelgoed: ['speelgoed', 'Speelgoed'],
  snack: ['eten', 'Snackbar', 'snack'],
  reis: ['balie', 'Reisbureau', 'balie'],
  slager: ['super', 'Slagerij', 'super'],
  snoep: ['winkel', 'Snoepwinkel', 'super'],
  lingerie: ['kleding', 'Lingerie', 'kleding'],
  schoenen: ['kleding', 'Schoenen', 'schoenen'],
  sportschoen: ['sport', 'Sneakers', 'schoenen'],
  servicepunt: ['balie', 'Servicepunt', 'balie'],
  naai: ['balie', 'Kledingreparatie', 'balie'],
  herenmode: ['kleding', 'Herenmode', 'kleding'],
  kringloop: ['wonen', 'Kringloopwinkel', 'wonen'],
  schoonheid: ['kapper', 'Schoonheidssalon', 'schoon'],
  kantoor: ['balie', 'Kantoor', 'balie'],
  zorg: ['balie', 'Zorg', 'balie'],
  hoor: ['optiek', 'Hoorwinkel', 'optiek'],
  kaarten: ['boeken', 'Kaarten en cadeaus', 'boeken'],
  koffie: ['cafe', 'Koffiebar', 'cafe'],
  telefoon: ['elektro', 'Telefoonwinkel', 'elektro'],
  juwelier: ['optiek', 'Juwelier', 'optiek'],
  cadeau: ['winkel', 'Cadeaus', 'winkel'],
  casino: ['balie', 'Casino', 'balie'],
  tassen: ['winkel', 'Tassen en koffers', 'winkel'],
  warenmode: ['kleding', 'Mode voor iedereen', 'kleding'],
  parfum: ['drogist', 'Parfumerie', 'drogist'],
  bed: ['wonen', 'Bed en bad', 'wonen'],
  kroeg: ['cafe', 'Café', 'cafe'],
  thee: ['cafe', 'Koffie en thee', 'cafe'],
  ijs: ['cafe', 'IJssalon', 'cafe'],
  discount: ['warenhuis', 'Voordeelwinkel', 'winkel'],
  slijter: ['super', 'Slijterij', 'super'],
  buiten: ['sport', 'Buitensport', 'sport'],
  nagels: ['kapper', 'Nagelstudio', 'schoon'],
  bank: ['balie', 'Bank', 'balie'],
  bieb: ['boeken', 'Bibliotheek', 'boeken'],
  koken: ['wonen', 'Kookwinkel', 'wonen'],
  politie: ['balie', 'Politiebureau', 'balie'],
  theater: ['balie', 'Theater', 'balie'],
  ovwinkel: ['balie', 'OV-servicewinkel', 'balie'],
  bouw: ['winkel', 'Bouwmaterialen', 'winkel'],
  kaas: ['super', 'Kaaswinkel', 'super'],
  fietsen: ['sport', 'Fietsenwinkel', 'sport'],
  garage: ['balie', 'Autobedrijf', 'balie'],
  auto: ['balie', 'Autobedrijf', 'balie'],
  pomp: ['super', 'Tankstation', 'super'],
  schoenmaker: ['winkel', 'Schoenmaker', 'schoenen'],
  leeg: ['winkel', 'Leegstaand pand', 'winkel'],
};
/** etalage die beter past dan de soort zelf */
const INKIJK = { slager: 'bakker', kaas: 'bakker', snoep: 'winkel', slijter: 'drogist' };
export const shops = [],
  shopHash = new Hash(20),
  puien = [];
/** kleur en stof van een vlak: aluminium, eiken, antraciet of een lakkleur */
export const stof = n => LAK[n] || [lin(n), 0],
  /** berekent de helderheid van kleur q */
  licht = q => q[0] * 0.3 + q[1] * 0.6 + q[2] * 0.1;
export const HAL = { gang: 1, noord: 1, eten: 1, ah: 1, boven: 1, onder: 1 }; // stijlen onder het dak van het winkelcentrum
export let scene, puiM, bakM, spulM, lampM;
const perT = new Map(),
  bijT = new Map(),
  staat = new Map();
export const open4 = { value: new T.Vector4(-1, -1, -1, -1) },
  open4f = { value: new T.Vector4(0, 0, 0, 0) };
/** Markt en winkelstraat: vakken van zo'n 7 m met elk een spant; c = midden, E = halve breedte, a = halve opening tussen de poten */
export const vakIn = S => {
  const m = Math.max(1, Math.round(S.w / 7.3)),
    b = S.w / m;
  return Array.from({ length: m }, (_, q) => ({
    q,
    c: b * (q + 0.5) - S.w / 2,
    E: b / 2,
    a: b / 2 - (b > 5.4 ? 0.81 : 0.65),
  }));
};
/** rustige kleuren voor een zaak waarvan alleen naam en soort bekend zijn: [bak, letters, accent] */
const TINT = [
    ['1f4a34', 'f3ecd9', 'c9a24a'],
    ['f5f3ee', '23272b', '6b7a80'],
    ['23303c', 'f1eee6', 'b8894a'],
    ['e9e4da', '1f5a4c', '4f8a74'],
    ['6b2a26', 'f4eadb', 'c9a27a'],
    ['16181b', 'f3efe6', '8a7a62'],
    ['0f5e6b', 'f5f7f6', 'e0a33c'],
    ['f1ead9', '7a2a1c', 'b0522c'],
  ],
  tintVan = (naam, srt) => {
    let h = 7;
    for (const c of naam) h = (h * 31 + c.charCodeAt(0)) % 9973;
    return [
      naam,
      srt || 'winkel',
      '-',
      ...TINT[h % TINT.length],
      'ece8e0',
      ['hl', 'tl', 'tg'][h % 3],
      'w',
      h & 1 ? 'h' : 'w',
    ];
  };
let puiNr = 0;
/** één regel uit winkels.json (of uit een vak van een live stad) wordt een zaak */
function zaak([nr, merk, stijl, ax, az, bx, bz, nx, nz, d, W, o, vd, naam, srt, top, y]) {
  const LD = WK.leeg || {},
    i = puiNr++,
    leeg = merk === '-' && !naam,
    id = merk !== '-' ? merk : 'e:' + (naam || LD[nr] || 'Te huur'),
    R = WK.merken[merk] ||
      WK.eigen[id] ||
      (naam && stijl !== 'dicht' && tintVan(naam, srt)) || [
        'Te huur',
        'leeg',
        '-',
        'e4e0d6',
        '2a2a2a',
        'c9a27a',
        'd9d5cc',
        'bt',
        'w',
        'h',
      ],
    sub = SRT[R[1]] ? R[1] : 'winkel',
    q = SRT[sub],
    w = Math.hypot(bx - ax, bz - az),
    x = (ax + bx) / 2,
    z = (az + bz) / 2;
  const S = {
    i,
    nr,
    id,
    merk,
    name: R[0],
    kind: q[0],
    soort: q[1],
    sub,
    stijl,
    leeg,
    x,
    z,
    nx,
    nz,
    tx: nz,
    tz: -nx,
    w,
    y: y + (HAL[stijl] ? 0 : 0.02),
    gz: y,
    d,
    W,
    o,
    vd,
    top,
    dicht: stijl === 'dicht' ? lin(srt) : null,
    logo: heeftLogo(id) ? id : null,
    bak: R[3],
    /* zonder logo: de naam in gewone letters */ letter:
      !leeg && !heeftLogo(id) ? lin(R[4] === 'logo' ? R[5] : R[4]) : null,
    accent: lin(R[5]),
    wand: R[6],
    vloer: R[7],
    plafond: R[8],
    meubels: R[9],
  };
  puien.push(S);
  if (S.dicht) {
    S.dw = 0;
    S.deur = w / 2;
    S.zaak = 0;
    const k = tk(Math.floor((x + nx) / 250), Math.floor(-(z + nz) / 250));
    perT.has(k) ? perT.get(k).push(S) : perT.set(k, [S]);
    return S;
  }
  if (d > 0 || w > 1.7) {
    shops.push(S);
    shopHash.add((S.inHash = { x: x + nx * 1.2, z: z + nz * 1.2, S }));
  }
  const st = isStraat(S),
    lo = d > 0 ? w / 2 + o - W / 2 + 0.3 : 0,
    hi = d > 0 ? w / 2 + o + W / 2 - 0.3 : w;
  S.dw = HAL[stijl] || stijl === 'west' ? clamp(w * 0.36, 1.5, 3.6) : st ? 1.5 : 1.25;
  if (w < S.dw + 0.4) S.dw = 0;
  S.deur = w / 2;
  if (!HAL[stijl] && !st && hash2(i, 77) > 0.5) S.deur += (hash2(i, 78) - 0.5) * Math.max(0, w - 2.4);
  if (st) {
    const V = vakIn(S),
      g = V.filter(v => v.c + w / 2 > lo + 1 && v.c + w / 2 < hi - 1),
      v = (g.length ? g : V)[(hash2(i, 77) * (g.length || V.length)) | 0],
      m = v.c + w / 2,
      a = v.a - S.dw / 2 - 0.15;
    S.deur = clamp(clamp(m, lo + S.dw / 2, hi - S.dw / 2), m - a, m + a);
  } else if (d > 0) S.deur = clamp(S.deur, lo + S.dw / 2, hi - S.dw / 2);
  S.lijst = HAL[stijl] ? LIJST[0] : st ? MAHONIE : stijl === 'wijk' ? LIJST[(hash2(i, 79) * 5) | 0] : LIJST[0];
  S.zaak = Math.max(0, ZN.indexOf(INKIJK[sub] || q[2] || q[0]));
  S.keer = hash2(i, 87) < 0.5 && !/^(eten|snack|cafe|elektro|kapper|gym|balie|bakker)$/.test(ZN[S.zaak]);
  if (vd === 0 && !HAL[stijl])
    for (let k = 0, m = Math.max(1, Math.round(w / 6.5)); k < m; k++) {
      const e = w * ((k + 0.5) / m - 0.5),
        X = x + nz * e,
        Z = z - nx * e,
        l = stijl === 'straat' ? 0.3 : 0.55;
      (G.glow ||= []).push([X + nx * 1.7, -Z - nz * 1.7, l]);
      if (stijl !== 'straat') G.glow.push([X + nx * 4.8, -Z - nz * 4.8, l * 0.45]);
    }
  /* etalagelicht op de stoep */ const k = tk(Math.floor((x + nx) / 250), Math.floor(-(z + nz) / 250));
  perT.has(k) ? perT.get(k).push(S) : perT.set(k, [S]);
  return S;
}
/** haalt een zaak weer weg, als het vak waar hij in staat uit het geheugen gaat */
function zaakWeg(S) {
  for (const L of [puien, shops, perT.get(tk(Math.floor((S.x + S.nx) / 250), Math.floor(-(S.z + S.nz) / 250))) || []]) {
    const i = L.indexOf(S);
    if (i >= 0) L.splice(i, 1);
  }
  if (S.inHash) shopHash.del(S.inHash);
}
/** bepaalt welke winkel waar zit en bouwt de puien en inrichting */
export async function buildShops(sc, uni) {
  scene = sc;
  G.uni = uni;
  await laadLogos();
  WK.puien.forEach(zaak);
  opVak.push((v, P) => {
    const L = (P.h.puien || []).map(zaak);
    return () => L.forEach(zaakWeg);
  });
  for (const q of BIJ) {
    const k = tk(Math.floor((q[1] + q[3]) / 500), Math.floor(-(q[2] + q[4]) / 500));
    bijT.has(k) ? bijT.get(k).push(q) : bijT.set(k, [q]);
  }
  const ZM = G.mobile || G.qn === 'laag' ? 512 : 1024,
    vel = await vakken('tex/etalage.webp', 5, ZN.length, ZM);
  puiM = patch(new T.MeshStandardMaterial({ roughness: 1 }), {
    key: 'pui',
    snow: '0.',
    envK: '(gR<.1?.9:.4)',
    refl: 'smoothstep(.2,.06,gR)',
    uniforms: { tZ: { value: vel }, uUit: U.uUit, uOp: open4, uOf: open4f },
    vHead: 'attribute vec4 aK,aZ,aF,aL; varying vec2 vU; flat out vec4 vK,vZ,vF,vL;',
    vBegin: 'vU=uv; vK=aK; vL=aL; vZ=aZ; vF=aF;',
    fHead: `uniform sampler2DArray tZ; uniform float uUit; uniform vec4 uOp,uOf; varying vec2 vU; flat in vec4 vK,vZ,vF,vL; vec3 gE; float gR,gM; vec3 wN; ${PUI.replaceAll('ZS', ZM === 1024 ? '0.' : '1.')}`,
    fColor: 'pui(diffuseColor.rgb);',
    fRough: 'roughnessFactor=gR;',
    fNormal: 'normal=normalize((viewMatrix*vec4(wN,0.)).xyz);',
    fEmis: 'metalnessFactor=gM; totalEmissiveRadiance+=gE;',
  });
  bakM = patch(new T.MeshStandardMaterial(), {
    key: 'reclame',
    fMat: 'material.specularColor=mix(material.specularColor,vec3(.15,.155,.16),step(.95,gRf)); material.specularColorBlended=material.specularColor;',
    envK: 'gKe',
    refl: 'gRf',
    uniforms: { tL: { value: logoVel() }, tA: uni.tA },
    vHead: 'attribute vec4 aS,aL,aM; flat out vec4 vS,vL,vM; varying vec2 vB;',
    vBegin: 'vS=aS; vL=aL; vM=aM; vB=uv;',
    fHead:
      'flat in vec4 vS,vL,vM; varying vec2 vB; uniform sampler2D tL; uniform sampler2DArray tA; float gL,gH,gRu,gMe,gKe,gRf; vec3 gK,gEm;',
    fColor: BAK.replaceAll('RUIT', G.qn === 'laag' ? '.14' : '.05'),
    fRough: 'roughnessFactor=gRu; metalnessFactor=gMe;',
    fEmis:
      'totalEmissiveRadiance+=gEm+diffuseColor.rgb*lampLight(vW,.8)*(1.-.5*gMe); if(vS.w>2.5&&vS.w<3.5)totalEmissiveRadiance+=vec3(1.,.93,.82)*(.55+uNight*1.6); else { float bk=step(abs(vS.w-6.),.5); totalEmissiveRadiance+=gK*gL*(.06+uNight*1.7)+vec3(1.,.95,.88)*gH*(1.-gL)*(.03+uNight*.55)*(1.-bk)+diffuseColor.rgb*bk*(.12+uNight*1.3); }',
  });
  spulM = patch(new T.MeshStandardMaterial({ vertexColors: true }), {
    key: 'terras',
    vHead: 'attribute vec3 aRM; varying vec3 vRM;',
    vBegin: 'vRM=aRM;',
    fHead: 'varying vec3 vRM; float gMt;',
    fColor: SPUL,
    fRough: 'roughnessFactor=mix(vRM.x,vRM.x*.55,uWet);',
    fEmis:
      'metalnessFactor=gMt; totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,.8)+vColor.rgb*(vRM.z>1.5?2.2:vRM.z>.5?uNight*7.:0.);',
  });
  lampM = new T.MeshBasicMaterial({ color: 0xffd9a0 });
  G.kerst = new T.Group();
  G.kerst.material = lampM;
  G.kerst.visible = false;
  scene.add(G.kerst);
  opTegel.push(t => {
    const l = perT.get(t.k),
      q = bijT.get(t.k);
    if (l || q) taak(zet(t, l || [], q || []), t);
  });
  afTegel.push(t => {
    weesTaak(t);
    for (const S of perT.get(t.k) || []) {
      wegSeg('pui' + S.i);
      wegSeg('poot' + S.i);
    }
    wegSeg('poot' + t.k);
    const g = staat.get(t.k);
    if (g) {
      for (const m of g) {
        m.removeFromParent();
        m.geometry.dispose();
        if (m.userData.nabij) nabij.delete(m.userData.nabij);
        m.userData.weg?.();
      }
      staat.delete(t.k);
    }
  });
  buildInside(scene, uni);
  meldWoningen();
  G.shops = shops;
}
/** muur langs een pui; met open = true blijft de deuropening vrij (als de zaak erachter echt is ingericht) */
export function puiMuur(S, open) {
  const k = 'pui' + S.i,
    h = S.w / 2,
    D = S.deur - h;
  wegSeg(k);
  if (!(S.d > 0) && !HAL[S.stijl]) return;
  const m = (a, b) => {
    if (b - a > 0.05) addSeg([S.x + S.tx * a, S.z + S.tz * a, S.x + S.tx * b, S.z + S.tz * b, S.y - 0.3, S.y + 3.5], k);
  };
  if (open && S.dw > 0) {
    m(-h, D - S.dw / 2);
    m(D + S.dw / 2, h);
  } else m(-h, h);
}
/** de zaken van een tegel op hun plek zetten: glas, lijsten, reclame, terras; per soort plek een eigen stel modellen */
function* zet(t, L, X) {
  const los = [],
    terras = [];
  staat.set(t.k, los);
  for (const [l, x, h] of [
    [L.filter(S => HAL[S.stijl]), X.filter(q => q[0] === 'gat'), 1],
    [L.filter(isStraat), X.filter(q => q[0] !== 'gat'), 0],
    [L.filter(S => !HAL[S.stijl] && !isStraat(S)), [], 0],
  ])
    if (l.length || x.length) yield* groep(t, l, x, h, los, terras);
  G.schaduwNu = 1;
  const z = terras.filter(Boolean);
  if (z.length) G.opTerras?.(t.k, z);
}
function* groep(t, L, X, hal, los, terras) {
  const M = {
      t,
      kerst: !hal,
      p: [],
      n: [],
      u: [],
      ix: [],
      a: [],
      al: [],
      az: [],
      af: [],
      BB: new Bak(),
      pb: new GB(),
      kb: new GB(),
    },
    kp = [],
    kn = [],
    ki = [],
    cel = new Map(),
    klaar = o => {
      o.matrixAutoUpdate = false;
      if (hal) inVloer(o);
      los.push(o);
      return o;
    };
  M.lampje = (q, r = 0.032) => {
    const o = kp.length / 3;
    for (const [a, b, c] of [
      [r, 0, 0],
      [-r, 0, 0],
      [0, r, 0],
      [0, -r, 0],
      [0, 0, r],
      [0, 0, -r],
    ]) {
      kp.push(q[0] + a, q[1] + b, q[2] + c);
      kn.push(0, 1, 0);
    }
    for (const f of [0, 2, 4, 4, 2, 1, 1, 2, 5, 5, 2, 0, 4, 3, 0, 1, 3, 4, 5, 3, 1, 0, 3, 5]) ki.push(o + f);
  };
  M.cl = (x, z) => {
    const k = (Math.floor(x / 45) + 2000) * 10000 + Math.floor(z / 45) + 2000;
    let c = cel.get(k);
    if (!c) cel.set(k, (c = { l: new Letters(), x: 0, z: 0, n: 0 }));
    c.x += x;
    c.z += z;
    c.n++;
    return c.l;
  };
  const NM = [];
  for (const S of L) {
    yield;
    const { i, x, z, nx, nz, w, kind } = S,
      st = isStraat(S);
    S.y = HAL[S.stijl] || S.d > 0 ? S.y : Math.max(S.gz, ground(x + nx * 0.8, z + nz * 0.8).h) + 0.02;
    if (!S.echt) puiMuur(S, false);
    const g = winkel(M, S),
      { at, h2 } = g;
    /* opengezaagde gevel zonder zaak: dichtgemetseld in de kleur van het pand */ if (S.dicht) {
      g.bak(-h2 - 0.12, h2 + 0.12, -0.3, 4.02, -0.05, 0.06, [S.dicht, 15]);
      continue;
    }
    if (S.nr === 215) ruilPui(S, g);
    else if (S.bak === 'eik' || S.merk === 'rousseau') eikPui(S, g);
    else if (hal || S.stijl === 'west') halPui(S, g);
    else if (st) yield* straatPui(S, g, M);
    else if (raadSoort(S)) raadPui(S, g, raadSoort(S));
    else gewoonPui(S, g);
    if (S.letter && !hal && !st) {
      const [, b0, b1, bd] = puiMaat(S),
        v0 = S.stijl === 'wijk' ? Math.min(b0, S.top) : b0;
      NM.push({
        naam: S.name,
        op: at,
        N: [nx, 0, nz],
        d0: -h2,
        d1: h2,
        v0,
        v1: v0 + b1 - b0,
        o: bd + 0.012,
        kl: S.letter,
      });
    }
    // terras, rekken en plantenbakken voor de deur
    if (
      S.vd === 0 &&
      w > 3 &&
      !S.leeg &&
      !(
        hal &&
        (hash2(i, 66) < 0.45 ||
          S.bak === 'eik' ||
          S.merk === 'rousseau' ||
          S.merk === 'primera' ||
          S.merk === 'benjamin' ||
          S.nr === 68)
      )
    ) {
      const r = stoep(
        S,
        (d, o) => {
          const q = at(d, 0, o + (st ? 0.42 : 0)),
            gy = ground(q[0], q[2], S.y + 1);
          return Math.abs(gy.h - S.y) < 0.3 && !(hal && o > 1.6) ? [q[0], gy.h, q[2]] : null;
        },
        Math.atan2(-nz, nx),
        g.bgk[0]
      );
      if (r.m) {
        klaar(r.m);
        scene.add(r.m);
        const e = [r.m, x, z, 85];
        r.m.userData.nabij = e;
        r.m.visible = false;
        nabij.add(e);
      }
      terras.push(...r.tafels);
    }
    if (st && S.nr !== 110 && kind !== 'cafe' && kind !== 'eten' && !S.leeg) {
      if (hash2(i, 41) < 0.55) abord(g, (hash2(i, 42) - 0.5) * w * 0.5, 1.75, i);
      if (hash2(i, 43) < 0.45) vlag(g, S, (hash2(i, 44) < 0.5 ? -1 : 1) * h2 * 0.72, 1.15);
    }
    if (!hal && !st)
      for (let d = -h2; d <= h2; d += 0.34)
        M.lampje(
          at(d, puiMaat(S)[0] - 0.06 - 0.2 * Math.abs(Math.sin(d * 2.1 + i)) - 0.06 * hash2(i, (d * 50) | 0), 0.3)
        );
  }
  for (const q of X) {
    yield;
    BIJDOEN[q[0]](M, q);
  }
  yield;
  const { BB, pb, kb } = M,
    geo = (P, N, I, X) => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
      for (const k in X) g.setAttribute(k, new T.Float32BufferAttribute(X[k][0], X[k][1]));
      g.setIndex(I);
      return g;
    },
    zetM = (g, m, sch = true, ouder = scene) => {
      if (!g.index.count) return g.dispose();
      const o = klaar(new T.Mesh(g, m));
      o.castShadow = sch;
      o.receiveShadow = true;
      inSpiegel(o);
      ouder.add(o);
    };
  zetM(geo(M.p, M.n, M.ix, { uv: [M.u, 2], aK: [M.a, 4], aL: [M.al, 4], aZ: [M.az, 4], aF: [M.af, 4] }), puiM, false);
  zetM(BB.geo(), bakM);
  yield;
  zetM(pb.build(), spulM);
  zetM(geo(kp, kn, ki, {}), lampM, false, G.kerst);
  zetM(kb.build(), spulM, false, G.kerst);
  yield;
  const nm = namen(NM);
  if (nm) {
    nm.m.userData.weg = nm.weg;
    scene.add(klaar(nm.m));
  }
  for (const c of cel.values()) {
    if (c.l.leeg) continue;
    const m = klaar(c.l.mesh()),
      e = [m, c.x / c.n, c.z / c.n, G.qn === 'laag' ? 60 : 95];
    m.userData.nabij = e;
    m.visible = false;
    nabij.add(e);
    scene.add(m);
    yield;
  }
}
/** rechte balk met rechthoekige doorsnede van A naar B; b = breedte in het vlak, d = diepte langs N */
export function balk(g, A, B, b, d, N) {
  const X = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
    l = Math.hypot(...X) || 1,
    D = X.map(v => v / l),
    S = [D[1] * N[2] - D[2] * N[1], D[2] * N[0] - D[0] * N[2], D[0] * N[1] - D[1] * N[0]],
    m = Math.hypot(...S) || 1,
    s = S.map(v => v / m),
    P = (Q, i, j) => [0, 1, 2].map(k => Q[k] + (s[k] * i * b) / 2 + (N[k] * j * d) / 2),
    f = (n, L) => {
      const o = g.p.length / 3;
      for (const q of L) {
        g.p.push(...q);
        g.n.push(...n);
        g.c.push(...g.cc);
        g.r.push(...g.rm);
        g.a.push(g.part);
      }
      g.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    },
    ne = v => v.map(q => -q);
  f(N, [P(A, 1, 1), P(B, 1, 1), P(B, -1, 1), P(A, -1, 1)]);
  f(ne(N), [P(A, -1, -1), P(B, -1, -1), P(B, 1, -1), P(A, 1, -1)]);
  f(s, [P(A, 1, -1), P(B, 1, -1), P(B, 1, 1), P(A, 1, 1)]);
  f(ne(s), [P(A, -1, 1), P(B, -1, 1), P(B, -1, -1), P(A, -1, -1)]);
  f(D, [P(B, -1, 1), P(B, 1, 1), P(B, 1, -1), P(B, -1, -1)]);
  f(ne(D), [P(A, 1, 1), P(A, -1, 1), P(A, -1, -1), P(A, 1, -1)]);
  return g;
}
// pui: glas met een kamer erachter (interior mapping met losse vlakken voor rekken, tafels en poppen); een brede zaak herhaalt de opname gespiegeld
const PUI = /* glsl */ `
vec4 uitVel(vec2 s,vec4 v,float nr,float lod){ return textureLod(tZ,vec3((v.xy+clamp(s,0.,1.)*v.zw)/1024.,nr),lod); }
float spie(float p){ float m=mod(p,2.); return 1.-abs(1.-m); }
vec4 laagje(vec3 ro,vec3 rd,float z,float za,vec4 v,float nr,float t,float fw,float L0){ float tt=z/rd.z; if(tt>t)return vec4(0.); vec3 q=ro+rd*tt; float k=(za+4.5)/(z+4.5); vec2 s=vec2((spie(q.x/8.5+.5)-.5)*k+.5,1.-((q.y-1.6)*k+1.6)/3.1); if(s.y<.002||s.y>.998)return vec4(0.); return uitVel(s,v,nr,clamp(log2(fw*(1.+tt/L0)*v.z/8.5*k)-ZS,0.,4.)); }
void pui(inout vec3 col){ float u=vU.x,v=vU.y,w=vK.z,id=vK.y; float op=dot(step(abs(uOp-vec4(id)),vec4(.5)),uOf); if(op>.002&&rooster(gl_FragCoord.xy)<op*1.02)discard;
 float sp=vK.x>99.5?-1.:1.,nr=vK.x>99.5?vK.x-100.:vK.x; vec3 N=normalize((vec4(vNormal,0.)*viewMatrix).xyz); vec3 V=normalize(cameraPosition-vW); if(dot(N,V)<0.)N=-N; vec3 Up=vec3(0,1,0),Tg=normalize(cross(Up,N)); vec3 rd=vec3(-dot(V,Tg),-dot(V,Up),max(dot(V,N),.02)); wN=N; gE=vec3(0.); gM=0.;
 float du=u-vK.w; bool door=abs(du)<vL.w,vrij=door&&vL.z>.5; float wl=sp>0.?vL.x:vL.y,wr=sp>0.?vL.y:vL.x;
 vec3 ro=vec3(du*sp,v,0.); rd.x*=sp; vec3 iv=1./(rd+vec3(1e-5)); float tx=max(.01,((rd.x>0.?wr:-wl)-ro.x)*iv.x),ty=((rd.y>0.?3.1:0.)-ro.y)*iv.y,tz=10.9*iv.z,t=min(tx,min(ty,tz)); if(ty<0.)t=min(tx,tz); vec3 h=ro+rd*t; float L0=length(cameraPosition-vW),fw=min(length(dFdx(vW)),length(dFdy(vW)))+1e-5,lg=log2(fw*(1.+t/L0))-ZS; vec3 c; float px=spie(h.x/8.5+.5);
 if(t==ty)c=uitVel(vec2(px,1.-h.z/11.),rd.y>0.?vec4(164.,828.,152.,192.):vec4(4.,828.,152.,192.),nr,clamp(lg+4.2,0.,3.)).rgb;
 else if(t==tx)c=uitVel(vec2(h.z/11.,1.-h.y/3.1),rd.x>0.?vec4(524.,786.,496.,140.):vec4(524.,638.,496.,140.),nr,clamp(lg+5.5,0.,3.)).rgb;
 else { float k=(vF.w+4.5)/15.4; c=uitVel(vec2((px-.5)*k+.5,1.-((h.y-1.6)*k+1.6)/3.1),vec4(700.,504.,320.,116.),nr,clamp(lg+5.2+log2(k),0.,3.)).rgb; }
 if(vL.z<1.5){ vec4 e=laagje(ro,rd,vZ.w,vF.z,vec4(700.,380.,320.,116.),nr,t,fw,L0); c=c*(1.-e.a)+e.rgb; e=laagje(ro,rd,vZ.z,vF.y,vec4(4.,638.,512.,186.),nr,t,fw,L0); c=c*(1.-e.a)+e.rgb; e=laagje(ro,rd,vZ.y,vF.x,vec4(4.,380.,688.,250.),nr,t,fw,L0); c=c*(1.-e.a)+e.rgb;
 float diep=smoothstep(9.,0.,h.z); c*=1.+.18*diep*(1.-uNight); if(!door){ e=laagje(ro,rd,vZ.x,.1,vec4(8.,4.,1008.,368.),nr,t,fw,L0); c=c*(1.-e.a)+e.rgb*(1.+.30*(1.-uNight)); } } else c=mix(c,vec3(lum(c)),.6)*.35;
 bool laat=nr>2.5&&nr<5.5||abs(nr-9.)<.5; float dicht=(laat?smoothstep(.55,.95,uUit):uUit)*step(.14,h11(id*2.7)); gE=c*3.*mix(mix(.70,.58,uNight),.045+.10*step(.6,h11(id*5.3)),dicht); col=vec3(.004,.006,.007); gR=.03;
 if(vL.z>1.5&&!door){ float n1=fbm(vec2(u*1.7,v*2.3)+id)+.35*vn(vec2(u*9.,v*.9)); float kw=smoothstep(.38,.62,n1)*step(v,2.5); gE*=1.-.85*kw; col=mix(col,vec3(.62,.60,.55)*(.8+.3*n1),kw); gR=mix(gR,.8,kw); }
 if(vrij){ gR=1.; col=vec3(0.); } if(!vrij&&h11(id*6.)<.12&&!door&&v<1.02&&v>.32&&vL.z<.5){ float st=step(.5,fract((u+v)*3.)); gE*=.5; col=mix(col,vec3(.5),.25*st); gR=.2; }
 if(!vrij&&door&&abs(v-1.45)<.11&&abs(du-.32)<.09){gE=vec3(.0);col=vec3(.75);gR=.6;} vec2 wv=vec2(vn(vec2(u,v)*1.3+id)-.5,vn(vec2(u,v)*1.3+id+9.)-.5)*.02; wN=normalize(N+Tg*wv.x+Up*wv.y); }`;
/** opname per zaak: nummer op het vel, diepte van de lagen en van de sneden (zoals in tools/etalage/zaken.json) */
export const ZAAK = {
    kleding: [
      [0.75, 4.4, 7.7, 9.3],
      [1.35, 5.4, 8.65, 10.3],
    ],
    schoenen: [
      [0.75, 4.4, 7.7, 9.3],
      [1.35, 5.4, 8.65, 10.3],
    ],
    super: [
      [0.75, 2.8, 4.7, 7.1],
      [1.35, 3.9, 5.9, 8.4],
    ],
    eten: [
      [0.9, 2.6, 4.7, 6.8],
      [1.5, 3.65, 5.75, 7.9],
    ],
    snack: [
      [0.9, 2.6, 4.7, 6.8],
      [1.5, 3.65, 5.75, 7.9],
    ],
    cafe: [
      [0.9, 2.6, 4.7, 6.8],
      [1.5, 3.65, 5.75, 7.9],
    ],
    kapper: [
      [0.6, 2.5, 4.0, 5.75],
      [1.35, 3.4, 4.9, 6.6],
    ],
    schoon: [
      [0.6, 2.5, 4.0, 5.75],
      [1.35, 3.4, 4.9, 6.6],
    ],
    balie: [
      [0.9, 3.0, 6.1, 8.8],
      [1.6, 4.4, 7.4, 10.2],
    ],
    gym: [
      [2.0, 4.9, 8.7, 10.1],
      [3.3, 6.3, 9.7, 10.5],
    ],
    winkel: [
      [0.75, 2.8, 4.7, 7.1],
      [1.35, 3.9, 5.9, 9.0],
    ],
    wonen: [
      [0.75, 2.8, 4.7, 7.1],
      [1.35, 3.9, 5.9, 9.0],
    ],
    drogist: [
      [0.75, 2.8, 4.6, 7.1],
      [1.35, 3.9, 5.9, 9.0],
    ],
    elektro: [
      [0.8, 2.8, 4.7, 7.1],
      [1.35, 3.9, 5.9, 9.0],
    ],
    boeken: [
      [0.7, 3.1, 5.9, 8.4],
      [1.35, 4.4, 7.2, 9.6],
    ],
    optiek: [
      [0.7, 2.8, 4.6, 7.1],
      [1.35, 3.9, 5.9, 9.0],
    ],
    bakker: [
      [0.7, 3.2, 7.7, 9.7],
      [1.35, 4.3, 9.0, 10.4],
    ],
    bloemen: [
      [0.7, 2.8, 4.7, 7.3],
      [1.35, 3.9, 6.2, 8.6],
    ],
    sport: [
      [0.75, 4.4, 7.7, 9.3],
      [1.35, 5.4, 8.65, 10.3],
    ],
    speelgoed: [
      [0.75, 2.8, 4.7, 7.1],
      [1.35, 3.9, 5.9, 9.0],
    ],
  },
  ZN = Object.keys(ZAAK);
/** geeft de dichtstbijzijnde winkelpui vlak bij x, z op hoogte y, of null */
export const nearShop = (x, z, y) => {
  let b = null,
    d = 2.3;
  shopHash.near(x, z, 3, o => {
    if (o.S.echt) return;
    const q = Math.hypot(o.x - x, o.z - z);
    if (q < d && Math.abs(o.S.y - y) < 1.5) {
      d = q;
      b = o.S;
    }
  });
  return b;
};
