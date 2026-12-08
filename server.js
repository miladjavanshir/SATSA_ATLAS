const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = __dirname;
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8',
  '.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
const port = Number(process.env.PORT || 8099);
http.createServer((req, rep) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    rep.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'}); rep.end('not found'); return;
  }
  rep.writeHead(200, {'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store'});
  fs.createReadStream(file).pipe(rep);
}).listen(port, '0.0.0.0', () => console.log('Local read-only app: http://localhost:' + port));
