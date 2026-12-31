// Een browser zonder venster starten en er opdrachten aan geven, zonder extra pakketten (Node 22+ en Chrome for Testing of Chromium).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const thuis = os.homedir(),
  KANS = [
    process.env.CHROME,
    `${thuis}/.cache/qa-chrome/Chrome.app/Contents/MacOS/Google Chrome for Testing`,
    '/Applications/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome-stable',
  ],
  slaap = ms => new Promise(r => setTimeout(r, ms));

/** opent adres; vooraf is code die vóór de pagina draait. Geeft { doe(code), beeld(), dicht() } */
export async function opent(adres, vooraf = '', { breed = 1280, hoog = 720, fout = console.error } = {}) {
  const programma = KANS.find(p => p && fs.existsSync(p));
  if (!programma) throw new Error('Geen Chrome gevonden. Zet CHROME op het programma.');
  const profiel = fs.mkdtempSync(path.join(os.tmpdir(), 'opname-')),
    chrome = spawn(
      programma,
      [
        '--headless=new',
        '--remote-debugging-port=0',
        `--user-data-dir=${profiel}`,
        '--no-first-run',
        '--mute-audio',
        '--use-mock-keychain',
        '--password-store=basic',
        '--ignore-gpu-blocklist',
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
        `--window-size=${breed},${hoog}`,
        ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
        'about:blank',
      ],
      { stdio: 'ignore' }
    );
  const dicht = async () => {
    chrome.kill();
    await slaap(400);
    fs.rmSync(profiel, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
  };
  try {
    let url = '';
    for (let i = 0; i < 200 && !url; i++) {
      await slaap(100);
      try {
        const [poort, pad] = fs.readFileSync(path.join(profiel, 'DevToolsActivePort'), 'utf8').split('\n');
        if (pad) url = `ws://127.0.0.1:${poort}${pad}`;
      } catch {}
    }
    if (!url) throw new Error('Chrome start niet');
    const ws = new WebSocket(url),
      open = new Map();
    let nr = 0,
      sessie;
    await new Promise((ok, nee) => ((ws.onopen = ok), (ws.onerror = () => nee(new Error('geen verbinding met Chrome')))));
    ws.onclose = () => {
      for (const w of open.values()) w.nee(new Error('Chrome is weggevallen'));
    };
    ws.onmessage = m => {
      const d = JSON.parse(m.data);
      if (d.id) {
        const w = open.get(d.id);
        open.delete(d.id);
        d.error ? w?.nee(new Error(d.error.message)) : w?.ok(d.result);
      } else if (d.method === 'Runtime.exceptionThrown') fout(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
      else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') fout(d.params.args.map(a => a.description ?? a.value).join(' '));
    };
    const stuur = (method, params = {}) =>
      new Promise((ok, nee) => {
        open.set(++nr, { ok, nee });
        ws.send(JSON.stringify({ id: nr, method, params, sessionId: sessie }));
      });
    const { targetId } = await stuur('Target.createTarget', { url: 'about:blank' });
    sessie = (await stuur('Target.attachToTarget', { targetId, flatten: true })).sessionId;
    await stuur('Runtime.enable');
    await stuur('Page.enable');
    await stuur('Emulation.setDeviceMetricsOverride', { width: breed, height: hoog, deviceScaleFactor: 1, mobile: false });
    if (vooraf) await stuur('Page.addScriptToEvaluateOnNewDocument', { source: vooraf });
    await stuur('Page.navigate', { url: adres });
    const doe = async code => {
      const r = await stuur('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    return {
      doe,
      dicht,
      async wacht(code, sec = 90) {
        for (const eind = Date.now() + sec * 1000; Date.now() < eind; await slaap(200)) if (await doe(code).catch(() => 0)) return true;
        throw new Error('duurt te lang: ' + code);
      },
      beeld: async () => Buffer.from((await stuur('Page.captureScreenshot', { format: 'jpeg', quality: 85 })).data, 'base64'),
    };
  } catch (e) {
    await dicht();
    throw e;
  }
}
