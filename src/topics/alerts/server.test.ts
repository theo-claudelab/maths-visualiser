import { beforeEach, expect, it, vi } from 'vitest';

// The real thing, with the store, cache, queue and message servers played by these
const store = new Map<string, { text: string; n: number }>();
const kept = new Map<string, unknown>();
const queued: { at: number; key: string }[] = [];
let broken = false;
let reads = 0;
let sent = 0;
vi.mock('@vercel/blob', () => {
  class BlobPreconditionFailedError extends Error {}
  return {
    BlobPreconditionFailedError,
    get: async (p: string) => {
      reads++;
      if (broken) throw new Error('403 Forbidden');
      const f = store.get(p);
      return f ? { statusCode: 200, stream: new Response(f.text).body, blob: { etag: `W/"${f.n}"` } } : null;
    },
    put: async (p: string, text: string, o: { ifMatch?: string }) => {
      if (broken) throw new Error('403 Forbidden');
      const f = store.get(p);
      if (f ? o.ifMatch !== `"${f.n}"` : o.ifMatch) throw new BlobPreconditionFailedError();
      store.set(p, { text, n: (f?.n ?? 0) + 1 });
      return { etag: `"${(f?.n ?? 0) + 1}"` };
    },
  };
});
vi.mock('@vercel/functions', () => ({ getCache: () => ({ get: async (k: string) => structuredClone(kept.get(k)), set: async (k: string, v: unknown) => void kept.set(k, structuredClone(v)) }) }));
vi.mock('@vercel/queue', () => ({ send: async (_: string, __: unknown, o: { delaySeconds: number; idempotencyKey: string }) => void (queued.some((q) => q.key === o.idempotencyKey) || queued.push({ at: Date.now() + o.delaySeconds * 1000, key: o.idempotencyKey })) }));
vi.mock('web-push', () => ({ generateVAPIDKeys: () => ({ publicKey: 'p', privateKey: 'k' }), sendNotification: async () => void sent++ }));
const { GET, POST } = await import('../../../api/alerts');

const MIN = 60_000;
const START = Date.UTC(2027, 0, 4, 12);
const ask = (pass = 'x') => GET(new Request('https://x.test/api/alerts', { headers: { 'x-wake': pass } }));
const save = (soon: object[]) => POST(new Request('https://x.test/api/alerts', { method: 'POST', body: JSON.stringify({ op: 'save', sub: { endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys: { p256dh: 'a'.repeat(87), auth: 'b'.repeat(22) } }, alerts: [], soon }) }));
/** Lets time pass, with each message from the queue asking for a look as it comes due. */
async function pass(minutes: number): Promise<number> {
  const end = Date.now() + minutes * MIN;
  for (let n = 0; ; n++) {
    queued.sort((a, b) => a.at - b.at);
    if (!queued.length || queued[0].at > end || n > 2000) return vi.setSystemTime(end), n;
    vi.setSystemTime(queued.shift()!.at);
    await ask();
  }
}
beforeEach(() => {
  vi.stubEnv('VERCEL', '1');
  vi.useFakeTimers({ toFake: ['Date'], now: START });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  [store, kept].forEach((m) => m.clear());
  queued.length = 0;
  broken = false;
  reads = sent = 0;
});
it('sends a reminder on time with nobody asking, then goes quiet', async () => {
  expect((await save([{ id: 'a', at: START + 30 * MIN, until: START + 60 * MIN }, { id: 'b', at: START + 90 * MIN, until: START + 120 * MIN }])).status).toBe(200);
  await pass(31);
  expect(sent).toBe(1);
  await pass(60);
  expect(sent).toBe(2);
  expect(await pass(2880)).toBe(0);
});
it('saves over what’s there when it has to read it back first', async () => {
  await save([{ id: 'a', at: START + 30 * MIN, until: START + 60 * MIN }]);
  kept.clear();
  expect((await save([{ id: 'c', at: START + 40 * MIN, until: START + 60 * MIN }])).status).toBe(200);
  expect(store.get('alerts/all.json')!.text).toContain('"c"');
});
it('leaves a store that isn’t working alone, and picks up once it is', async () => {
  await save([{ id: 'a', at: START + 30 * MIN, until: START + 900 * MIN }]);
  kept.delete('book');
  broken = true;
  reads = 0;
  // A day of it being down is a handful of tries, not thousands
  expect(await pass(5 * 60)).toBeLessThan(8);
  expect(reads).toBeLessThan(20);
  broken = false;
  await pass(8 * 60);
  expect(sent).toBe(1);
});
it('doesn’t run away when saving never works', async () => {
  await save([{ id: 'a', at: START + 30 * MIN, until: START + 900 * MIN }]);
  kept.delete('book');
  const f = store.get('alerts/all.json')!;
  // Someone else always gets in first
  Object.defineProperty(f, 'n', { get: () => Math.random(), configurable: true });
  expect(await pass(1440)).toBeLessThan(12);
}, 20_000);
it('tells the queue all’s well while it rests, without touching the store', async () => {
  // A fresh copy, so the keys aren't already in hand
  vi.resetModules();
  const fresh = await import('../../../api/alerts');
  const go = () => fresh.GET(new Request('https://x.test/api/alerts', { headers: { 'x-wake': 'x' } }));
  broken = true;
  expect((await go()).status).toBe(503);
  const before = reads;
  for (let i = 0; i < 50; i++) expect((await go()).status).toBe(200);
  expect(reads).toBe(before);
});
