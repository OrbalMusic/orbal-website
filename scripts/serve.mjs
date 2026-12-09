import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('../dist', import.meta.url));
const types = {
  '.html': 'text/html;charset=utf-8', '.css': 'text/css;charset=utf-8', '.js': 'text/javascript;charset=utf-8',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon',
  '.ttf': 'font/ttf', '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.md': 'text/plain;charset=utf-8',
};
const port = Number(process.argv[3] ?? process.env.ORBAL_HOME_PORT ?? 4328);
createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost');
    const path = decodeURIComponent(url.pathname);
    const filename = resolve(root, '.' + (path.endsWith('/') ? path + 'index.html' : path));
    if (!filename.startsWith(root + sep)) return response.writeHead(404).end();
    const info = await stat(filename);
    if (info.isDirectory()) return response.writeHead(308, { Location: url.pathname + '/' + url.search }).end();
    if (!info.isFile()) return response.writeHead(404).end();
    const mime = types[extname(filename)] ?? 'application/octet-stream';
    const headers = {
      'Content-Type': mime,
      'Cache-Control': 'no-cache',
    };
    const range = mime === 'video/mp4' && request.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    const start = range ? Number(range[1]) : 0;
    const end = range && range[2] ? Math.min(Number(range[2]), info.size - 1) : info.size - 1;
    if (start > end) return response.writeHead(416, { 'Content-Range': `bytes */${info.size}` }).end();
    if (mime === 'video/mp4') headers['Accept-Ranges'] = 'bytes';
    if (range) headers['Content-Range'] = `bytes ${start}-${end}/${info.size}`;
    response.writeHead(range ? 206 : 200, { ...headers, 'Content-Length': end - start + 1 });
    if (request.method === 'HEAD') return response.end();
    const stream = createReadStream(filename, { start, end });
    response.on('close', () => stream.destroy());
    stream.pipe(response);
  } catch {
    response.writeHead(404).end();
  }
}).listen(port, '127.0.0.1', () => console.log(`ORBAL Home preview at http://127.0.0.1:${port}/`));
