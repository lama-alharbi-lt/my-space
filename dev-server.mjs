// خادم محلي بسيط: يعرض مجلد site فقط، على هذا الجهاز فقط
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join, extname, normalize, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('./site/', import.meta.url));
const types = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.webmanifest':'application/manifest+json'};
createServer(async (req, res) => {
  try {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = normalize(join(root, p === '/' ? 'index.html' : p));
    if (!file.startsWith(root.endsWith(sep) ? root : root + sep)) throw 0;
    const body = await readFile(file);
    res.writeHead(200, {'content-type': (types[extname(file)] || 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-store'}).end(body);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(4173, '127.0.0.1', () => console.log('http://localhost:4173'));
