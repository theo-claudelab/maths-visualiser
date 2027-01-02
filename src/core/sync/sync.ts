import { useSyncExternalStore } from 'react';
import { historyOff } from '../history';
import { SAVED, takeIn } from '../stored';
import { keysFor, lock, newSyncCode, unlock } from './code';
import { KEYS, merge, same } from './merge';
import type { Snapshot } from './merge';

/**
 * Keeps this device in step with your others. It looks for changes when you open or come back to the page, and sends
 * yours a little while after you stop, so a busy evening is a handful of saves rather than hundreds.
 */
export interface Status {
  code: string | null;
  /** When it last got through. */
  at: number | null;
  busy: boolean;
  trouble: 'offline' | 'busy' | 'big' | 'gone' | 'locked' | null;
}
const KEY = 'sync';
const BASE = 'sync-base';
const AFTER = 25_000;
const LOOK = 5 * 60_000;
const kept = <T,>(key: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
};
const { code: savedCode = null, at: savedAt = null } = kept<{ code: string; at: number }>(KEY) ?? {};
let status: Status = { code: savedCode, at: savedAt, busy: false, trouble: null };
const listeners = new Set<() => void>();
function tell(next: Partial<Status>) {
  status = { ...status, ...next };
  listeners.forEach((l) => l());
}
export const useSync = () => useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => status);

class Trouble extends Error {
  constructor(readonly kind: NonNullable<Status['trouble']>) {
    super(kind);
  }
}
async function call(body: object): Promise<{ status: number; data?: string | null; tag?: string; deleted?: boolean }> {
  const text = JSON.stringify(body);
  let r: Response;
  try {
    // Small enough, and it's still sent if the page is closing
    r = await fetch('/api/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: text, keepalive: text.length < 60_000, signal: AbortSignal.timeout(20_000) });
  } catch {
    throw new Trouble('offline');
  }
  if (r.status === 413) throw new Trouble('big');
  if (!r.ok && r.status !== 409) throw new Trouble('busy');
  return { ...((await r.json()) as object), status: r.status };
}

const skip = (key: string) => key === 'history' && historyOff();
function here(): Snapshot {
  const out: Snapshot = {};
  for (const key of KEYS) {
    const v = skip(key) ? null : kept<unknown>(key);
    if (v !== null) out[key] = v;
  }
  return out;
}
function apply(next: Snapshot, was: Snapshot) {
  const changed = KEYS.filter((key) => !skip(key) && next[key] !== undefined && !same(next[key], was[key]));
  for (const key of changed) localStorage.setItem(key, JSON.stringify(next[key]));
  if (changed.length) takeIn(changed);
}

/** One round: get theirs, put the two together, and send the result if it's news to them. */
async function round(code: string, first: 'new' | 'join' | null) {
  const keys = await keysFor(code);
  for (let go = 0; go < 4; go++) {
    const got = await call({ op: 'read', id: keys.id });
    // Deleted from another device, or never there. If it's only missing, this device puts its own copy back
    if (!got.data && first !== 'new' && (first || got.deleted)) throw new Trouble('gone');
    let theirs: Snapshot = {};
    if (got.data) {
      const v = await unlock(got.data, keys).catch(() => null);
      if (!v || typeof v !== 'object') throw new Trouble('locked');
      theirs = v as Snapshot;
    }
    const base = first || !got.data ? null : kept<Snapshot>(BASE);
    const before = here();
    const both = merge(before, theirs, base);
    if (!got.data || !same(both, theirs)) {
      const sent = await call({ op: 'write', id: keys.id, data: await lock(both, keys), ...(got.data && { tag: got.tag }) });
      // Another device got in first: start again from what it saved
      if (sent.status === 409) continue;
    }
    if (status.code !== code && !first) return; // turned off while this was going
    // Anything you did while it was being sent is newer than what's come back
    const now = here();
    const final = same(now, before) ? both : merge(now, both, before);
    apply(final, now);
    localStorage.setItem(BASE, JSON.stringify(both));
    const at = Date.now();
    localStorage.setItem(KEY, JSON.stringify({ code, at }));
    tell({ code, at, trouble: null });
    if (final !== both) later();
    return;
  }
  throw new Trouble('busy');
}

let running: Promise<void> | null = null;
let timer = 0;
/** Sync now, or join in with one that's already going. */
export function syncNow(): Promise<void> {
  const { code } = status;
  if (!code) return Promise.resolve();
  clearTimeout(timer);
  timer = 0;
  return (running ??= (async () => {
    tell({ busy: true });
    try {
      // One tab at a time
      await (navigator.locks ? navigator.locks.request('asyou-sync', () => round(code, null)) : round(code, null));
    } catch (e) {
      // Switched off and deleted from another device: stop here too, and keep what's on this one
      if (e instanceof Trouble && e.kind === 'gone') forget();
      tell({ trouble: e instanceof Trouble ? e.kind : 'busy' });
    } finally {
      running = null;
      tell({ busy: false });
    }
  })());
}
function later() {
  if (!status.code) return;
  clearTimeout(timer);
  timer = window.setTimeout(() => void syncNow(), AFTER);
}
function forget() {
  clearTimeout(timer);
  timer = 0;
  localStorage.removeItem(KEY);
  localStorage.removeItem(BASE);
  tell({ code: null, at: null });
}

async function begin(code: string, first: 'new' | 'join'): Promise<Status['trouble']> {
  tell({ busy: true, trouble: null });
  try {
    await round(code, first);
    startSync();
    return null;
  } catch (e) {
    return e instanceof Trouble ? e.kind : 'busy';
  } finally {
    tell({ busy: false });
  }
}
export const turnOn = () => begin(newSyncCode(), 'new');
export const join = (code: string) => begin(code, 'join');
/** Stop on this device. Everything stays where it is, here and on the others. */
export const turnOff = () => (forget(), tell({ trouble: null }));
/** Delete the saved copy, which stops every device the next time it looks. */
export async function removeAll(): Promise<boolean> {
  if (!status.code) return true;
  try {
    await call({ op: 'delete', id: (await keysFor(status.code)).id });
    turnOff();
    return true;
  } catch {
    tell({ trouble: 'offline' });
    return false;
  }
}

let started = false;
export function startSync() {
  if (started) return;
  started = true;
  window.addEventListener(SAVED, (e) => KEYS.includes((e as CustomEvent<string>).detail) && later());
  document.addEventListener('visibilitychange', () => {
    // Leaving: send what's waiting. Coming back: see what's new, if it's been a while.
    if (document.hidden ? timer : status.code && Date.now() - (status.at ?? 0) > LOOK) void syncNow();
  });
  window.addEventListener('online', () => void syncNow());
  // Another tab turned it on or off
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    const s = kept<{ code: string; at: number }>(KEY);
    tell({ code: s?.code ?? null, at: s?.at ?? null });
  });
  if (Date.now() - (status.at ?? 0) > 60_000) void syncNow();
  else if (status.code && !same(here(), kept(BASE))) later();
}
