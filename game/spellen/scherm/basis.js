// Kleine hulpjes voor onderdelen op het scherm: zoeken, maken, tonen, en alleen schrijven wat verandert.

export const $ = i => document.getElementById(i),
  el = (t, p = {}, ...c) => {
    const e = Object.assign(document.createElement(t), p);
    e.append(...c);
    return e;
  };
export const show = (e, v) => {
    if (e.hidden === v) e.hidden = !v;
  },
  set = (e, t) => {
    if (e._t !== t) {
      e._t = t;
      e.textContent = t;
    }
  };
