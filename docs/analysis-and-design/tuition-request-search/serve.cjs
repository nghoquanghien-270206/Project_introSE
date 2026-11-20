// Local review only: serve public documentation assets, never repository secrets.
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8','.ttf':'font/ttf','.png':'image/png'};
http.createServer(async (req,res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    const target = path.resolve(root, '.' + decodeURIComponent(url.pathname));
    const ext = path.extname(target);
    if (!target.startsWith(root + path.sep) || !types[ext]) {
      res.writeHead(403).end('Forbidden'); return;
    }
    const data=await fs.readFile(target);
    res.writeHead(200, {'Content-Type':types[ext], 'Cache-Control':'no-store'}).end(data);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(8766, '127.0.0.1', () => console.log('Documentation preview: http://127.0.0.1:8766/analysis-and-design/prototype_tuition_request_search.html'));
