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

export default defineConfig({
  plugins: [react(), tailwindcss(), offline()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: { chunkSizeWarningLimit: 1000 },
  test: {
    include: ['src/**/*.test.ts'],
  },
});
