// Wapens als echte modellen in de hand: vorm, gegevens, houding, terugslag, herladen, hulzen, mondingsvuur en kogelgaten.
// Wapenassen: x = richting van de loop, y = omhoog, z = rechts; het nulpunt is de hand aan de greep.
import * as T from 'three';
import { G, ground, clamp, lerp, Veel, patch } from '../../engine/kern/core.js';
import { GB, propMat } from '../../engine/bouw/geo.js';
import { botM } from '../../engine/leven/mensen.js';
import { puff } from '../../engine/effect/fx.js';
import { sfx } from '../../engine/geluid/audio.js';
import { t as tekst } from './taal/index.js';
const PI = Math.PI,
  STAAL = [0.055, 0.058, 0.064],
  ZWART = [0.018, 0.019, 0.021],
  HOUT = [0.2, 0.085, 0.032],
  GRIJS = [0.3, 0.31, 0.33],
  MESSING = [0.62, 0.4, 0.1];
/** mag = in het magazijn, extra = op zak, cd = tijd tussen schoten, terug = opslag in graden, zoom = beeldhoek bij richten, vw = steunhand, mond = einde loop, huls = uitwerpraam */
export const WEAPONS = [
  {
    id: 'pistol',
    get naam() {
      return tekst('wapen.pistol');
    },
    key: '4',
    mag: 15,
    extra: 90,
    cd: 0.17,
    dmg: 30,
    range: 95,
    pellets: 1,
    spread: 0.01,
    terug: 1.5,
    herlaad: 1.45,
    zoom: 46,
    vw: [-0.005, -0.028, -0.03],
    mond: [0.205, 0.062, 0],
    huls: [0.05, 0.082, 0.02],
    kort: true,
    snd: 'shot',
    kracht: 0.55,
  },
  {
    id: 'shotgun',
    get naam() {
      return tekst('wapen.shotgun');
    },
    key: '5',
    mag: 7,
    extra: 35,
    cd: 0.82,
    dmg: 17,
    range: 44,
    pellets: 9,
    spread: 0.06,
    terug: 5.2,
    herlaad: 0.52,
    perStuk: true,
    zoom: 48,
    vw: [0.395, 0.015, 0],
    mond: [0.7, 0.062, 0],
    huls: [0.1, 0.055, 0.03],
    kolf: 0.325,
    pomp: true,
    snd: 'shotgun',
    kracht: 1.5,
  },
  {
    id: 'smg',
    get naam() {
      return tekst('wapen.smg');
    },
    key: '6',
    mag: 30,
    extra: 180,
    cd: 0.072,
    auto: true,
    dmg: 15,
    range: 80,
    pellets: 1,
    spread: 0.024,
    terug: 0.62,
    herlaad: 1.75,
    zoom: 48,
    vw: [0.215, -0.03, 0],
    mond: [0.375, 0.058, 0],
    huls: [0.08, 0.075, 0.02],
    kolf: 0.235,
    snd: 'smg',
    kracht: 0.35,
  },
  {
    id: 'rpg',
    get naam() {
      return tekst('wapen.rpg');
    },
    key: '7',
    mag: 1,
    extra: 8,
    cd: 0.5,
    dmg: 260,
    range: 160,
    pellets: 1,
    spread: 0,
    terug: 4.5,
    herlaad: 2.3,
    zoom: 44,
    vw: [0.24, -0.035, -0.005],
    mond: [0.72, 0.115, 0],
    rocket: true,
    schouder: true,
    snd: 'rpg',
    kracht: 2.2,
  },
  {
    id: 'grenade',
    get naam() {
      return tekst('wapen.grenade');
    },
    key: '8',
    mag: 1,
    extra: 11,
    cd: 0.75,
    dmg: 230,
    range: 35,
    pellets: 1,
    spread: 0,
    terug: 0,
    herlaad: 0.55,
    zoom: 54,
    grenade: true,
    mond: [0, 0.05, 0],
    snd: 'worp',
    kracht: 0,
  },
  {
    id: 'geweer',
    get naam() {
      return tekst('wapen.geweer');
    },
    key: '9',
    mag: 30,
    extra: 150,
    cd: 0.098,
    auto: true,
    dmg: 26,
    range: 170,
    pellets: 1,
    spread: 0.014,
    terug: 0.95,
    herlaad: 2.0,
    zoom: 38,
    vw: [0.345, 0.022, 0],
    mond: [0.655, 0.07, 0],
    huls: [0.075, 0.085, 0.025],
    kolf: 0.292,
    snd: 'geweer',
    kracht: 0.6,
  },
  {
    id: 'precisie',
    get naam() {
      return tekst('wapen.precisie');
    },
    key: '0',
    mag: 5,
    extra: 25,
    cd: 1.25,
    dmg: 130,
    range: 420,
    pellets: 1,
    spread: 0.0015,
    ruw: 0.06,
    terug: 4.6,
    herlaad: 2.6,
    zoom: 11,
    kijker: true,
    vw: [0.36, 0.012, 0],
    mond: [0.865, 0.068, 0],
    huls: [0.05, 0.075, 0.025],
    kolf: 0.318,
    grendel: true,
    snd: 'zwaar',
    kracht: 1.4,
  },
];
const greep = (b, k, h = 0.105, hel = -0.24, w = 0.03) =>
    b
      .mat(0.72)
      .col(k)
      .at(-0.012 - hel * -0.05, -0.045, 0, 0, 0, hel)
      .rbox(0.044, h, w, 0.01, 2),
  beugel = (b, x = 0.042) => {
    b.mat(0.42, 0.7).col(STAAL);
    for (let i = 0; i < 8; i++) {
      const a = PI + (i / 7) * PI,
        c = a + PI / 7;
      if (i < 7)
        b.bar(
          x + Math.cos(a) * 0.029,
          0.012 + Math.sin(a) * 0.03,
          0,
          x + Math.cos(c) * 0.029,
          0.012 + Math.sin(c) * 0.03,
          0,
          0.0032,
          5
        );
    }
    b.at(x - 0.004, 0.004, 0, 0, 0, 0.25).box(0.005, 0.026, 0.007);
    return b;
  },
  vizier = (b, x0, x1, y) => {
    b.mat(0.5, 0.5)
      .col(ZWART)
      .at(x1, y + 0.006, 0)
      .box(0.006, 0.013, 0.003);
    for (const s of [-1, 1]) b.at(x0, y + 0.005, s * 0.007).box(0.007, 0.011, 0.006);
    return b;
  };
