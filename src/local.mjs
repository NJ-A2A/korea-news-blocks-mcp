import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import api from '../api/index.mjs';

const base = 'http://127.0.0.1:4390';
const assets = new Map([
  ['/', 'text/html'], ['/app.js', 'text/javascript'], ['/style.css', 'text/css'],
  ['/pulse.js', 'text/javascript'], ['/pulse.css', 'text/css'],
  ['/pulse-article.js', 'text/javascript'], ['/pulse-article.css', 'text/css'],
  ['/pulse-map.js', 'text/javascript'], ['/pulse-map.css', 'text/css'],
  ['/llms.txt', 'text/plain'], ['/robots.txt', 'text/plain'], ['/openapi.json', 'application/json'],
]);
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, base);
    if (req.headers.host !== '127.0.0.1:4390' || url.origin !== base) {
      res.writeHead(403).end();
      return;
    }
    const type = assets.get(url.pathname);
    if (type && ['GET', 'HEAD'].includes(req.method)) {
      const file = url.pathname === '/' ? '/index.html' : url.pathname;
      const body = await readFile(new URL('../public' + file, import.meta.url));
      res.writeHead(200, { 'Content-Type': type + '; charset=utf-8' }).end(body);
      return;
    }
    const options = { method: req.method, headers: req.headers };
    if (!['GET', 'HEAD'].includes(req.method)) Object.assign(options, { body: req, duplex: 'half' });
    const result = await api.fetch(new Request(url, options));
    res.writeHead(result.status, Object.fromEntries(result.headers));
    if (result.body) Readable.fromWeb(result.body).pipe(res);
    else res.end();
  } catch {
    res.writeHead(500).end();
  }
}).listen(4390, '127.0.0.1', () => console.log(base));
