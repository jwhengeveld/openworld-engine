#!/usr/bin/env node
// Meet het spel op een nagebootst zwak apparaat: beelden per seconde, het traagste beeld, rekentijd per beeld, geheugen, wat er van het net komt en hoe lang het laden duurt.
// Geen pakketten nodig, alleen Node 22+ en Chrome for Testing of Chromium (CHROME=<pad>). De processor wordt vertraagd en de naam van de videokaart vervangen; de videokaart zelf blijft die van
// deze computer. Alleen `software` tekent echt zonder videokaart: dat is de eerlijkste maat voor hoeveel tekenwerk een beeld kost.
//   node tools/test/zwak.mjs [--profiel chromebook,software,telefoon,tablet,gewoon] [--plek stil,rijden,tram,vliegen,boven] [--sec 8] [--q laag] [--vraag '&q.simpel=1'] [--gl]
//                            [--map <map met game/ en tools/>] [--stad nieuwegein] [--beeld map] [--uit meting.json] [--net 1.5] [--cpu 6] [--duur 600] [--functies] [--grootst]
// --functies  welke functies per plek de meeste rekentijd kosten; --grootst  wat er het meeste plaats inneemt op de videokaart
// --doe   '<js met return>' na het meten in de pagina uitvoeren; --eerst '<js>' ervoor
// --map   meet een andere kopie van het spel, om voor en na te vergelijken
// --net   zoveel megabyte per seconde van het net, met 60 ms wachttijd
// --duur  zoveel seconden rondrijden en vliegen, met elke halve minuut het geheugen (lekt er iets?)
// De metingen schommelen door ander werk op de computer: herhaal ze en vergelijk twee versies direct na elkaar.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const A = process.argv,
  opt = (n, d) => {
    const i = A.indexOf('--' + n);
    return i < 0 ? d : A[i + 1];
  },
  vlag = n => A.includes('--' + n),
  slaap = ms => new Promise(r => setTimeout(r, ms));
const HIER = path.dirname(fileURLToPath(import.meta.url)),
  KAART = path.resolve(opt('map', path.join(HIER, '../..'))),
  sec = +opt('sec', 8),
  CHROME =
    process.env.CHROME ||
    path.join(os.homedir(), '.cache/qa-chrome/Chrome.app/Contents/MacOS/Google Chrome for Testing');
const INTEL = ['Mesa Intel(R) UHD Graphics 600 (GLK 2)', 'intel', 'gen-9'],
  MALI = ['Mali-G52', 'arm', 'bifrost'];
/** b, h en d: venster; cpu: hoeveel keer trager; mem en kern: wat de browser over het apparaat vertelt */
const PROFIEL = {
  chromebook: { b: 1366, h: 768, d: 1, cpu: 4, mem: 4, kern: 4, gpu: INTEL },
  oudelaptop: { b: 1366, h: 768, d: 1, cpu: 6, mem: 4, kern: 2, gpu: INTEL, gl: 1 },
  software: { b: 1366, h: 768, d: 1, cpu: 1, mem: 4, kern: 4, zacht: 1, gl: 1 },
  telefoon: { b: 844, h: 390, d: 2, cpu: 4, mem: 4, kern: 8, gpu: MALI, raak: 1 },
  tablet: { b: 1280, h: 800, d: 1.5, cpu: 4, mem: 3, kern: 8, gpu: MALI, raak: 1 },
  gewoon: { b: 1600, h: 900, d: 1, cpu: 1 },
};
const poort = () =>
  new Promise((ok, nee) => {
    const s = net
      .createServer()
      .once('error', nee)
      .listen(0, () => {
        const p = s.address().port;
        s.close(() => ok(p));
      });
  });
const eind = [];
const stop = c => {
  for (const f of eind.splice(0).reverse())
    try {
      f();
    } catch {}
  process.exit(c);
};
process.on('SIGINT', () => stop(130));
process.on('SIGTERM', () => stop(143));

