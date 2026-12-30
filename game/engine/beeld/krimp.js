// Lichte stand: elke getekende of geladen plaat krijgt een grootste maat voordat hij naar de videokaart gaat. Zo hoeft geen enkele maker van een bord, vel of opdruk daar zelf aan te denken.
// Platen die in stukjes bijgewerkt worden (lap.js) houden hun maat: zet daar userData.heel.
const plaatje = i =>
  (typeof HTMLCanvasElement !== 'undefined' && i instanceof HTMLCanvasElement) ||
  (typeof OffscreenCanvas !== 'undefined' && i instanceof OffscreenCanvas) ||
  (typeof ImageBitmap !== 'undefined' && i instanceof ImageBitmap);
/** kleinere kopie van een plaatje, in stappen van de helft zodat dunne letters leesbaar blijven */
function kleiner(im, w, h) {
  let bron = im,
    a = im.width,
    b = im.height;
  for (;;) {
    const x = Math.max(w, Math.ceil(a / 2)),
      y = Math.max(h, Math.ceil(b / 2)),
      c = new OffscreenCanvas(x, y),
      g = c.getContext('2d');
    g.imageSmoothingQuality = 'medium';
    g.drawImage(bron, 0, 0, x, y);
    bron = c;
    a = x;
    b = y;
    if (x === w && y === h) return c;
  }
}
/** geen plaat van renderer r wordt breder of hoger dan `meest` punten, of groter dan `vlak` miljoen punten */
export function krimpPlaten(r, meest, vlak) {
  const X = r._textures,
    f = X?.updateTexture;
  if (!f) return;
  X.updateTexture = function (t, o) {
    const im = t.image,
      k =
        im && !t.userData?.heel && !t.isRenderTargetTexture && plaatje(im)
          ? Math.min(meest / Math.max(im.width, im.height), Math.sqrt((vlak * 1048576) / (im.width * im.height)))
          : 1;
    if (k >= 1) return f.call(this, t, o);
    const d = this.get(t);
    if (d.initialized === true && d.version === t.version) return d.generation;
    const c = kleiner(im, Math.max(1, Math.round(im.width * k)), Math.max(1, Math.round(im.height * k))),
      eens = t.onUpdate;
    t.image = c;
    try {
      return f.call(this, t, o);
    } finally {
      /* kern/geheugen.js liet hem los: dan ook het grote plaatje zelf */ if (eens && !t.onUpdate) {
        t.image = { width: c.width, height: c.height };
        if (im.close) im.close();
        else im.width = im.height = 1;
      } else t.image = im;
      c.width = c.height = 1;
    }
  };
}
