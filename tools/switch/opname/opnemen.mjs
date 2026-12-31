#!/usr/bin/env node
// Neemt een stad op voor de lichte stand van de Switch: loopt de stad af in de kleine tekenaar en schrijft weg wat er staat.
//   node tools/switch/opname/opnemen.mjs <stad> --uit <map> [--stap 125] [--vak x0,z0,x1,z1] [--sec 0]
// Met --los ja alleen de losse dingen (lucht, voertuigen); die hoeven maar één keer.
// Met --rij ja de sporen, trams, treinen, karts en kartbanen van deze stad, in dezelfde map als de stad zelf.
// Een map die er al is wordt aangevuld: na een onderbreking gaat het verder waar het was. Daarna: pakken.mjs.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { opent } from './chroom.mjs';
import { treindienst } from './treindienst.mjs';

const HIER = path.dirname(fileURLToPath(import.meta.url)),
  A = process.argv.slice(2),
  O = {},
  los = [];
for (let i = 0; i < A.length; i++) A[i].startsWith('--') ? (O[A[i].slice(2)] = A[++i]) : los.push(A[i]);
const stad = los[0];
if (!/^[a-z0-9-]+$/.test(stad || '') || !O.uit) {
  console.error('node tools/switch/opname/opnemen.mjs <stad> --uit <map> [--stap 125] [--vak x0,z0,x1,z1] [--sec 0]');
  process.exit(2);
}
const UIT = path.resolve(O.uit),
  STAP = +O.stap || 125,
  tot = O.sec ? Date.now() + O.sec * 1000 : Infinity,
  SOORT = new Set(['rij', 'plaat', 'programma', 'ding', 'veel', 'hoogte', 'dek', 'klas', 'top', 'muur', 'los']);
fs.mkdirSync(UIT, { recursive: true });
// alles achter elkaar in één bestand, met per stuk een regel in de lijst: duizenden losse bestandjes zijn traag op een externe schijf
const berg = path.join(UIT, 'berg.bin'),
  lijst = path.join(UIT, 'berg.jsonl');
let plaats = fs.existsSync(berg) ? fs.statSync(berg).size : 0;
const logboek = path.join(UIT, 'plekken.jsonl'),
  gehad = new Set(fs.existsSync(logboek) ? fs.readFileSync(logboek, 'utf8').split('\n').filter(Boolean).map(r => JSON.parse(r).k) : []);
let bytes = 0;
const schrijver = http.createServer((q, r) => {
  r.setHeader('access-control-allow-origin', '*');
  const [pad, extra] = q.url.split('?'),
    [, soort, id] = pad.split('/');
  if (q.method !== 'POST' || !SOORT.has(soort) || !/^[\w-]{1,40}$/.test(id)) return ((r.statusCode = 400), r.end());
  const L = [];
  q.on('data', d => L.push(d));
  q.on('end', () => {
    const heel = Buffer.concat(L),
      b = deflateSync(heel, { level: 1 });
    bytes += b.length;
    fs.appendFileSync(berg, b);
    fs.appendFileSync(lijst, JSON.stringify({ s: soort, id, van: plaats, n: b.length, heel: heel.length, ...(extra && { kop: JSON.parse(decodeURIComponent(extra)) }) }) + '\n');
    plaats += b.length;
    r.end('ok');
  });
});
await new Promise(r => schrijver.listen(0, '127.0.0.1', r));
const pS = schrijver.address().port,
  pW = 20000 + (process.pid % 20000),
  web = spawn(process.execPath, [path.join(HIER, '../../serve.mjs'), String(pW)], { stdio: 'ignore' });
