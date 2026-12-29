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
import { vergeetBegin } from '../../engine/kern/beginstad.js';
import { pakketLijst, zetCode, codeBeleid } from '../../engine/kern/bron/pakket.js';
import { codeAan } from '../../engine/kern/bron/nakijken.js';
import { vraagPoort } from '../../engine/scherm/poort.js';
import { codeStand } from '../pakket.js';
import { toonToevoegen, bronNaam, naarStad, mb, SOORT } from './toevoegen.js';
import { openAanbod, stadOpties, aanbodRijen } from './aanbod.js';
import { installeerModusPakket, alleExtraModi, verwijderModus, zetModiVervers } from '../../engine/kern/modi.js';
import { ui } from '../../engine/kern/melding.js';
import { G } from '../../engine/kern/core.js';
import { $, el } from './basis.js';
import { t as tekst2 } from '../taal/index.js';

/** steden en losse spellen kiezen, erbij zetten, bijwerken en weer weghalen */
export function initPakketten() {
  // Stadskiezer (startscherm & instellingen) + onafhankelijke engine-/stadsupdates
  const populateCities = async () => {
    const cities = await listAvailableCities();
    const sk = $('stad-kies'),
      ss = $('s-stad');
    let goed = []; // goedgekeurde steden die hier nog niet staan (het aanbod)
    const fill = sel => {
      if (!sel) return;
      sel.replaceChildren(
        ...cities.map(c => el('option', { value: c.id, textContent: c.naam || c.id })),
        ...stadOpties(goed),
        el('option', { value: '+', textContent: tekst2('pak.anderePlek') }),
        el('option', { value: '++', textContent: tekst2('pak.andereStad') })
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
        if (next === '++' || next.startsWith('a:')) {
          sel.value = STAD_ID;
          toonToevoegen(next.slice(2)); // een stad uit het aanbod: eerst zien wat het is en hoe groot, dan ophalen
          return;
        }
        naarStad(next);
      };
    };
    fill(sk);
    fill(ss);
    if (sk) sk.hidden = false;
    $('s-stad-rij').hidden = false;
    openAanbod().then(a => {
      if (!a.steden.length) return;
      goed = a.steden;
      fill(sk);
      fill(ss);
    });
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
    toonApply(tekst2('pak.herladen'), () => location.reload());
  };
  /** één toegevoegd pakket: wat het is, van wie, en wat je ermee kunt */
  const pakketRij = m => {
    const st = codeStand.get(m.id),
      beleid = codeBeleid(),
      klein = [
        SOORT[m.soort || 'stad'],
        m.maker && tekst2('pak.van', { wie: m.maker }),
        bronNaam(m.updateUrl),
        tekst2('pak.versie', { v: m.versie }),
        m.bytes && mb(m.bytes + (m.codeBinnen ? m.codeBytes || 0 : 0)),
      ].filter(Boolean),
      regels = [
        m.spellen?.length && tekst2('pak.spellen', { lijst: m.spellen.map(s => s.naam).join(', ') }),
        ...Object.entries(st?.nietHier || {}).map(([id, t]) => `${m.spellen.find(s => s.id === id)?.naam || id}: ${t}`),
        st?.uitgezet && tekst2('pak.overgeslagen'),
        st?.fout && tekst2('pak.codeFout', { fout: st.fout }),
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
          naHerladen(tekst2(aan ? 'pak.codeAan' : 'pak.codeUit', { naam: m.naam }));
        } catch (e) {
          if (uMsg) uMsg.textContent = tekst2('pak.gaatNiet', { fout: e?.message || e });
        }
        await renderInstalledLists();
      };
      v.onchange = () => {
        if (!v.checked || beleid === 'vrij') return void zet(v.checked);
        v.checked = false;
        vraagPoort(() => zet(true), {
          kop: tekst2('pak.codeKop'),
          tekst: tekst2('pak.codeVraag', {
            naam: m.naam,
            wie: m.maker || tekst2('pak.maker'),
            waar: bronNaam(m.updateUrl),
          }),
        });
      };
      rij.append(el('label', {}, v, tekst2('pak.eigenCode')));
    }
    if ((m.soort || 'stad') === 'stad' && m.id !== STAD_ID) knop(tekst2('pak.spelen'), () => naarStad(m.id));
    knop(tekst2('pak.bijwerken'), async b => {
      b.disabled = true;
      const r = await checkPakket(m);
      if (!r.nieuw) {
        if (uMsg)
          uMsg.textContent = r.fout
            ? tekst2('pak.gaatNiet', { fout: r.fout })
            : tekst2('pak.nieuwste', { naam: m.naam, v: m.versie });
        b.disabled = false;
        return;
      }
      try {
        await installCityPack(m.updateUrl, (a, n) => {
          if (uMsg) uMsg.textContent = tekst2('pak.bezig', { naam: m.naam, a, n });
        });
        naHerladen(tekst2('pak.klaar', { naam: m.naam, v: r.versie }));
      } catch (e) {
        if (uMsg) uMsg.textContent = tekst2('pak.bijFout', { fout: e?.message || e });
      }
      await renderInstalledLists();
    });
    knop(tekst2('pak.verwijderen'), async b => {
      b.disabled = true;
      await removeCityPack(m.id);
      await renderInstalledLists();
      await populateCities();
      if (m.id === STAD_ID) {
        vergeetBegin(); // anders begint een spel zonder eigen steden de volgende keer weer bij deze
        const u = new URL(location.href);
        u.searchParams.delete('stad');
        location.href = u; // deze stad is weg: terug naar de gewone
      } else if (m.soort === 'spel') naHerladen(tekst2('pak.weg', { naam: m.naam }));
      else if (uMsg) uMsg.textContent = tekst2('pak.weg', { naam: m.naam });
    });
    return rij;
  };
  let lijstBeurt = 0;
  const renderInstalledLists = async () => {
    if (!uLijst) return;
    const rows = [];
    for (const m of await pakketLijst().catch(() => [])) rows.push(pakketRij(m));
    for (const m of alleExtraModi()) {
      const play = el('button', { type: 'button', textContent: tekst2('pak.spelen') });
      play.onclick = () => {
        G.switchMode?.(m.id);
        ui.menu?.(false);
      };
      const del = el('button', { type: 'button', textContent: tekst2('pak.verwijder') });
      del.onclick = async () => {
        del.disabled = true;
        await verwijderModus(m.id);
        G.verversModi?.();
        await renderInstalledLists();
        ui.toast(tekst2('pak.modusWeg', { naam: m.naam }));
      };
      rows.push(
        el(
          'div',
          { className: 'upd-item' },
          el('span', { textContent: tekst2('pak.modus', { naam: m.naam, v: m.versie || '1.0.0' }) }),
          play,
          del
        )
      );
    }
    const o = await opslagStand().catch(() => null);
    if (o?.aantal) {
      const wis = el('button', { type: 'button', textContent: tekst2('pak.wissen') });
      wis.onclick = async () => {
        wis.disabled = true;
        await wisOpgehaald();
        await renderInstalledLists();
        ui.toast(tekst2('pak.gewist'));
      };
      rows.push(
        el(
          'div',
          { className: 'upd-item' },
          el('span', {
            textContent: tekst2(o.bytes ? 'pak.bewaardMb' : 'pak.bewaard', { n: o.aantal, mb: mb(o.bytes || 0) }),
          }),
          wis
        )
      );
    }
    uLijst.replaceChildren(...rows);
    // daaronder wat er goedgekeurd is en hier nog niet staat; komt later binnen, de lijst wacht er niet op
    const ik = ++lijstBeurt;
    openAanbod().then(a => ik === lijstBeurt && uLijst.append(...aanbodRijen(a, toonToevoegen)));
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
      uVer.textContent = tekst2('pak.versies', {
        naam: info.naam || 'Openworld Engine',
        v: info.versie,
        stad: STAD.naam,
        sv: STAD.versie || '1.0.0',
      });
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
        toonApply(tekst2('pak.engineBij', { v: r.nieuw }), async () => {
          uApply.disabled = true;
          if (uMsg) uMsg.textContent = tekst2('pak.engineBezig');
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
        toonApply(tekst2('pak.stadBij', { v: r.nieuw }), async () => {
          uApply.disabled = true;
          try {
            await applyCityUpdate(STAD, r.url, (a, b) => {
              if (uMsg) uMsg.textContent = tekst2('pak.bijwerkBezig', { a, b });
            });
          } catch (err) {
            if (uMsg) uMsg.textContent = tekst2('pak.mislukt', { fout: err?.message || err });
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
      if (uMsg) uMsg.textContent = tekst2('pak.modusOphalen');
      try {
        const res = await installeerModusPakket(url);
        G.verversModi?.();
        await renderInstalledLists();
        if (uMsg) uMsg.textContent = tekst2('pak.modusBij', { naam: res.def.naam });
        ui.toast(tekst2('pak.modusNieuw', { naam: res.def.naam }));
      } catch (err) {
        if (uMsg) uMsg.textContent = tekst2('pak.mislukt', { fout: err?.message || err });
      } finally {
        uMBtn.disabled = false;
      }
    };
  }
}
