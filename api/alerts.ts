import { BlobPreconditionFailedError, get, put } from '@vercel/blob';
import { getCache } from '@vercel/functions';
import { send as enqueue } from '@vercel/queue';
import { createHash } from 'node:crypto';
import { generateVAPIDKeys, sendNotification } from 'web-push';
import { check, readAlertData } from '../src/topics/alerts/logic/check.js';
import type { Alert, Day, Match, Outcome, Price, Seen } from '../src/topics/alerts/logic/check.js';

/**
 * Alerts. Each device's are kept with the address its browser gave for reaching it, and nothing about who it is.
 * Something has to ask for a check every so often (GET /api/alerts). The queue does: each look leaves a message for
 * when the next one's due, which comes back to api/wake.ts. In case one goes missing, so do a daily cron,
 * .github/workflows/alerts.yml, and the page while it's open. However often it's asked, it only looks every few minutes.
 *
 * Reminders are only times here. What they say stays on the device, which looks it up when it's woken.
 *
 * Everything's in one file, because listing files is what the store's free plan runs out of first.
 */
const EVERY = 4 * 60_000;
const LOOK = 10 * 60_000;
const MOST_SOON = 80;
const MOST_DEVICES = 2000;
const MOST_ALERTS = 20;
const SITE = 'https://asyou.vercel.app';
interface Sub { endpoint: string; keys: { p256dh: string; auth: string } }
interface Soon { id: string; at: number; until: number }
interface Device { sub: Sub; alerts: Alert[]; at: number; soon?: Soon[] }
interface Book { devices: Record<string, Device> }
interface Held { book: Book; tag: string | null }

const answer = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const idOf = (endpoint: string) => createHash('sha256').update(endpoint).digest('hex').slice(0, 32);
const cache = () => getCache({ namespace: 'alerts' });

// For trying things out on a computer, where there's no store to talk to
const files = new Map<string, { text: string; tag: string }>();
/** Read back compressed, a file's tag is marked as weak, and a weak one never matches when saving. */
const strong = (tag: string) => tag.replace(/^W\//, '');
async function readFile(path: string): Promise<{ text: string; tag: string } | null> {
  if (!process.env.VERCEL) return files.get(path) ?? null;
  const r = await get(path, { access: 'private', useCache: false });
  return r?.statusCode === 200 ? { text: await new Response(r.stream).text(), tag: strong(r.blob.etag) } : null;
}
/** Null if someone else has written it since `tag`, or it's there already and no tag was given. */
async function writeFile(path: string, text: string, tag: string | null): Promise<string | null> {
  if (!process.env.VERCEL) {
    if ((files.get(path)?.tag ?? null) !== tag) return null;
    const next = String(Math.random());
    files.set(path, { text, tag: next });
    return next;
  }
  try {
    const options = { access: 'private', contentType: 'application/json', addRandomSuffix: false } as const;
    return (await put(path, text, tag ? { ...options, allowOverwrite: true, ifMatch: tag } : options)).etag;
  } catch (e) {
    if (e instanceof BlobPreconditionFailedError || (!tag && /already exists/i.test(String(e)))) return null;
    throw e;
  }
}

const BOOK = 'alerts/all.json';
const KEEP = 30 * 60;
/** `hold` keeps what's read for next time. Not when it's about to be changed: the old one could land after the new one. */
async function load(fresh: boolean, hold = true): Promise<Held> {
  const kept = fresh ? null : ((await cache().get('book')) as Held | null | undefined);
  if (kept?.book) return kept;
  const f = await readFile(BOOK);
  const held: Held = f ? { book: JSON.parse(f.text) as Book, tag: f.tag } : { book: { devices: {} }, tag: null };
  if (hold) await cache().set('book', held, { ttl: KEEP });
  return held;
}
/** Changes the book, starting again from the newest if someone else got in first. `change` says whether it did anything. */
async function change(fn: (b: Book) => boolean): Promise<Book> {
  for (let go = 0; go < 4; go++) {
    const { book, tag } = await load(go > 0, false);
    const next = structuredClone(book);
    if (!fn(next)) return book;
    const saved = await writeFile(BOOK, JSON.stringify(next), tag);
    if (!saved) {
      // So that two at once don't keep getting in each other's way
      await new Promise((ok) => setTimeout(ok, 50 + Math.random() * 250 * (go + 1)));
      continue;
    }
    await cache().set('book', { book: next, tag: saved } satisfies Held, { ttl: KEEP });
    return next;
  }
  throw new Error('busy');
}

/** What proves to the browser makers' servers that a message is from here. Made once, the first time it's needed. */
let ours: { publicKey: string; privateKey: string } | null = null;
async function keys() {
  if (ours) return ours;
  const path = 'alerts/keys.json';
  let f = await readFile(path);
  if (!f) {
    await writeFile(path, JSON.stringify(generateVAPIDKeys()), null);
    f = await readFile(path);
  }
  if (!f) throw new Error('no keys');
  return (ours = JSON.parse(f.text) as { publicKey: string; privateKey: string });
}
/** Only the browser makers' own message servers, so this can't be used to call anything else. */
const HOSTS = /^(?:fcm\.googleapis\.com|(?:[\w-]+\.)*push\.apple\.com|(?:[\w-]+\.)*push\.services\.mozilla\.com|(?:[\w-]+\.)*notify\.windows\.com)$/;
function readSub(x: unknown): Sub | null {
  const s = x as Sub | null;
  if (typeof s?.endpoint !== 'string' || s.endpoint.length > 800 || typeof s.keys?.p256dh !== 'string' || typeof s.keys.auth !== 'string') return null;
  try {
    const u = new URL(s.endpoint);
    if (u.protocol !== 'https:' || u.port || u.username || !HOSTS.test(u.hostname)) return null;
  } catch {
    return null;
  }
  return /^[\w-]{80,100}={0,2}$/.test(s.keys.p256dh) && /^[\w-]{16,32}={0,2}$/.test(s.keys.auth) ? { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } } : null;
}
async function send(sub: Sub, m: (NonNullable<Outcome['send']> & { tag: string }) | { r: string }, ttl = 6 * 3600): Promise<'sent' | 'gone' | 'failed'> {
  const k = await keys();
  for (let go = 0; go < 2; go++) {
    try {
      await sendNotification(sub, JSON.stringify(m), { vapidDetails: { subject: SITE, ...k }, TTL: ttl, urgency: 'high', timeout: 8000 });
      return 'sent';
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) return 'gone';
      if (code && code < 500 && code !== 429) return 'failed';
    }
  }
  return 'failed';
}

