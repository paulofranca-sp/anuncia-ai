/* Servidor estático mínimo — só para teste local do Anuncia aí. */
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const PORT = process.env.PORT || 8137;
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  let arquivo = path.join(ROOT, url === '/' ? 'index.html' : url);

  if (!arquivo.startsWith(ROOT)) { res.writeHead(403); return res.end('403'); }

  fs.readFile(arquivo, (err, data) => {
    if (err) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arquivo)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(PORT, () => console.log('Anuncia aí em http://localhost:' + PORT));
