const { chromium } = require('playwright'); const S = __dirname;
(async () => {
  const t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(1); const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY || process.env.https_proxy }, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }), fout = []; p.on('console', m => m.type() === 'error' && fout.push(m.text().slice(0, 300))); p.on('pageerror', e => fout.push('PAGEERR ' + String(e.stack).slice(0, 400))); p.on('response', r => r.status() >= 400 && fout.push(r.status() + ' ' + r.url()));
  await p.goto('https://nieuwegein.jwh.app/'); await p.waitForTimeout(3000); await p.screenshot({ path: S + '/live0.png' }); console.log('startpagina', T());
  await p.goto('https://nieuwegein.jwh.app/spel/?gl&q=laag'); await p.waitForTimeout(4000); await p.screenshot({ path: S + '/live1.png' });
  let klaar = 0; for (let i = 0; i < 90; i++) { const s = await p.evaluate(() => { const k = [...document.querySelectorAll('button')].filter(b => b.offsetParent && !b.disabled).map(b => b.textContent.trim().slice(0, 30)); return { k, laad: document.body.className }; }).catch(e => ({ e: String(e).slice(0, 80) })); if (i % 10 === 0) console.log(T(), JSON.stringify(s).slice(0, 260)); if (s.k?.some(t => /^spelen$/i.test(t))) { klaar = 1; break; } await p.waitForTimeout(1000); }
  await p.screenshot({ path: S + '/live2.png' }); console.log('startknop', klaar, T()); if (klaar) { await p.locator('button', { hasText: /^spelen$/i }).first().click({ timeout: 20000 }).catch(e => console.log(String(e).slice(0, 200))); await p.waitForTimeout(9000); await p.screenshot({ path: S + '/live3.png', timeout: 60000 }); console.log('in het spel', T()); }
  console.log('fouten', fout); await b.close();
})();
