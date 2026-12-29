// Bordjes met tekst op een canvas: één vlak, licht zelf een beetje op.
import * as T from 'three';
/** tekent een bord met tekstregels op een canvas en geeft de textuur terug */
export function bordTex(bg, fg, lijnen, w = 512, h = 160, accent = null) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  if (accent) {
    g.fillStyle = accent;
    g.fillRect(0, 0, w, 12);
    g.fillRect(0, h - 12, w, 12);
  }
  g.strokeStyle = 'rgba(255,255,255,.35)';
  g.lineWidth = 4;
  g.strokeRect(8, 8, w - 16, h - 16);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lijnen.forEach(([txt, px, wt, y, kl], i) => {
    g.font = `${wt} ${px}px Overpass, Arial, sans-serif`;
    g.fillStyle = kl || fg;
    const tw = g.measureText(txt).width;
    g.save();
    g.translate(w / 2, y);
    if (tw > w - 36) g.scale((w - 36) / tw, 1);
    g.fillText(txt, 0, 0);
    g.restore();
  });
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** maakt een vlak bordje van w bij h dat zelf licht geeft met sterkte em */
export function signMesh(tex, w, h, em = 0.55) {
  const m = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: em,
      roughness: 0.35,
      side: T.FrontSide,
    })
  );
  m.castShadow = false;
  return m;
}

/** losse letters op een gevel: doorzichtige achtergrond, een klein stukje voor de muur met een schaduwlaag erachter; kijkt naar -z */
export function letters(sc, tekst, x, y, z, w, h, kleur = '#eceeee') {
  const laag = (kl, dx, dy, dz) => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = Math.round((1024 * h) / w);
    const g = c.getContext('2d');
    g.fillStyle = kl;
    g.font = `700 ${Math.round(c.height * 0.95)}px Overpass, Arial, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const b = g.measureText(tekst).width;
    g.translate(512, c.height * 0.56);
    if (b > 1016) g.scale(1016 / b, 1);
    g.fillText(tekst, 0, 0);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshStandardMaterial({
        map: t,
        alphaTest: 0.45,
        roughness: 0.5,
        emissive: 0xffffff,
        emissiveMap: t,
        emissiveIntensity: 0.12,
      })
    );
    m.position.set(x + dx, y + dy, z + dz);
    m.rotation.y = Math.PI;
    sc.add(m);
  };
  laag('#060708', 0.03, -0.03, 0.015);
  laag('#8c8f90', 0.012, -0.012, -0.02);
  laag(kleur, 0, 0, -0.05);
}
