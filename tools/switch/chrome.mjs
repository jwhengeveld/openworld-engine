// Een klein stukje Chrome DevTools Protocol: opent een bladzijde van het spel en laat er code in draaien. Geen pakketten nodig.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const slaap = ms => new Promise(r => setTimeout(r, ms));
/** start Chrome (CHROME wijst het programma aan) en geeft { doe(code), stop() } op het adres; `vooraf` draait in elke bladzijde vóór de code van het spel */
export async function openSpel(adres, vooraf) {
  const prog = process.env.CHROME;
  if (!prog || !fs.existsSync(prog)) throw new Error('zet CHROME op het programma van Chrome of Chromium');
  const map = fs.mkdtempSync(path.join(os.tmpdir(), 'switch-')),
    p = spawn(prog, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${map}`, '--no-first-run', '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' }); // prettier-ignore
  let poort;
  for (let i = 0; i < 100 && !poort; i++) {
    await slaap(100);
    try {
      poort = fs.readFileSync(path.join(map, 'DevToolsActivePort'), 'utf8').split('\n')[0];
    } catch {} // nog niet klaar
  }
  const blad = (await (await fetch(`http://127.0.0.1:${poort}/json`)).json()).find(b => b.type === 'page'),
    ws = new WebSocket(blad.webSocketDebuggerUrl),
    wacht = new Map();
  await new Promise((goed, fout) => ((ws.onopen = goed), (ws.onerror = fout)));
  let nr = 0;
  ws.onmessage = e => {
    const b = JSON.parse(e.data);
    if (b.id) (wacht.get(b.id)(b), wacht.delete(b.id));
  };
  const stuur = (method, params = {}) =>
    new Promise(r => (wacht.set(++nr, r), ws.send(JSON.stringify({ id: nr, method, params }))));
  const doe = async code => {
    const { result: r, error } = await stuur('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true }); // prettier-ignore
    if (error || r.exceptionDetails) throw new Error(error?.message || r.exceptionDetails.exception?.description || r.exceptionDetails.text); // prettier-ignore
    return r.result.value;
  };
  if (vooraf) {
    await stuur('Page.enable');
    await stuur('Page.addScriptToEvaluateOnNewDocument', { source: vooraf });
  }
  await stuur('Page.navigate', { url: adres });
  return {
    doe,
    async klaar(voorwaarde, sec = 300) {
      for (let i = 0; i < sec * 2; i++) {
        if (await doe(voorwaarde).catch(() => false)) return;
        await slaap(500);
      }
      throw new Error(`het spel werd niet klaar: ${voorwaarde}`);
    },
    stop() {
      ws.close();
      p.kill();
      setTimeout(() => fs.rmSync(map, { recursive: true, force: true, maxRetries: 5 }), 500);
    },
  };
}
