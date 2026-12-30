// Tikken met een tweede vinger. Een browser maakt van een tik alleen een klik als er verder geen vinger op het scherm ligt.
// Wie met de linkerduim stuurt en met rechts een keuze aantikt kreeg dus niets; hier komt die klik alsnog.
const KNOP = 'button,a[href],[role=button],#prompt,label,summary',
  /** zo ver mag een vinger verschuiven en is het nog een tik */ SPEELRUIMTE = 14;
/** luistert op doel (window) naar vingers; eigen(knop) is waar voor knoppen die hun aanraking zelf al afhandelen */
export function tweedeVinger(doel, eigen = () => false) {
  const vingers = new Map();
  let net = null;
  doel.addEventListener(
    'pointerdown',
    e => {
      if (e.pointerType !== 'touch') return;
      const b = e.target.closest?.(KNOP);
      for (const v of vingers.values()) v.samen = true;
      vingers.set(e.pointerId, { b, x: e.clientX, y: e.clientY, samen: vingers.size > 0 });
    },
    true
  );
  doel.addEventListener(
    'pointerup',
    e => {
      const v = vingers.get(e.pointerId);
      vingers.delete(e.pointerId);
      if (!v?.b || !v.samen || eigen(v.b) || v.b.disabled || !v.b.isConnected) return;
      if (Math.hypot(e.clientX - v.x, e.clientY - v.y) > SPEELRUIMTE) return;
      net = { b: v.b, t: e.timeStamp };
      v.b.click();
    },
    true
  );
  doel.addEventListener('pointercancel', e => vingers.delete(e.pointerId), true);
  /* maakt de browser er toch zelf nog een klik van, dan telt die niet dubbel */
  doel.addEventListener(
    'click',
    e => {
      if (!e.isTrusted || !net || e.timeStamp - net.t > 500 || !net.b.contains(e.target)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      net = null;
    },
    true
  );
}
