import { del, get, put } from '@vercel/blob';
import { getCache } from '@vercel/functions';
import { createHash } from 'node:crypto';

/**
 * Shared boards. Like sync, what's on one is locked before it gets here, under a name worked out from a code that isn't
 * sent, so this only passes along a locked box.
 *
 * People with a board open ask for it every few seconds, which would use up the store's free plan in no time. So the
 * box lives in the cache, and goes to the store now and then. If the cache lets go of it in between, the devices that
 * have it open send back whatever's missing (they put copies together themselves).
 */
const MOST = 300_000;
const KEEP_EVERY = 3 * 60_000;
interface Box { data: string; v: number; /** When it last went to the store, and whether it's changed since. */ kept: number; changed: boolean }
const answer = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const cache = () => getCache({ namespace: 'board' });
const path = (id: string) => `boards/${id}`;
const TTL = 24 * 3600;

const local = new Map<string, string>();
async function fromStore(id: string): Promise<Box | null> {
  const text = process.env.VERCEL ? await get(path(id), { access: 'private', useCache: false }).then((r) => (r?.statusCode === 200 ? new Response(r.stream).text() : null)) : (local.get(id) ?? null);
  if (!text) return null;
  const { data, v } = JSON.parse(text) as { data: string; v: number };
  return { data, v, kept: Date.now(), changed: false };
}
async function toStore(id: string, b: Box): Promise<Box> {
  const text = JSON.stringify({ data: b.data, v: b.v });
  if (process.env.VERCEL) await put(path(id), text, { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
  else local.set(id, text);
  return { ...b, kept: Date.now(), changed: false };
}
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
    const set = (x: Box) => cache().set(`box:${id}`, x, { ttl: TTL });
    let box = ((await cache().get(`box:${id}`)) as Box | 'none' | null | undefined) ?? null;
    if (!box) {
      box = await fromStore(id);
      // Remember that there isn't one, so asking for it again and again costs nothing
      await cache().set(`box:${id}`, box ?? 'none', { ttl: box ? TTL : 60 });
    }
    const now: Box | null = box === 'none' ? null : box;
    if (b.op === 'read' || b.op === 'keep') {
      if (now?.changed && Date.now() - now.kept > (b.op === 'keep' ? 20_000 : KEEP_EVERY)) await set(await toStore(id, now));
      if (!now) return answer({ v: 0 });
      return answer(b.seen === now.v || b.op === 'keep' ? { v: now.v } : { v: now.v, data: now.data });
    }
    if (b.op === 'write' && typeof b.data === 'string' && /^[\w+/=]+$/.test(b.data) && typeof b.v === 'number') {
      // Someone else saved since: here's theirs, to put together with yours
      if (b.v !== (now?.v ?? 0)) return answer({ error: 'changed', v: now?.v ?? 0, data: now?.data ?? null }, 409);
      let next: Box = { data: b.data, v: Math.max(Date.now(), (now?.v ?? 0) + 1), kept: now?.kept ?? 0, changed: true };
      if (Date.now() - next.kept > KEEP_EVERY) next = await toStore(id, next);
      await set(next);
      return answer({ v: next.v });
    }
    if (b.op === 'delete') {
      if (process.env.VERCEL) await del(path(id));
      else local.delete(id);
      await cache().set(`box:${id}`, 'none', { ttl: 3600 });
      return answer({ ok: true });
    }
    return answer({ error: 'bad request' }, 400);
  } catch (e) {
    console.error('board', b.op, e instanceof Error ? e.name : 'failed');
    return answer({ error: 'busy' }, 503);
  }
}
