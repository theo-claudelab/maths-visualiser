/**
 * Passes TAPE's answers along, as browsers won't let one site ask another. Reading only: nothing here can change
 * what's saved in TAPE, and what comes back is sealed with a key that only the person's own browser has.
 */
const TAPE = 'https://tape-sigma.vercel.app';
const TAKES: Record<string, string[]> = {
  join: ['join_id', 'label_blob'],
  pull: ['space_id', 'device_id', 'token'],
  rename: ['space_id', 'device_id', 'token', 'target', 'label_blob'],
  leave: ['space_id', 'device_id', 'token'],
};
const SYMBOL = /^[A-Z0-9.\-^=]{1,20}$/;
const answer = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

interface Quote { name?: string; currency?: string; price?: number; prevClose?: number; time?: number; market?: string; type?: string; error?: string }

async function quotes(list: unknown): Promise<Response> {
  if (!Array.isArray(list) || !list.length || list.length > 200 || !list.every((s) => typeof s === 'string' && SYMBOL.test(s))) return answer({ error: 'bad request' }, 400);
  const groups = Array.from({ length: Math.ceil(list.length / 40) }, (_, i) => list.slice(i * 40, i * 40 + 40) as string[]);
  const got = await Promise.all(
    groups.map(async (g) => {
      const r = await fetch(`${TAPE}/api/quotes?symbols=${encodeURIComponent(g.join(','))}`, { headers: { 'user-agent': 'Asyou/1.0' }, signal: AbortSignal.timeout(12_000) });
      if (!r.ok) throw new Error('busy');
      return ((await r.json()) as { quotes: Record<string, Quote> }).quotes;
    }),
  );
  // Without the day's every price, which is most of it
  return answer(Object.fromEntries(Object.entries(Object.assign({}, ...got) as Record<string, Quote>).flatMap(([s, q]) => (q.error || typeof q.price !== 'number' ? [] : [[s, { name: q.name ?? s, currency: q.currency ?? 'USD', price: q.price, before: q.prevClose ?? null, at: q.time ?? null, market: q.market ?? null }]]))));
}

export async function POST(request: Request): Promise<Response> {
  const text = await request.text();
  if (text.length > 8192) return answer({ error: 'too big' }, 413);
  let b: Record<string, unknown> | null;
  try {
    b = JSON.parse(text) as Record<string, unknown> | null;
  } catch {
    return answer({ error: 'bad request' }, 400);
  }
  try {
    if (b?.op === 'quotes') return await quotes(b.symbols);
    const takes = typeof b?.op === 'string' && Object.hasOwn(TAKES, b.op) ? TAKES[b.op] : null;
    if (!b || !takes || !takes.every((k) => typeof b[k] === 'string' && b[k].length <= 800)) return answer({ error: 'bad request' }, 400);
    const r = await fetch(`${TAPE}/api/sync`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'user-agent': 'Asyou/1.0' },
      body: JSON.stringify(Object.fromEntries([['op', b.op], ...takes.map((k) => [k, b[k]])])),
      signal: AbortSignal.timeout(12_000),
    });
    // "No such code" and "this device was removed" are answers; anything else is trouble
    if (!r.ok && r.status !== 404 && r.status !== 401) return answer({ error: 'busy' }, 502);
    return answer(await r.json(), r.status);
  } catch {
    return answer({ error: 'busy' }, 502);
  }
}
