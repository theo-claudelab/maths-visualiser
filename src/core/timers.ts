import { useSyncExternalStore } from 'react';

/** Timers live here rather than in the timer's own screen, so they carry on whatever else you look at. */
export interface Timer {
  id: number;
  name: string;
  /** Its full length, in ms, including any minutes added. */
  length: number;
  /** When it will finish, while it's going. */
  endsAt: number | null;
  /** What's left, in ms, while it's stopped. */
  left: number;
  /** When it finished. */
  rangAt: number | null;
}
export interface Stopwatch {
  before: number;
  since: number | null;
  laps: number[];
}
export interface Clocks {
  timers: Timer[];
  stopwatch: Stopwatch;
}

const EMPTY: Clocks = { timers: [], stopwatch: { before: 0, since: null, laps: [] } };
const KEY = 'timers';
const RING_FOR = 60_000; // ms of chiming before it gives up
const listeners = new Set<() => void>();

function load(): Clocks {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Clocks | null;
    return c && Array.isArray(c.timers) && c.stopwatch ? c : EMPTY;
  } catch {
    return EMPTY;
  }
}
let state: Clocks = typeof localStorage === 'undefined' ? EMPTY : load();

export const isDone = (t: Timer) => t.rangAt !== null;
export const leftOn = (t: Timer, now: number) => (t.rangAt !== null ? 0 : t.endsAt !== null ? Math.min(t.length, Math.max(0, t.endsAt - now)) : t.left);
export const elapsed = (s: Stopwatch, now: number) => s.before + (s.since === null ? 0 : Math.max(0, now - s.since));

function set(next: Clocks) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable: they still run until the page closes */
  }
  listeners.forEach((l) => l());
  watch();
}
const change = (id: number, f: (t: Timer) => Timer) => set({ ...state, timers: state.timers.map((t) => (t.id === id ? f(t) : t)) });

export const useClocks = () => useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => state);
export const clocks = () => state;

export function startTimer(seconds: number, name: string): number {
  prime();
  const id = Math.max(0, ...state.timers.map((t) => t.id)) + 1;
  const length = seconds * 1000;
  set({ ...state, timers: [...state.timers, { id, name, length, endsAt: Date.now() + length, left: length, rangAt: null }] });
  return id;
}
export function toggleTimer(id: number) {
  prime();
  const now = Date.now();
  change(id, (t) => (isDone(t) ? { ...t, rangAt: null, left: t.length, endsAt: now + t.length } : t.endsAt !== null ? { ...t, left: Math.max(0, t.endsAt - now), endsAt: null } : { ...t, endsAt: now + t.left }));
}
export const extendTimer = (id: number, ms: number) => change(id, (t) => ({ ...t, length: t.length + ms, left: t.left + ms, endsAt: t.endsAt === null ? null : t.endsAt + ms }));
export const renameTimer = (id: number, name: string) => change(id, (t) => ({ ...t, name }));
export const removeTimer = (id: number) => set({ ...state, timers: state.timers.filter((t) => t.id !== id) });

export function toggleStopwatch() {
  const now = Date.now();
  const s = state.stopwatch;
  set({ ...state, stopwatch: s.since === null ? { ...s, since: now } : { ...s, before: elapsed(s, now), since: null } });
}
export const lapStopwatch = () => set({ ...state, stopwatch: { ...state.stopwatch, laps: [elapsed(state.stopwatch, Date.now()), ...state.stopwatch.laps] } });
export const resetStopwatch = () => set({ ...state, stopwatch: EMPTY.stopwatch });

// ——— Finishing on time ———

let ticker: { stop: () => void } | null = null;
/** Browsers slow down the clock of a tab in the background to once a minute, but not a worker's. */
function tick(run: () => void): { stop: () => void } {
  try {
    const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 250)'], { type: 'text/javascript' }));
    const worker = new Worker(url);
    worker.onmessage = run;
    return { stop: () => (worker.terminate(), URL.revokeObjectURL(url)) };
  } catch {
    const t = setInterval(run, 250);
    return { stop: () => clearInterval(t) };
  }
}

let nextChime = 0;
function check() {
  const now = Date.now();
  const due = state.timers.filter((t) => t.endsAt !== null && t.endsAt <= now);
  if (due.length) {
    nextChime = 0;
    set({ ...state, timers: state.timers.map((t) => (due.includes(t) ? { ...t, rangAt: t.endsAt, endsAt: null, left: 0 } : t)) });
  }
  const ringing = state.timers.some((t) => t.rangAt !== null && now - t.rangAt < RING_FOR);
  if (ringing && now >= nextChime) {
    nextChime = now + 3500;
    chime();
  }
  watch();
}
/** Only keep an eye on the time while there's something to wait for. */
function watch() {
  const busy = state.timers.some((t) => t.endsAt !== null || (t.rangAt !== null && Date.now() - t.rangAt < RING_FOR));
  if (busy) ticker ??= tick(check);
  else {
    ticker?.stop();
    ticker = null;
  }
}

let audio: AudioContext | null = null;
/** Sound is only allowed after a tap or a key press, so get it ready on one. */
function prime() {
  if (typeof AudioContext === 'undefined') return;
  audio ??= new AudioContext();
  void audio.resume();
}
function chime() {
  if (!audio || audio.state !== 'running') return;
  const ctx = audio;
  [0, 0.25, 0.5, 1, 1.25, 1.5].forEach((at, i) => {
    const osc = ctx.createOscillator();
    const vol = ctx.createGain();
    osc.frequency.value = [659, 784, 1047][i % 3];
    const t = ctx.currentTime + at;
    vol.gain.setValueAtTime(0, t);
    vol.gain.linearRampToValueAtTime(0.25, t + 0.02);
    vol.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    osc.connect(vol).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.5);
  });
}

if (typeof window !== 'undefined') {
  watch();
  // Another tab changed them
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    state = load();
    listeners.forEach((l) => l());
    watch();
  });
  // Timers still going from before the page was reloaded need sound ready too
  if (state.timers.length) for (const ev of ['pointerdown', 'keydown'] as const) window.addEventListener(ev, prime, { once: true });
}
