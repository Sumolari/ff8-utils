// Serves the static build in dist/ for the end-to-end tests, as the production web server does:
// the file of the path, else the path with ".html". A path that is a directory is not served.
import { readFile, stat } from 'node:fs/promises';
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

const ROOT = resolve(import.meta.dirname, '../dist');
const PORT = Number(process.env.PORT ?? 3100);

const CONTENT_TYPES: Record<string, string> = {
  '.avif': 'image/avif',
  '.css': 'text/css; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

async function isFile(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

async function findFile(pathname: string): Promise<string | undefined> {
  const path = resolve(ROOT, `.${decodeURIComponent(pathname)}`);
  if (path !== ROOT && !path.startsWith(ROOT + sep)) return undefined;
  if (await isFile(path)) return path;
  if (await isFile(`${path}.html`)) return `${path}.html`;
  return undefined;
}

async function respond(
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const { pathname } = new URL(request.url ?? '/', 'http://localhost');
  const file = await findFile(pathname);
  const status = file ? 200 : 404;
  const notFoundPage = join(ROOT, '404.html');
  const path =
    file ?? ((await isFile(notFoundPage)) ? notFoundPage : undefined);
  if (!path) {
    response.writeHead(status);
    response.end();
    return;
  }
  const body = await readFile(path);
  response.writeHead(status, {
    'Content-Type': CONTENT_TYPES[extname(path)] ?? 'application/octet-stream',
  });
  response.end(body);
}

createServer((request, response) => {
  respond(request, response).catch(() => {
    response.writeHead(500);
    response.end();
  });
}).listen(PORT, 'localhost');
