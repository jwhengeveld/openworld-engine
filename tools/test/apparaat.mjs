#!/usr/bin/env node
// Meet het spel op een echt Android-toestel aan de kabel: per spel beelden per seconde, de langste haperingen, laadtijd en geheugen, met WebGPU en met WebGL.
// Nodig: adb, een toestel met USB-foutopsporing aan en Chrome erop. Zet Chrome open en het scherm aan; het spel komt in een eigen tabblad dat na afloop weer dichtgaat.
//   node tools/test/apparaat.mjs [--stad nieuwegein,ijsselstein] [--spel vrij,race] [--met webgpu,webgl] [--q laag] [--sec 8] [--rij] [--foto map] [--uit tabel.md] [--toestel serienummer] [--geboren d-m-jjjj] [--rust 0] [--app]
// --app    meet in de geïnstalleerde Android-app (een testbouw) in plaats van in Chrome: de bestanden komen dan uit de app zelf
// --rij    houdt tijdens het meten de stuurknuppel naar voren, zodat er onderweg ook nieuwe tegels geladen worden
// --foto   bewaart per spel drie beelden vlak na elkaar: zo zie je of er iets flikkert of ontbreekt
// --rust   zoveel seconden stilstand voor ieder spel (het beeld staat dan op het menu). Een warm toestel klokt terug: laat het afkoelen voor je twee versies vergelijkt. De kolom GPU laat zien op welke snelheid de videokaart mocht (alleen als het toestel dat vertelt).
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HIER = path.dirname(fileURLToPath(import.meta.url)),
  A = process.argv,
  vlag = n => A.includes('--' + n),
  opt = (n, d) => {
    const i = A.indexOf('--' + n);
    return i < 0 ? d : A[i + 1];
  },
  lijst = (n, d) => opt(n, d).split(',').filter(Boolean),
  slaap = ms => new Promise(r => setTimeout(r, ms));
const sec = +opt('sec', 8),
  foto = opt('foto'),
  q = opt('q', 'laag');