const ask = async (url: string): Promise<any> => {
  const r = await fetch(url, { headers: { 'user-agent': 'Asyou/1.0' }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
};
const SPORTS = 'https://www.thesportsdb.com/api/v1/json/123';
function readMatch(e: Record<string, string | null>): Match {
  const n = (v: string | null) => (v === null || v === '' ? null : Number(v));
  const at = e.strTimestamp ? Date.parse(`${e.strTimestamp.replace(/(?:Z|\+00:00)?$/, '')}Z`) : NaN;
  const status = e.strStatus ?? '';
  return {
    id: e.idEvent ?? '',
    home: { id: e.idHomeTeam ?? '', name: e.strHomeTeam ?? '', score: n(e.intHomeScore) },
    away: { id: e.idAwayTeam ?? '', name: e.strAwayTeam ?? '', score: n(e.intAwayScore) },
    at: Number.isFinite(at) ? at : null,
    over: /^(?:FT|AOT|AET|PEN|AP|Match Finished|After Over Time|AOT\/SO)$/i.test(status),
    off: e.strPostponed === 'yes' || /^(?:PST|POST|CANC|ABD|SUSP)/i.test(status),
  };
}
/** Everything the alerts need to know, asked for once however many want it. What can't be had is left out until next time. */
async function look(alerts: Alert[], now: number): Promise<Seen> {
  const jobs = new Map<string, () => Promise<unknown>>();
  const spot = (w: { lat: number; lon: number; zone: string }) => `sky:${w.lat},${w.lon},${w.zone}`;
  for (const { watch: w, game } of alerts) {
    if (w.kind === 'price' || w.kind === 'move')
      jobs.set(`price:${w.symbol}`, async (): Promise<Price> => {
        const m = (await ask(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(w.symbol)}?range=1d&interval=5m`)).chart.result[0].meta;
        return { price: m.regularMarketPrice, before: m.chartPreviousClose ?? null, at: m.regularMarketTime, currency: m.currency ?? 'USD' };
      });
    else if (w.kind === 'game' && w.when === 'end' && game) {
      if (now - game.at > 90 * 60_000) jobs.set(`match:${game.id}`, async () => ((await ask(`${SPORTS}/lookupevent.php?id=${encodeURIComponent(game.id)}`)).events ?? []).map(readMatch)[0] ?? null);
    } else if (w.kind === 'game') jobs.set(`next:${w.team}`, async () => ((await ask(`${SPORTS}/eventsnext.php?id=${w.team}`)).events ?? []).map(readMatch));
    else if (w.kind === 'sky')
      jobs.set(spot(w), async (): Promise<Day[]> => {
        const d = (await ask(`https://api.open-meteo.com/v1/forecast?latitude=${w.lat}&longitude=${w.lon}&timezone=${encodeURIComponent(w.zone)}&forecast_days=3&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,snowfall_sum`)).daily;
        return d.time.map((date: string, i: number) => ({ date, max: d.temperature_2m_max[i], min: d.temperature_2m_min[i], rain: d.precipitation_probability_max[i] ?? 0, snow: d.snowfall_sum[i] ?? 0 }));
      });
  }
  const got = new Map<string, unknown>();
  const queue = [...jobs].slice(0, 300);
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      for (let j = queue.shift(); j; j = queue.shift()) {
        const [key, run] = j;
        try {
          // A team's games hardly change, and that service is the slowest to forgive being asked too often
          const keep = key.startsWith('next:') ? (((await cache().get(key)) as unknown) ?? null) : null;
          const v = keep ?? (await run());
          if (!keep && key.startsWith('next:')) await cache().set(key, v, { ttl: 1800 });
          got.set(key, v);
        } catch {
          /* next time */
        }
      }
    }),
  );
  const has = <T,>(key: string) => (got.get(key) as T | undefined) ?? null;
  return { price: (s) => has(`price:${s}`), next: (t) => has(`next:${t}`), match: (id) => has(`match:${id}`), days: (w) => has(spot(w)) };
}