for (let i = 0; i < 100; i++) {
  if (await fetch(`http://localhost:${pW}/index.html`).then(r => r.ok, () => 0)) break;
  await new Promise(r => setTimeout(r, 100));
}
// de maat van een plaat staat na het krimpen nergens meer: meeschrijven als hij gemaakt wordt
const vooraf = `globalThis.OPNAME='http://127.0.0.1:${pS}';(()=>{const M=globalThis.PLAATMAAT=new Map(),P=WebGL2RenderingContext.prototype,B=new Map();let e=0;
const w=(n,f)=>{const o=P[n];P[n]=function(...a){f.call(this,a);return o.apply(this,a)}};
w('activeTexture',a=>{e=a[0]});w('bindTexture',a=>{B.set(e+':'+a[0],a[1])});
const nu=d=>B.get(e+':'+(d>=34069&&d<=34074?34067:d));
w('texStorage2D',a=>{const t=nu(a[0]);t&&M.set(t,[a[3],a[4],0,a[2]])});w('texStorage3D',a=>{const t=nu(a[0]);t&&M.set(t,[a[3],a[4],a[5],a[2]])});
w('texImage2D',a=>{const t=nu(a[0]);if(t&&!a[1]&&a.length>=9)M.set(t,[a[3],a[4],0,a[2]])});})()`;
let sp;
const stop = async c => {
  await sp?.dicht();
  web.kill();
  process.exit(c);
};
process.on('SIGINT', () => stop(130));
process.on('SIGTERM', () => stop(143));
try {
  sp = await opent(`http://localhost:${pW}/?stad=${stad}&q=zuinig&gl&plat&snel&droog`, vooraf, { fout: t => console.error('  spel:', String(t).slice(0, 300)) });
  await sp.wacht('window.ready>0');
  const inf = await sp.doe(`(async()=>{NG.start?.();NG.live.aan=false;NG.setWeather('helder',true);NG.setSeason?.('zomer');NG.G.hour=13;NG.G.nabij=240;
   const [P,C,N]=await Promise.all([import(new URL('./switchopname.js',location.href)).catch(()=>null),import(new URL('./engine/kern/core.js',location.href)),import(new URL('./engine/wereld/nature.js',location.href))]);
   globalThis.OC=C;globalThis.ON=N;return {geb:C.GEB,zelfde:C.U===NG.U,mod:!!P}})()`);
  if (!inf.zelfde) throw new Error('andere kopie van de engine geladen');
  const code = fs.readFileSync(path.join(HIER, 'pagina.js'), 'utf8').replace(/^export /gm, '');
  await sp.doe(`globalThis.OP=(()=>{${code}\nreturn {plek,strooi,veelAf,bomen,tegels,gedeeld,klaar,ding,plaatVan,lucht,wagens,mensen,trams,cabine,karts,treinen}})(),0`);
  if (O.los) {
    await new Promise(r => setTimeout(r, 5000));
    const u = await sp.doe(`(async()=>{const l=await OP.lucht(),[W,T3,Me,F,Geo]=await Promise.all(['./engine/leven/wagens.js','three','./engine/leven/mensen.js','./engine/leven/mens/figuren.js','./engine/bouw/geo.js'].map(n=>import(n[0]=='.'?new URL(n,location.href):n)));
      const g=OP.gedeeld();return {lucht:l,wagens:await OP.wagens(W,T3,Geo.TYPES),mensen:await OP.mensen(Me,F,W,Geo.TYPES),g}})()`);
    fs.writeFileSync(path.join(UIT, 'los.json'), JSON.stringify(u));
    console.log('lucht', u.lucht.map(q => [q.sleutel, q.naam, q.volgt, q.n, q.meng, q.orde]).join(' | '));
    console.log(u.wagens.map(q => `${q.n}:${q.K.map(k => k.k + '/' + k.L.length).join(',')}`).join(' '));
    console.log(u.mensen.rijen, 'houdingen', u.mensen.uit.map(f => `${f.n} ${f.L.map(l => l?.n)} ${Object.values(f.pas).map(v => v.toFixed(2))}`).join(' | '));
    await stop(0);
  }
  if (O.rij) {
    const u = await sp.doe(`(async()=>{const [TR,V,R,C]=await Promise.all(['ov/tram','ov/tramvorm','ov/rijlijn','kern/core'].map(n=>import(new URL('./engine/'+n+'.js',location.href))));
      const s=R.tracks[0]?.st[1]||R.tracks[0]?.st[0];if(s){const q=R.tp(R.tracks[0],s.s-20);NG.place(q[0]+8,q[2],0);await NG.stroomKlaar(q[0],q[2]);await new Promise(r=>setTimeout(r,4000));}
      const tram=await OP.trams(TR,V,R);if(tram)tram.cabine=await OP.cabine(await import(new URL('./engine/ov/cabine.js',location.href)),await import('three'));const [KM,KB]=await Promise.all(['kartmodel','kartbaan'].map(n=>import(new URL('./spellen/kart/'+n+'.js',location.href))));
      return {tram,kart:await OP.karts(KM,KB,C)}})()`);
    const T = await sp.doe(`import(new URL('./engine/spoor/soorten.js',location.href)).then(({TYPE})=>Object.fromEntries(['dubbeldekker','sprinter'].map(n=>{const {kop,mid,draai,deelt,hoog,diep,nr}=TYPE[n];return [n,{kop,mid,draai,deelt:!!deelt,hoog,diep,nr}]})))`),
      D = treindienst(path.join(HIER, '../../../game/steden', stad), T);
    if (D) {
      const M = await sp.doe(`(async()=>{const [TR,BK,BV,CA,T3]=await Promise.all(['./engine/ov/trein.js','./engine/spoor/bakken.js','./engine/spoor/bak.js','./engine/spoor/cabine.js','three'].map(n=>import(n[0]=='.'?new URL(n,location.href):n)));
        const s=TR.spoornet().sporen[0].p[0];NG.place(s.x+8,s.z,0);await NG.stroomKlaar(s.x,s.z);await new Promise(r=>setTimeout(r,2500));
        return OP.treinen(TR,BK,BV,CA,T3,${JSON.stringify({ regels: D.regels, types: Object.keys(T) })})})()`);
      u.trein = { ...D, maten: T, ...M };
      console.log('treinen', D.diensten.length, 'ritten', D.ritten.map(r => r.naam).join(' | '), M.types.map(l => l.map(d => d?.n).join()).join(' / '), 'stel', M.stel.map(d => d?.n).join(), 'overwegen', M.over.length, 'cabine', M.cabine.map(d => d?.n).join());
    }
    fs.writeFileSync(path.join(UIT, 'rij.json'), JSON.stringify(u));
    console.log('trams', u.tram?.spoor.map(t => `${t.nr} ${t.naar} ${t.st.length}`).join(' | '), u.tram?.soorten.map(l => l.map(q => `${q.glas}:${q.d?.n}`).join()).join(' / '));
    console.log('cabine', u.tram?.cabine?.map(d => d?.n).join());
    console.log('karts', u.kart?.romp.map(l => l.map(d => d?.n).join('+')).join(' '), u.kart?.los.map(d => d?.n).join(), u.kart?.banen.map(b => `${b.naam} ${Math.round(b.L)} m, mist ${b.mist}, ${b.dingen.length} dingen, ${b.munt.length} munten`).join(' | '));
    await stop(0);
  }
  const g = inf.geb,
    V = O.vak ? O.vak.split(',').map(Number) : [g.x, g.z, g.x + g.w, g.z + g.h],
    P = [];
  for (let z = V[1] + STAP / 2, r = 0; z < V[3]; z += STAP, r++) {
    const R = [];
    for (let x = V[0] + STAP / 2; x < V[2]; x += STAP) R.push([x, z]);
    P.push(...(r & 1 ? R.reverse() : R));
  }
  const goed = await sp.doe(`${JSON.stringify(P)}.map(p=>OC.rand(p[0],p[1])>-60?1:0)`),
    L = P.filter((p, i) => goed[i] && !gehad.has(p.join()));
  console.log(`${stad}: ${P.length} plekken, ${L.length} nog te doen`);
  await new Promise(r => setTimeout(r, 4000));
  const t0 = Date.now();
  let n = 0,
    af = true;
  for (const [x, z] of L) {
    if (Date.now() > tot) {
      af = false;
      break;
    }
    const u = await sp.doe(`(async()=>{const y=OC.terrain(${x},${z});NG.place(${x},${z},0);await NG.stroomKlaar(${x},${z});
      let s='';for(let i=0;i<14;i++){await new Promise(r=>setTimeout(r,120));const m=NG.G.R.scene.children.length+'|'+NG.G.R.snel.n;if(m===s&&i>3)break;s=m;}
      for(let a=-1;a<2;a+=2)for(let b=-1;b<2;b+=2)await OP.bomen(${x}+a*31,${z}+b*31,ON);ON.updateNature(${x},${z});
      const t=OP.tegels(OC),r=await OP.plek(${x},${z});OP.strooi();return {...r,t}})()`);
    fs.appendFileSync(logboek, JSON.stringify({ k: `${x},${z}`, x, z, zien: u.zien }) + '\n');
    if (++n % 10 === 0) console.log(`${n}/${L.length} ${((Date.now() - t0) / n / 1000).toFixed(2)} s per plek, ${(bytes / 1e6).toFixed(0)} MB, nieuw ${u.nieuw}`);
  }
  // wat de hele stad deelt
  const vast = await sp.doe(`(async()=>{NG.G.hour=13;await new Promise(r=>setTimeout(r,900));const g=OP.gedeeld(),v=await OP.veelAf();await OP.klaar();
   const N=OC.net||(await import(new URL('./engine/wereld/net.js',location.href))).net;
   return {g,v,geb:OC.GEB,tegels:[...OC.TG.keys()].length,namen:N.names,E:N.E.map(e=>({a:e.a,b:e.b,k:e.k,o:e.o,n:e.n,p:e.p.map(q=>q.map(v=>+v.toFixed(2)))})),
   stand:{x:NG.pl.x,z:NG.pl.z}}})()`);
  fs.writeFileSync(path.join(UIT, 'dag.json'), JSON.stringify(vast.g));
  fs.writeFileSync(path.join(UIT, 'net.json'), JSON.stringify({ geb: vast.geb, namen: vast.namen, E: vast.E }));
  console.log(af ? 'KLAAR' : 'NOG NIET AF', n, 'plekken,', (bytes / 1e6).toFixed(0), 'MB, soorten', vast.v);
  await stop(af ? 0 : 3);
} catch (e) {
  console.error(e);
  await stop(1);
}