const MODEL = {
  pistol() {
    const b = new GB();
    greep(b, ZWART, 0.112, -0.22, 0.03);
    b.mat(0.5, 0.6).col(STAAL).at(0.075, 0.028, 0).rbox(0.175, 0.024, 0.026, 0.005, 1);
    b.mat(0.34, 0.85).col([0.075, 0.078, 0.085]).at(0.08, 0.06, 0).rbox(0.206, 0.034, 0.028, 0.005, 2);
    for (let i = 0; i < 6; i++)
      for (const s of [-1, 1])
        b.col(ZWART)
          .at(0.002 + i * 0.007, 0.06, s * 0.0142, 0, 0, 0.15)
          .box(0.0022, 0.026, 0.001);
    b.col([0.03, 0.03, 0.032]).at(0.072, 0.072, 0.01).box(0.042, 0.012, 0.012);
    b.mat(0.3, 0.9)
      .col(GRIJS)
      .at(0.186, 0.06, 0, 0, 0, PI / 2)
      .cyl(0.0072, 0.0072, 0.014, 12);
    b.mat(0.9)
      .col([0.005, 0.005, 0.005])
      .at(0.1938, 0.06, 0, 0, 0, PI / 2)
      .cyl(0.0048, 0.0048, 0.001, 10);
    beugel(b, 0.047);
    vizier(b, -0.01, 0.176, 0.078);
    b.mat(0.4, 0.7)
      .col(STAAL)
      .at(-0.022, 0.046, 0, 0, 0, 0.5)
      .box(0.012, 0.018, 0.008)
      .at(-0.024, -0.104, 0, 0, 0, -0.22)
      .box(0.048, 0.007, 0.03);
    return b;
  },
  shotgun() {
    const b = new GB();
    greep(b, HOUT, 0.1, -0.42, 0.032);
    b.mat(0.55).col(HOUT);
    b.at(-0.16, -0.01, 0, 0, 0, 0.13)
      .rbox(0.27, 0.062, 0.036, 0.014, 2)
      .at(-0.275, -0.036, 0, 0, 0, 0.13)
      .rbox(0.075, 0.105, 0.038, 0.012, 2)
      .col(ZWART)
      .mat(0.9)
      .at(-0.317, -0.042, 0, 0, 0, 0.13)
      .rbox(0.014, 0.115, 0.04, 0.005, 1);
    b.mat(0.36, 0.85)
      .col(STAAL)
      .at(0.08, 0.046, 0)
      .rbox(0.215, 0.064, 0.038, 0.01, 2)
      .col([0.02, 0.02, 0.022])
      .at(0.09, 0.054, 0.0185)
      .box(0.066, 0.024, 0.003);
    b.col([0.075, 0.078, 0.085])
      .at(0.43, 0.062, 0, 0, 0, PI / 2)
      .cyl(0.0125, 0.0125, 0.54, 14)
      .at(0.38, 0.032, 0, 0, 0, PI / 2)
      .cyl(0.0115, 0.0115, 0.42, 12)
      .at(0.592, 0.032, 0, 0, 0, PI / 2)
      .cyl(0.0135, 0.0135, 0.02, 12)
      .at(0.585, 0.048, 0)
      .box(0.014, 0.034, 0.01);
    b.mat(0.95)
      .col([0.004, 0.004, 0.004])
      .at(0.7005, 0.062, 0, 0, 0, PI / 2)
      .cyl(0.0098, 0.0098, 0.001, 12);
    beugel(b, 0.044);
    b.mat(0.4, 0.8).col(MESSING).at(0.69, 0.078, 0).sph(0.004, 8, 6);
    return b;
  },
  smg() {
    const b = new GB();
    greep(b, ZWART, 0.108, -0.2, 0.031);
    b.mat(0.45, 0.7).col(STAAL).at(0.095, 0.052, 0).rbox(0.3, 0.054, 0.036, 0.01, 2);
    b.mat(0.6, 0.2)
      .col([0.035, 0.037, 0.041])
      .at(0.205, 0.02, 0)
      .rbox(0.105, 0.038, 0.034, 0.008, 2)
      .at(0.215, -0.012, 0)
      .rbox(0.026, 0.058, 0.026, 0.008, 2);
    b.mat(0.4, 0.8)
      .col(STAAL)
      .at(0.118, -0.055, 0, 0, 0, 0.06)
      .rbox(0.03, 0.165, 0.02, 0.005, 1)
      .at(0.108, -0.14, 0, 0, 0, 0.06)
      .box(0.036, 0.008, 0.024);
    for (const s of [-1, 1]) b.bar(-0.055, 0.064, s * 0.013, -0.225, 0.058, s * 0.013, 0.0045, 6);
    b.at(-0.229, 0.03, 0).rbox(0.012, 0.092, 0.034, 0.005, 1);
    b.mat(0.32, 0.85)
      .col([0.075, 0.078, 0.085])
      .at(0.31, 0.058, 0, 0, 0, PI / 2)
      .cyl(0.0085, 0.0085, 0.13, 12)
      .at(0.35, 0.058, 0, 0, 0, PI / 2)
      .cyl(0.0125, 0.0125, 0.046, 12);
    b.col([0.02, 0.02, 0.022])
      .at(0.085, 0.062, 0.0175)
      .box(0.05, 0.018, 0.003)
      .at(0.05, 0.083, 0.0)
      .box(0.026, 0.01, 0.012);
    for (let i = 0; i < 7; i++)
      b.col(ZWART)
        .at(0.13 + i * 0.014, 0.084, 0)
        .box(0.007, 0.006, 0.02);
    b.at(0.1, 0.08, 0).box(0.13, 0.004, 0.016);
    beugel(b, 0.046);
    vizier(b, -0.02, 0.225, 0.086);
    return b;
  },
  rpg() {
    const b = new GB();
    greep(b, HOUT, 0.105, -0.16, 0.032);
    b.mat(0.55)
      .col([0.085, 0.1, 0.055])
      .at(0.08, 0.115, 0, 0, 0, PI / 2)
      .cyl(0.036, 0.036, 0.84, 20, true);
    b.col([0.03, 0.035, 0.02])
      .at(0.08, 0.115, 0, 0, 0, -PI / 2)
      .cyl(-0.033, -0.033, 0.84, 20, true);
    b.col([0.085, 0.1, 0.055])
      .at(-0.375, 0.115, 0, 0, 0, PI / 2)
      .cyl(0.036, 0.062, 0.1, 20, true)
      .at(-0.43, 0.115, 0, 0, PI / 2)
      .tor(0.062, 0.004, 6, 22);
    b.mat(0.6)
      .col(HOUT)
      .at(-0.03, 0.115, 0, 0, 0, PI / 2)
      .cyl(0.0425, 0.0425, 0.23, 20)
      .mat(0.5, 0.6)
      .col(STAAL);
    for (const x of [-0.15, 0.09, 0.3, 0.49]) b.at(x, 0.115, 0, 0, PI / 2).tor(0.037, 0.0035, 6, 22);
    b.at(0.02, 0.052, 0).box(0.1, 0.04, 0.022);
    b.mat(0.7).col(ZWART).at(0.24, 0.035, 0, 0, 0, -0.1).rbox(0.036, 0.095, 0.03, 0.01, 2);
    beugel(b, 0.044);
    b.mat(0.45, 0.5)
      .col(ZWART)
      .at(0.05, 0.175, -0.045, 0, 0, PI / 2)
      .cyl(0.014, 0.017, 0.13, 14)
      .at(0.05, 0.152, -0.032)
      .box(0.03, 0.03, 0.01);
    b.mat(0.1, 0.2)
      .col([0.05, 0.12, 0.16])
      .at(-0.0155, 0.175, -0.045, 0, 0, PI / 2)
      .cyl(0.013, 0.013, 0.001, 14);
    return b;
  },
  grenade() {
    const b = new GB();
    b.mat(0.6, 0.1)
      .col([0.055, 0.08, 0.035])
      .at(0.0, 0.02, 0)
      .add(new T.SphereGeometry(0.033, 16, 12).scale(1, 1.18, 1));
    b.col([0.04, 0.06, 0.025]);
    for (let i = 0; i < 3; i++)
      b.at(0, 0.006 + i * 0.014, 0, PI / 2).tor(0.0325 - Math.abs(i - 1) * 0.002, 0.0016, 5, 20);
    b.mat(0.4, 0.8)
      .col(GRIJS)
      .at(0, 0.064, 0)
      .cyl(0.01, 0.012, 0.018, 12)
      .at(0.014, 0.058, 0, 0, 0, -0.12)
      .box(0.01, 0.052, 0.012)
      .at(0.005, 0.076, 0)
      .box(0.026, 0.005, 0.012);
    b.at(-0.018, 0.068, 0, 0, PI / 2).tor(0.012, 0.0013, 5, 16);
    return b;
  },
  geweer() {
    const b = new GB();
    greep(b, ZWART, 0.106, -0.3, 0.03);
    b.mat(0.5, 0.55).col(STAAL).at(0.075, 0.052, 0).rbox(0.235, 0.066, 0.038, 0.008, 2);
    b.mat(0.62, 0.15).col([0.03, 0.032, 0.036]).at(0.325, 0.064, 0).rbox(0.255, 0.05, 0.044, 0.012, 2);
    for (let i = 0; i < 6; i++)
      for (const s of [-1, 1])
        b.col([0.008, 0.008, 0.009])
          .at(0.235 + i * 0.036, 0.064, s * 0.0222)
          .box(0.022, 0.012, 0.002);
    b.mat(0.6, 0.15)
      .col([0.03, 0.032, 0.036])
      .at(-0.19, 0.036, 0, 0, 0, 0.05)
      .rbox(0.19, 0.07, 0.032, 0.01, 2)
      .at(-0.275, 0.012, 0)
      .rbox(0.028, 0.128, 0.034, 0.008, 2)
      .mat(0.4, 0.7)
      .col(STAAL)
      .at(-0.075, 0.062, 0, 0, 0, PI / 2)
      .cyl(0.016, 0.016, 0.1, 14);
    {
      b.mat(0.45, 0.7).col(STAAL);
      for (let i = 0; i < 6; i++)
        b.at(0.098 + i * i * 0.0016, -0.002 - i * 0.029, 0, 0, 0, 0.05 + i * 0.055).box(0.056, 0.032, 0.022);
    }
    b.mat(0.32, 0.85)
      .col([0.075, 0.078, 0.085])
      .at(0.53, 0.07, 0, 0, 0, PI / 2)
      .cyl(0.0088, 0.0088, 0.2, 12)
      .at(0.628, 0.07, 0, 0, 0, PI / 2)
      .cyl(0.0125, 0.0125, 0.052, 12);
    b.mat(0.95)
      .col([0.004, 0.004, 0.004])
      .at(0.6545, 0.07, 0, 0, 0, PI / 2)
      .cyl(0.006, 0.006, 0.001, 10);
    b.mat(0.5, 0.5).col(ZWART).at(0.12, 0.091, 0).box(0.3, 0.009, 0.018);
    for (let i = 0; i < 18; i++) b.at(-0.02 + i * 0.0165, 0.098, 0).box(0.008, 0.006, 0.02);
    b.at(0.07, 0.121, 0, 0, 0, PI / 2)
      .cyl(0.021, 0.021, 0.072, 20, true)
      .at(0.07, 0.121, 0, 0, 0, -PI / 2)
      .cyl(-0.0195, -0.0195, 0.072, 20, true)
      .at(0.07, 0.104, 0)
      .box(0.05, 0.018, 0.022);
    b.mat(0.1, 0, 2.7).col([0.8, 0.02, 0.01]).at(0.09, 0.121, 0).sph(0.0013, 6, 4);
    b.col([0.02, 0.02, 0.022]).mat(0.4, 0.6).at(0.085, 0.064, 0.0188).box(0.052, 0.02, 0.003);
    beugel(b, 0.044);
    b.mat(0.5, 0.5).col(ZWART).at(0.445, 0.104, 0).box(0.007, 0.04, 0.005);
    return b;
  },
  precisie() {
    const b = new GB();
    greep(b, [0.075, 0.085, 0.055], 0.1, -0.34, 0.032);
    b.mat(0.62)
      .col([0.075, 0.085, 0.055])
      .at(0.1, 0.03, 0)
      .rbox(0.52, 0.044, 0.044, 0.014, 2)
      .at(-0.2, 0.006, 0, 0, 0, 0.05)
      .rbox(0.2, 0.074, 0.036, 0.014, 2)
      .at(-0.2, 0.054, 0)
      .rbox(0.13, 0.024, 0.03, 0.01, 2)
      .mat(0.9)
      .col(ZWART)
      .at(-0.306, 0.002, 0)
      .rbox(0.018, 0.125, 0.038, 0.006, 1);
    b.mat(0.36, 0.85)
      .col(STAAL)
      .at(0.08, 0.066, 0, 0, 0, PI / 2)
      .cyl(0.0175, 0.0175, 0.24, 16);
    b.col([0.075, 0.078, 0.085])
      .at(0.51, 0.068, 0, 0, 0, PI / 2)
      .cyl(0.0098, 0.0135, 0.62, 16)
      .at(0.835, 0.068, 0)
      .rbox(0.062, 0.026, 0.034, 0.006, 1);
    b.mat(0.95)
      .col([0.004, 0.004, 0.004])
      .at(0.8665, 0.068, 0, 0, 0, PI / 2)
      .cyl(0.0065, 0.0065, 0.001, 10);
    b.mat(0.3, 0.85)
      .col(GRIJS)
      .bar(-0.018, 0.066, 0.016, -0.026, 0.04, 0.05, 0.0045, 8)
      .at(-0.027, 0.036, 0.054)
      .sph(0.0098, 10, 8);
    b.mat(0.42, 0.6)
      .col(ZWART)
      .at(0.055, 0.118, 0, 0, 0, PI / 2)
      .cyl(0.0155, 0.0155, 0.235, 18)
      .at(0.205, 0.118, 0, 0, 0, PI / 2)
      .cyl(0.0265, 0.0165, 0.075, 20)
      .at(-0.08, 0.118, 0, 0, 0, PI / 2)
      .cyl(0.0165, 0.0225, 0.062, 20)
      .at(0.055, 0.143, 0)
      .cyl(0.01, 0.01, 0.02, 12)
      .at(0.055, 0.118, 0.023, PI / 2)
      .cyl(0.01, 0.01, 0.02, 12);
    for (const x of [-0.01, 0.125])
      b.at(x, 0.095, 0)
        .box(0.02, 0.03, 0.024)
        .at(x, 0.118, 0, 0, PI / 2)
        .tor(0.0175, 0.004, 6, 18);
    b.mat(0.05, 0.2)
      .col([0.03, 0.06, 0.14])
      .at(0.2428, 0.118, 0, 0, 0, PI / 2)
      .cyl(0.0245, 0.0245, 0.001, 20);
    b.mat(0.5, 0.6).col(STAAL).at(0.1, -0.012, 0).rbox(0.085, 0.05, 0.024, 0.005, 1);
    for (const s of [-1, 1])
      b.bar(0.36, 0.016, s * 0.012, 0.52, -0.004, s * 0.03, 0.0055, 7).bar(
        0.52,
        -0.004,
        s * 0.03,
        0.565,
        -0.012,
        s * 0.034,
        0.004,
        6
      );
    beugel(b, 0.044);
    return b;
  },
};
const huls = (l, r, k) =>
  new GB()
    .mat(0.28, 0.9)
    .col(MESSING)
    .at(0, 0, 0, 0, 0, PI / 2)
    .cyl(r, r, l, 8)
    .col(k || MESSING)
    .mat(0.4, k ? 0 : 0.9)
    .at(l * 0.2, 0, 0, 0, 0, PI / 2)
    .cyl(r * (k ? 1.02 : 0.8), r * (k ? 1.02 : 0.8), l * 0.8, 8)
    .build();