async function checkAll(): Promise<{ looked: boolean; sent?: number }> {
  const now = Date.now();
  if (now - Number((await cache().get('looked')) ?? 0) < EVERY) return { looked: false };
  await cache().set('looked', now, { ttl: 3600 });
  const { book } = await load(false);
  const on = Object.values(book.devices).flatMap((d) => d.alerts.filter((a) => !a.over));
  if (!on.length) return { looked: true, sent: 0 };
  const seen = await look(on, now);
  let out: { id: string; sub: Sub; send: NonNullable<Outcome['send']>; tag: string }[] = [];
  // Written down before anything's sent: better to miss one than to send it every few minutes
  await change((b) => {
    out = [];
    let changed = false;
    for (const [id, d] of Object.entries(b.devices))
      d.alerts = d.alerts.map((a) => {
        const r = check(a, seen, now);
        if (!r) return a;
        changed = true;
        if (r.send) out.push({ id, sub: d.sub, send: r.send, tag: a.id });
        return r.alert;
      });
    return changed;
  });
  const results = await Promise.all(out.map(async (o) => [o.id, await send(o.sub, { ...o.send, tag: o.tag })] as const));
  const gone = new Set(results.filter((r) => r[1] === 'gone').map((r) => r[0]));
  if (gone.size) await change((b) => [...gone].some((id) => delete b.devices[id]));
  return { looked: true, sent: results.filter((r) => r[1] === 'sent').length };
}

/** Sends the reminders whose time has come. `sure` goes by what's really stored, for when there should be one. */
async function remindAll(sure: boolean): Promise<number> {
  const now = Date.now();
  // A little early beats having to come back for it
  const ready = (s: Soon) => s.at <= now + 20_000;
  const { book } = await load(sure);
  if (!Object.values(book.devices).some((d) => d.soon?.some(ready))) return 0;
  let out: { id: string; sub: Sub; soon: Soon }[] = [];
  await change((b) => {
    out = [];
    let changed = false;
    for (const [id, d] of Object.entries(b.devices)) {
      const due = d.soon?.filter(ready) ?? [];
      if (!due.length) continue;
      changed = true;
      d.soon = d.soon!.filter((s) => !ready(s));
      out.push(...due.filter((s) => s.until > now).map((soon) => ({ id, sub: d.sub, soon })));
    }
    return changed;
  });
  const results = await Promise.all(out.map(async (o) => [o.id, await send(o.sub, { r: o.soon.id }, Math.max(60, Math.round((o.soon.until - now) / 1000)))] as const));
  const gone = new Set(results.filter((r) => r[1] === 'gone').map((r) => r[0]));
  if (gone.size) await change((b) => [...gone].map((id) => delete b.devices[id]).some(Boolean));
  return results.filter((r) => r[1] === 'sent').length;
}