if (typeof WebSocket !== 'function') stop('Deze test vraagt Node 22 of nieuwer.');
function stop(t) {
  console.error(t);
  process.exit(1);
}
const adb = (...a) => {
  try {
    return execFileSync('adb', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  } catch (e) {
    return stop(
      e.code === 'ENOENT'
        ? 'adb niet gevonden: installeer de Android platform-tools.'
        : 'adb: ' + (e.stderr || e.message)
    );
  }
};
const er = adb('devices')
    .split('\n')
    .slice(1)
    .filter(r => /\tdevice$/.test(r))
    .map(r => r.split('\t')[0]),
  toestel = opt('toestel', er[0]);
if (!toestel) stop('Geen toestel gevonden. Kijk met `adb devices` of het toestel de computer vertrouwt.');
const T = (...a) => adb('-s', toestel, ...a),
  sh = c => {
    try {
      return execFileSync('adb', ['-s', toestel, 'shell', c], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
    } catch {
      return '';
    }
  };
const vrijePoort = () =>
  new Promise((ok, nee) => {
    const s = net
      .createServer()
      .once('error', nee)
      .listen(0, () => {
        const p = s.address().port;
        s.close(() => ok(p));
      });
  });
const poort = await vrijePoort(),
  dev = await vrijePoort(),
  APP = vlag('app') && 'app.jwh.opencity',
  srv = APP ? null : spawn(process.execPath, [path.join(HIER, '../serve.mjs'), String(poort)], { stdio: 'ignore' }),
  basis = APP ? 'https://localhost/' : `http://localhost:${poort}/`;
if (!APP) {
  T('reverse', `tcp:${poort}`, `tcp:${poort}`);
  T('forward', `tcp:${dev}`, 'localabstract:chrome_devtools_remote');
}
let tab = null;
const wakker = sh('settings get global stay_on_while_plugged_in');
sh('svc power stayon usb');
async function klaar(code) {
  try {
    if (tab && !APP) await fetch(`http://localhost:${dev}/json/close/${tab.id}`);
  } catch {}
  for (const a of [
    ['reverse', '--remove', `tcp:${poort}`],
    ['forward', '--remove', `tcp:${dev}`],
  ])
    try {
      execFileSync('adb', ['-s', toestel, ...a], { stdio: 'ignore' });
    } catch {}
  if (!+wakker) sh('svc power stayon false');
  srv?.kill();
  process.exit(code);
}
process.on('SIGINT', () => klaar(130));

/** een los tabblad met een eigen lijn naar Chrome op het toestel */
async function verbind() {
  if (APP) {
    // de app vers starten en op zijn eigen webweergave aansluiten
    sh(`am force-stop ${APP}; am start -W -n ${APP}/.MainActivity`);
    let pid = '';
    for (let i = 0; !pid && i < 40; i++) {
      await slaap(500);
      pid = sh(`pidof ${APP}`);
    }
    await slaap(1500);
    T('forward', `tcp:${dev}`, `localabstract:webview_devtools_remote_${pid}`);
  } else sh(`am start -a android.intent.action.VIEW -d ${basis}licenties.txt com.android.chrome`); // Chrome op Android maakt zelf geen tabblad op verzoek; dit adres is te herkennen aan onze poort
  for (let i = 0; !tab; i++) {
    await slaap(500);
    tab = (await (await fetch(`http://localhost:${dev}/json`)).json()).find(
      t => t.type === 'page' && t.url.startsWith(basis)
    );
    if (!tab && i > 40)
      throw Error(
        APP
          ? 'de app is niet te bereiken: is het een testbouw, en staat het scherm aan?'
          : 'Chrome op het toestel opent de testpagina niet: staat het scherm aan en ontgrendeld?'
      );
  }
  const ws = new WebSocket(`ws://localhost:${dev}/devtools/page/${tab.id}`);
  await new Promise((ok, nee) => {
    ws.onopen = ok;
    ws.onerror = () => nee(Error('geen lijn naar Chrome op het toestel'));
  });
  let nr = 0;
  const open = new Map(),
    fouten = new Set();
  ws.onclose = () => {
    for (const [, nee] of open.values()) nee(Error('het tabblad is weg (te weinig geheugen?)'));
    open.clear();
  };
  ws.onmessage = m => {
    const d = JSON.parse(m.data),
      o = open.get(d.id);
    if (o) {
      open.delete(d.id);
      d.error ? o[1](Error(d.error.message)) : o[0](d.result);
    } else if (d.method === 'Runtime.exceptionThrown') {
      const x = d.params.exceptionDetails;
      fouten.add((x.exception?.description || x.text).slice(0, 200));
    }
  };
  const stuur = (method, params = {}) =>
    new Promise((ok, nee) => {
      const id = ++nr;
      open.set(id, [ok, nee]);
      ws.send(JSON.stringify({ id, method, params }));
    });
  const js = async e => {
    const r = await stuur('Runtime.evaluate', {
      expression: e,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  await stuur('Page.enable');
  await stuur('Runtime.enable');
  return { stuur, js, fouten };
}
const METEN = ms =>
  `new Promise(ok=>{const L=[];let l=0,t0=0;const f=t=>{if(l)L.push(t-l);else t0=t;l=t;if(t-t0<${ms})return void requestAnimationFrame(f);const s=[...L].sort((a,b)=>a-b);ok({fps:1000*L.length/(l-t0),p95:s[s.length*.95|0],max:s.at(-1),drie:NG.R.r.drie||NG.R.r.info.render.triangles})};requestAnimationFrame(f)})`;
/** geheugen van de browser op het toestel in MB: het tabblad en het deel dat de videokaart aanstuurt */
const geheugen = () => {
  let n = 0;
  for (const r of sh(
    `dumpsys meminfo | grep -E "K: (${APP ? 'app.jwh.opencity |com.google.android.webview:sandboxed' : 'com.android.chrome:(sandboxed|privileged)'})"`
  )
    .split('\n')
    .slice(0, 2))
    n += +(
      r
        .trim()
        .match(/^([\d,]+)K/)?.[1]
        .replace(/,/g, '') || 0
    );
  return Math.round(n / 1024);
};
const uit = [],
  zeg = r => {
    console.log(r);
    uit.push(r);
  };
try {
  for (let i = 0; ; i++)
    try {
      if (APP || (await fetch(basis)).ok) break;
    } catch {
      if (i > 100) throw Error('de testserver start niet');
      await slaap(200);
    }
  zeg(
    `${sh('getprop ro.product.model')}, Android ${sh('getprop ro.build.version.release')}, kwaliteit ${q}, ${APP ? 'in de app' : 'in Chrome'}\n`
  );
  zeg(
    '| Stad | Met | Spel | Laden (s) | Beelden/s | 95% binnen (ms) | Langste (ms) | Driehoeken (duizend) | Geheugen (MB) | GPU (MHz) |\n|---|---|---|---|---|---|---|---|---|---|'
  );
  const c = await verbind();
  for (const stad of lijst('stad', 'nieuwegein'))
    for (const met of lijst('met', 'webgpu,webgl')) {
      const t0 = Date.now();
      await c.stuur('Page.navigate', {
        url: `${basis}?offline&sz=zomer&stad=${stad}&q=${q}${met === 'webgl' ? '&gl' : ''}`,
      });
      await slaap(1500);
      for (;;) {
        const r = await c.js('window.ngErr||(window.ready?1:0)').catch(() => 0);
        if (r === 1) break;
        if (r) throw Error('het spel start niet: ' + r);
        if (Date.now() - t0 > 4e5) throw Error('laden duurt te lang');
        await slaap(250);
      }
      let laden = ((Date.now() - t0) / 1000).toFixed(0);
      await c.js(
        `(async()=>{const m=await import('./spellen/modes.js');NG.G.set.dyn=true;window.SPELLIJST=m.GAME_MODES.map(s=>s.id);})()`
      );
      const alle = await c.js('SPELLIJST'),
        wil = opt('spel') ? lijst('spel') : alle;
      for (const spel of wil) {
        try {
          if (+opt('rust', 0)) {
            await c.js('NG.G.speelt()&&NG.menu(true),0');
            await slaap(opt('rust') * 1000);
          }
          await c.js(
            `(()=>{if(!NG.G.speelt()){NG.selectMode('${spel}');NG.start()}NG.applyMode('${spel}');const $=i=>document.getElementById(i);if($('poort').open){const g='${opt('geboren', '')}'.split('-'),[a,b]=$('poort-som').textContent.match(/\\d+/g).map(Number);$('poort-d').value=g[0];$('poort-m').value=g[1]||'';$('poort-j').value=g[2]||'';$('poort-uit').value=a*b;$('poort-form').requestSubmit();if($('poort').open){$('poort-terug').click();throw Error('leeftijdspoort: geef --geboren d-m-jjjj')}}document.getElementById('draai')?.remove();if(document.querySelector('#menu')?.hidden===false)NG.menu(false)})()`
          );
          await slaap(9000);
          // staat er een beginscherm? kies wat er gekozen staat, zodat het spel zelf gemeten wordt
          await slaap(400);
          for (let i = 0; i < 40 && (await c.js('!!NG.G.keuzeOpen?.()')); i++) {
            await c.js('NG.G.keuzeSpelen(),0');
            await slaap(600);
          }
          if (vlag('rij')) await c.js(`dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',key:'w'}))`);
          const r = await c.js(METEN(sec * 1000));
          if (vlag('rij')) await c.js(`dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',key:'w'}))`);
          zeg(
            `| ${stad} | ${met} | ${spel} | ${laden} | ${r.fps.toFixed(1)} | ${r.p95.toFixed(0)} | ${r.max.toFixed(0)} | ${Math.round(r.drie / 1000)} | ${geheugen()} | ${+sh('cat /sys/kernel/gpu/gpu_max_clock') / 1000 || ''} |`
          );
          laden = '';
          if (foto) {
            fs.mkdirSync(foto, { recursive: true });
            for (let i = 0; i < 3; i++)
              if (APP)
                fs.writeFileSync(
                  path.join(foto, `${stad}-${met}-${spel}-${i}.png`),
                  execFileSync('adb', ['-s', toestel, 'exec-out', 'screencap', '-p'], { maxBuffer: 6e7 })
                ); /* in de app ziet de browser het 3D-beeld niet, het toestel wel */
              else {
                const { data } = await c.stuur('Page.captureScreenshot', { format: 'jpeg', quality: 70 });
                fs.writeFileSync(path.join(foto, `${stad}-${met}-${spel}-${i}.jpg`), Buffer.from(data, 'base64'));
              }
          }
        } catch (e) {
          zeg(`| ${stad} | ${met} | ${spel} | mislukt: ${e.message.slice(0, 120)} |`);
          if (/tabblad/.test(e.message)) throw e;
        }
      }
    }
  if (c.fouten.size) zeg('\nFouten in de browser:\n' + [...c.fouten].slice(0, 20).join('\n'));
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
if (opt('uit')) fs.writeFileSync(opt('uit'), uit.join('\n') + '\n');
await klaar(process.exitCode || 0);
