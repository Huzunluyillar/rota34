// Belirli anların karelerini PNG olarak alır: node preview.js out_dir t1 t2 ...
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const WEB = path.join(__dirname, '..', 'web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(WEB, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const port = srv.address().port;
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  pg.on('console', m => console.log('console:', m.text())); pg.on('pageerror', e => console.log('PAGEERROR:', e.message));
  await pg.goto(`http://127.0.0.1:${port}/index.html`); await pg.waitForFunction(() => window.READY === true, null, { timeout: 60000 });
  const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
  for (const t of process.argv.slice(3)) { await pg.evaluate(t => window.renderAt(t), parseFloat(t)); await pg.screenshot({ path: `${out}/t_${parseFloat(t).toFixed(2).padStart(6, '0')}.jpg`, type: 'jpeg', quality: 85 }); }
  await b.close(); srv.close();
});