const HOP = 12 * 3600_000;
/** More than it should ever need in a day. However wrong something goes, it stops here. */
const MOST_WAKES = 250;
/** Leaves a message for later. `name` is the same for everyone who wants the same one, and the queue keeps only the first. */
async function leave(at: number, soon: boolean, name: string): Promise<void> {
  const today = `wakes:${new Date().toISOString().slice(0, 10)}`;
  const n = Number((await cache().get(today)) ?? 0);
  if (n >= MOST_WAKES) return void console.error('alerts plan: enough for today');
  await cache().set(today, n + 1, { ttl: 86_400 });
  const wait = Math.max(1, Math.ceil((at - Date.now()) / 1000));
  await enqueue('wake', { soon }, { delaySeconds: wait, retentionSeconds: wait + 3600, idempotencyKey: name });
}
/** Leaves a message for the next time there's something to do, unless there's one waiting that'll come sooner. */
async function plan(book?: Book): Promise<void> {
  const now = Date.now();
  const all = Object.values((book ?? (await load(false)).book).devices);
  const times = all.flatMap((d) => d.soon?.map((s) => s.at) ?? []);
  // Everyone's alerts are looked at together, on the tens
  if (all.some((d) => d.alerts.some((a) => !a.over))) times.push(Math.ceil((now + 60_000) / LOOK) * LOOK);
  if (!times.length || !process.env.VERCEL) return;
  // A far one is reached in hops
  const first = Math.min(now + HOP, times.reduce((a, b) => Math.min(a, b)));
  // One that should have gone already is given a while, so a fault can't have messages setting each other off
  const next = first > now + 15_000 ? first : (Math.floor(now / 60_000) + 2) * 60_000;
  const waiting = Number((await cache().get('wake')) ?? 0);
  if (waiting > now && waiting <= next) return;
  await leave(next, all.some((d) => d.soon?.some((s) => s.at <= next)), `wake-${Math.round(next / 1000)}`);
  await cache().set('wake', next, { ttl: Math.ceil((next - now) / 1000) + 60 });
}
interface Rest { until: number; times: number }
const resting = async () => ((await cache().get('rest')) as Rest | null | undefined) ?? null;
/** Does whatever's due, and sees to it that there's a next time. After a fault it leaves the store alone for a while, longer each time. */
async function wake(sure: () => Promise<boolean>) {
  const rest = await resting();
  try {
    const reminded = await remindAll(await sure());
    const done = { ...(await checkAll()), reminded };
    if (rest) await cache().set('rest', null, { ttl: 1 });
    await plan().catch((e: unknown) => console.error('alerts plan', e instanceof Error ? e.message.slice(0, 200) : 'failed'));
    return done;
  } catch (e) {
    const times = (rest?.times ?? 0) + 1;
    const until = Date.now() + Math.min(HOP, 15 * 60_000 * 2 ** (times - 1));
    await cache().set('rest', { until, times } satisfies Rest, { ttl: 2 * 86_400 });
    if (process.env.VERCEL) await leave(until + 1000, true, `rest-${Math.ceil(until / 900_000)}`).catch(() => {});
    throw e;
  }
}
function readSoon(x: unknown): Soon[] | null {
  if (!Array.isArray(x) || x.length > MOST_SOON) return null;
  const now = Date.now();
  const all = x.map((s: Partial<Soon> | null) => (typeof s?.id === 'string' && /^[\w-]{1,24}$/.test(s.id) && Number.isFinite(s.at) && Number.isFinite(s.until) && s.at! > now - 86_400_000 && s.at! < now + 9 * 86_400_000 && s.until! > s.at! && s.until! < s.at! + 86_400_000 ? { id: s.id, at: s.at!, until: s.until! } : null));
  return all.every((s) => s !== null) ? all : null;
}

