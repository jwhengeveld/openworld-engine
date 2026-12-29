// meet.mjs: speelt vaste scènes op de echte videokaart en meet beeldtijden, haperingen en tekenopdrachten.
// node tools/test/meet.mjs [--q middel] [--gl] [--poort 8123] [--scenes a,b] [--profiel map] [--foto map] [--maat 1600x900] [--vrij]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const A = process.argv,
  opt = (n, d) => {
    const i = A.indexOf('--' + n);
    return i < 0 ? d : A[i + 1];
  },
  vlag = n => A.includes('--' + n),
  HIER = path.dirname(fileURLToPath(import.meta.url));
let puppeteer;
try {
  puppeteer = createRequire(process.env.PUPPETEER || import.meta.url)('puppeteer-core');
} catch {
  console.error(
    'puppeteer-core ontbreekt: npm i puppeteer-core, of zet PUPPETEER op een package.json waarnaast het staat'
  );
  process.exit(1);
}
const CHROME =
  process.env.CHROME || os.homedir() + '/.cache/qa-chrome/Chrome.app/Contents/MacOS/Google Chrome for Testing';
if (!fs.existsSync(CHROME)) {
  console.error('Chrome niet gevonden: zet CHROME op het programma van Chrome for Testing');
  process.exit(1);
}
const poort = +opt('poort', 8123),
  q = opt('q', 'middel'),
  [w, h] = opt('maat', '1600x900').split('x').map(Number),
  foto = opt('foto'),
  prof = opt('profiel');
