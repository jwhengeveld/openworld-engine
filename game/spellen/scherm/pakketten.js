// Steden en losse spellen kiezen, erbij zetten, bijwerken en weer weghalen.
import { STAD, STAD_ID } from '../../engine/kern/stad.js';
import {
  laadEngineInfo,
  checkEngineUpdate,
  checkCityUpdate,
  applyEngineUpdate,
  installCityPack,
  checkPakket,
  applyCityUpdate,
  removeCityPack,
  listAvailableCities,
} from '../../engine/kern/updates.js';
import { opslagStand, wisOpgehaald } from '../../engine/kern/cache.js';
import { pakketLijst, zetCode, codeBeleid } from '../../engine/kern/bron/pakket.js';
import { codeAan } from '../../engine/kern/bron/nakijken.js';
import { vraagPoort } from '../../engine/scherm/poort.js';
import { codeStand } from '../pakket.js';
import { toonToevoegen, bronNaam, naarStad, mb, SOORT } from './toevoegen.js';
import { installeerModusPakket, alleExtraModi, verwijderModus, zetModiVervers } from '../../engine/kern/modi.js';
import { ui } from '../../engine/kern/melding.js';
import { G } from '../../engine/kern/core.js';
import { $, el } from './basis.js';

/** steden en losse spellen kiezen, erbij zetten, bijwerken en weer weghalen */
export function initPakketten() {
  // Stadskiezer (startscherm & instellingen) + onafhankelijke engine-/stadsupdates
  const populateCities = async () => {
    const cities = await listAvailableCities();
    const sk = $('stad-kies'),
      ss = $('s-stad');
    const fill = sel => {
      if (!sel) return;
      sel.replaceChildren(
        ...cities.map(c => el('option', { value: c.id, textContent: c.naam || c.id })),
        el('option', { value: '+', textContent: 'Een andere plek…' }),
        el('option', { value: '++', textContent: 'Stad van iemand anders…' })
      );
      if (cities.some(c => c.id === STAD_ID)) sel.value = STAD_ID;
      sel.onchange = () => {
        const next = sel.value;
        if (!next || next === STAD_ID) return;
        if (next === '+') {
          sel.value = STAD_ID;
          import('../../engine/maak/live.js').then(m => m.kiesPlek());
          return;
        }
        if (next === '++') {
          sel.value = STAD_ID;
          toonToevoegen();
          return;
        }
        naarStad(next);
      };
    };
    fill(sk);
    fill(ss);
    if (sk) sk.hidden = false;
    $('s-stad-rij').hidden = false;
  };
  populateCities();
  const uVer = $('upd-ver'),
    uMsg = $('upd-msg'),
    uEng = $('upd-engine'),
    uStad = $('upd-stad'),
    uApply = $('upd-apply'),
    uMUrl = $('upd-mode-url'),
    uMBtn = $('upd-mode-btn'),
    uLijst = $('upd-lijst');
  /** opnieuw laden is nodig: spellen en code komen erbij voordat de stad gebouwd wordt */
  const naHerladen = t => {
    if (uMsg) uMsg.textContent = t;
    toonApply('Opnieuw laden', () => location.reload());
  };
  /** één toegevoegd pakket: wat het is, van wie, en wat je ermee kunt */
  const pakketRij = m => {
    const st = codeStand.get(m.id),
      beleid = codeBeleid(),
      klein = [
        SOORT[m.soort || 'stad'],
        m.maker && `van ${m.maker}`,
        bronNaam(m.updateUrl),
        `versie ${m.versie}`,
        m.bytes && mb(m.bytes + (m.codeBinnen ? m.codeBytes || 0 : 0)),
      ].filter(Boolean),
      regels = [
        m.spellen?.length && `Spellen: ${m.spellen.map(s => s.naam).join(', ')}`,
        ...Object.entries(st?.nietHier || {}).map(([id, t]) => `${m.spellen.find(s => s.id === id)?.naam || id}: ${t}`),
        st?.uitgezet && 'De code is deze keer overgeslagen, omdat het laden drie keer niet lukte.',
        st?.fout && `Fout in de code: ${st.fout}`,
      ].filter(Boolean),
      tekst = el('div', {}, el('b', { textContent: m.naam }), el('small', { textContent: klein.join(' · ') })),
      rij = el('div', { className: 'pak' }, tekst),
      knop = (t, f) => {
        const b = el('button', { type: 'button', textContent: t });
        b.onclick = () => f(b);
        rij.append(b);
        return b;
      };
    for (const t of regels) tekst.append(el('small', { textContent: t }));
    if (m.stempel) {
      const v = el('input', { type: 'checkbox' });
      v.checked = codeAan(m, beleid);
      v.disabled = beleid === 'uit';
      const zet = async aan => {
        try {
          await zetCode(m.id, aan);
          naHerladen(`Eigen code van ${m.naam} staat ${aan ? 'aan' : 'uit'} na opnieuw laden.`);
        } catch (e) {
          if (uMsg) uMsg.textContent = `Dat lukt niet: ${e?.message || e}`;
        }
        await renderInstalledLists();
      };
      v.onchange = () => {
        if (!v.checked || beleid === 'vrij') return void zet(v.checked);
        v.checked = false;
        vraagPoort(() => zet(true), {
          kop: 'Eigen code aanzetten',
          tekst: `${m.naam} bevat eigen code van ${m.maker || 'de maker'} (${bronNaam(m.updateUrl)}). Code van anderen kan alles wat het spel kan. Zet haar alleen aan als je de maker vertrouwt. Dit is een vraag voor een volwassene.`,
        });
      };
      rij.append(el('label', {}, v, 'Eigen code'));
    }
    if ((m.soort || 'stad') === 'stad' && m.id !== STAD_ID) knop('Spelen', () => naarStad(m.id));
    knop('Bijwerken', async b => {
      b.disabled = true;
      const r = await checkPakket(m);
      if (!r.nieuw) {
        if (uMsg)
          uMsg.textContent = r.fout ? `Dat lukt niet: ${r.fout}` : `${m.naam} is de nieuwste versie (${m.versie}).`;
        b.disabled = false;
        return;
      }
      try {
        await installCityPack(m.updateUrl, (a, n) => {
          if (uMsg) uMsg.textContent = `${m.naam} bijwerken: ${a} van ${n} bestanden`;
        });
        naHerladen(`${m.naam} is bijgewerkt naar versie ${r.versie}.`);
      } catch (e) {
        if (uMsg) uMsg.textContent = `Bijwerken is niet gelukt: ${e?.message || e}. De vorige versie blijft staan.`;
      }
      await renderInstalledLists();
    });
    knop('Verwijderen', async b => {
      b.disabled = true;
      await removeCityPack(m.id);
      await renderInstalledLists();
      await populateCities();
      if (m.id === STAD_ID) {
        const u = new URL(location.href);
        u.searchParams.delete('stad');
        location.href = u; // deze stad is weg: terug naar de gewone
      } else if (m.soort === 'spel') naHerladen(`${m.naam} is verwijderd.`);
      else if (uMsg) uMsg.textContent = `${m.naam} is verwijderd.`;
    });
    return rij;
  };
  const renderInstalledLists = async () => {
    if (!uLijst) return;
    const rows = [];
    for (const m of await pakketLijst().catch(() => [])) rows.push(pakketRij(m));
    for (const m of alleExtraModi()) {
      const play = el('button', { type: 'button', textContent: 'Spelen' });
      play.onclick = () => {
        G.switchMode?.(m.id);
        ui.menu?.(false);
      };
      const del = el('button', { type: 'button', textContent: 'Verwijder' });
      del.onclick = async () => {
        del.disabled = true;
        await verwijderModus(m.id);
        G.verversModi?.();
        await renderInstalledLists();
        ui.toast(`Spelmodus ${m.naam} verwijderd`);
      };
      rows.push(
        el(
          'div',
          { className: 'upd-item' },
          el('span', { textContent: `Modus: ${m.naam} (v${m.versie || '1.0.0'})` }),
          play,
          del
        )
      );
    }
    const o = await opslagStand().catch(() => null);
    if (o?.aantal) {
      const wis = el('button', { type: 'button', textContent: 'Wissen' });
      wis.onclick = async () => {
        wis.disabled = true;
        await wisOpgehaald();
        await renderInstalledLists();
        ui.toast('Gewist. Je voortgang en toegevoegde steden blijven staan');
      };
      rows.push(
        el(
          'div',
          { className: 'upd-item' },
          el('span', {
            textContent: `Op dit apparaat bewaard: ${o.aantal} bestanden${o.bytes ? `, ongeveer ${mb(o.bytes)}` : ''}`,
          }),
          wis
        )
      );
    }
    uLijst.replaceChildren(...rows);
  };
  renderInstalledLists();
  // tijdens het spelen komt er steeds iets bij: tel opnieuw als iemand kijkt
  $('upd-box')?.addEventListener('toggle', e => e.target.open && renderInstalledLists());
  const prevVervers = G.verversModi;
  if (typeof prevVervers === 'function') {
    const both = () => {
      prevVervers();
      renderInstalledLists();
    };
    G.verversModi = both;
    zetModiVervers(both);
  }
  // de Android-app zoekt en bewaart zelf: één scherm voor engine, spellen, steden en pakketten in plaats van de twee knoppen
  if (globalThis.Capacitor?.isNativePlatform?.())
    import('./bijwerken/scherm.js').then(m => m.initBijwerken({ vernieuw: renderInstalledLists })).catch(console.error);
  laadEngineInfo().then(info => {
    if (uVer)
      uVer.textContent = `${info.naam || 'Openworld Engine'} v${info.versie} · Stad: ${STAD.naam} v${STAD.versie || '1.0.0'}`;
  });
  const toonApply = (label, fn) => {
    if (!uApply) return;
    uApply.textContent = label;
    uApply.hidden = false;
    uApply.onclick = fn;
  };
  if (uEng)
    uEng.onclick = async () => {
      uEng.disabled = true;
      const r = await checkEngineUpdate();
      if (uMsg) uMsg.textContent = r.bericht;
      ui.toast(r.bericht);
      if (r.updateBeschikbaar) {
        toonApply(`Engine bijwerken (v${r.nieuw})`, async () => {
          uApply.disabled = true;
          if (uMsg) uMsg.textContent = 'Engine bijwerken…';
          await applyEngineUpdate();
        });
      } else if (uApply) uApply.hidden = true;
      uEng.disabled = false;
    };
  if (uStad)
    uStad.onclick = async () => {
      uStad.disabled = true;
      const r = await checkCityUpdate(STAD);
      if (uMsg) uMsg.textContent = r.bericht;
      ui.toast(r.bericht);
      if (r.updateBeschikbaar && r.url) {
        toonApply(`Stad bijwerken (v${r.nieuw})`, async () => {
          uApply.disabled = true;
          try {
            await applyCityUpdate(STAD, r.url, (a, b) => {
              if (uMsg) uMsg.textContent = `Bijwerken: ${a} van ${b} bestanden`;
            });
          } catch (err) {
            if (uMsg) uMsg.textContent = `Mislukt: ${err?.message || err}`;
            uApply.disabled = false;
          }
        });
      } else if (uApply) uApply.hidden = true;
      uStad.disabled = false;
    };
  const uVoeg = $('upd-voeg');
  if (uVoeg) uVoeg.onclick = () => toonToevoegen();
  addEventListener('ng-pakketten', () => {
    populateCities();
    renderInstalledLists();
  });
  if (uMBtn && uMUrl) {
    uMUrl.onkeydown = e => e.stopPropagation();
    uMBtn.onclick = async () => {
      const url = uMUrl.value.trim();
      if (!url) return;
      uMBtn.disabled = true;
      if (uMsg) uMsg.textContent = 'Spelmodus ophalen…';
      try {
        const res = await installeerModusPakket(url);
        G.verversModi?.();
        await renderInstalledLists();
        if (uMsg) uMsg.textContent = `Spelmodus "${res.def.naam}" toegevoegd!`;
        ui.toast(`Nieuwe spelmodus: ${res.def.naam}`);
      } catch (err) {
        if (uMsg) uMsg.textContent = `Mislukt: ${err?.message || err}`;
      } finally {
        uMBtn.disabled = false;
      }
    };
  }
}
