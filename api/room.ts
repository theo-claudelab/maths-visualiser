import { getCache } from '@vercel/functions';
import { createHash } from 'node:crypto';

/**
 * Live rooms. Everyone in a room has a slot only they write to, so nobody can overwrite anybody else, and each
 * request sends yours and gets back all of them. Nothing is kept: a slot is gone a couple of hours after its last use.
 */
const SLOTS = 8;
const TTL = 2 * 3600;
/** Someone who's gone quiet for this long has left, and their place can be taken. */
const AWAY = 40_000;
const MOST = 4096;
interface Slot { pub: string; name: string; at: number; since: number; state: unknown }

const answer = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export async function POST(request: Request): Promise<Response> {
  const text = await request.text();
  if (text.length > MOST) return answer({ error: 'too big' }, 413);
  let b: { code?: unknown; id?: unknown; name?: unknown; state?: unknown; leave?: unknown };
  try {
    b = JSON.parse(text) as typeof b;
  } catch {
    return answer({ error: 'bad request' }, 400);
  }
  if (!b || typeof b.code !== 'string' || !/^[A-HJ-NP-Z2-9]{6}$/.test(b.code) || typeof b.id !== 'string' || !/^[\w-]{16,40}$/.test(b.id)) return answer({ error: 'bad request' }, 400);
  const name = (typeof b.name === 'string' ? b.name : '').replace(/[\p{C}<>]/gu, '').trim().slice(0, 20) || 'Guest';
  // Others see this rather than the id itself, which is what proves a slot is yours
  const pub = createHash('sha256').update(`${b.code}:${b.id}`).digest('hex').slice(0, 10);
  try {
    const cache = getCache({ namespace: 'room' });
    const key = (i: number) => `${b.code as string}:${i}`;
    const now = Date.now();
    const slots = (await Promise.all(Array.from({ length: SLOTS }, (_, i) => cache.get(key(i))))) as (Slot | null | undefined)[];
    const here = (s: Slot | null | undefined): s is Slot => !!s && now - s.at < AWAY;
    let mine = slots.findIndex((s) => s?.pub === pub);
    if (b.leave) {
      if (mine >= 0) await cache.delete(key(mine));
      return answer({ ok: true });
    }
    if (mine < 0) mine = slots.findIndex((s) => !here(s));
    if (mine < 0) return answer({ error: 'full' }, 409);
    const was = slots[mine]?.pub === pub ? slots[mine] : null;
    const next: Slot = { pub, name, at: now, since: was?.since ?? now, state: b.state ?? null };
    // Writing only what's changed, apart from a sign of life every few seconds
    if (!was || was.name !== name || now - was.at > 8000 || JSON.stringify(was.state) !== JSON.stringify(next.state)) await cache.set(key(mine), next, { ttl: TTL, tags: [] });
    slots[mine] = next;
    const seen = new Set<string>();
    return answer({ me: pub, members: slots.filter(here).filter((s) => !seen.has(s.pub) && seen.add(s.pub)).map(({ pub: p, name: n, since, state }) => ({ pub: p, name: n, since, state })) });
  } catch {
    return answer({ error: 'busy' }, 503);
  }
}