let scene,
  groep,
  M = {},
  vlam,
  vlamT = 0,
  hulsV,
  hagelV,
  gatV,
  raketV;
const hulzen = [],
  gaten = [],
  W = new T.Matrix4(),
  L = new T.Matrix4(),
  E = new T.Euler(),
  Q = new T.Quaternion(),
  P = new T.Vector3(),
  S = new T.Vector3(1, 1, 1);
/** houding van dit moment: mik 0..1, terug = opslag, herlaad 0..1, zwaai bij lopen */
export const hou = {
  w: -1,
  mik: 0,
  hef: 0,
  terug: 0,
  kick: 0,
  her: 0,
  pitch: 0,
  pomp: 0,
  uit: false,
  mond: new T.Vector3(),
  richt: new T.Vector3(1, 0, 0),
};
/** handen en onderarmen voor eigen ogen: rechts om de greep, links onder de loop */
function armen(rechts) {
  const b = new GB(),
    H = [0.6, 0.36, 0.26],
    MOUW = [0.4, 0.03, 0.034],
    s = rechts ? 1 : -1;
  b.mat(0.62).col(H);
  if (rechts) {
    b.at(-0.03, -0.034, 0.006, 0, 0, -0.22).rbox(0.05, 0.088, 0.072, 0.022, 3);
    for (let i = 0; i < 4; i++) {
      const y = -0.004 - i * 0.0215,
        x = 0.022 - i * 0.004;
      b.bar(-0.012, y, 0.034, x, y - 0.002, 0.026, 0.0098, 10)
        .bar(x, y - 0.002, 0.026, x + 0.004, y - 0.003, -0.01, 0.0092, 10)
        .bar(x + 0.004, y - 0.003, -0.01, x - 0.018, y - 0.002, -0.026, 0.0085, 10);
    }
    b.bar(-0.03, 0.012, -0.018, 0.004, 0.02, -0.026, 0.0105, 10).bar(
      0.004,
      0.02,
      -0.026,
      0.03,
      0.018,
      -0.024,
      0.0092,
      10
    );
    b.bar(-0.045, -0.05, 0.012, -0.105, -0.085, 0.03, 0.028, 14)
      .col([0.02, 0.02, 0.022])
      .bar(-0.098, -0.081, 0.028, -0.112, -0.089, 0.032, 0.0325, 16)
      .col(MOUW)
      .mat(0.9)
      .bar(-0.118, -0.092, 0.034, -0.34, -0.205, 0.085, 0.043, 16);
  } else {
    b.at(-0.01, -0.034, -0.004).rbox(0.082, 0.03, 0.062, 0.013, 3);
    for (let i = 0; i < 4; i++) {
      const x = 0.026 - i * 0.0205;
      b.bar(x, -0.034, 0.026, x + 0.002, -0.012, 0.037, 0.0095, 10).bar(
        x + 0.002,
        -0.012,
        0.037,
        x + 0.002,
        0.012,
        0.031,
        0.0088,
        10
      );
    }
    b.bar(-0.028, -0.03, -0.03, -0.004, -0.004, -0.037, 0.0108, 10).bar(
      -0.004,
      -0.004,
      -0.037,
      0.02,
      0.01,
      -0.034,
      0.0095,
      10
    );
    b.bar(-0.035, -0.045, -0.01, -0.105, -0.085, -0.05, 0.027, 14)
      .col(MOUW)
      .mat(0.9)
      .bar(-0.11, -0.088, -0.053, -0.34, -0.215, -0.185, 0.042, 16);
  }
  return b.build();
}
export function bouwWapens(sc) {
  scene = sc;
  G.granaatGeo = MODEL.grenade().build();
  G.propM = propMat();
  groep = new T.Group();
  sc.add(groep);
  const m = propMat();
  for (const w of WEAPONS) {
    const q = new T.Mesh(MODEL[w.id]().build(), m);
    q.castShadow = true;
    q.frustumCulled = false;
    q.matrixAutoUpdate = false;
    q.visible = false;
    groep.add(q);
    M[w.id] = q;
  }
  for (const [k, r] of [
    ['armR', true],
    ['armL', false],
  ]) {
    const q = new T.Mesh(armen(r), m);
    q.frustumCulled = false;
    q.matrixAutoUpdate = false;
    q.visible = false;
    q.receiveShadow = true;
    groep.add(q);
    M[k] = q;
  }
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.translate(64, 64);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283 + 0.3 * Math.sin(i * 5),
      l = 34 + 26 * Math.abs(Math.sin(i * 2.3));
    const r = g.createLinearGradient(0, 0, Math.cos(a) * l, Math.sin(a) * l);
    r.addColorStop(0, 'rgba(255,246,210,1)');
    r.addColorStop(0.4, 'rgba(255,190,80,.8)');
    r.addColorStop(1, 'rgba(255,110,20,0)');
    g.fillStyle = r;
    g.beginPath();
    g.moveTo(Math.cos(a + 1.5) * 9, Math.sin(a + 1.5) * 9);
    g.lineTo(Math.cos(a) * l, Math.sin(a) * l);
    g.lineTo(Math.cos(a - 1.5) * 9, Math.sin(a - 1.5) * 9);
    g.fill();
  }
  const r = g.createRadialGradient(0, 0, 0, 0, 0, 26);
  r.addColorStop(0, 'rgba(255,255,240,1)');
  r.addColorStop(1, 'rgba(255,170,60,0)');
  g.fillStyle = r;
  g.fillRect(-64, -64, 128, 128);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  vlam = new T.Sprite(
    new T.SpriteMaterial({ map: t, blending: T.AdditiveBlending, depthWrite: false, transparent: true })
  );
  vlam.material.color.setScalar(5);
  vlam.visible = false;
  sc.add(vlam);
  hulsV = new Veel(huls(0.021, 0.0052), m, 60);
  hagelV = new Veel(huls(0.058, 0.0098, [0.45, 0.02, 0.015]), m, 24);
  hulsV.castShadow = hagelV.castShadow = false;
  sc.add(hulsV, hagelV);
  gatV = new Veel(
    new T.PlaneGeometry(0.17, 0.17),
    patch(
      new T.MeshStandardMaterial({
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
        roughness: 0.95,
      }),
      {
        key: 'kogelgat',
        vHead: 'varying vec2 vG;',
        vBegin: 'vG=uv*2.-1.;',
        fHead: 'varying vec2 vG;',
        fColor:
          'float gr=length(vG),gh=atan(vG.y,vG.x),rf=.62+.20*sin(gh*5.+vW.x*31.)+.12*sin(gh*9.+vW.z*47.); if(gr>rf)discard; diffuseColor.rgb=gr<.20?vec3(.012):mix(vec3(.10,.095,.09),vec3(.42,.40,.37),smoothstep(.2,.7,gr));',
      }
    ),
    90
  );
  gatV.castShadow = false;
  sc.add(gatV);
  {
    const b = new GB()
      .mat(0.5, 0.2)
      .col([0.085, 0.1, 0.055])
      .at(0.08, 0, 0, 0, 0, -PI / 2)
      .cyl(0.004, 0.046, 0.16, 16)
      .at(-0.06, 0, 0, 0, 0, -PI / 2)
      .cyl(0.046, 0.026, 0.12, 16)
      .mat(0.4, 0.7)
      .col(STAAL)
      .at(-0.24, 0, 0, 0, 0, PI / 2)
      .cyl(0.017, 0.017, 0.26, 12);
    for (let i = 0; i < 4; i++)
      b.at(-0.34, 0, 0, (i * PI) / 2)
        .at(-0.34, Math.cos((i * PI) / 2) * 0.035, Math.sin((i * PI) / 2) * 0.035, (i * PI) / 2)
        .box(0.07, 0.055, 0.003);
    raketV = new Veel(b.build(), m, 8);
    sc.add(raketV);
  }
  M.kop = new T.Mesh(raketV.geometry.clone(), m);
  const kg = new GB()
    .mat(0.5, 0.2)
    .col([0.085, 0.1, 0.055])
    .at(0.08, 0, 0, 0, 0, -PI / 2)
    .cyl(0.004, 0.046, 0.16, 16)
    .at(-0.06, 0, 0, 0, 0, -PI / 2)
    .cyl(0.046, 0.026, 0.12, 16)
    .build();
  M.kop.geometry = kg;
  M.kop.matrixAutoUpdate = false;
  M.kop.frustumCulled = false;
  M.kop.visible = false;
  groep.add(M.kop);
}
/** plek en stand van het wapen in lichaamsassen (x vooruit, y omhoog, z rechts), voor een figuur van 1,75 m */
function stand(w, uit) {
  const m = hou.mik * hou.mik * (3 - 2 * hou.mik),
    p = hou.pitch,
    laag = w.kort
      ? [0.3, 1.04, 0.17, -0.95, 0.25]
      : w.schouder
        ? [0.02, 1.36, 0.19, 0.1, 0.1]
        : w.grenade
          ? [0.2, 1.02, 0.27, 0.2, 0]
          : [0.14, 1.12, 0.17, -0.62, 0.52],
    hoog = w.kort
      ? [0.52, 1.425, 0.07, 0, 0]
      : w.schouder
        ? [0.2, 1.4, 0.17, 0, 0]
        : w.grenade
          ? [-0.08, 1.62, 0.3, 0.5, 0]
          : [0.075 + (w.kolf || 0.3), 1.432, 0.135, 0, 0],
    k = i => lerp(laag[i], hoog[i], m),
    c = Math.cos(p * m),
    s = Math.sin(p * m);
  let x = k(0) - hou.terug * (w.kort ? 0.05 : 0.075),
    y = k(1) - 1.38,
    z = k(2);
  const h = hou.her > 0 ? Math.sin(Math.min(1, hou.her * 1.15) * PI) : 0;
  const X = x * c - y * s * 0.8,
    Y = 1.38 + x * s + y * c;
  E.set(h * (w.schouder ? 0.1 : 0.55), k(4) + h * 0.25, k(3) + p * m + hou.kick + h * (w.schouder ? -0.3 : 0.3), 'YZX');
  return uit.compose(P.set(X - h * 0.06, Y - h * 0.05, z), Q.setFromEuler(E), S.setScalar(1));
}
const V3 = new T.Vector3(),
  asX = new T.Vector3(),
  asY = new T.Vector3(),
  asZ = new T.Vector3();
