// Het venster voor samen spelen: naam, code, kleur en wie er is.
import { zetSamen, uitnodigLink } from '../../engine/samen/network.js';
import { ui } from '../../engine/kern/melding.js';
import { G } from '../../engine/kern/core.js';
import { $ } from './basis.js';

/** samen spelen: naam, code, kleur en wie er is */
export function initSamen() {
  // Multiplayer HUD & Room Manager popover (U)
  const mpPill = $('mp-pill'),
    mpPop = $('mp-pop'),
    mpStatus = $('mp-status'),
    mpName = $('mp-name'),
    mpCode = $('mp-code'),
    mpTog = $('mp-toggle');
  const syncMp = info => {
    if (!mpPill || !info) return;
    mpPill.classList.toggle('on', info.connected && !info.isPrivate);
    mpPill.classList.toggle('priv', info.connected && info.isPrivate);
    mpPill.classList.toggle('wait', !!info.connecting);
    const genodigd =
      !info.connected &&
      !info.connecting &&
      new URLSearchParams(location.search).has(
        'room'
      ); /* uitnodigingslink terwijl samen spelen uit staat: laat zien waar het aan kan */
    mpPill.lastElementChild.textContent = genodigd ? 'Uitnodiging' : `${info.count} spelers`;
    mpPill.hidden = !genodigd && (!info.connected || info.count < 2);
    if (mpStatus)
      mpStatus.textContent = info.connecting
        ? 'Zoeken naar kamer met plek…'
        : !info.connected
          ? 'Je speelt alleen'
          : info.isPrivate
            ? `Privékamer ${info.name}, ${info.count} van ${info.max} spelers`
            : `Open kamer, ${info.count} van ${info.max} spelers`;
    if (mpTog) mpTog.textContent = info.connected || info.connecting ? 'Verbinding uit' : 'Samen spelen aanzetten';
  };
  G.updateMpUI = syncMp;
  G.toggleMp = force => {
    if (!mpPop) return;
    const showIt = typeof force === 'boolean' ? force : mpPop.hidden;
    mpPop.hidden = !showIt;
    if (showIt) {
      if (mpName && G.mpApi?.getName) mpName.value = G.mpApi.getName();
      if (G.mpApi?.getInfo) syncMp(G.mpApi.getInfo());
    }
  };
  if (mpPill && mpPop) {
    mpPill.onclick = () => G.toggleMp();
    $('mp-close').onclick = () => G.toggleMp(false);
    mpName.onkeydown = e => e.stopPropagation();
    mpName.onchange = () => {
      if (!G.mpApi) return;
      G.mpApi.setName(mpName.value);
      mpName.value = G.mpApi.getName();
      /* laat zien wat anderen te zien krijgen */ ui.toast(`Naam opgeslagen: ${mpName.value}`);
    };
    mpCode.onkeydown = e => {
      e.stopPropagation();
      if (e.key === 'Enter') $('mp-join').click();
    };
    $('mp-invite').onclick = async () => {
      if (!G.mpApi) return;
      const code = await G.mpApi.invite();
      try {
        await navigator.clipboard.writeText(uitnodigLink(code));
        ui.toast(`Link gekopieerd. De kamercode is ${code}`);
      } catch {
        ui.toast(`Je privékamer heeft code ${code}`);
      }
    };
    $('mp-join').onclick = async () => {
      const c = mpCode.value.trim();
      if (!c || !G.mpApi) return;
      const joined = await G.mpApi.joinPrivate(c);
      mpCode.value = joined;
      ui.toast(`Je bent in kamer ${joined}`);
    };
    $('mp-pub').onclick = async () => {
      if (!G.mpApi) return;
      const r = await G.mpApi.joinPublic();
      ui.toast('Je bent in de open kamer');
    };
    mpTog.onclick = () => {
      const i = G.mpApi?.getInfo();
      if (i && !i.connected && !i.connecting) zetSamen(true);
      /* de speler kiest er zelf voor, dat wordt onthouden */ G.mpApi?.toggleConnect();
    };
    if (G.mpApi?.getInfo) syncMp(G.mpApi.getInfo());
  }
}
