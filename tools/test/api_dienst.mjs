// kleine testserver voor de live-functies uit api/: node tools/test/api_dienst.mjs (poort 8400), met CORS; open het spel dan met ?api=http://localhost:8400/api/
import http from 'node:http';
const F = {};
for (const n of ['ov', 'weg', 'weer']) F[n] = await import(new URL('../../api/' + n + '.mjs', import.meta.url));
http
  .createServer(async (q, a) => {
    const n = new URL(q.url, 'http://x').pathname.split('/').filter(Boolean).pop();
    try {
      const f = F[n];
      if (!f) {
        a.writeHead(404);
        a.end();
        return;
      }
      const h = f.GET || f.default;
      const r = await h(new Request('http://localhost:8400' + q.url));
      const b = Buffer.from(await r.arrayBuffer());
      const H = {};
      r.headers.forEach((v, k) => (H[k] = v));
      H['access-control-allow-origin'] = '*';
      a.writeHead(r.status, H);
      a.end(b);
      console.log(new Date().toISOString().slice(11, 19), n, r.status, b.length);
    } catch (e) {
      a.writeHead(500);
      a.end(String(e));
      console.log(n, String(e));
    }
  })
  .listen(8400, () => console.log('klaar'));
