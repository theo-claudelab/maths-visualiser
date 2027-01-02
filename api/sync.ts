import { getCache } from '@vercel/functions';
import { createHash } from 'node:crypto';
import { read, remove, write } from './_store.js';

/**
 * Keeping devices in step. What's stored is encrypted before it gets here, under a name worked out from a code that
 * never does, so this only ever passes along a locked box. The id goes in the body to keep it out of any logs.
 */
const MOST = 600_000;
const answer = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

const path = (id: string) => `sync/${id}`;

/** A rough limit on how much one address can do, so nobody fills the store. */
async function tooMany(request: Request, op: string): Promise<boolean> {
  const from = createHash('sha256').update(request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? '').digest('hex').slice(0, 16);
  const [most, seconds] = op === 'create' ? [12, 86_400] : op === 'write' ? [30, 600] : [60, 600];
  const key = `${op}:${from}:${Math.floor(Date.now() / 1000 / seconds)}`;
  const cache = getCache({ namespace: 'sync' });
  const n = Number((await cache.get(key)) ?? 0) + 1;
  await cache.set(key, n, { ttl: seconds });
  return n > most;
}

export async function POST(request: Request): Promise<Response> {
  const text = await request.text();
  if (text.length > MOST + 500) return answer({ error: 'too big' }, 413);
  let b: { op?: unknown; id?: unknown; data?: unknown; tag?: unknown };
  try {
    b = JSON.parse(text) as typeof b;
  } catch {
    return answer({ error: 'bad request' }, 400);
  }
  if (!b || typeof b.id !== 'string' || !/^[\da-f]{32}$/.test(b.id)) return answer({ error: 'bad request' }, 400);
  try {
    if (b.op === 'read') {
      if (await tooMany(request, 'read')) return answer({ error: 'slow down' }, 429);
      const got = await read(path(b.id));
      return answer(got === 'gone' ? { data: null, deleted: true } : got ? { data: got.text, tag: got.tag } : { data: null });
    }
    if (b.op === 'write' && typeof b.data === 'string' && /^[\w+/=]+$/.test(b.data) && (b.tag === undefined || (typeof b.tag === 'string' && b.tag.length < 200))) {
      if (await tooMany(request, b.tag ? 'write' : 'create')) return answer({ error: 'slow down' }, 429);
      const tag = await write(path(b.id), b.data, (b.tag as string | undefined) ?? null);
      return tag ? answer({ tag }) : answer({ error: 'changed' }, 409);
    }
    if (b.op === 'delete') {
      if (await tooMany(request, 'write')) return answer({ error: 'slow down' }, 429);
      await remove(path(b.id));
      return answer({ ok: true });
    }
    return answer({ error: 'bad request' }, 400);
  } catch (e) {
    console.error('sync', b.op, e instanceof Error ? e.message.slice(0, 120) : 'failed');
    return answer({ error: 'busy' }, 503);
  }
}
