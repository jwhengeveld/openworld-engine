// Het instrumentenbord in de cockpit: meters die echt meelopen, met een eigen gezicht per toestel.
import * as T from 'three';
import { G, clamp } from '../../engine/kern/core.js';
import { haak } from '../../engine/kern/haken.js';
import { KMU } from '../../engine/kern/taal/taal.js';
import { t as taalT } from './taal/index.js';
const B = 1024,
  H = 288,
  GR = Math.PI / 180,
  LET = 'Overpass, sans-serif';
const STIJL = {
  sport: {
    bord: '#23272d',
    rand: '#0e1013',
    plaat: '#0b0c0e',
    cijfer: '#f4f5f6',
    naald: '#ff6a00',
    top: 0x1a1c20,
    snel: 280,
    stap: 40,
  },
  jet: {
    bord: '#3a4048',
    rand: '#15181c',
    plaat: '#07090b',
    cijfer: '#dfe8e2',
    naald: '#ffb000',
    top: 0x16181b,
    snel: 700,
    stap: 100,
  },
  biplane: {
    bord: '#6b3f1d',
    rand: '#b08a3c',
    plaat: '#f2ead6',
    cijfer: '#2a1c10',
    naald: '#8c1014',
    top: 0x3a1c0c,
    snel: 240,
    stap: 40,
  },
  heli: {
    bord: '#1d242e',
    rand: '#0b0f14',
    plaat: '#090d12',
    cijfer: '#dceaf5',
    naald: '#28c7ff',
    top: 0x11161c,
    snel: 260,
    stap: 40,
  },
};
const HOEK = v => (-225 + 270 * clamp(v, 0, 1)) * GR;
/** wijzerplaat zonder naald */
function plaat(g, s, x, y, r, naam, max, stap, deel = 1) {
  g.save();
  g.translate(x, y);
  g.beginPath();
  g.arc(0, 0, r + 9, 0, 7);
  g.fillStyle = s.rand;
  g.fill();
  g.beginPath();
  g.arc(0, 0, r, 0, 7);
  g.fillStyle = s.plaat;
  g.fill();
  g.strokeStyle = g.fillStyle = s.cijfer;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let v = 0; v <= max + 0.01; v += stap / 2) {
    const h = HOEK(v / max),
      groot = Math.abs(v / stap - Math.round(v / stap)) < 0.01,
      c = Math.cos(h),
      q = Math.sin(h);
    g.lineWidth = groot ? 5 : 2.5;
    g.beginPath();
    g.moveTo(c * r * 0.94, q * r * 0.94);
    g.lineTo(c * r * (groot ? 0.8 : 0.86), q * r * (groot ? 0.8 : 0.86));
    g.stroke();
    if (groot) {
      g.font = `700 ${r * 0.23}px ${LET}`;
      g.fillText(String(Math.round(v / deel)), c * r * 0.62, q * r * 0.62);
    }
  }
  g.font = `600 ${r * 0.17}px ${LET}`;
  g.fillText(naam, 0, r * 0.52);
  g.restore();
}
function naald(g, s, x, y, r, h, l = 0.78, d = 6) {
  g.save();
  g.translate(x, y);
  g.rotate(h);
  g.fillStyle = s.naald;
  g.beginPath();
  g.moveTo(-r * 0.16, -d);
  g.lineTo(r * l, -1.5);
  g.lineTo(r * l, 1.5);
  g.lineTo(-r * 0.16, d);
  g.fill();
  g.fillStyle = s.rand;
  g.beginPath();
  g.arc(0, 0, r * 0.1, 0, 7);
  g.fill();
  g.restore();
}
/** kunstmatige horizon */
function horizon(g, s, x, y, r, rol, neus) {
  g.save();
  g.translate(x, y);
  g.beginPath();
  g.arc(0, 0, r + 9, 0, 7);
  g.fillStyle = s.rand;
  g.fill();
  g.beginPath();
  g.arc(0, 0, r, 0, 7);
  g.clip();
  g.save();
  g.rotate(-rol);
  const y0 = clamp((neus / GR) * r * 0.028, -r * 0.8, r * 0.8);
  g.fillStyle = '#3f8fd0';
  g.fillRect(-2 * r, -3 * r, 4 * r, 3 * r + y0);
  g.fillStyle = '#7a4f28';
  g.fillRect(-2 * r, y0, 4 * r, 3 * r);
  g.fillStyle = '#fff';
  g.fillRect(-2 * r, y0 - 2, 4 * r, 4);
  for (const k of [-20, -10, 10, 20])
    g.fillRect(-r * (k % 20 ? 0.16 : 0.28), y0 + k * r * 0.028 - 1.5, r * (k % 20 ? 0.32 : 0.56), 3);
  g.restore();
  g.strokeStyle = '#ffc917';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(-r * 0.62, 0);
  g.lineTo(-r * 0.24, 0);
  g.lineTo(-r * 0.12, r * 0.12);
  g.moveTo(r * 0.62, 0);
  g.lineTo(r * 0.24, 0);
  g.lineTo(r * 0.12, r * 0.12);
  g.stroke();
  g.restore();
}
/** kompasroos die meedraait onder een vaste streep */
function kompas(g, s, x, y, r, koers) {
  g.save();
  g.translate(x, y);
  g.beginPath();
  g.arc(0, 0, r + 9, 0, 7);
  g.fillStyle = s.rand;
  g.fill();
  g.beginPath();
  g.arc(0, 0, r, 0, 7);
  g.fillStyle = s.plaat;
  g.fill();
  g.save();
  g.rotate(-koers * GR);
  g.fillStyle = s.cijfer;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let k = 0; k < 360; k += 15) {
    g.save();
    g.rotate(k * GR);
    g.fillRect(-1.5, -r * 0.95, 3, r * (k % 45 ? 0.08 : 0.13));
    const t = k % 90 ? '' : taalT.lijst('cockpit.streken')[k / 90];
    if (t) {
      g.font = `800 ${r * 0.3}px ${LET}`;
      if (t === 'N') g.fillStyle = s.naald;
      g.fillText(t, 0, -r * 0.6);
    }
    g.restore();
  }
  g.restore();
  g.fillStyle = s.naald;
  g.beginPath();
  g.moveTo(0, -r * 0.98);
  g.lineTo(-r * 0.09, -r * 0.8);
  g.lineTo(r * 0.09, -r * 0.8);
  g.fill();
  g.restore();
}
/** een glazen scherm in de straaljager: rand, achtergrond en opschrift */
function scherm(g, x, y, b, h, naam) {
  g.fillStyle = '#05080a';
  g.fillRect(x - 8, y - 8, b + 16, h + 16);
  g.fillStyle = '#0a1512';
  g.fillRect(x, y, b, h);
  g.fillStyle = '#6d8f80';
  g.font = `700 17px ${LET}`;
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.fillText(naam, x + 10, y + 8);
  g.fillStyle = '#20262c';
  for (let i = 0; i < 4; i++) g.fillRect(x + 14 + (i * (b - 58)) / 3, y + h + 12, 30, 9);
}
/** de vier schermen van de straaljager: snelheid en motor, horizon met hoogte, koers naar de ring, hoogte en klimmen */
function glas(g, v) {
  const G1 = '#8dffb4',
    W1 = '#e8f4ee',
    tekst = (t, x, y, m, k = W1, a = 'center') => {
      g.fillStyle = k;
      g.font = `800 ${m}px ${LET}`;
      g.textAlign = a;
      g.textBaseline = 'middle';
      g.fillText(t, x, y);
    };
  // links: snelheid en hoeveel gas de motor krijgt
  tekst(Math.round(v.v), 128, 96, 76, G1);
  tekst(KMU(), 128, 146, 22, '#6d8f80');
  g.fillStyle = '#17241f';
  g.fillRect(48, 180, 160, 22);
  g.fillStyle = v.boost ? '#ff7a1a' : G1;
  g.fillRect(48, 180, 160 * (v.boost ? 1 : v.gas), 22);
  tekst(
    v.boost ? taalT('cockpit.naverbrander') : taalT('cockpit.gas', { p: Math.round(v.gas * 100) }),
    128,
    228,
    22,
    v.boost ? '#ff7a1a' : W1
  );
  // midden: horizon met ladder
  g.save();
  g.beginPath();
  g.rect(272, 24, 260, 232);
  g.clip();
  g.translate(402, 140);
  g.rotate(-v.rol);
  const y0 = (v.neus / GR) * 3.2;
  g.fillStyle = '#1d5f94';
  g.fillRect(-300, -600, 600, 600 + y0);
  g.fillStyle = '#5a3a20';
  g.fillRect(-300, y0, 600, 600);
  g.fillStyle = G1;
  g.fillRect(-300, y0 - 1.5, 600, 3);
  g.font = `700 16px ${LET}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let k = -60; k <= 60; k += 10)
    if (k) {
      const y = y0 - k * 3.2;
      g.fillRect(-46, y - 1, 30, 2);
      g.fillRect(16, y - 1, 30, 2);
      g.fillText(k, 62, y);
      g.fillText(k, -62, y);
    }
  g.restore();
  g.strokeStyle = '#ffc917';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(342, 140);
  g.lineTo(380, 140);
  g.lineTo(391, 154);
  g.lineTo(402, 140);
  g.lineTo(413, 154);
  g.lineTo(424, 140);
  g.lineTo(462, 140);
  g.stroke();
  // rechts van het midden: koers, met de ring als oranje driehoek en de afstand eronder
  g.save();
  g.translate(660, 132);
  g.strokeStyle = '#33483f';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(0, 0, 84, 0, 7);
  g.stroke();
  g.save();
  g.rotate(-v.koers * GR);
  for (let k = 0; k < 360; k += 30) {
    g.save();
    g.rotate(k * GR);
    g.fillStyle = W1;
    g.fillRect(-1.5, -84, 3, k % 90 ? 9 : 15);
    const t = k % 90 ? '' : taalT.lijst('cockpit.streken')[k / 90];
    if (t) tekst(t, 0, -54, 24, k ? W1 : '#ffc917');
    g.restore();
  }
  g.restore();
  if (v.doel) wijzer(g, (v.doel.koers - v.koers) * GR, 92);
  g.fillStyle = G1;
  g.beginPath();
  g.moveTo(0, -20);
  g.lineTo(13, 16);
  g.lineTo(0, 8);
  g.lineTo(-13, 16);
  g.fill();
  g.restore();
  tekst(
    v.doel ? taalT('cockpit.ringM', { m: Math.round(v.doel.d / 10) * 10 }) : `${v.koers}°`,
    660,
    240,
    24,
    '#ff9a4a'
  );
  // rechts: hoogte, klimmen of dalen, en het verschil met de ring
  tekst(Math.round(v.hoogte), 880, 96, 70, G1);
  tekst(taalT('cockpit.meterHoog'), 880, 144, 22, '#6d8f80');
  const vy = Math.round(v.vy || 0);
  tekst(`${vy > 0 ? '▲' : vy < 0 ? '▼' : '■'} ${Math.abs(vy)} m/s`, 880, 186, 28, vy < -12 ? '#ff5a3c' : W1);
  if (v.doel) {
    const h = Math.round(v.doel.dh);
    tekst(
      Math.abs(h) <= 8
        ? taalT('cockpit.ringOpHoogte')
        : h > 0
          ? taalT('cockpit.ringMHoger', { h })
          : taalT('cockpit.ringMLager', { h: -h }),
      880,
      228,
      22,
      '#ff9a4a'
    );
  }
}
/** driehoek aan de rand van een kompas die naar de volgende ring wijst */
function wijzer(g, h, r) {
  g.save();
  g.rotate(h);
  g.fillStyle = '#ff7a1a';
  g.strokeStyle = '#2a1200';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, -r - 8);
  g.lineTo(11, -r + 14);
  g.lineTo(-11, -r + 14);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
}
/** het bord hangt aan het toestel, vlak voor het oog van de piloot; geeft een functie die de meters bijwerkt */
export function cockpit(soort, toestel) {
  const s = STIJL[soort],
    oog = toestel.userData.oog,
    vast = document.createElement('canvas'),
    c = document.createElement('canvas');
  vast.width = c.width = B;
  vast.height = c.height = H;
  const a = vast.getContext('2d'),
    g = c.getContext('2d'),
    M = [150, 390, 634, 874],
    R = [112, 104, 104, 112],
    Y = 146;
  const teken = () => {
    a.fillStyle = s.bord;
    a.fillRect(0, 0, B, H);
    if (soort === 'biplane') {
      a.globalAlpha = 0.16;
      a.strokeStyle = '#2a1206';
      for (let i = 0; i < 46; i++) {
        a.lineWidth = 1 + ((i * 7) % 5);
        a.beginPath();
        a.moveTo(0, i * 6.4);
        for (let x = 0; x <= B; x += 64) a.lineTo(x, i * 6.4 + Math.sin(x * 0.006 + i * 0.5) * 7);
        a.stroke();
      }
      a.globalAlpha = 1;
    }
    a.fillStyle = s.rand;
    for (const x of [22, 270, 512, 754, 1002])
      for (const y of [22, H - 22]) {
        a.beginPath();
        a.arc(x, y, 6, 0, 7);
        a.fill();
      }
    if (soort === 'jet') {
      scherm(a, 40, 24, 176, 232, taalT('cockpit.motor'));
      scherm(a, 272, 24, 260, 232, taalT('cockpit.horizon'));
      scherm(a, 556, 24, 208, 232, taalT('cockpit.koers'));
      scherm(a, 788, 24, 184, 232, taalT('cockpit.hoogte'));
    } else {
      plaat(a, s, M[0], Y, R[0], KMU(), s.snel, s.stap);
      plaat(a, s, M[3], Y, R[3], 'x 100 m', 400, 100, 100);
    }
  };
  teken();
  haak('taal', teken);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  const grp = new T.Group(),
    br = 0.92,
    ho = (br * H) / B;
  const bord = new T.Mesh(
    new T.PlaneGeometry(br, ho),
    new T.MeshStandardMaterial({ map: t, roughness: 0.55, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12 })
  );
  bord.rotation.set(0, -Math.PI / 2, 0);
  bord.rotateX(-0.42);
  const kap = new T.Mesh(
    new T.CylinderGeometry(0.07, 0.07, br + 0.06, 14, 1, false, 0, Math.PI * 2)
      .rotateX(Math.PI / 2)
      .scale(1.5, 0.42, 1),
    new T.MeshStandardMaterial({ color: s.top, roughness: 0.92 })
  );
  kap.position.set(0.05, ho / 2 + 0.022, 0);
  const zij = new T.Mesh(new T.BoxGeometry(0.05, ho + 0.04, br + 0.05), kap.material);
  zij.position.x = 0.05;
  zij.rotation.z = -0.42;
  grp.add(bord, kap, zij);
  grp.position.set(oog[0] + 0.62, oog[1] - (soort === 'jet' ? 0.3 : 0.34), oog[2]);
  grp.visible = false;
  toestel.add(grp);
  let vorig = -1;
  return (zien, v) => {
    grp.visible = zien;
    if (!zien || !v || (G.time - vorig < 0.06 && G.time >= vorig)) return;
    vorig = G.time;
    g.drawImage(vast, 0, 0);
    if (soort === 'jet') {
      glas(g, v);
      t.needsUpdate = true;
      return;
    }
    naald(g, s, M[0], Y, R[0], HOEK(v.v / s.snel));
    horizon(g, s, M[1], Y, R[1], v.rol, v.neus);
    kompas(g, s, M[2], Y, R[2], v.koers);
    if (v.doel) {
      g.save();
      g.translate(M[2], Y);
      wijzer(g, (v.doel.koers - v.koers) * GR, R[2]);
      g.restore();
    }
    naald(g, s, M[3], Y, R[3], HOEK(v.hoogte / 400));
    t.needsUpdate = true;
  };
}
