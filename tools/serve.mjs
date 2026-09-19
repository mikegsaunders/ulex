#!/usr/bin/env node
/**
 * Serves the repository on localhost, so the example pages and docs can be
 * opened as top-level documents.
 *
 * The published Artifact is for sharing; it runs in a sandboxed, cross-origin
 * frame, which browser tooling cannot see into. Served from here, the same
 * pages are ordinary same-origin documents: their DOM and console are
 * readable, and the relative links between examples and docs work.
 *
 * No dependencies. Bound to 127.0.0.1 only, and a path cannot climb out of
 * the repository.
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, extname, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT ?? 4173);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
                '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
                '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
                '.png': 'image/png', '.md': 'text/plain; charset=utf-8' };

createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/') path = '/examples/gallery.html';
  const file = normalize(join(ROOT, path));
  if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(403).end('forbidden'); return; }
  try {
    const target = (await stat(file)).isDirectory() ? join(file, 'index.html') : file;
    const body = await readFile(target);
    /* No caching, so a rebuilt page is what the next reload shows. */
    res.writeHead(200, { 'content-type': TYPES[extname(target)] ?? 'application/octet-stream',
                         'cache-control': 'no-store' }).end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' }).end(`not found: ${path}`);
  }
}).listen(PORT, '127.0.0.1', () => {
  console.log(`ulex on http://localhost:${PORT}/  (gallery)`);
  console.log(`       http://localhost:${PORT}/docs/  ·  /examples/shell.html  ·  /examples/board.html`);
});
