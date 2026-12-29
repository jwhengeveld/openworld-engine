// Een nepcontroller in de pagina, voor tests zonder echte: vervangt navigator.getGamepads. Geen module, zodat elke test hem kan inladen.
//   nep.erbij('xbox' | 'switch' | 'ps' | 'conL' | 'conR')   geeft het nummer    nep.weg(nr)
//   nep.houd('ZR', 0.6, nr)  nep.los('ZR', nr)  nep.stick(x, y, 'l' | 'r', nr)  await nep.druk('onder', ms, nr)
// Knoppen heten naar hun plek, net als in engine/kern/invoer/padtabel.js. Een losse Joy-Con heeft hier, net als in de browser, geen vaste indeling.
(() => {
  const STANDAARD = 'onder rechts links boven L R ZL ZR min plus LS RS op neer naarlinks naarrechts thuis'.split(' ');
  const ID = {
      xbox: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)',
      switch: 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)',
      ps: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)',
      conL: 'Joy-Con (L) (Vendor: 057e Product: 2006)',
      conR: 'Joy-Con (R) (Vendor: 057e Product: 2007)',
    },
    CON = 'onder rechts links boven L R'.split(' ');
  const pads = [],
    trillingen = [];
  const knop = () => ({ pressed: false, touched: false, value: 0 });
  const plekNr = (p, plek) => {
    const i = p.con
      ? { ...Object.fromEntries(CON.map((k, n) => [k, n])), min: 8, plus: 9, LS: 10, ZL: 14, ZR: 15 }[plek]
      : STANDAARD.indexOf(plek);
    if (!(i >= 0)) throw new Error(`deze controller heeft geen knop ${plek}`);
    return i;
  };
  const nep = {
    pads,
    trillingen,
    erbij(soort = 'xbox') {
      let nr = pads.findIndex(p => !p);
      if (nr < 0) nr = pads.length;
      const con = /^con/.test(soort);
      pads[nr] = {
        con,
        id: ID[soort],
        index: nr,
        connected: true,
        mapping: con ? '' : 'standard',
        timestamp: performance.now(),
        buttons: Array.from({ length: con ? 16 : 17 }, knop),
        axes: con ? [0, 0] : [0, 0, 0, 0],
        vibrationActuator: {
          type: 'dual-rumble',
          effects: ['dual-rumble', 'trigger-rumble'],
          playEffect: async (soort, o) =>
            void trillingen.push([
              soort,
              o.strongMagnitude,
              o.weakMagnitude,
              o.duration,
              Math.round(performance.now()),
            ]),
          reset: async () => {},
        },
      };
      dispatchEvent(Object.assign(new Event('gamepadconnected'), { gamepad: pads[nr] }));
      return nr;
    },
    weg(nr = 0) {
      const p = pads[nr];
      pads[nr] = null;
      if (p) p.connected = false;
      dispatchEvent(Object.assign(new Event('gamepaddisconnected'), { gamepad: p }));
    },
    houd(plek, v = 1, nr = 0) {
      const b = pads[nr].buttons[plekNr(pads[nr], plek)];
      b.value = v;
      b.pressed = v > 0.1;
    },
    los: (plek, nr = 0) => nep.houd(plek, 0, nr),
    stick(x, y, welke = 'l', nr = 0) {
      const p = pads[nr],
        i = welke === 'r' ? 2 : 0;
      p.axes[i] = x;
      p.axes[i + 1] = y;
    },
    beeld: (n = 1) =>
      new Promise(ok => {
        const f = () => (n-- > 0 ? requestAnimationFrame(f) : ok());
        f();
      }),
    async druk(plek, ms = 0, nr = 0) {
      nep.houd(plek, 1, nr);
      await nep.beeld(3);
      if (ms) await new Promise(r => setTimeout(r, ms));
      nep.los(plek, nr);
      await nep.beeld(3);
    },
  };
  navigator.getGamepads = () =>
    pads.map(p => p && { ...p, buttons: p.buttons.map(b => ({ ...b })), axes: [...p.axes] });

  /* wat een eigen id heeft, heet daarnaar: de tekst ernaast kan intussen veranderen (de klok loopt door) */
  const naam = e =>
    e.id
      ? '#' + e.id
      : (
          e.getAttribute('aria-label') ||
          e.textContent.trim() ||
          e.closest('label')?.textContent.trim() ||
          e.placeholder ||
          e.name ||
          e.type ||
          e.tagName
        )
          .replace(/\s+/g, ' ')
          .slice(0, 50);
  /**
   * Loopt het bovenste scherm af met alleen het kruisje: vanaf de plek waar je begint, steeds vier kanten op.
   * Geeft wat er is, wat je bereikt en wat niet. Schuiven en keuzes kunnen daarbij van waarde veranderen.
   */
  nep.ronde = async (nr = 0, hoogstens = 140) => {
    const F = await import('/engine/kern/invoer/focus.js'),
      b = F.boven();
    if (!b) return { scherm: null };
    const sl = e => {
      const K = F.kandidaten(F.boven()?.el || b.el),
        n = naam(e);
      return n + '~' + K.filter(q => naam(q) === n).indexOf(e);
    };
    const alle = () => new Map(F.kandidaten(b.el).map(e => [sl(e), e]));
    if (!F.gekozen()) await nep.druk('neer', 0, nr);
    const begin = F.gekozen(),
      gezien = new Map(),
      rij = [];
    const zie = e => {
      const k = e && sl(e);
      if (k && !gezien.has(k)) {
        gezien.set(k, true);
        rij.push(k);
      }
    };
    zie(begin);
    let stappen = 0,
      buiten = 0;
    let nog = 2;
    while (gezien.size < hoogstens) {
      /* door een keuze kan er iets bijkomen op een plek waar we al langs waren: die plekken nog een keer */
      if (!rij.length) {
        if (!--nog || ![...alle().keys()].some(k => !gezien.has(k))) break;
        rij.push(...gezien.keys());
      }
      const k = rij.shift();
      for (const r of ['neer', 'op', 'naarrechts', 'naarlinks']) {
        const e = alle().get(k);
        if (!e || F.boven()?.el !== b.el) break;
        /* bladeren verandert de keuze zelf, en daarmee soms de hele lijst eronder: daar komt nooit een ander element uit */
        if (/naar/.test(r) && e.closest('[data-volg]')?.querySelectorAll('[role=radio]').length === 1) continue;
        F.wijsAan(e, b.el);
        await nep.druk(r, 0, nr);
        stappen++;
        const lijst = [...document.querySelectorAll('.fk-laag')].pop();
        if (lijst && lijst !== b.el) lijst.sluit(); // een lijst die openging, hoort bij deze knop
        const q = F.gekozen();
        if (q && q !== e) {
          zie(q);
          const v = q.closest('label')?.getBoundingClientRect() || q.getBoundingClientRect();
          if (v.bottom < 2 || v.top > innerHeight - 2 || v.right < 2 || v.left > innerWidth - 2) buiten++;
        }
      }
      if (F.boven()?.el !== b.el)
        return { scherm: b.o.naam, fout: 'het scherm ging dicht of er kwam iets voor bij ' + k };
    }
    /* Een keuze kan de hele lijst eronder vervangen. Wat er nu staat en nog niet gezien is, nog eens zonder iets te veranderen: alleen op en
       neer, en opzij waar dat lopen is. Van de knoppen in een keuzerij bereik je met links en rechts altijd de volgende. */
    const vast = e => e.closest('[data-volg]') || e.type === 'range' || e.type === 'radio';
    for (let n = 0; n < 4 && [...alle().keys()].some(k => !gezien.has(k)); n++)
      for (const k of [...alle().keys()].filter(k => gezien.has(k)))
        for (const r of ['neer', 'op', 'naarrechts', 'naarlinks']) {
          const e = alle().get(k);
          if (!e || (vast(e) && /naar/.test(r)) || F.boven()?.el !== b.el) continue;
          F.wijsAan(e, b.el);
          await nep.druk(r, 0, nr);
          stappen++;
          const lijst = [...document.querySelectorAll('.fk-laag')].pop();
          if (lijst && lijst !== b.el) lijst.sluit();
          const q = F.gekozen();
          if (q)
            for (const x of q.closest('[data-volg]')?.querySelectorAll('[role=radio]:not(:disabled)') || [q])
              gezien.set(sl(x), true);
        }
    const K = [...alle().keys()];
    return { scherm: b.o.naam, begin: begin ? naam(begin) : '', alle: K.length, bereikt: K.filter(k => gezien.has(k)).length, niet: K.filter(k => !gezien.has(k)), buiten, stappen }; // prettier-ignore
  };
  window.nep = nep;
})();