/** A rough limit on how much one address can do. */
async function tooMany(request: Request): Promise<boolean> {
  const from = createHash('sha256').update(request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? '').digest('hex').slice(0, 16);
  const key = `from:${from}:${Math.floor(Date.now() / 600_000)}`;
  const n = Number((await cache().get(key)) ?? 0) + 1;
  await cache().set(key, n, { ttl: 600 });
  return n > 40;
}

/** Shows a call is from the queue's side of things, which only something that can read the store could make. */
const pass = async () => createHash('sha256').update(`wake ${(await keys()).privateKey}`).digest('hex');
/**
 * What a message from the queue does. They come back to the version of the site that sent them, however old, so all
 * it does is ask the live one. That one then sends the next message, and the old one's done.
 */
export async function rouse(soon: boolean): Promise<void> {
  const r = await fetch(`${SITE}/api/alerts`, { headers: { 'user-agent': 'Asyou/1.0', ...(soon && { 'x-wake': await pass() }) }, signal: AbortSignal.timeout(50_000) });
  // A 503 from there has already seen to trying again. Anything else didn't get that far.
  if (!r.ok && r.status !== 503) throw new Error(`wake ${r.status}`);
}
export async function GET(request: Request): Promise<Response> {
  try {
    // Before anything that needs the store. Saying all's well here is also what stops the queue from trying again
    if (((await resting())?.until ?? 0) > Date.now()) return answer({ looked: false, resting: true });
    const sent = request.headers.get('x-wake');
    return answer(await wake(async () => !!sent && sent === (await pass())));
  } catch (e) {
    console.error('alerts check', e instanceof Error ? e.message.slice(0, 100) : 'failed');
    return answer({ error: 'busy' }, 503);
  }
}

export async function POST(request: Request): Promise<Response> {
  const text = await request.text();
  if (text.length > 20_000) return answer({ error: 'too big' }, 413);
  let b: { op?: unknown; sub?: unknown; alerts?: unknown; endpoint?: unknown; hello?: unknown; soon?: unknown };
  try {
    b = JSON.parse(text) as typeof b;
  } catch {
    return answer({ error: 'bad request' }, 400);
  }
  try {
    if (await tooMany(request)) return answer({ error: 'slow down' }, 429);
    if (b?.op === 'key') return answer({ key: (await keys()).publicKey });
    if (b?.op === 'mine' && typeof b.endpoint === 'string') return answer({ alerts: (await load(false)).book.devices[idOf(b.endpoint)]?.alerts ?? null });
    if (b?.op === 'save') {
      const sub = readSub(b.sub);
      const alerts = Array.isArray(b.alerts) ? b.alerts.map(readAlertData) : null;
      const soon = b.soon === undefined ? undefined : readSoon(b.soon);
      if (!sub || soon === null || !alerts || alerts.length > MOST_ALERTS || alerts.some((a) => !a)) return answer({ error: 'bad request' }, 400);
      const id = idOf(sub.endpoint);
      // The first message says it's working, and finds out now rather than later if it isn't
      if (b.hello === true) {
        const r = await send(sub, { title: 'Notifications are on', body: 'This is what one looks like. Asyou will only send the ones you ask for.', q: soon ? 'my reminders' : 'my alerts', tag: 'hello' });
        if (r !== 'sent') return answer({ error: r }, 502);
      }
      let full = false;
      const book = await change((all) => {
        const was = all.devices[id];
        full = !was && Object.keys(all.devices).length >= MOST_DEVICES;
        const times = soon ?? was?.soon ?? [];
        const none = !alerts.length && !times.length;
        if (full || (!was && none)) return false;
        if (none) return delete all.devices[id];
        // What's already happened is known here, not by the browser
        all.devices[id] = { sub, at: Date.now(), alerts: (alerts as Alert[]).map((a) => was?.alerts.find((x) => x.id === a.id) ?? a), ...(times.length && { soon: times }) };
        return true;
      });
      await plan(book).catch((e: unknown) => console.error('alerts plan', e instanceof Error ? e.message.slice(0, 200) : 'failed'));
      return full ? answer({ error: 'full' }, 503) : answer({ alerts: book.devices[id]?.alerts ?? [] });
    }
    return answer({ error: 'bad request' }, 400);
  } catch (e) {
    console.error('alerts', e instanceof Error ? e.message.slice(0, 100) : 'failed');
    return answer({ error: 'busy' }, 503);
  }
}
