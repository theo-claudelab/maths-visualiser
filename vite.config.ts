import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

/** Writes sw.js: src/sw.js with the list of files to keep for working offline. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      // Fonts come in several formats and alphabets; every browser here uses woff2, and only a few alphabets matter
      const files = Object.keys(bundle)
        .filter((f) => /\.(js|css|woff2)$/.test(f) && !/inter-(cyrillic|vietnamese)/.test(f))
        .map((f) => `/${f}`);
      const keep = ['/', '/icon.svg', '/icon-192.png', '/manifest.webmanifest', ...files];
      const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
      const version = createHash('sha256').update(keep.join() + html).digest('hex').slice(0, 10);
      const source = readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8').replace('__VERSION__', version).replace('__FILES__', JSON.stringify(keep));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

/** Runs the functions in api/ while developing, like Vercel does when it's live. */
function functions(): Plugin {
  return {
    name: 'functions',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api', (req, res, next) => {
        const name = /^\/([a-z]+)(?=\?|$)/.exec(req.url ?? '')?.[1];
        if (!name) return next();
        void (async () => {
          const mod = await server.ssrLoadModule(`/api/${name}.ts`);
          const run = mod[req.method ?? 'GET'] as ((r: Request) => Promise<Response>) | undefined;
          if (!run) return void res.writeHead(405).end();
          const body: Uint8Array[] = [];
          for await (const part of req) body.push(part as Uint8Array);
          const out = await run(new Request(`http://localhost/api${req.url}`, { method: req.method, headers: { 'content-type': req.headers['content-type'] ?? '', 'x-forwarded-for': '127.0.0.1' }, ...(body.length && { body: Buffer.concat(body) }) }));
          res.writeHead(out.status, Object.fromEntries(out.headers)).end(Buffer.from(await out.arrayBuffer()));
        })().catch(next);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), offline(), functions()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: { chunkSizeWarningLimit: 1000 },
  test: {
    include: ['src/**/*.test.ts'],
  },
});
