// Draait in het echte spel en haalt eruit wat de Switch nodig heeft: figuren in hun houdingen, auto's, de kart, bomen, platen en letters.
// Het resultaat komt op globalThis.UIT: { platen: { naam: { w, h, px } }, modellen: { naam: { p, n, u, k, c, i } }, mensen, letters }.
/* global document, OffscreenCanvas, fetch, createImageBitmap, Blob, URL, STAD */
(async () => {
  const thuis = new URL('.', location.href).href,
    mod = p => import(new URL(p, thuis).href),
    { G } = await mod('engine/kern/core.js'),
    M = await mod('engine/leven/mensen.js'),
    F = await mod('engine/leven/mens/figuren.js'),
    { ngm } = await mod('engine/bouw/modellen.js'),
    { NB } = await mod('engine/leven/mens/houding.js'),
    { gLay, gSc } = await mod('engine/wereld/tegel/pak.js'),
    { LAY } = await mod('engine/wereld/grond.js');
  const UIT = (globalThis.UIT = { platen: {}, modellen: {}, mensen: {}, gLay, gSc, LAY });

  // ---- platen
  const plaat = async (naam, pad, w, h, y0 = 0, deel = 1) => {
    const im = await createImageBitmap(await (await fetch(thuis + pad)).blob()),
      c = new OffscreenCanvas(w, h),
      g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.drawImage(im, 0, im.height * y0, im.width, im.height * deel, 0, 0, w, h);
    return (UIT.platen[naam] = { w, h, px: g.getImageData(0, 0, w, h).data });
  };
  const K = 512;
  for (const n of LAY) await plaat('stof_' + n, `tex/${n}.jpg`, K, K);
  await plaat('boom', 'tex/imp.webp', 2048, 2048);

  // ---- gevels: twee ramen naast elkaar en twee verdiepingen, met de maten van de webversie
  const MAAT = { 0: [3.1, 2.1, 1, 1.75, 0.75, 0.95], 1: [2.75, 2.75, 2.05, 1.32, 0.9, 0.9], 2: [2.8, 2.3, 1.25, 1.5, 0.85, 0.92], 3: [3, 2.2, 1.25, 2.2, 0.35, 0.1], 4: [2.8, 3.4, 2.7, 1.55, 0.85, 0.85], 5: [3, 3, 1.9, 2.35, 0.25, 0.12], 6: [3.5, 1.8, 1.62, 1.95, 0.95, 0.3], 7: [4, 3.6, 3.2, 2.9, 0.35, 0.12], 8: [4.5, 6, 2.4, 1.1, 2.4, 0.2], 10: [4, 1.5, 1.44, 3.55, 0.2, 0.35], 11: [3.7, 2.4, 2.2, 1.9, 0.95, 0.8], 12: [9, 4.2, 1.5, 5.5, 2, 0.6] }; // prettier-ignore
  UIT.maat = MAAT;
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4711);
  const stofC = {};
  for (const n of LAY) {
    const { w, h, px } = UIT.platen['stof_' + n],
      c = new OffscreenCanvas(w, h);
    c.getContext('2d').putImageData(new ImageData(px, w, h), 0, 0);
    stofC[n] = c;
  }
  /* alfa: 255 muur (krijgt de kleur van het pand), 170 kozijn, 85 donker glas, 0 glas waar 's avonds licht brandt */
  const gevel = (naam, s, plint) => {
    const [fh, sp, ww, wh, sill, kader] = MAAT[s],
      W = sp * 2, H = plint ? fh : fh * 2, c = new OffscreenCanvas(K, K), g = c.getContext('2d', { willReadFrequently: true }), a = new OffscreenCanvas(K, K), A = a.getContext('2d', { willReadFrequently: true }), sx = K / W, sy = K / H; // prettier-ignore
    const steen = s === 6 || s === 10 || s === 11 || s === 4 ? 'beton' : s === 8 ? 'damwand' : 'baksteen',
      mu = steen === 'baksteen' ? [1.76, 0.96] : steen === 'damwand' ? [1, 1] : [2.4, 2.4],
      nx = Math.max(1, Math.round(W / mu[0])), ny = Math.max(1, Math.round(H / mu[1])); // prettier-ignore
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) g.drawImage(stofC[steen], (i * K) / nx, (j * K) / ny, K / nx + 1, K / ny + 1); // prettier-ignore
    A.fillStyle = '#fff';
    A.fillRect(0, 0, K, K);
    const vlak = (x, y, w, h, kl, al) => {
      const r = [x * sx, K - (y + h) * sy, w * sx, h * sy];
      g.fillStyle = kl;
      g.fillRect(...r);
      if (al !== undefined) {
        A.fillStyle = `rgb(${al},${al},${al})`;
        A.fillRect(...r);
      }
      return r;
    };
    const kz = kader > 0.6 ? '#e9e8e2' : kader > 0.25 ? '#77797c' : '#24282c';
    const glas = (x, y, w, h, aan, winkel) => {
      const r = vlak(x, y, w, h, '#1b2229', aan ? 0 : 85),
        v = g.createLinearGradient(0, r[1], 0, r[1] + r[3]);
      v.addColorStop(0, '#5d7383'); v.addColorStop(0.45, '#2b363f'); v.addColorStop(1, '#171c20'); // prettier-ignore
      g.fillStyle = v;
      g.fillRect(...r);
      if (winkel) {
        // etalage: iets lichts achter het glas
        for (let i = 0; i < 9; i++) {
          g.fillStyle = `hsl(${rnd() * 360} 28% ${30 + rnd() * 30}%)`;
          const b = 0.12 + rnd() * 0.3, hh = 0.25 + rnd() * 0.9; // prettier-ignore
          g.fillRect(r[0] + rnd() * (r[2] - b * sx), r[1] + r[3] - hh * sy, b * sx, hh * sy);
        }
      } else if (rnd() < 0.75) {
        // gordijnen opzij, of een plant op de vensterbank
        const b = w * (0.1 + rnd() * 0.16);
        g.fillStyle = ['#b9b1a2', '#8f8f8c', '#a99a86', '#c9c6bf'][(rnd() * 4) | 0];
        g.fillRect(r[0], r[1], b * sx, r[3]);
        g.fillRect(r[0] + r[2] - b * sx, r[1], b * sx, r[3]);
        if (rnd() < 0.5) {
          g.fillStyle = '#41583a';
          g.beginPath();
          g.arc(r[0] + r[2] * (0.35 + rnd() * 0.3), r[1] + r[3] - 0.16 * sy, 0.17 * sx, 0, 7);
          g.fill();
        }
      }
      g.fillStyle = 'rgba(200,220,235,.10)';
      g.beginPath();
      g.moveTo(r[0] + r[2] * 0.2, r[1]); g.lineTo(r[0] + r[2] * 0.55, r[1]); g.lineTo(r[0] + r[2] * 0.3, r[1] + r[3]); g.lineTo(r[0], r[1] + r[3]); // prettier-ignore
      g.fill();
      g.fillStyle = 'rgba(0,0,0,.45)';
      g.fillRect(r[0], r[1], r[2], 0.09 * sy);
    };
    const raam = (x, y, w, h, winkel) => {
      vlak(x - 0.04, y + h, w + 0.08, 0.1, 'rgba(0,0,0,.35)');
      vlak(x, y, w, h, kz, 170);
      const n = w > 1.9 ? 2 : 1, d = 0.07, aan = rnd() < 0.55; // prettier-ignore
      for (let i = 0; i < n; i++) glas(x + d + (i * (w - d)) / n, y + d, (w - d) / n - d, h - 2 * d, aan, winkel);
      if (h > 1.4 && w < 1.9 && !winkel) vlak(x, y + h * 0.72, w, 0.06, kz, 170);
      vlak(x - 0.07, y - 0.09, w + 0.14, 0.09, '#8b8983', 170);
    };
    const deur = x => {
      const kl = ['#29435c', '#6b2d26', '#2f4a38', '#3b3b3e'][(rnd() * 4) | 0];
      vlak(x - 0.08, 0, 1.12, 2.5, kz, 170);
      vlak(x, 0, 0.96, 2.08, kl, 170);
      glas(x + 0.2, 1.15, 0.56, 0.75, rnd() < 0.5);
      glas(x, 2.15, 0.96, 0.28, true);
    };
    for (let i = 0; i < 2; i++) {
      const b = Math.min(ww, sp - (s === 6 || s === 10 || s === 11 ? 0.1 : 0.28)), x = i * sp + (sp - b) / 2; // prettier-ignore
      if (plint && s <= 5 && i === 0) {
        deur(sp * 0.5 - 0.48);
        if (sp > 2.6) raam(sp * 0.5 + 0.62, 1.2, Math.min(0.7, sp * 0.5 - 0.7), 1.1);
      } else if (plint && (s === 7 || s === 11)) {
        raam(i * sp + 0.12, 0.3, sp - 0.24, Math.min(2.7, fh - 0.9), true);
        vlak(i * sp, fh - 0.62, sp, 0.5, ['#34506b', '#7b3a32', '#3f5f49', '#4b4b50'][(rnd() * 4) | 0], 170);
      } else if (plint && s === 8) {
        vlak(i * sp + 1, 0, 3.4, 3.4, '#a9adb0', 170);
        for (let y = 0.3; y < 3.4; y += 0.45) vlak(i * sp + 1, y, 3.4, 0.03, '#7b7f83');
      } else for (let v = 0; v < (plint ? 1 : 2); v++) raam(x, v * fh + sill, b, Math.min(wh, fh - sill - 0.25)); // prettier-ignore
    }
    if (steen === 'beton') for (let v = 0; v < (plint ? 1 : 2); v++) vlak(0, v * fh, W, 0.03, 'rgba(0,0,0,.35)'); // prettier-ignore
    const p = g.getImageData(0, 0, K, K), q = A.getImageData(0, 0, K, K).data; // prettier-ignore
    for (let i = 0; i < q.length; i += 4) p.data[i + 3] = q[i];
    UIT.platen[naam] = { w: K, h: K, px: p.data, gevel: 1 };
  };
  for (const s of Object.keys(MAAT)) {
    gevel('gevel_' + s, +s, false);
    gevel('plint_' + s, +s, true);
  }

  // ---- modellen. Vooruit is bij de webversie +x, op de Switch +z
  const draai = (x, y, z) => [-z, y, x],
    zet = (naam, g, vul) => {
      const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, n = P.count, o = { p: new Float32Array(n * 3), n: new Int8Array(n * 3), u: new Uint16Array(n * 2), k: new Uint8Array(n * 4), c: new Uint8Array(n), i: Uint32Array.from(g.index.array) }; // prettier-ignore
      for (let i = 0; i < n; i++) {
        o.p.set(draai(P.getX(i), P.getY(i), P.getZ(i)), i * 3);
        o.n.set(draai(N.getX(i), N.getY(i), N.getZ(i)).map(v => Math.round(v * 127)), i * 3);
        if (U) o.u.set([U.getX(i) * 65535, U.getY(i) * 65535].map(v => Math.max(0, Math.min(65535, v))), i * 2);
        vul(o, i);
      }
      UIT.modellen[naam] = o;
    };
  /* c: 0 eigen kleur, 1 plaat, 2 lak, 3 lak en plaat gemengd, 4 glas, 5 rood licht, 6 wit licht, 7 kenteken, 8 blauw zwaailicht */
  const SOORT = [0, 1, 2, 3, 4, 4, 5, 7, 1, 8, 1, 0, 0];
  for (const w of ['t2', 'mini', 'leon', 'prius', 'tt', 'micra', 'tesla', 'sprinter']) {
    const { m } = await ngm('w_' + w);
    for (const l of [1, 2]) {
      const A = m[l].attributes;
      zet(`auto_${w}_${l}`, m[l], (o, i) => {
        const x = A.aK.getX(i) * (A.aK.normalized ? 255 : 1), v = A.aC; // prettier-ignore
        const k = Math.floor((x + 0.5) / 16), f = Math.round(x) & 15;
        o.c[i] = k === 6 && f > 2.5 ? 6 : (SOORT[k] ?? 0);
        const s = v.normalized ? 255 : 1;
        o.k.set([v.getX(i) * s, v.getY(i) * s, v.getZ(i) * s, 255], i * 4);
      });
    }
    await plaat('wagen_' + w, `tex/w_${w}_c.webp`, 512, 512);
  }
  // de kart: de bouwer staat niet open, dus dezelfde bron nog eens met een uitgang eraan
  const bron = (await (await fetch(thuis + 'spellen/kart/kartmodel.js')).text()).replace(/from '(\.[^']+)'/g, (_, p) => `from '${new URL(p, thuis + 'spellen/kart/').href}'`), // prettier-ignore
    kart = await import(URL.createObjectURL(new Blob([bron + '\nexport { romp, wiel, stuurtje, VORM };'], { type: 'text/javascript' }))); // prettier-ignore
  const los = (naam, g) => {
    const C = g.attributes.color, R = g.attributes.aRM; // prettier-ignore
    zet(naam, g, (o, i) => {
      const r = C.getX(i), q = C.getY(i), b = C.getZ(i), lak = r > 0.99 && q < 0.01 && b > 0.99; // prettier-ignore
      o.c[i] = lak ? 2 : R.getZ(i) > 1 ? 5 : 0;
      o.k.set([r, q, b].map(v => Math.sqrt(v) * 255).concat(255), i * 4);
    });
  };
  los('kart', kart.romp([1, 0, 1]));
  los('kart_voorwiel', kart.wiel(0.155, 0.15));
  los('kart_achterwiel', kart.wiel(0.19, 0.22));
  los('kart_stuur', kart.stuurtje());
  for (const [n, f] of Object.entries(kart.VORM)) los('ding_' + n, f());

  // ---- figuren: de echte houdingen, als losse beelden
  const lijst = ['ma06', 'fa09', 'ma12', 'fa14', 'ma02', 'fa04', 'ma17', 'fa06', 'ma13', 'fa13', 'mk01', 'fk01'],
    P = { p: G.R.cam.position }, rust = G.time; // prettier-ignore
  for (const n of lijst) if (!F.AV[n]) await F.laadRest(); // prettier-ignore
  for (let i = 0; i < 400 && lijst.some(n => !F.AV[n]); i++) await new Promise(r => setTimeout(r, 100));
  for (const n of lijst) {
    const { m } = await ngm('m_' + n),
      h = { s: 1, x: 0, z: 0 },
      stap = (pose, v, o, dt) => {
        G.time += dt;
        M.beginMensen();
        M.zetMens(h, P.p.x + 2, P.p.y - 1, P.p.z + 2, 0, pose, v, 1, o);
        const r = h.mn.rij * NB * 12;
        return F.pal ? F.pal.slice(r, r + NB * 12) : null;
      };
    M.kleed(h, n);
    const beelden = [],
      reeks = [];
    for (let i = 0; i < 180; i++) stap(0, 1.35, null, 1 / 60);
    for (let i = 0; i < 260; i++) reeks.push(stap(0, 1.35, null, 1 / 60));
    let best = 60, fout = 1e9; // prettier-ignore
    for (let d = 45; d < 130; d++) {
      let e = 0;
      for (let i = 0; i < 100; i += 5) for (let j = 0; j < reeks[0].length; j++) e += (reeks[i][j] - reeks[i + d][j]) ** 2; // prettier-ignore
      if (e < fout * 0.98) ((fout = e), (best = d));
    }
    for (let i = 0; i < 10; i++) beelden.push(reeks[Math.round((i * best) / 10)]);
    for (let i = 0; i < 180; i++) stap(0, 0, null, 1 / 60);
    beelden.push(stap(0, 0, null, 1 / 60));
    M.gebaar(h, 'juich');
    for (let i = 0; i < 24; i++) stap(0, 0, null, 1 / 60);
    for (let i = 0; i < 8; i++) {
      beelden.push(stap(0, 0, null, 1 / 60));
      for (let j = 0; j < 14; j++) stap(0, 0, null, 1 / 60);
    }
    const zit = { auto: { l: -0.12, vx: 0.82, vy: -0.1, sx: 0.47, sy: 0.3, r: 0.145 }, stuur: 0, helling: 0, pitch: 0 }; // prettier-ignore
    for (let i = 0; i < 30; i++) stap(3, 0, zit, 1 / 60);
    beelden.push(stap(3, 0, zit, 1 / 60));
    UIT.mensen[n] = { periode: best / 60, fout, hoog: F.AV[n].h.hoog };
    for (const l of [1, 2]) {
      const g = m[l], A = g.attributes, nv = A.position.count, b8 = A.aB.normalized ? 255 : 1, w8 = A.aW.normalized ? 1 : 1 / 255, k8 = A.aK.normalized ? 255 : 1; // prettier-ignore
      zet(`mens_${n}_${l}`, g, (o, i) => {
        const s = Math.round(A.aK.getX(i) * k8);
        o.c[i] = s;
        o.k.set([255, 255, 255, A.aK.getW(i) * k8], i * 4);
      });
      const o = UIT.modellen[`mens_${n}_${l}`], S = (o.beelden = new Int16Array(nv * 4 * beelden.length)), Q = (o.normalen = new Int8Array(nv * 4 * beelden.length)); // prettier-ignore
      beelden.forEach((R, f) => {
        const kart1 = f === beelden.length - 1;
        for (let i = 0; i < nv; i++) {
          const p = [0, 0, 0], q = [0, 0, 0], v = [A.position.getX(i), A.position.getY(i), A.position.getZ(i)], u = [A.normal.getX(i), A.normal.getY(i), A.normal.getZ(i)]; // prettier-ignore
          for (const e of ['getX', 'getY', 'getZ', 'getW']) {
            const w = A.aW[e](i) * w8;
            if (!w) continue;
            const t = Math.round(A.aB[e](i) * b8) * 12;
            for (let r = 0; r < 3; r++) {
              const a = t + r * 4;
              p[r] += w * (R[a] * v[0] + R[a + 1] * v[1] + R[a + 2] * v[2] + R[a + 3]);
              q[r] += w * (R[a] * u[0] + R[a + 1] * u[1] + R[a + 2] * u[2]);
            }
          }
          if (kart1) (p[0] = p[0] * 0.92 - 0.245), (p[1] = p[1] * 0.92 + 0.345), (p[2] *= 0.92); // prettier-ignore
          S.set(draai(...p).map(x => Math.round(x * 8000)), (f * nv + i) * 4);
          Q.set(draai(...q).map(x => Math.max(-127, Math.min(127, Math.round(x * 127)))), (f * nv + i) * 4);
        }
      });
    }
    M.kleed(h, n);
    await plaat('mens_' + n, `tex/m_${n}_c.webp`, 384, 576);
  }
  G.time = rust;

  // ---- letters: Overpass, zoals op de site
  {
    const px = 64, B = 1024, c = new OffscreenCanvas(B, B), g = c.getContext('2d', { willReadFrequently: true }), L = []; // prettier-ignore
    const tekens = [...Array(95)].map((_, i) => String.fromCharCode(32 + i)).concat([...Array(96)].map((_, i) => String.fromCharCode(160 + i)), [...'’‘“”–—…•→←↑↓ŠšŽžŁłĀāĒēŌōŪū€']); // prettier-ignore
    await document.fonts.load(`800 ${px}px Overpass`);
    g.fillStyle = '#fff';
    let x = 4, y = 4; // prettier-ignore
    g.textBaseline = 'alphabetic';
    g.font = `800 ${px * 0.86}px Overpass`;
    for (const t of tekens) {
      const m = g.measureText(t), l = Math.ceil(m.actualBoundingBoxLeft) + 2, w = Math.ceil(m.actualBoundingBoxRight) + l + 3; // prettier-ignore
      if (x + w > B - 4) ((x = 4), (y += 72));
      g.fillText(t, x + l, y + 52);
      L.push([t.codePointAt(0), x, y, w, 70, -l, m.width]);
      x += w + 3;
    }
    const d = g.getImageData(0, 0, B, B).data, a = new Uint8Array(B * B); // prettier-ignore
    for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
    const kap = g.measureText('H').actualBoundingBoxAscent;
    UIT.letters = { L, kap, basis: 52, B, a };
  }
  return JSON.stringify({ platen: Object.keys(UIT.platen).length, modellen: Object.keys(UIT.modellen).length, mensen: UIT.mensen, letters: UIT.letters.L.length }); // prettier-ignore
})();
