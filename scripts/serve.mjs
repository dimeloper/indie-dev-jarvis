import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = new URL('../', import.meta.url);
// Files in JARVIS_OVERLAY are served in place of the same paths in app/.
const overlay = process.env.JARVIS_OVERLAY ? pathToFileURL(resolve(process.env.JARVIS_OVERLAY) + '/') : null;
const contentTypes = {
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'application/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8',
  jpg: 'image/jpeg',
  png: 'image/png',
  woff2: 'font/woff2'
};

async function readPublicFile(path) {
  if (overlay) {
    try {
      return await readFile(new URL(path.slice(1), overlay));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  if (path === '/config.js') {
    try {
      return await readFile(new URL('config.local.js', root));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  const file = path === '/data.json' ? 'data.local.json' : 'app' + path;
  return readFile(new URL(file, root));
}

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 8080);
const allowLanFeed = host !== '127.0.0.1' && host !== 'localhost' && host !== '::1';
const server = createServer(async (request, response) => {
  try {
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const pathname = new URL(request.url, 'http://localhost').pathname;
    const path = pathname === '/' ? '/index.html' : pathname;
    const assets = /^\/assets\/[a-z0-9-]+\.(jpg|png|woff2)$/;
    const pages = new Set(['/index.html', '/config.js', '/demo.js', '/display.js', '/overview.js',
      '/display.css', '/overview.css', '/icon.png', '/data.json']);
    if (!pages.has(path) && !assets.test(path)) {
      response.writeHead(404).end();
      return;
    }
    const bytes = await readPublicFile(path);
    response.writeHead(200, {
      'Content-Type': contentTypes[path.split('.').pop()],
      'Content-Length': bytes.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...(path === '/data.json' && allowLanFeed ? { 'Access-Control-Allow-Origin': '*' } : {})
    });
    response.end(request.method === 'HEAD' ? undefined : bytes);
  } catch (error) {
    response.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
  }
});

server.listen(port, host, () => {
  console.log('Indie Dev Jarvis listening at http://' + host + ':' + server.address().port);
});
