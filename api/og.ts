import { ImageResponse } from '@vercel/og';
import { readFile } from 'node:fs/promises';

// The alphabet, then maths signs (√ ≤ ⁵), then Greek (π)
const FAMILY = ['Inter', 'Inter Signs', 'Inter Greek'];

/** The picture shown when a link is shared: the logo, and the question if the link has one (/api/og?q=…). */
const fonts = Promise.all([
  readFile(new URL('./_fonts/Inter-SemiBold.woff', import.meta.url)),
  readFile(new URL('./_fonts/Inter-SemiBold-ext.woff', import.meta.url)),
  readFile(new URL('./_fonts/Inter-SemiBold-greek.woff', import.meta.url)),
]);

type Node = { type: string; props: Record<string, unknown> };
const el = (type: string, props: Record<string, unknown>, ...children: (Node | string)[]): Node => ({ type, props: { ...props, children: children.length === 1 ? children[0] : children } });
const box = (style: Record<string, unknown>, ...children: (Node | string)[]) => el('div', { style: { display: 'flex', boxSizing: 'border-box', ...style } }, ...children);

const caret = (size: number) =>
  el(
    'svg',
    { width: size, height: (size * 41.5) / 44, viewBox: '10 11.5 44 41.5' },
    el('path', { d: 'M14 49 32 15.5 50 49', fill: 'none', stroke: '#e8e9ee', strokeWidth: 7.5, strokeLinecap: 'round', strokeLinejoin: 'round' }),
    el('rect', { x: 24.5, y: 41.5, width: 15, height: 7.5, rx: 3.75, fill: '#5eead4' }),
  );
const logo = (size: number) => box({ alignItems: 'flex-end' }, caret(size * 0.79), box({ fontSize: size, lineHeight: 1, letterSpacing: '-0.025em', marginLeft: size * 0.03, marginBottom: -size * 0.145 }, 'syou'));

export async function GET(request: Request): Promise<Response> {
  const q = (new URL(request.url).searchParams.get('q') ?? '').replace(/\s+/g, ' ').trim().slice(0, 140);
  const data = await fonts;
  const picture = box(
    {
      width: '100%',
      height: '100%',
      flexDirection: 'column',
      alignItems: q ? 'flex-start' : 'center',
      justifyContent: q ? 'space-between' : 'center',
      padding: 80,
      color: '#e8e9ee',
      backgroundColor: '#0d0e12',
      backgroundImage: 'radial-gradient(circle at 50% -10%, rgba(139,140,248,0.32), rgba(13,14,18,0) 65%)',
      fontFamily: FAMILY.join(', '),
    },
    logo(q ? 64 : 150),
    ...(q
      ? [
          box(
            { width: '100%', alignItems: 'center', border: '3px solid rgba(139,140,248,0.6)', borderRadius: 48, backgroundColor: '#16181e', padding: '44px 52px', fontSize: q.length > 80 ? 44 : q.length > 40 ? 56 : q.length > 22 ? 72 : 88, lineHeight: 1.2 },
            q,
          ),
          box({ fontSize: 34, color: '#9097a5' }, 'See the answer, as you type.'),
        ]
      : [box({ fontSize: 44, color: '#9097a5', marginTop: 56 }, 'What do you want to know?')]),
  );
  return new ImageResponse(picture as never, {
    width: 1200,
    height: 630,
    fonts: data.map((d, i) => ({ name: FAMILY[i], data: d, weight: 600 as const, style: 'normal' as const })),
    headers: { 'cache-control': 'public, max-age=86400, s-maxage=31536000' },
  });
}
