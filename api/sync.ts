import { BlobPreconditionFailedError, del, get, put } from '@vercel/blob';
import { getCache } from '@vercel/functions';
import { createHash } from 'node:crypto';

/**
 * Keeping devices in step. What's stored is encrypted before it gets here, under a name worked out from a code that
 * never does, so this only ever passes along a locked box. The id goes in the body to keep it out of any logs.
 */
const MOST = 600_000;
const answer = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

interface Store {
  read(id: string): Promise<{ data: string; tag: string } | null>;
  /** Null when someone else has saved since `tag`, or there's already one and no tag was given. */
  write(id: string, data: string, tag: string | null): Promise<string | null>;
  remove(id: string): Promise<void>;
}
const path = (id: string) => `sync/${id}`;
const blobs: Store = {
  async read(id) {
    const r = await get(path(id), { access: 'private', useCache: false });
    return r?.statusCode === 200 ? { data: await new Response(r.stream).text(), tag: r.blob.etag.replace(/^W\//, '') } : null; // a weak tag, as it has when it came compressed, never matches when saving
  },
  async write(id, data, tag) {
    try {
      const options = { access: 'private', contentType: 'text/plain', addRandomSuffix: false } as const;
      return (await put(path(id), data, tag ? { ...options, allowOverwrite: true, ifMatch: tag } : options)).etag;
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError || (!tag && /already exists/i.test(String(e)))) return null;
      throw e;
    }
  },
  remove: (id) => del(path(id)),
};
// For trying things out on a computer, where there's no store to talk to
const kept = new Map<string, { data: string; tag: string }>();
const memory: Store = {
  read: async (id) => kept.get(id) ?? null,
  async write(id, data, tag) {
    if ((kept.get(id)?.tag ?? null) !== tag) return null;
    const next = `"${Math.random()}"`;
    kept.set(id, { data, tag: next });
    return next;
  },
  remove: async (id) => void kept.delete(id),
};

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
  const store = process.env.VERCEL ? blobs : memory;
  try {
    if (b.op === 'read') {
      if (await tooMany(request, 'read')) return answer({ error: 'slow down' }, 429);
      return answer((await store.read(b.id)) ?? { data: null });
    }
    if (b.op === 'write' && typeof b.data === 'string' && /^[\w+/=]+$/.test(b.data) && (b.tag === undefined || (typeof b.tag === 'string' && b.tag.length < 200))) {
      if (await tooMany(request, b.tag ? 'write' : 'create')) return answer({ error: 'slow down' }, 429);
      const tag = await store.write(b.id, b.data, (b.tag as string | undefined) ?? null);
      return tag ? answer({ tag }) : answer({ error: 'changed' }, 409);
    }
    if (b.op === 'delete') {
      if (await tooMany(request, 'write')) return answer({ error: 'slow down' }, 429);
      await store.remove(b.id);
      return answer({ ok: true });
    }
    return answer({ error: 'bad request' }, 400);
  } catch (e) {
    console.error('sync', b.op, e instanceof Error ? e.name : 'failed');
    return answer({ error: 'busy' }, 503);
  }
}