/** wordt in de pagina gezet voor het spel begint: beeldtijden bijhouden en het apparaat zwakker voordoen */
const VOORAF = p => `(()=>{
const M=globalThis.MEET={t:[],w:[]},raf=requestAnimationFrame.bind(globalThis);let l=0,som=0;
globalThis.requestAnimationFrame=f=>raf(t=>{const a=performance.now();if(t!==l){if(l){M.t.push(t-l);M.w.push(som)}l=t;som=0}f(t);som+=performance.now()-a});
const zet=(o,k,v)=>{try{Object.defineProperty(o,k,{get:()=>v,configurable:true})}catch{}};
${
  vlag('grootst')
    ? `const ws=WeakMap.prototype.set;WeakMap.prototype.set=function(k,v){if(v&&v.size>4e5&&v.type&&'creator'in v)v.object=new WeakRef(k);return ws.call(this,k,v)};const ce=Document.prototype.createElement;Document.prototype.createElement=function(n,o){const e=ce.call(this,n,o);if(n==='canvas')e.van=(new Error().stack.split('\\n')[2]||'').replace(/.*\\/(\\w+\\/[\\w.-]+:\\d+).*/,'$1');return e};`
    : ''
}
${p.mem ? `zet(Navigator.prototype,'deviceMemory',${p.mem});` : ''}${p.kern ? `zet(Navigator.prototype,'hardwareConcurrency',${p.kern});` : ''}
${
  p.gpu
    ? `const g=WebGL2RenderingContext.prototype.getParameter;WebGL2RenderingContext.prototype.getParameter=function(k){return k===37446?'ANGLE (${p.gpu[1]}, ${p.gpu[0]}, OpenGL ES 3.2)':k===37445?'${p.gpu[1]}':g.call(this,k)};
const I={vendor:'${p.gpu[1]}',architecture:'${p.gpu[2]}',device:'',description:'',isFallbackAdapter:false};if(globalThis.GPUAdapter){zet(GPUAdapter.prototype,'info',I);zet(GPUDevice.prototype,'adapterInfo',I)}`
    : ''
}})()`;

/** wat er per plek klaargezet wordt; de rit is steeds dezelfde weg op vaste snelheid, zodat twee metingen hetzelfde zien */
const PLEK = {
  stil: `NG.applyMode('vrij');await rust(1500);await kies();NG.setView('3d',true);await zet(SP[0],SP[1],2.57)`,
  rijden: `NG.applyMode('vrij');await rust(1500);await kies();NG.setView('3d',true);await zet(SP[0],SP[1],0);await rit(15)`,
  tram: `NG.applyMode('ov');await rust(2500);await kies();await rust(1500)`,
  vliegen: `NG.applyMode('vliegen');await rust(2500);await kies();await rust(1500)`,
  boven: `NG.applyMode('vrij');await rust(1500);await kies();await zet(SP[0],SP[1],2.57);NG.setView('top',true)`,
};
const HULP = `globalThis.RIT=null;const rust=ms=>new Promise(r=>setTimeout(r,ms)),SP=globalThis.MEET.sp||=[NG.pl.x,NG.pl.z];
const kies=async()=>{for(let i=0;i<40&&NG.G.keuzeOpen?.();i++){NG.G.keuzeSpelen();await rust(500)}if(document.querySelector('#menu')?.hidden===false)NG.menu(false)};
const zet=async(x,z,h)=>{globalThis.RIT=null;NG.place(x,z,h);await NG.stroomKlaar(x,z);await rust(1200)};
const rit=async v=>{const N=await import('./engine/wereld/net.js'),a=NG.pl;let R=null;for(const[dx,dz]of[[0,-1900],[900,-1500],[-900,1500],[0,1900],[1500,0],[-1500,0]]){const r=N.navigate(a.x,a.z,a.x+dx,a.z+dz,N.CARS),P=r?.pts||r;if(P?.length>8){R=P;break}}if(!R)return;
const P=R.map(q=>Array.isArray(q)?q:[q.x,q.z]);let i=0,x=P[0][0],z=P[0][1],l=performance.now(),d=1;const S=globalThis.RIT={af:0};
const f=t=>{if(globalThis.RIT!==S)return;let w=v*Math.min(.1,(t-l)/1000);l=t;while(w>0){const q=P[i+d];if(!q){d=-d;if(!P[i+d])return;continue}const e=Math.hypot(q[0]-x,q[1]-z);if(e<=w){x=q[0];z=q[1];w-=e;S.af+=e;i+=d}else{const h=Math.atan2(q[0]-x,q[1]-z);x+=(q[0]-x)/e*w;z+=(q[1]-z)/e*w;S.af+=w;NG.pl.h=h;w=0}}NG.pl.x=x;NG.pl.z=z;requestAnimationFrame(f)};requestAnimationFrame(f)};`;
const LEES = `(()=>{const M=MEET,s=[...M.t].sort((a,b)=>a-b),w=[...M.w].sort((a,b)=>a-b),i=NG.R.r.info,m=i.memory,n=M.t.length||1,S=M.t.reduce((a,b)=>a+b,0),r=i.render;
return{n,fps:+(1000*n/S).toFixed(1),p95:Math.round(s[s.length*.95|0]),max:Math.round(s.at(-1)),lang:M.t.filter(t=>t>100).length,js:+(M.w.reduce((a,b)=>a+b,0)/n).toFixed(1),jsMax:Math.round(w.at(-1)),
roep:r.drawCalls,drie:Math.round((NG.R.r.drie||r.triangles)/1000),texMB:Math.round(m.texturesSize/1048576),geoMB:Math.round((m.attributesSize+m.indexAttributesSize)/1048576),tex:m.textures,geo:m.geometries,
tegels:NG.TG.size,q:NG.G.qn+(NG.G.q.simpel?'+licht':'')+(NG.G.q.kaal?'+zuinig':''),z:NG.G.zuinig|0,px:NG.R.r.domElement.width+'x'+NG.R.r.domElement.height}})()`;
/** de grootste dingen op de videokaart, met hun maat */
const GROOTST = `(()=>{const T=new Map(),i=NG.R.r.info,b=NG.R.r;
for(const q of i.resources){const o=q.object?.deref?.()||q.object||q.texture||q,m=o.image||o,k=q.type+' '+(q.name||o.name||o.image?.van||o.image?.constructor?.name||'')+' '+[m.width,m.height,m.depth].filter(Boolean).join('x')+(o.format?' f'+o.format+' t'+o.type:'')+' '+(q.size/1048576).toFixed(1)+' MB '+(q.creator?.length?'in beeld':''),e=T.get(k)||[0,0];e[0]+=q.size;e[1]++;T.set(k,e)}
return[...T].sort((a,b)=>b[1][0]-a[1][0]).slice(0,60).map(([k,[b,n]])=>'  '+(b/1048576).toFixed(1).padStart(7)+' MB  '+n+' x '+k).join('\\n')})()`;

