import qrcode from 'qrcode-generator';
import { useMemo } from 'react';
import { useAsk } from '@/core/ask';
import { AnswerLayout } from '@/core/ui/Answer';
import { useFlash } from '@/core/ui/fields';
import { Button, Panel } from '@/core/ui/primitives';
import { contents, qrQuestion } from '../logic/qr';
import type { QrQuery } from '../logic/qr';

// Accents and emoji, not just the Latin alphabet
qrcode.stringToBytes = (s: string) => [...new TextEncoder().encode(s)];
const QUIET = 4; // the blank edge scanners need

function draw(text: string): { size: number; path: string } | null {
  try {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    let path = '';
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        if (!qr.isDark(y, x)) continue;
        let w = 1;
        while (x + w < n && qr.isDark(y, x + w)) w++;
        path += `M${x + QUIET} ${y + QUIET}h${w}v1h-${w}z`;
        x += w;
      }
    return { size: n + 2 * QUIET, path };
  } catch {
    return null; // too long
  }
}
const markup = (c: { size: number; path: string }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${c.size} ${c.size}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${c.size}v${c.size}H0z"/><path d="${c.path}"/></svg>`;

function png({ size, path }: { size: number; path: string }): Promise<Blob | null> {
  const k = Math.ceil(1024 / size);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * k;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(k, k);
  ctx.fillStyle = '#000';
  ctx.fill(new Path2D(path));
  return new Promise((done) => canvas.toBlob(done, 'image/png'));
}
function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function QrScene({ problem: { text } }: { problem: QrQuery }) {
  const ask = useAsk();
  const [copied, flash] = useFlash();
  const holds = contents(text || 'asyou.vercel.app');
  const code = useMemo(() => draw(holds), [holds]);
  const copy = async () => {
    const blob = code && (await png(code));
    if (blob) await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(flash, () => {});
  };
  return (
    <AnswerLayout>
      <Panel>
        <input
          aria-label="What the code says"
          value={text}
          placeholder="A web address, or any words"
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          onChange={(e) => ask(qrQuestion(e.target.value))}
          className="h-12 w-full rounded-2xl border border-line bg-surface-2/60 px-4 outline-none placeholder:text-muted focus:border-accent/60 focus:ring-4 focus:ring-accent/10"
        />
        {code ? (
          <svg viewBox={`0 0 ${code.size} ${code.size}`} role="img" aria-label={`QR code for ${holds}`} shapeRendering="crispEdges" className="mx-auto mt-5 block w-full max-w-72 rounded-2xl bg-white">
            <path key={code.size} d={code.path} fill="#000" className="wipe" />
          </svg>
        ) : (
          <p role="alert" className="py-16 text-center text-warn">That's too long for a QR code. Try something shorter.</p>
        )}
        <p className="mt-3 text-center text-sm break-words text-muted">{code && (text ? `Opens or shows: ${holds}` : 'This one opens Asyou')}</p>
        {code && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button variant="primary" onClick={() => void png(code).then((b) => b && save(b, 'qr-code.png'))}>Save picture</Button>
            {'ClipboardItem' in window && <Button onClick={() => void copy()}>{copied ? 'Copied' : 'Copy'}</Button>}
            <Button onClick={() => save(new Blob([markup(code)], { type: 'image/svg+xml' }), 'qr-code.svg')}>Save for print (SVG)</Button>
          </div>
        )}
      </Panel>
      <p className="text-center text-xs text-muted">Made on this device. It never expires, and nobody tracks who scans it.</p>
    </AnswerLayout>
  );
}