export const SCENES = {
  plein: { js: `NG.place(-42,-95,0)`, sec: 6 },
  passage: { js: `NG.place(-230,-105,0)`, sec: 6 },
  wijk: { js: `NG.place(-900,900,0)`, sec: 6 },
  rijden: { js: `rijd(-24,-300,1.57,26)`, sec: 14 },
  snelweg: { js: `rijd(-1500,-2600,0,45)`, sec: 10 },
  nacht: { js: `NG.G.hour=22.5;NG.setWeather('regen',true);NG.place(-42,-95,0)`, sec: 6 },
};
/** stuurpiloot: zet de speler in een auto die met vaste snelheid een route over de rijbaan volgt */
const RIJD = `(async()=>{ const net=await import('./engine/wereld/net.js'), act=await import('./engine/leven/actors.js'); window.rijd=(x,z,h,v)=>{ const n=net.nearest(x,z,net.CARS,400); NG.place(n.x,n.z,n.h); setTimeout(()=>{ const c=act.makeCar({type:'leon',x:n.x,y:n.y,z:n.z,h:n.h,state:'park',gestolen:true}); act.cars.add(c); NG.enterCar(c); const R=new net.Route(net.CARS,act.carOff,6); R.start(n.e,1,n.t); let l=performance.now(),s=R.s0||0; const q={}; const f=()=>{ if(window.__rij!==f)return; const t=performance.now(),dt=Math.min(.05,(t-l)/1000); l=t; s+=v*dt; R.s=s; R.extend(); R.trim(s); R.at(s,q); q.h=Math.atan2(-q.dz,q.dx); const p=NG.pl; if(p.mode==='car'){ p.x=q.x;p.z=q.z;p.h=q.h;p.yaw=q.h-Math.PI/2;p.vx=Math.cos(q.h)*v;p.vz=-Math.sin(q.h)*v;p.v=v; } requestAnimationFrame(f); }; window.__rij=f; f(); },1500); }; })()`;
const srv = spawn(process.execPath, [path.join(HIER, '../serve.mjs'), poort], { stdio: 'ignore' });
const b = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  protocolTimeout: 6e5,
  args: [
    '--enable-unsafe-webgpu',
    '--use-angle=metal',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--mute-audio',
    '--enable-precise-memory-info',
    ...(vlag('vrij') ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : []),
  ],
});
const stop = async c => {
  await b.close().catch(() => {});
  srv.kill();
  process.exit(c);
};
try {
  const p = await b.newPage();
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  const fouten = new Set();
  p.on('pageerror', e => fouten.add('PAGE ' + e.message.slice(0, 300)));
  p.on('console', m => {
    if (['error', 'warn'].includes(m.type())) fouten.add(m.type() + ' ' + m.text().slice(0, 300));
  });
  await p.evaluateOnNewDocument(s => {
    let r = 12345;
    Math.random = () => {
      r = (r + 0x6d2b79f5) | 0;
      let t = Math.imul(r ^ (r >>> 15), 1 | r);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    window.__lt = [];
    try {
      new PerformanceObserver(l => {
        for (const e of l.getEntries()) __lt.push([e.startTime, e.duration]);
      }).observe({ type: 'longtask', buffered: true });
    } catch {}
  }, q);
  const t0 = Date.now();
  await p.goto(`http://localhost:${poort}/?taal=nl&q=${q}&sz=zomer${vlag('gl') ? '&gl' : ''}${opt('extra', '')}`);
  await p.waitForFunction('window.ready||window.ngErr', { timeout: 3e5 });
  console.log(
    JSON.stringify({
      laden: ((Date.now() - t0) / 1000).toFixed(1),
      ready: await p.evaluate('Math.round(window.ready)'),
      err: await p.evaluate('window.ngErr'),
      gpu: await p.evaluate('NG.G.gpu+" "+NG.G.gpuName'),
    })
  );
  if (foto) fs.mkdirSync(foto, { recursive: true });
  if (vlag('titel')) {
    await new Promise(r => setTimeout(r, 2500));
    await p.screenshot({ path: `${foto}/titel.png` });
  }
  await p.evaluate(`NG.G.set.dyn=false;NG.start();0`);
  await p.evaluate(RIJD);
  await new Promise(r => setTimeout(r, 5000));
  await p.evaluate(`document.querySelector('#menu').hidden===false&&NG.menu(false)`);
  for (const n of opt('scenes', Object.keys(SCENES).join(',')).split(',')) {
    const s = SCENES[n];
    if (!s) continue;
    await p.evaluate(`NG.G.hour=13;NG.setWeather('helder',true);window.__rij=null;${s.js}`);
    await p.evaluate(`(async()=>{await NG.stroomKlaar(NG.pl.x,NG.pl.z)})()`);
    await new Promise(r => setTimeout(r, 3500));
    const cdp = prof ? await p.createCDPSession() : null;
    if (cdp) {
      await cdp.send('Profiler.enable');
      await cdp.send('Profiler.setSamplingInterval', { interval: 250 });
      await cdp.send('Profiler.start');
    }
    const r = await p.evaluate(async sec => {
      const D = [],
        C = [];
      let l = performance.now();
      const e = l + sec * 1000;
      const I = () => NG.R.r.info;
      const F = NG.G;
      await new Promise(ok => {
        const f = t => {
          const n = performance.now();
          D.push(n - l);
          l = n;
          const i = I().render;
          C.push([i.frameCalls ?? i.drawCalls, i.triangles]);
          n < e ? requestAnimationFrame(f) : ok();
        };
        requestAnimationFrame(f);
      });
      D.shift();
      const S = [...D].sort((a, b) => a - b),
        g = D.reduce((a, b) => a + b, 0) / D.length,
        md = i => {
          const c = C.map(x => x[i]).sort((a, b) => a - b);
          return c[c.length >> 1];
        };
      return {
        fps: +(1000 / g).toFixed(1),
        med: +S[S.length >> 1].toFixed(1),
        p95: +S[(S.length * 0.95) | 0].toFixed(1),
        p99: +S[(S.length * 0.99) | 0].toFixed(1),
        max: +S.at(-1).toFixed(0),
        hap: D.filter(x => x > 34).length,
        calls: md(0),
        ktri: Math.round(md(1) / 1000),
        mb: Math.round(performance.memory.usedJSHeapSize / 1e6),
        plek: [NG.pl.x | 0, NG.pl.z | 0],
        v: +(NG.pl.v || 0).toFixed(1),
      };
    }, s.sec);
    console.log(n.padEnd(9), JSON.stringify(r));
    if (cdp) {
      const { profile } = await cdp.send('Profiler.stop');
      fs.mkdirSync(prof, { recursive: true });
      fs.writeFileSync(`${prof}/${n}.cpuprofile`, JSON.stringify(profile));
    }
    if (foto) {
      fs.mkdirSync(foto, { recursive: true });
      await p.screenshot({ path: `${foto}/${n}.png` });
    }
  }
  if (fouten.size) console.log('meldingen:\n' + [...fouten].slice(0, 25).join('\n'));
} catch (e) {
  console.error(e);
  await stop(1);
}
await stop(0);
