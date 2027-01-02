// Draait in het spel zelf (via de testbrowser): meet bij de huidige camerastand per beeldpunt de normaal, de afstand en de soort grond.
// beelden.py tekent daar de lijntekening van het openingsbeeld mee. Alles wat los staat (bomen, mensen, auto's) blijft weg.
window.meet = async (W, H) => {
  const { T, R } = NG, r = R.r, cam = R.cam, S = await import('three/tsl'), C = await import(new URL('engine/kern/core.js', document.baseURI).href), weg = [], bg = R.scene.background;
  R.scene.traverse(o => { const g = o.geometry; if (g && o.visible && (g.isInstancedBufferGeometry || !o.isMesh || !(o.layers.mask & 1) || o.material?.depthWrite === false)) { o.visible = false; weg.push(o); } });
  const M = new T.NodeMaterial(); M.side = T.DoubleSide; M.fog = false; M.fragmentNode = S.vec4(S.normalView, S.positionView.z.negate());
  const rt = new T.RenderTarget(W, H, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false }), a0 = cam.aspect, n0 = cam.near; cam.aspect = W / H; cam.near = 2; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  R.scene.background = null; R.scene.overrideMaterial = M; const kl = r.getClearColor(new T.Color()).clone(), ka = r.getClearAlpha(); r.setClearColor(0, 0); r.setRenderTarget(rt); r.clear(); r.render(R.scene, cam);
  const d = await r.readRenderTargetPixelsAsync(rt, 0, 0, W, H); r.setRenderTarget(null); r.setClearColor(kl, ka); R.scene.overrideMaterial = null; R.scene.background = bg; for (const o of weg) o.visible = true;
  const m = cam.matrixWorld.elements, ty = Math.tan(cam.fov * Math.PI / 360), tx = ty * W / H, stap = d.length / H; cam.aspect = a0; cam.near = n0; cam.updateProjectionMatrix(); rt.dispose();
  const N = new Uint8ClampedArray(W * H * 4), Z = new Uint8ClampedArray(W * H * 4), K = new Uint8ClampedArray(W * H * 4), L = new Uint8ClampedArray(W * H * 4), B = t => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
  const GR = new Uint8Array(32); for (const c of [17]) GR[c] = 1; for (const c of [1, 2, 7, 8, 9, 5, 6, 14, 15, 3, 4]) GR[c] = 2; for (const c of [19]) GR[c] = 3; const RIJ = new Uint8Array(32); for (const c of [1, 2, 7]) RIJ[c] = 1;
  const onder = d[3] === 0 && d[(W - 1) * 4 + 3] === 0 ? 0 : 1; // sommige motoren geven de onderste rij eerst
  for (let j = 0; j < H; j++) { const rij = onder ? H - 1 - j : j; for (let i = 0; i < W; i++) {
    const p = rij * stap + i * 4, q = (j * W + i) * 4, z = d[p + 3]; N[q + 3] = Z[q + 3] = K[q + 3] = L[q + 3] = 255; if (!(z > 0)) continue; const ln = Math.hypot(d[p], d[p + 1], d[p + 2]) || 1, nx = d[p] / ln, ny = d[p + 1] / ln, nz = d[p + 2] / ln; // sommige vormen hebben normalen van -127 tot 127
    const vx = ((i + .5) / W * 2 - 1) * tx * z, vy = (1 - (j + .5) / H * 2) * ty * z, X = m[0] * vx + m[4] * vy - m[8] * z + m[12], Y = m[1] * vx + m[5] * vy - m[9] * z + m[13], Q = m[2] * vx + m[6] * vy - m[10] * z + m[14], up = m[1] * nx + m[5] * ny + m[9] * nz;
    N[q] = nx * 127.5 + 127.5; N[q + 1] = ny * 127.5 + 127.5; N[q + 2] = nz * 127.5 + 127.5; const mm = Math.min(16777215, Math.round(z * 1000)); Z[q] = mm >> 16; Z[q + 1] = mm >> 8 & 255; Z[q + 2] = mm & 255;
    if (Math.abs(up) > .85 && Y - C.terrain(X, Q) < .7) { const s = z > 260 ? 1 : .5, u = X / s - .5, v = Q / s - .5, iu = Math.floor(u), iv = Math.floor(v), bu = B(u - iu), bv = B(v - iv); let w = 0, h = 0, t = 0, e = 0; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) { const c = C.cls((iu + a - .5) * s, (iv + b - .5) * s), k = bu[a] * bv[b]; if (GR[c] === 1) w += k; else if (GR[c] === 2) h += k; else if (GR[c] === 3) t += k; if (RIJ[c]) e += k; } K[q] = w * 255; K[q + 1] = h * 255; K[q + 2] = t * 255; L[q] = e * 255; L[q + 1] = 255; } else L[q + 2] = 255;
  } if (j % 40 === 0) await 0; }
  window.MEET = { W, H, N, Z, K, L }; return [W, H, onder, weg.length, stap, +cam.fov.toFixed(3)];
};
/** zet een van de metingen op een los vel op de plek van het speldoek, zodat de testbrowser hem als beeld bewaart; zonder naam: opruimen */
window.toonMeet = k => { document.getElementById('meetvel')?.remove(); const c0 = window.C0 ||= document.getElementById('c'); if (!k) { c0.id = 'c'; delete window.MEET; return 0; } const { W, H } = MEET, c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d', { colorSpace: 'srgb' }).putImageData(new ImageData(MEET[k], W, H), 0, 0); c0.id = 'speldoek'; c.id = 'c'; c.style.display = 'none'; const h = document.createElement('div'); h.id = 'meetvel'; h.append(c); document.body.append(h); return 1; };
/** zet de sneltram het dichtst bij (x,z) en geeft [x, z, richting] van de voorste bak; daarna blijft hij daar in beeld */
window.tramBij = async (x, z) => {
  const m = await import(new URL('engine/ov/tram.js', document.baseURI).href), al = new Set(); let b = null;
  for (const t of NG.trams) { if (al.has(t.k)) continue; al.add(t.k); const s0 = t.s; for (let s = 60; s < t.L - 10; s += 6) { t.s = s; m.updateTrams(0, NG.pl); const q = t.m[0], d = Math.hypot(q.x - x, q.z - z); if (!b || d < b.d) b = { d, t, s }; } t.s = s0; }
  b.t.s = b.s; b.t.dwell = 0; m.updateTrams(0, NG.pl); const q = b.t.m[0]; return [q.x, q.z, q.h];
};
/** camera voor de tram: a meter vooruit, b meter opzij, h hoog, om u uur */
window.tramBeeld = async (x, z, a, b, h, u) => { const [tx, tz, r] = await tramBij(x, z), c = Math.cos(r), s = -Math.sin(r); return v(tx + c * a - s * b, tz + s * a + c * b, h, tx - c * 7, tz - s * 7, 2.6, u); };
/** vrije camera op (x,z), h meter boven de grond, kijkend naar (nx,nz) op nh meter, om u uur; weer en beeldhoek mogen erbij */
window.v = async (x, z, h, nx, nz, nh, u, weer = 'helder', hoek = 55) => {
  const g = NG.ground(x, z).h, y = h + g, ny = nh + NG.ground(nx, nz).h;
  NG.G.wet = weer === 'regen' ? 1 : 0;
  await NG.shot(x, h, z, Math.atan2(x - nx, z - nz), Math.atan2(ny - y, Math.hypot(nx - x, nz - z)), u, weer, hoek);
};
/** de speler op (x,z) in een andere kijkstand: 'top' of 'iso' */
window.k = async (stand, x, z, u) => {
  await NG.shot(x, 2, z, 0, 0, u);
  NG.start(); NG.place(x, z, 0); NG.setView(stand, 1);
  for (let i = 0; i < 150; i++) { NG.step(1 / 60); NG.frame(1 / 60); await new Promise(r => requestAnimationFrame(r)); }
};
