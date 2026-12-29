// Steden en losse spellen kiezen, erbij zetten, bijwerken en weer weghalen.
import { STAD, STAD_ID } from '../../engine/kern/stad.js';
import {
  laadEngineInfo,
  checkEngineUpdate,
  checkCityUpdate,
  applyEngineUpdate,
  installCityPack,
  applyCityUpdate,
  removeCityPack,
  listAvailableCities,
} from '../../engine/kern/updates.js';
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
        el('option', { value: '+', textContent: 'Een andere plek…' })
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
        const u = new URL(location.href);
        u.searchParams.set('stad', next);
        for (const k of ['stadUrl', 'plek', 'naam', 'km', 'opnieuw']) u.searchParams.delete(k);
        location.href = u.toString();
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
    uUrl = $('upd-pack-url'),
    uBtn = $('upd-pack-btn'),
    uMUrl = $('upd-mode-url'),
    uMBtn = $('upd-mode-btn'),
    uLijst = $('upd-lijst');
  const renderInstalledLists = async () => {
    if (!uLijst) return;
    const rows = [];
    try {
      const cities = (await listAvailableCities()).filter(c => c.bronPakket === 'pakket' || c.bronPakket === 'desktop');
      for (const c of cities) {
        const del = el('button', { type: 'button', textContent: 'Verwijder' });
        del.onclick = async () => {
          del.disabled = true;
          await removeCityPack(c.id);
          await populateCities();
          await renderInstalledLists();
          ui.toast(`Stadspakket ${c.naam || c.id} verwijderd`);
        };
        rows.push(
          el(
            'div',
            { className: 'upd-item' },
            el('span', { textContent: `Stad: ${c.naam || c.id} (v${c.versie || '1.0.0'})` }),
            del
          )
        );
      }
    } catch {}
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
    uLijst.replaceChildren(...rows);
  };
  renderInstalledLists();
  const prevVervers = G.verversModi;
  if (typeof prevVervers === 'function') {
    const both = () => {
      prevVervers();
      renderInstalledLists();
    };
    G.verversModi = both;
    zetModiVervers(both);
  }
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
  if (uBtn && uUrl) {
    uUrl.onkeydown = e => e.stopPropagation();
    uBtn.onclick = async () => {
      const url = uUrl.value.trim();
      if (!url) return;
      uBtn.disabled = true;
      if (uMsg) uMsg.textContent = 'Stadspakket ophalen…';
      try {
        const res = await installCityPack(url, (a, b, f) => {
          if (uMsg) uMsg.textContent = `Pakket laden (${a}/${b}): ${f}`;
        });
        if (uMsg) uMsg.textContent = `Stad ${res.id} geïnstalleerd!`;
        await populateCities();
        await renderInstalledLists();
        ui.toast(`Stadspakket ${res.id} staat klaar`);
      } catch (err) {
        if (uMsg) uMsg.textContent = `Mislukt: ${err?.message || err}`;
      } finally {
        uBtn.disabled = false;
      }
    };
  }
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
