// Zero-dependency static server for the E2E run: serves the production build with an SPA fallback and renders
// /dynamic-env.json the way the Docker image does (docker/40-dynamic-env.sh), so the production runtime
// configuration is exercised too.  Usage: node e2e/support/serve.mjs <dir> <port>
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const [dir = 'dist/BookStore/browser', port = '3050'] = process.argv.slice(2);
const APP_URL = `http://localhost:${port}`;
const API_URL = 'http://localhost:3051';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
};

const dynamicEnv = JSON.stringify({
  application: { baseUrl: APP_URL },
  oAuthConfig: { issuer: `${API_URL}/`, redirectUri: APP_URL, clientId: 'BookStore_App', requireHttps: false },
  apis: { default: { url: API_URL }, AbpAccountPublic: { url: `${API_URL}/` } },
});

createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url ?? '/', APP_URL).pathname);
  if (path === '/dynamic-env.json') {
    response.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    return response.end(dynamicEnv);
  }
  let file = join(dir, normalize(path).replace(/^[/\\]+/, ''));
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
  } catch {
    // unknown path: a client-side route, or a missing asset
    file = extname(path) ? '' : join(dir, 'index.html');
  }
  try {
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404).end('not found');
  }
}).listen(Number(port), '127.0.0.1', () => console.log(`serving ${dir} on ${APP_URL}`));
