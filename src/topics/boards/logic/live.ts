import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { keysFor, lock, unlock } from '@/core/sync/code';
import type { Keys } from '@/core/sync/code';
import { saved } from '@/core/stored';
import { mergeBoards, readBoard, sameBoard, stamp, trim } from './board';
import type { Board, Item } from './board';

export type State = 'loading' | 'ok' | 'offline' | 'gone' | 'locked' | 'asleep';
type Change<T> = T extends Item ? Omit<T, 'at'> : never;
export type Put = (item: Change<Item>) => void;

/** Who this is, on every board. The id travels with sync, so two devices don't get two votes. */
export interface Me { id: string; name: string }
export function readMe(): Me {
  try {
    const m = JSON.parse(localStorage.getItem('board-me') ?? 'null') as Me | null;
    if (m && typeof m.id === 'string') return { id: m.id, name: String(m.name ?? '') };
  } catch {
    /* make a new one */
  }
  const m = { id: crypto.randomUUID().slice(0, 12), name: '' };
  writeMe(m);
  return m;
}
export function writeMe(m: Me) {
  try {
    localStorage.setItem('board-me', JSON.stringify(m));
    saved('board-me');
  } catch {
    /* only until the page closes */
  }
}

const copyKey = (code: string) => `board-copy:${code.slice(0, 8)}`;
const readCopy = (code: string): Board => {
  try {
    return readBoard(JSON.parse(localStorage.getItem(copyKey(code)) ?? 'null'));
  } catch {
    return {};
  }
};
const writeCopy = (code: string, b: Board) => {
  try {
    localStorage.setItem(copyKey(code), JSON.stringify(b));
  } catch {
    /* full: the shared copy is the real one */
  }
};
export const dropCopy = (code: string) => localStorage.removeItem(copyKey(code));

interface Reply { status: number; v?: number; data?: string | null; deleted?: boolean }
async function call(keys: Keys, body: object, leaving = false): Promise<Reply> {
  const text = JSON.stringify({ ...body, id: keys.id });
  const r = await fetch('/api/board', { method: 'POST', headers: { 'content-type': 'application/json' }, body: text, keepalive: leaving && text.length < 60_000, signal: AbortSignal.timeout(15_000) });
  return { status: r.status, ...((await r.json().catch(() => ({}))) as object) };
}
/** Puts a new board up, and returns whether it worked. */
export async function startBoard(code: string, b: Board): Promise<boolean> {
  try {
    const keys = await keysFor(code);
    const r = await call(keys, { op: 'write', v: 0, data: await lock(b, keys) });
    if (r.status === 200) writeCopy(code, b);
    return r.status === 200;
  } catch {
    return false;
  }
}
/** Adds things to a board that isn't on screen. `make` says what, going by what's there already. */
export async function addToBoard(code: string, make: (b: Board) => Change<Item>[]): Promise<boolean> {
  try {
    const keys = await keysFor(code);
    for (let tries = 0; tries < 4; tries++) {
      const d = await call(keys, { op: 'read', seen: -1 });
      const copy = readCopy(code);
      if (d.status !== 200 || (!d.data && (d.deleted || !copy.board))) return false;
      const b = d.data ? mergeBoards(copy, readBoard(await unlock(d.data, keys))) : copy;
      const next = trim({ ...b, ...Object.fromEntries(make(b).map((i) => [i.id, { ...i, at: stamp(b, i.id) } as Item])) }, Date.now());
      const r = await call(keys, { op: 'write', v: d.v ?? 0, data: await lock(next, keys) });
      if (r.status === 200) return writeCopy(code, next), true;
      // Someone changed it in the meantime: go again from what's there now
      if (r.status !== 409) return false;
    }
  } catch {
    /* no connection */
  }
  return false;
}
export async function deleteBoard(code: string): Promise<boolean> {
  try {
    return (await call(await keysFor(code), { op: 'delete' })).status === 200;
  } catch {
    return false;
  }
}

const QUICK = 3_000; // while things are happening
const SLOW = 10_000; // once they haven't for a bit
const IDLE = 20 * 60_000;

