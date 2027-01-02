import { randomUUID } from 'node:crypto';

/**
 * Where sync, shared boards and alerts are kept: a Redis database (Upstash, connected in Vercel), asked over HTTP.
 * Each thing is one value, with a tag on its first line that changes every time it's saved, so nobody saves over
 * something they haven't seen. Something deleted leaves a marker behind. That's how a device can tell "deleted" from
 * "never here", and put back what's missing only when it should.
 */
export interface Kept { text: string; tag: string }
const GONE = 'gone';
const GONE_FOR = 400 * 86_400;

/** Vercel names these after the database, sometimes with something in front if that was asked for. */
function where(): { url: string; token: string } | null {
  for (const [name, url] of Object.entries(process.env)) {
    const m = /^(.*)(KV_REST_API|UPSTASH_REDIS_REST)_URL$/.exec(name);
    const token = m && process.env[`${m[1]}${m[2]}_TOKEN`];
    if (url && token) return { url, token };
  }
  return null;
}
/** Whether there's a store to ask at all. */
export const connected = () => !real() || !!where();
async function redis(...command: (string | number)[]): Promise<unknown> {
  const at = where();
  if (!at) throw new Error('store: not connected');
  const r = await fetch(at.url, { method: 'POST', headers: { authorization: `Bearer ${at.token}`, 'content-type': 'application/json' }, body: JSON.stringify(command), signal: AbortSignal.timeout(10_000) });
  const d = (await r.json().catch(() => ({}))) as { result?: unknown; error?: string };
  if (!r.ok || d.error) throw new Error(`store: ${r.status} ${String(d.error ?? '').slice(0, 80)}`);
  return d.result ?? null;
}

// For trying things out on a computer, where there's no store to talk to
const local = new Map<string, string>();
const real = () => !!process.env.VERCEL;
const key = (path: string) => `asyou:${path}`;
/** In one go, so two at once can't both think they were first. */
const SWAP = `local v = redis.call('GET', KEYS[1])
local tag = v and string.match(v, '^[^\\n]*') or ''
if tag ~= ARGV[1] then return 0 end
redis.call('SET', KEYS[1], ARGV[2])
return 1`;

/** Null if there's nothing there, or 'gone' if there was and it's been deleted. */
export async function read(path: string): Promise<Kept | 'gone' | null> {
  const v = real() ? ((await redis('GET', key(path))) as string | null) : (local.get(path) ?? null);
  if (v === null) return null;
  const end = v.indexOf('\n');
  const tag = v.slice(0, end);
  return tag === GONE ? 'gone' : { tag, text: v.slice(end + 1) };
}
/** Gives back the new tag, or null if it's been saved since `tag`, or if no tag was given and there's something there already. */
export async function write(path: string, text: string, tag: string | null, next: string = randomUUID()): Promise<string | null> {
  const value = `${next}\n${text}`;
  if (real()) return (await redis('EVAL', SWAP, 1, key(path), tag ?? '', value)) === 1 ? next : null;
  if ((local.get(path)?.split('\n', 1)[0] ?? '') !== (tag ?? '')) return null;
  local.set(path, value);
  return next;
}
export async function remove(path: string): Promise<void> {
  if (real()) await redis('SET', key(path), `${GONE}\n`, 'EX', GONE_FOR);
  else local.set(path, `${GONE}\n`);
}