const srvPoort = await poort(),
  srv = spawn(process.execPath, [path.join(KAART, 'tools/serve.mjs'), String(srvPoort)], { stdio: 'ignore' });
eind.push(() => srv.kill());

async function start(p) {
  const dp = await poort(),
    map = fs.mkdtempSync(path.join(process.env.KLAD || os.tmpdir(), 'zwak-'));
  const b = spawn(
    CHROME,
    [
      `--remote-debugging-port=${dp}`,
      `--user-data-dir=${map}`,
      '--headless=new',
      '--no-first-run',
      '--mute-audio',
      '--enable-precise-memory-info',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      '--autoplay-policy=no-user-gesture-required',
      `--window-size=${p.b},${p.h}`,
      ...(p.zacht
        ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu']
        : ['--enable-unsafe-webgpu']),
      'about:blank',
    ],
    { stdio: 'ignore', detached: true }
  );
  const weg = () => {
    try {
      process.kill(-b.pid, 'SIGKILL');
    } catch {}
    try {
      fs.rmSync(map, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
    } catch {}
  };
  eind.push(weg);
  let tab;
  for (let i = 0; !tab && i < 100; i++) {
    await slaap(200);
    tab = await fetch(`http://127.0.0.1:${dp}/json`)
      .then(r => r.json())
      .then(l => l.find(t => t.type === 'page'))
      .catch(() => null);
  }
  if (!tab) throw Error('de browser start niet');
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((ok, nee) => {
    ws.onopen = ok;
    ws.onerror = nee;
  });
  let nr = 0;
  const open = new Map(),
    fouten = new Set(),
    netto = { n: 0, b: 0 };
  ws.onclose = () => {
    for (const w of open.values()) w[1](Error('de browser is weg'));
    open.clear();
  };
  ws.onmessage = m => {
    const d = JSON.parse(m.data),
      o = open.get(d.id);
    if (o) {
      open.delete(d.id);
      d.error ? o[1](Error(d.error.message)) : o[0](d.result);
    } else if (d.method === 'Network.loadingFinished') {
      netto.n++;
      netto.b += d.params.encodedDataLength;
    } else if (d.method === 'Runtime.exceptionThrown')
      fouten.add(
        String(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).slice(0, 300)
      );
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error')
      fouten.add(
        d.params.args
          .map(a => a.description ?? a.value)
          .join(' ')
          .slice(0, 300)
      );
  };
  const stuur = (method, params = {}) =>
      new Promise((ok, nee) => {
        const id = ++nr;
        open.set(id, [ok, nee]);
        ws.send(JSON.stringify({ id, method, params }));
      }),
    js = async e => {
      const r = await stuur('Runtime.evaluate', {
        expression: e,
        awaitPromise: true,
        returnByValue: true,
        userGesture: true,
      });
      if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
  for (const d of ['Page', 'Runtime', 'Network', 'Profiler']) await stuur(d + '.enable');
  /* rekentijd van de draad zelf: daar telt ander werk op de computer niet in mee */ await stuur('Performance.enable', {
    timeDomain: 'threadTicks',
  });
  await stuur('Emulation.setDeviceMetricsOverride', {
    width: p.b,
    height: p.h,
    deviceScaleFactor: p.d,
    mobile: !!p.raak,
  });
  if (p.raak) await stuur('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await stuur('Page.addScriptToEvaluateOnNewDocument', { source: VOORAF(p) });
  if (p.cpu > 1) await stuur('Emulation.setCPUThrottlingRate', { rate: p.cpu });
  if (opt('net'))
    await stuur('Network.emulateNetworkConditions', {
      offline: false,
      latency: 60,
      downloadThroughput: opt('net') * 1e6,
      uploadThroughput: 2e5,
    });
  return {
    stuur,
    js,
    fouten,
    netto,
    weg: () => {
      ws.close();
      weg();
    },
  };
}
const heap = async (c, ruim) => {
  if (ruim) await c.stuur('HeapProfiler.collectGarbage').catch(() => {});
  const { metrics } = await c.stuur('Performance.getMetrics');
  return Math.round(metrics.find(m => m.name === 'JSHeapUsedSize').value / 1048576);
};
/** hoeveel milliseconden de hoofddraad tot nu toe werkte */
const taakTijd = async c =>
  (await c.stuur('Performance.getMetrics')).metrics.find(m => m.name === 'TaskDuration').value * 1000;
/** welke functies de meeste tijd kosten, in ms per beeld: eerst zelf, dan met alles wat ze aanroepen (alleen eigen code) */
const duurst = ({ profile: { nodes, samples, timeDeltas } }, n) => {
  const per = new Map(nodes.map(q => [q.id, q])),
    zelf = new Map(),
    al = new Map(),
    naam = q =>
      `${q.callFrame.functionName || '(naamloos)'} ${q.callFrame.url.split('/').slice(-2).join('/')}:${q.callFrame.lineNumber + 1}`;
  for (const q of nodes) for (const k of q.children || []) per.get(k).ouder = q;
  // het langste stuk achter elkaar in dezelfde taak: dat is de hapering
  const top = q => {
    while (q.ouder?.ouder) q = q.ouder;
    return q;
  };
  let reeks = null,
    langst = { t: 0 };
  samples.forEach((id, i) => {
    const q = top(per.get(id)),
      t = timeDeltas[i] / 1000;
    if (/^\((idle|program|root)/.test(q.callFrame.functionName)) return void (reeks = null);
    if (reeks?.q !== q) reeks = { q, t: 0, van: i };
    reeks.t += t;
    reeks.tot = i;
    if (reeks.t > langst.t) langst = reeks;
  });
  const stuk = new Map();
  for (let i = langst.van; i <= langst.tot; i++) {
    const gezien = new Set();
    for (let o = per.get(samples[i]); o; o = o.ouder) {
      const k = naam(o);
      if (gezien.has(k)) continue;
      gezien.add(k);
      stuk.set(k, (stuk.get(k) || 0) + timeDeltas[i] / 1000);
    }
  }
  samples.forEach((id, i) => {
    const t = timeDeltas[i] / 1000,
      q = per.get(id),
      gezien = new Set();
    zelf.set(naam(q), (zelf.get(naam(q)) || 0) + t);
    for (let o = q; o; o = o.ouder) {
      const k = naam(o);
      if (gezien.has(k) || !o.callFrame.url || /vendor/.test(o.callFrame.url)) continue;
      gezien.add(k);
      al.set(k, (al.get(k) || 0) + t);
    }
  });
  const lijst = (M, m, n) =>
    [...M]
      .sort((a, b) => b[1] - a[1])
      .slice(0, m)
      .map(([k, t]) => `  ${(t / n).toFixed(2).padStart(7)} ms  ${k}`)
      .join('\n');
  return `zelf:\n${lijst(zelf, 25, n)}\nmet wat ze aanroepen:\n${lijst(al, 60, n)}\nde langste hapering (${langst.t.toFixed(0)} ms):\n${lijst(stuk, 40, 1)}`;
};
const foto = async (c, naam) => {
  if (!opt('beeld')) return;
  fs.mkdirSync(opt('beeld'), { recursive: true });
  const { data } = await c.stuur('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
  fs.writeFileSync(path.join(opt('beeld'), naam + '.jpg'), Buffer.from(data, 'base64'));
};

const uit = [];
for (const naam of opt('profiel', 'chromebook,software,telefoon').split(',')) {
  const p = { ...PROFIEL[naam] };
  if (!p.b) {
    console.error('onbekend profiel: ' + naam);
    stop(2);
  }
  if (opt('cpu')) p.cpu = +opt('cpu');
  const gl = p.gl || vlag('gl');
  let c;
  try {
    c = await start(p);
    const t0 = Date.now();
    await c.stuur('Page.navigate', {
      url: `http://localhost:${srvPoort}/?offline&taal=nl&sz=zomer&stad=${opt('stad', 'nieuwegein')}${opt('q') ? '&q=' + opt('q') : ''}${gl ? '&gl' : ''}${opt('vraag', '')}`,
    });
    for (;;) {
      await slaap(250);
      const r = await c.js('window.ngErr||(window.ready?1:0)').catch(() => 0);
      if (r === 1) break;
      if (r) throw Error('het spel start niet: ' + r);
      if (Date.now() - t0 > 9e5) throw Error('laden duurt te lang');
    }
    const laden = (Date.now() - t0) / 1000,
      kop = {
        profiel: naam,
        met: await c.js(`NG.G.gpu?'webgpu':'webgl'`),
        laden,
        ophalen: +(c.netto.b / 1048576).toFixed(1),
        bestanden: c.netto.n,
        heapLaden: await heap(c, true),
      };
    console.log(JSON.stringify(kop));
    await c.js(`${opt('eerst', '')};NG.start(),0`);
    await slaap(1500);
    if (opt('duur')) {
      const t1 = Date.now(),
        L = [];
      let i = 0;
      while (Date.now() - t1 < opt('duur') * 1000) {
        const plek = ['rijden', 'vliegen'][i++ % 2];
        await c.js(`(async()=>{${HULP}${PLEK[plek]};MEET.t.length=MEET.w.length=0})()`);
        for (let k = 0; k < 2; k++) {
          await slaap(30000);
          const r = { t: Math.round((Date.now() - t1) / 1000), plek, heap: await heap(c, true), ...(await c.js(LEES)) };
          L.push(r);
          console.log(JSON.stringify(r));
        }
      }
      uit.push({ ...kop, verloop: L });
    } else
      for (const plek of opt('plek', 'stil,rijden,vliegen,boven').split(',')) {
        try {
          await c.js(`(async()=>{${HULP}${PLEK[plek]};await rust(2500);MEET.t.length=MEET.w.length=0})()`);
          const n0 = c.netto.b,
            w0 = await taakTijd(c);
          if (vlag('functies')) await c.stuur('Profiler.start');
          await slaap(sec * 1000);
          const F = vlag('functies') && (await c.stuur('Profiler.stop')),
            w1 = await taakTijd(c);
          const r = {
            ...kop,
            plek,
            ...(await c.js(LEES)),
            af: await c.js('globalThis.RIT?Math.round(RIT.af):0'),
            haalMB: +((c.netto.b - n0) / 1048576).toFixed(1),
          };
          r.draad = +((w1 - w0) / r.n).toFixed(1);
          r.heap = await heap(c, true);
          uit.push(r);
          console.log(JSON.stringify(r));
          if (F) console.log(duurst(F, r.n));
          await foto(c, `${naam}-${plek}`);
        } catch (e) {
          console.log(plek, 'mislukt:', e.message.slice(0, 300));
        }
      }
    if (opt('doe')) console.log(JSON.stringify(await c.js(`(async()=>{${opt('doe')}})()`), null, 1));
    if (vlag('grootst')) console.log(await c.js(GROOTST));
  } catch (e) {
    console.log(naam, 'mislukt:', String(e.message || e).slice(0, 500));
  }
  if (c?.fouten.size) console.log('Fouten in de browser:\n' + [...c.fouten].slice(0, 12).join('\n'));
  c?.weg();
}
if (opt('uit')) fs.writeFileSync(opt('uit'), JSON.stringify(uit, null, 1));
stop(0);