/** A board, kept the same for everyone looking at it. */
export function useBoard(code: string): { board: Board; state: State; put: Put; wake: () => void } {
  const [board, setBoard] = useState<Board>(() => readCopy(code));
  const [state, setState] = useState<State>('loading');
  const r = useRef({ board, v: -1, dirty: false, busy: false, again: false, lively: Date.now(), touched: Date.now(), over: false, keys: null as Promise<Keys> | null, timer: 0 });

  const show = useCallback((b: Board) => {
    if (sameBoard(b, r.current.board)) return false;
    r.current.board = b;
    setBoard(b);
    writeCopy(code, b);
    return true;
  }, [code]);

  const turn = useCallback(async (): Promise<void> => {
    const at = r.current;
    if (at.over) return;
    if (at.busy) return void (at.again = true);
    at.busy = true;
    clearTimeout(at.timer);
    try {
      const keys = await (at.keys ??= keysFor(code));
      /** Puts theirs together with ours. Anything they're missing gets sent next. */
      const takeIn = async (d: Reply) => {
        const theirs = readBoard(await unlock(d.data!, keys).catch(() => { throw new Error('locked'); }));
        const both = mergeBoards(at.board, theirs);
        if (show(both)) at.lively = Date.now();
        at.v = d.v!;
        // Trimmed, or something taken off long ago would be sent for ever
        at.dirty = !sameBoard(trim(both, Date.now()), trim(theirs, Date.now()));
      };
      /** It's missing, though nobody deleted it: whoever still has a copy puts it back. */
      const putBack = (d: Reply) => !d.deleted && !!at.board.board && ((at.v = 0), (at.dirty = true));
      if (at.v < 0 || !at.dirty) {
        const d = await call(keys, { op: 'read', seen: at.v });
        if (d.status !== 200) throw new Error('offline');
        if (!d.v && !putBack(d)) return void ((at.over = true), setState('gone'));
        if (d.data) await takeIn(d);
      }
      for (let tries = 0; at.dirty && tries < 4; tries++) {
        const sent = trim(at.board, Date.now());
        at.dirty = false;
        const d = await call(keys, { op: 'write', v: at.v, data: await lock(sent, keys) });
        if (d.status === 200) at.v = d.v!;
        else if (d.status === 409 && d.data) {
          await takeIn(d);
          at.dirty = true;
        } else if (d.status === 409 && putBack(d)) continue;
        else if (d.status === 409) return void ((at.over = true), setState('gone'));
        else {
          at.dirty = true;
          throw new Error('offline');
        }
      }
      setState('ok');
    } catch (e) {
      const locked = e instanceof Error && e.message === 'locked';
      if (locked) at.over = true;
      setState(locked ? 'locked' : 'offline');
    } finally {
      at.busy = false;
      if (at.again) {
        at.again = false;
        at.timer = window.setTimeout(() => void turn(), 50);
      } else if (!at.over && !document.hidden) {
        if (Date.now() - at.touched > IDLE && !at.dirty) setState('asleep');
        else at.timer = window.setTimeout(() => void turn(), Date.now() - at.lively < 90_000 ? QUICK : SLOW);
      }
    }
  }, [code, show]);

  useEffect(() => {
    const at = r.current;
    at.over = false;
    void turn();
    const seen = () => {
      if (!document.hidden) return void ((at.touched = Date.now()), turn());
      clearTimeout(at.timer);
      // A good moment for it to be put somewhere safe
      if (at.v > 0 && !at.over) void at.keys?.then((k) => call(k, { op: 'keep' }, true)).catch(() => {});
    };
    const here = () => void (at.touched = Date.now());
    document.addEventListener('visibilitychange', seen);
    window.addEventListener('online', seen);
    window.addEventListener('pointerdown', here);
    return () => {
      clearTimeout(at.timer);
      // Whatever's under way finishes, but nothing new starts
      if (at.dirty) void turn().finally(() => ((at.over = true), clearTimeout(at.timer)));
      else at.over = true;
      document.removeEventListener('visibilitychange', seen);
      window.removeEventListener('online', seen);
      window.removeEventListener('pointerdown', here);
    };
  }, [turn]);

  const put = useCallback<Put>((item) => {
    const at = r.current;
    show({ ...at.board, [item.id]: { ...item, at: stamp(at.board, item.id) } as Item });
    at.dirty = true;
    at.lively = at.touched = Date.now();
    clearTimeout(at.timer);
    // A few quick taps go together
    at.timer = window.setTimeout(() => void turn(), 350);
  }, [show, turn]);
  const wake = useCallback(() => {
    r.current.touched = Date.now();
    setState('loading');
    void turn();
  }, [turn]);
  return useMemo(() => ({ board, state, put, wake }), [board, state, put, wake]);
}
