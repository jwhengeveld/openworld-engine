// Loopt in de pagina elk scherm af met alleen het kruisje van een nepcontroller (na nepcontroller.js) en meldt wat je niet kunt bereiken.
//   await padronde.begin(meld)   op het beginscherm, vóór NG.start()
//   await padronde.spel(meld)    als het spel loopt: menu met alle tabbladen, kaart, dialogen, lijsten en het begin van elk spel
// meld(naam, uitslag) krijgt per scherm { alle, bereikt, niet: [...] } of { fout }.
(() => {
  const N = window.nep,
    $ = id => document.getElementById(id),
    slaap = ms => new Promise(r => setTimeout(r, ms)),
    totdat = async (f, ms = 15000) => {
      for (const t = performance.now(); performance.now() - t < ms; await slaap(100)) if (await f()) return true;
      return false;
    };
  let F = null;
  const zorg = async () => {
    F ||= await import('/engine/kern/invoer/focus.js');
    if (!N.pads.some(Boolean)) N.erbij('switch');
  };
  const laag = () => F.boven()?.o.naam;
  /** wijst iets aan en drukt op bevestigen, zoals een speler dat doet als hij er staat */
  const kies = async e => {
    F.wijsAan(e);
    await N.beeld(8);
    await N.druk('rechts'); // op een Switch-controller zit A rechts
    await slaap(350);
  };
  const terug = async () => {
    await N.druk('onder');
    await slaap(350);
  };
  const loop = async (naam, meld) => {
    try {
      const u = await N.ronde();
      if (u.scherm === null) u.fout = 'er is geen scherm open';
      await meld(naam, u);
      return u;
    } catch (e) {
      await meld(naam, { fout: String(e).slice(0, 200) });
    }
  };
  /** opent iets, loopt het af en gaat met de terugknop weer weg */
  const via = async (naam, knop, meld, verwacht) => {
    if (!knop) return meld(naam, { fout: 'de knop hierheen is er niet' });
    const was = F.boven()?.el;
    await kies(knop);
    if (!(await totdat(() => F.boven()?.el !== was && (!verwacht || laag() === verwacht), 5000)))
      return meld(naam, { fout: 'ging niet open met de bevestigknop' });
    await slaap(400);
    await loop(naam, meld);
    const el = F.boven()?.el;
    if (el !== was) await terug();
    if (F.boven()?.el === el && el !== was) await meld(naam, { fout: 'ging niet dicht met de terugknop' });
  };

  window.padronde = {
    async begin(meld) {
      await zorg();
      await loop('beginscherm', meld);
      // het beheerscherm achter de stadsnaam: elke tab moet met het kruisje te doen zijn en met de terugknop dicht
      const k = $('stad-kies');
      await via('beheer: steden', k, meld);
      for (const n of ['spellen', 'uitbreidingen']) {
        const was = F.boven()?.el;
        await kies(k);
        if (!(await totdat(() => $('bh-tab-' + n), 5000))) return meld('beheer: ' + n, { fout: 'ging niet open' });
        await kies($('bh-tab-' + n));
        await slaap(400);
        await loop('beheer: ' + n, meld);
        await terug();
        if (F.boven()?.el !== was) await meld('beheer: ' + n, { fout: 'ging niet dicht met de terugknop' });
      }
    },
    async menu(meld) {
      await zorg();
      await N.druk('plus');
      if (!(await totdat(() => laag() === 'pauze', 5000)))
        return meld('menu', { fout: 'ging niet open met de startknop' });
      await loop('klein menu', meld);
      await kies(document.querySelector('#pauze > .op-rustig'));
      if (!(await totdat(() => laag() === 'menu', 5000)))
        return meld('menu', { fout: 'ging niet open vanuit het kleine menu' });
      const T = [...document.querySelectorAll('#menu nav [data-t]:not([data-t=kaart])')];
      for (let i = 0; i < T.length; i++) {
        const aan = document.querySelector('#menu nav [data-t].on');
        await loop('menu: ' + aan?.textContent.trim(), meld);
        if (aan?.dataset.t === 'stel') {
          await via('scherm Controller', $('s-pad'), meld, 'dialoog');
          /* dit deel is dichtgeklapt: eerst openen, dan dat deel van het menu nog eens aflopen */
          await kies($('upd-box').querySelector('summary'));
          if (!$('upd-box').open) await meld('bijwerken', { fout: 'klapt niet open met de bevestigknop' });
          await loop('menu: Instellingen, met Bijwerken open', meld);
          if ($('s-stad')) await via('steden, spellen en uitbreidingen', $('s-stad'), meld, 'dialoog');
          const s = [...document.querySelectorAll('#menu select')].find(e => e.checkVisibility());
          if (s) await via('uitklaplijst', s, meld, 'los');
        }
        if (laag() !== 'menu') return meld('menu', { fout: 'viel dicht na ' + aan?.textContent.trim() });
        await N.druk('R');
        await slaap(400);
      }
      await terug();
      if (laag() === 'menu') await meld('menu', { fout: 'ging niet dicht met de terugknop' });
    },
    async kaart(meld) {
      await zorg();
      await N.druk('min');
      if (!(await totdat(() => laag() === 'kaart', 5000)))
        return meld('kaart', { fout: 'ging niet open met de minknop' });
      await slaap(600);
      await loop('kaart', meld);
      await via('toetsenbord in beeld', document.querySelector('#kaartscherm input'), meld, 'los');
      await terug();
      if (laag() === 'kaart') await meld('kaart', { fout: 'ging niet dicht met de terugknop' });
    },
    /** Samen spelen, vanuit het menu */
    async samen(meld) {
      await zorg();
      await N.druk('plus');
      await totdat(() => laag() === 'pauze', 5000);
      await kies(document.querySelector('#pauze > .op-rustig'));
      await totdat(() => laag() === 'menu', 5000);
      await kies($('nav-mp'));
      if (!(await totdat(() => laag() === 'mp-pop', 5000)))
        return meld('samen spelen', { fout: 'ging niet open met de bevestigknop' });
      await loop('samen spelen', meld);
      await terug();
      if (laag() === 'mp-pop') await meld('samen spelen', { fout: 'ging niet dicht met de terugknop' });
      if (laag() === 'menu') await terug();
    },
    async keuzes(meld, id = 'spel') {
      await zorg();
      await N.druk('naarrechts');
      await slaap(500);
      if (laag()) {
        await loop(id + ': keuzes', meld);
        await terug();
      }
    },
    /** het begin van een spel; daarna met bevestigen door tot het loopt */
    async start(id, meld) {
      await zorg();
      NG.applyMode(id);
      await slaap(700);
      /* lijsten met lijnen en stations komen er een moment later in */
      const stand = el => el.querySelector('.sk-stap')?.textContent + '|' + F.kandidaten(el).length;
      for (let i = 1; i < 8 && laag() === 'dialoog'; i++) {
        const el = F.boven().el;
        for (let was = '', n = 0; n < 30 && was !== (was = stand(el)); n++) await slaap(1500);
        await loop(`${id}: begin${i > 1 ? ' ' + i : ''}`, meld);
        if (el.id === 'poort') return void $('poort-terug').click();
        const stapje = el.querySelector('.sk-stap')?.textContent;
        await N.druk('plus');
        /* Spelen laadt eerst de plek; dat mag even duren */
        await totdat(() => F.boven()?.el !== el || el.querySelector('.sk-stap')?.textContent !== stapje, 60000);
        await slaap(900);
        if (F.boven()?.el === el && laag() === 'dialoog' && el.querySelector('.sk-stap')?.textContent === stapje) {
          await meld(id, { fout: 'de startknop doet niets in het beginscherm' });
          NG.G.keuzeSpelen?.();
          await slaap(900);
        }
      }
    },
    async spel(meld) {
      await this.menu(meld);
      await this.kaart(meld);
      await this.samen(meld);
      for (const m of NG.modes) {
        await this.start(m.id, meld);
        if (!NG.G.keuzeOpen?.()) await this.keuzes(meld, m.id);
      }
    },
  };
})();
