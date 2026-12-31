import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { withPreview } from '../middleware';

it('a shared link says what was asked, safely', () => {
  const page = readFileSync('index.html', 'utf8');
  expect(page).toContain('content="Asyou"'); // how middleware.ts knows it's ours
  const out = withPreview(page, '"><script>x</script> $& √72', 'https://a.b');
  expect(out).toContain('<title>&quot;&gt;&lt;script&gt;x&lt;/script&gt; $&amp; √72 · Asyou</title>');
  expect(out).toContain('content="https://a.b/api/og?q=%22%3E%3Cscript');
  expect(out).not.toContain('<script>x');
});
