import { getCache } from '@vercel/functions';
import { createHash } from 'node:crypto';
import { read, remove, write } from './_store.js';

/**
 * Shared boards. Like sync, what's on one is locked before it gets here, under a name worked out from a code that isn't
 * sent, so this only passes along a locked box.
 *
 * People with a board open ask for it every few seconds, which would use up the store's free plan in no time. So those
 * are answered from the cache, and only changes go to the store.
 */
const MOST = 300_000;
interface Box { data: string; v: number }
const answer = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const cache = () => getCache({ namespace: 'board-2' });
const path = (id: string) => `boards/${id}`;
/** Short, in case an old one ever lands in the cache after a new one. */
const TTL = 300;
type Found = Box | 'none' | 'gone';
const hold = (id: string, x: Found) => cache().set(`box:${id}`, x, { ttl: x === 'none' ? 30 : TTL });
async function fromStore(id: string): Promise<Found> {
  const f = await read(path(id));
  const x: Found = f === 'gone' ? 'gone' : f ? { data: f.text, v: Number(f.tag) } : 'none';
  await hold(id, x);
  return x;
}
const nothing = (x: 'none' | 'gone') => ({ v: 0, data: null, ...(x === 'gone' && { deleted: true }) });
async function tooMany(request: Request, op: string): Promise<boolean> {
  const from = createHash('sha256').update(request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? '').digest('hex').slice(0, 16);
  const [most, seconds] = op === 'new' ? [15, 86_400] : op === 'write' ? [400, 600] : [4000, 600];
  const key = `${op}:${from}:${Math.floor(Date.now() / 1000 / seconds)}`;
  const n = Number((await cache().get(key)) ?? 0) + 1;
  await cache().set(key, n, { ttl: seconds });
  return n > most;
}

export async function POST(request: Request): Promise<Response> {
  const text = await request.text();
  if (text.length > MOST + 500) return answer({ error: 'too big' }, 413);
  let b: { op?: unknown; id?: unknown; data?: unknown; v?: unknown; seen?: unknown };
  try {
    b = JSON.parse(text) as typeof b;
  } catch {
    return answer({ error: 'bad request' }, 400);
  }
  if (!b || typeof b.id !== 'string' || !/^[\da-f]{32}$/.test(b.id)) return answer({ error: 'bad request' }, 400);
  const { id } = b;
  try {
    if (await tooMany(request, b.op === 'write' ? (b.v === 0 ? 'new' : 'write') : 'read')) return answer({ error: 'slow down' }, 429);
    if (b.op === 'read' || b.op === 'keep') {
      const now = ((await cache().get(`box:${id}`)) as Found | null | undefined) ?? (await fromStore(id));
      if (typeof now === 'string') return answer(nothing(now));
      return answer(b.seen === now.v || b.op === 'keep' ? { v: now.v } : { v: now.v, data: now.data });
    }
    if (b.op === 'write' && typeof b.data === 'string' && /^[\w+/=]+$/.test(b.data) && typeof b.v === 'number') {
      const v = Math.max(Date.now(), b.v + 1);
      if (!(await write(path(id), b.data, b.v ? String(b.v) : null, String(v)))) {
        // Someone else saved since: here's theirs, to put together with yours
        const now = await fromStore(id);
        return answer({ error: 'changed', ...(typeof now === 'string' ? nothing(now) : now) }, 409);
      }
      await hold(id, { data: b.data, v });
      return answer({ v });
    }
    if (b.op === 'delete') {
      await remove(path(id));
      await hold(id, 'gone');
      return answer({ ok: true });
    }
    return answer({ error: 'bad request' }, 400);
  } catch (e) {
    console.error('board', b.op, e instanceof Error ? e.message.slice(0, 120) : 'failed');
    return answer({ error: 'busy' }, 503);
  }
}
