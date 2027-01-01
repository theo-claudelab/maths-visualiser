import { storedList } from './stored';

/** Questions you've asked, newest first. Kept on this device, unless sync is on. */
export interface Asked {
  q: string;
  at: number;
}
const MAX = 200;
const list = storedList<Asked>('history', []);
export const useHistory = list.use;
export const history = list.get;

let off = false;
try {
  off = localStorage.getItem('history-off') === 'true';
} catch {
  /* storage unavailable */
}
export const historyOff = () => off;
export function setHistoryOff(v: boolean) {
  off = v;
  try {
    localStorage.setItem('history-off', String(v));
  } catch {
    /* storage unavailable */
  }
  list.set([...list.get()]);
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Add a question to the front. One asked before moves up; `instead` replaces the newest (it was still being edited). */
export function added(all: Asked[], q: string, at: number, instead: boolean): Asked[] {
  const rest = instead ? all.slice(1) : all;
  return [{ q: q.trim(), at }, ...rest.filter((a) => !same(a.q, q))].slice(0, MAX);
}
/** Whether b is a carrying on of a ("time in Tok" → "time in Tokyo"), rather than a new question. */
export const continues = (a: string, b: string) => {
  const [x, y] = [a.trim().toLowerCase(), b.trim().toLowerCase()];
  return y.startsWith(x) || x.startsWith(y);
};

let editing: string | null = null; // the newest question, while it might still change
/** `control`: a slider or a button changed the question, rather than typing. */
export function remember(q: string, control: boolean) {
  if (off || !q.trim() || q.length > 300) return;
  const newest = list.get()[0];
  if (newest && same(newest.q, q)) return void (editing = q);
  const instead = !!newest && editing !== null && same(newest.q, editing) && (control || continues(editing, q));
  list.set(added(list.get(), q, Date.now(), instead));
  editing = q;
}
/** The box was cleared, or Enter pressed: whatever comes next is a new question. */
export const settle = () => void (editing = null);
export const forget = (q: string) => list.set(list.get().filter((a) => a.q !== q));
export const forgetAll = () => (list.set([]), settle());
