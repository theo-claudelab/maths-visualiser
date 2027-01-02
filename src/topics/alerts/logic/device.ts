import { storedList } from '@/core/stored';
import type { Alert } from './check';

/** This device's alerts. The server has the real list, since it does the watching; this is a copy to show. */
export const mine = storedList<Alert>('alerts', []);
const SEEN = 'alerts-address';

export type Support = 'ok' | 'install' | 'blocked' | 'no';
/** Whether this browser can be reached. iPhones only allow it once Asyou is on the home screen. */
export function support(): Support {
  if ('PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator) return Notification.permission === 'denied' ? 'blocked' : 'ok';
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'install' : 'no';
}
class AlertError extends Error {}
export const MOST = 20;

async function call(body: object): Promise<Record<string, unknown>> {
  const r = await fetch('/api/alerts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(25_000) }).catch(() => null);
  if (!r) throw new AlertError("Couldn't reach Asyou. Check your connection and try again.");
  if (r.status === 429) throw new AlertError('That was a lot of changes at once. Try again in a few minutes.');
  const d = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok) throw new AlertError(d.error === 'gone' || d.error === 'failed' ? "Your browser wouldn't take a test notification. Try again, or check its notification settings." : "That didn't work. Try again in a minute.");
  return d;
}
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const registration = () => Promise.race([navigator.serviceWorker.ready, new Promise<never>((_, no) => setTimeout(() => no(new AlertError('Reload the page and try again: Asyou is still getting ready.')), 10_000))]);

async function subscribe(): Promise<PushSubscription> {
  // First, straight from the tap: browsers only ask then
  const said = await Notification.requestPermission();
  if (said !== 'granted') throw new AlertError("Notifications are turned off for Asyou, so there's no way to tell you. You can allow them in your browser's settings.");
  const reg = await registration();
  const had = await reg.pushManager.getSubscription();
  const key = bytes(String((await call({ op: 'key' })).key));
  const theirs = had?.options.applicationServerKey;
  // One made for a key the server no longer has can't be used to reach this device
  if (had && (!theirs || String(new Uint8Array(theirs)) === String(key))) return had;
  await had?.unsubscribe();
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }).catch(() => {
    throw new AlertError("Your browser couldn't turn on notifications. Private windows and some browsers don't allow them.");
  });
}
/** When to wake this device for its reminders (topics/reminders). What they say never leaves it. */
export interface Wake { id: string; at: number; until: number }
/** Saves the whole list, and the reminders if they're given. The first time on this device, it also sends one to show that it works. */
export async function save(next: Alert[], soon?: Wake[]): Promise<void> {
  const before = localStorage.getItem(SEEN);
  const wanted = next.length > 0 || (!!soon && /\[\{/.test(localStorage.getItem('reminders') ?? ''));
  const sub = wanted ? await subscribe() : await registration().then((r) => r.pushManager.getSubscription());
  if (!sub) return mine.set([]);
  const first = wanted && before !== sub.endpoint;
  const d = await call({ op: 'save', sub: sub.toJSON(), alerts: next, ...(soon && { soon }), hello: first });
  localStorage.setItem(SEEN, sub.endpoint);
  mine.set(d.alerts as Alert[]);
}
/** What's gone off since, and a nudge to look, as the page is open anyway. */
export async function refresh(): Promise<void> {
  if (!mine.get().length || support() !== 'ok') return;
  try {
    await fetch('/api/alerts', { signal: AbortSignal.timeout(20_000) }).catch(() => null);
    const sub = await (await registration()).pushManager.getSubscription();
    const was = localStorage.getItem(SEEN);
    // Browsers change the address now and then
    if (sub && sub.endpoint !== was) return await save(mine.get());
    if (!was) return;
    const { alerts } = await call({ op: 'mine', endpoint: was });
    if (Array.isArray(alerts)) mine.set(alerts as Alert[]);
    // The server's lost track of this device: tell it again
    else if (alerts === null) await save(mine.get());
  } catch {
    /* next time */
  }
}