/** doelen voor de handen in lichaamsassen; mensen.js buigt daar de armen heen */
export function handen() {
  const w = WEAPONS[hou.w];
  if (!w || hou.uit) return null;
  stand(w, L);
  L.extractBasis(asX, asY, asZ);
  const pt = (x, y, z) => V3.set(x, y, z).applyMatrix4(L).toArray(),
    v = a => a.toArray(),
    h = hou.her > 0 ? Math.sin(hou.her * PI) : 0,
    pomp = w.pomp ? -Math.sin(Math.min(1, hou.pomp) * PI) * 0.085 : 0;
  const R = {
    p: pt(-0.082, -0.006, 0.008),
    f: v(asX.clone().multiplyScalar(0.86).addScaledVector(asY, -0.42)),
    d: v(asY.clone().addScaledVector(asZ, -0.3)),
    g: 0.82,
  };
  if (w.grendel && hou.pomp > 0 && hou.pomp < 1) {
    const u = Math.sin(hou.pomp * PI);
    R.p = pt(-0.082 - u * 0.05, -0.006 + u * 0.07, 0.008 + u * 0.055);
  }
  let Li = null;
  if (w.grenade) {
    Li = hou.mik > 0.3 ? { p: [0.36, 1.36, -0.2], f: [0.8, 0.3, 0.1], d: [0, 1, 0], g: 0.3 } : null;
  } else {
    const q = [...w.vw];
    q[0] += pomp;
    if (h) {
      q[0] = lerp(q[0], w.kort ? -0.02 : 0.11, h);
      q[1] = lerp(q[1], -0.2, h);
      q[2] = lerp(q[2], -0.06, h);
    }
    Li = w.kort
      ? {
          p: pt(q[0] - 0.06, q[1] + 0.012, q[2] - 0.012),
          f: v(asX.clone().addScaledVector(asY, -0.35).addScaledVector(asZ, 0.35)),
          d: v(asY),
          g: 0.8,
        }
      : {
          p: pt(q[0] - 0.055, q[1] - 0.045, q[2] - 0.02),
          f: v(asX.clone().multiplyScalar(0.75).addScaledVector(asZ, 0.55).addScaledVector(asY, 0.25)),
          d: v(asZ.clone().negate().addScaledVector(asY, 0.5)),
          g: 0.62,
        };
  }
  return { R, L: Li, mik: hou.mik, pitch: hou.pitch, zwaar: !w.kort && !w.grenade };
}
/** wapen tekenen: vast aan de figuur, of voor de camera in eigen ogen */
export function tekenWapen(h, cam, eigen, vol) {
  for (const k in M) M[k].visible = false;
  const w = WEAPONS[hou.w];
  if (!w || hou.uit) return false;
  const q = M[w.id];
  if (eigen) {
    const m = hou.mik,
      b = Math.sin(hou.loop || 0),
      b2 = Math.sin((hou.loop || 0) * 2),
      H = hou.her > 0 ? Math.sin(hou.her * PI) : 0,
      oog =
        w.id === 'pistol'
          ? 0.092
          : w.id === 'geweer'
            ? 0.121
            : w.id === 'smg'
              ? 0.096
              : w.id === 'precisie'
                ? 0.118
                : w.id === 'rpg'
                  ? 0.175
                  : 0.082;
    if (w.kijker && m > 0.92) {
      zetMond(cam, w);
      return true;
    }
    const x = lerp(w.schouder ? 0.1 : 0.34, w.schouder ? 0.12 : w.kort ? 0.42 : 0.33, m) - hou.terug * 0.06,
      y = lerp(-0.205, -oog, m) + b2 * 0.006 * (1 - m * 0.8) - H * 0.13 - hou.hefT * 0.3,
      z = lerp(0.155, w.schouder ? 0.045 : 0, m) + b * 0.01 * (1 - m * 0.85);
    E.set(H * 0.6, lerp(0.045, 0, m) + H * 0.3, hou.kick * 0.7 + H * 0.35, 'YZX');
    L.compose(P.set(x, y, z), Q.setFromEuler(E), S.setScalar(1));
    W.makeBasis(asX.set(0, 0, -1), asY.set(0, 1, 0), asZ.set(1, 0, 0));
    W.premultiply(cam.matrixWorld).multiply(L);
  } else {
    const st = h.mn;
    if (!st || !st.M || st.rij < 0) return false;
    stand(w, L);
    W.copy(st.M).multiply(L);
  }
  q.matrix.copy(W);
  q.matrixWorldNeedsUpdate = true;
  q.visible = !(w.grenade && !vol);
  hou.mond.set(...w.mond).applyMatrix4(W);
  hou.richt.set(1, 0, 0).transformDirection(W);
  hou.W = (hou.W || new T.Matrix4()).copy(W);
  if (eigen) {
    const h = hou.her > 0 ? Math.sin(hou.her * PI) : 0,
      pp = w.pomp ? -Math.sin(clamp(hou.pomp, 0, 1) * PI) * 0.085 : 0,
      g = w.grendel ? Math.sin(clamp(hou.pomp, 0, 1) * PI) : 0;
    const A = (k, x, y, z, rx) => {
      M[k].matrix.copy(W).multiply(L.makeRotationFromEuler(E.set(rx || 0, 0, 0)).setPosition(x, y, z));
      M[k].matrixWorldNeedsUpdate = true;
      M[k].visible = true;
    };
    A('armR', -g * 0.05, g * 0.05, g * 0.03);
    if (!w.grenade) {
      const v = w.kort ? [-0.004, -0.042, -0.03] : [w.vw[0], w.vw[1] - 0.006, w.vw[2]];
      A('armL', lerp(v[0] + pp, w.kort ? 0 : 0.11, h), lerp(v[1], -0.24, h), lerp(v[2], -0.05, h), w.kort ? -0.7 : 0);
    }
  }
  if (w.rocket && vol && !(hou.her > 0 && hou.her < 0.7)) {
    M.kop.matrix.copy(W).multiply(L.makeTranslation(0.56, 0.115, 0));
    M.kop.matrixWorldNeedsUpdate = true;
    M.kop.visible = true;
  }
  return true;
}
function zetMond(cam, w) {
  hou.mond.set(0.05, -0.12, -1).applyMatrix4(cam.matrixWorld);
  hou.W = null;
}
export function weg() {
  for (const k in M) M[k].visible = false;
  hou.uit = true;
}
/** mondingsvuur, huls en opslag bij een schot */
export function schot(w) {
  hou.terug = Math.min(1.4, hou.terug + 0.55 + w.kracht * 0.3);
  hou.kick += w.terug * 0.022;
  if (!w.grenade) {
    vlam.position.copy(hou.mond).addScaledVector(hou.richt, 0.05);
    vlam.material.rotation = Math.random() * 6.3;
    vlam.scale.setScalar((w.pellets > 1 ? 0.62 : w.kort ? 0.34 : 0.44) * (0.8 + Math.random() * 0.4));
    vlamT = 0.042;
    vlam.visible = true;
    for (let i = 0; i < (w.rocket ? 14 : w.auto ? +(Math.random() < 0.45) : 2); i++) {
      const s = w.rocket ? -1 : 1;
      puff(
        0,
        hou.mond.x - (w.rocket ? hou.richt.x * 1.15 : 0),
        hou.mond.y,
        hou.mond.z - (w.rocket ? hou.richt.z * 1.15 : 0),
        hou.richt.x * s * (1 + Math.random() * 3),
        0.3 + Math.random() * 0.4,
        hou.richt.z * s * (1 + Math.random() * 3),
        w.rocket ? 0.45 : 0.07,
        w.rocket ? 1.3 : 0.5,
        [0.75, 0.75, 0.76],
        w.rocket ? 0.5 : 0.28
      );
    }
  }
  if (w.pomp || w.grendel) {
    hou.pomp = -0.35;
    hou.pw = w;
  } else if (w.huls) werpHuls(w);
}
function werpHuls(w) {
  if (!hou.W) return;
  P.set(...w.huls).applyMatrix4(hou.W);
  asZ.set(0, 0.35, 1).transformDirection(hou.W);
  if (hulzen.length > 70) hulzen.shift();
  hulzen.push({
    g: w.pomp,
    x: P.x,
    y: P.y,
    z: P.z,
    vx: asZ.x * (1.6 + Math.random()),
    vy: 1.7 + Math.random() * 0.9,
    vz: asZ.z * (1.6 + Math.random()),
    a: Math.random() * 6,
    b: 0,
    va: 18 + Math.random() * 14,
    t: 14,
    n: 0,
  });
}
/** kogelgat op een vlak met normaal n */
export function gat(x, y, z, nx, ny, nz) {
  if (gaten.length >= 90) gaten.shift();
  Q.setFromUnitVectors(asZ.set(0, 0, 1), asX.set(nx, ny, nz).normalize());
  gaten.push(
    new T.Matrix4().compose(
      P.set(x + nx * 0.012, y + ny * 0.012, z + nz * 0.012),
      Q,
      S.setScalar(0.7 + Math.random() * 0.5)
    )
  );
  gaten.vuil = 1;
}
export function stapWapens(dt, raketten) {
  hou.terug = lerp(hou.terug, 0, 1 - Math.exp(-dt * 13));
  hou.kick = lerp(hou.kick, 0, 1 - Math.exp(-dt * 11));
  if (hou.pomp !== 0 && hou.pw) {
    const v = hou.pomp;
    hou.pomp += dt * (hou.pw.grendel ? 1.5 : 2.6);
    if (v < 0 && hou.pomp >= 0) sfx.wapenpomp?.(hou.pw.grendel);
    if (v < 0.4 && hou.pomp >= 0.4) werpHuls(hou.pw);
    if (hou.pomp >= 1) hou.pomp = 0;
  }
  if (vlamT > 0 && (vlamT -= dt) <= 0) vlam.visible = false;
  let a = 0,
    b = 0;
  for (let i = hulzen.length - 1; i >= 0; i--) {
    const h = hulzen[i];
    h.t -= dt;
    if (h.t <= 0) {
      hulzen.splice(i, 1);
      continue;
    }
    if (h.n < 4) {
      h.vy -= 9.8 * dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.z += h.vz * dt;
      h.a += h.va * dt;
      h.b += h.va * 0.6 * dt;
      const g = ground(h.x, h.z, h.y + 0.5).h + (h.g ? 0.01 : 0.006);
      if (h.y < g) {
        h.y = g;
        if (h.n === 0) sfx.huls?.(h.g);
        h.n++;
        h.vy = Math.abs(h.vy) * 0.36;
        h.vx *= 0.55;
        h.vz *= 0.55;
        h.va *= 0.5;
        if (h.n >= 4) h.b = 0;
      }
    }
    E.set(0, h.a, h.b);
    Q.setFromEuler(E);
    W.compose(P.set(h.x, h.y, h.z), Q, S.setScalar(1));
    if (h.g) b < 24 && hagelV.leg(b++, W);
    else a < 60 && hulsV.leg(a++, W);
  }
  if (a || hulsV.count) hulsV.klaar(a);
  if (b || hagelV.count) hagelV.klaar(b);
  if (gaten.vuil) {
    gaten.vuil = 0;
    gaten.forEach((m, i) => gatV.leg(i, m));
    gatV.klaar(gaten.length);
  }
  let r = 0;
  for (const q of raketten) {
    asX.set(q.vx, q.vy, q.vz).normalize();
    Q.setFromUnitVectors(asZ.set(1, 0, 0), asX);
    W.compose(P.set(q.x, q.y, q.z), Q, S.setScalar(1));
    if (r < 8) raketV.leg(r++, W);
  }
  if (r || raketV.count) raketV.klaar(r);
}
export function wisSporen() {
  hulzen.length = gaten.length = 0;
  gaten.vuil = 1;
}
const lijn = (d, v = '0 0 120 52') => `<svg viewBox="${v}" aria-hidden="true">${d}</svg>`;
export const WAPENICOON = {
  pistol: lijn('<path d="M34 10h54v11H62c-1 6-4 8-9 8h-3l-5 16H31l6-19c-3-1-5-3-5-6V12z"/>'),
  shotgun: lijn('<path d="M3 24l22-6h14l4-4h73v5H60v5h42v5H56c-2 3-5 4-9 4h-7c-4 0-7-2-11-1L5 38z"/>'),
  smg: lijn('<path d="M6 14h30v-3h46v5h14v5H82v5h-8l-2 9h-7l1-9h-9l4 20h-9l-4-20h-5l-3 13H30l3-14V19H11v16H6z"/>'),
  rpg: lijn('<path d="M4 12l10 4h66l6-6 24 9-24 9-6-6H64v4h-8l2 15h-8l-2-15h-6l-3 13h-8l2-17H14L4 26z"/>'),
  grenade: lijn('<path d="M50 14V7h14l10 8-3 3-7-5v4c9 3 14 9 14 16 0 9-8 16-19 16s-19-7-19-16c0-9 4-14 10-19z"/>'),
  geweer: lijn('<path d="M4 16h22l6-3h10V7h18v6h24v3h32v4H84v5H62l4 18H55l-5-17h-6l-3 11H31l3-13-8-2-20 9z"/>'),
  precisie: lijn('<path d="M3 22l28-3h8l2-4V9h-5V4h38v5h-6v6h48v4H72v6H48l-3 10H36l1-10-9 1L5 36z"/>'),
};
