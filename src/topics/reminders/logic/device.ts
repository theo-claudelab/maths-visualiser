import { SAVED, storedList } from '@/core/stored';
import { lessons, terms } from '@/topics/classes/logic/classes';
import { mine as alerts, save, support } from '@/topics/alerts/logic/device';
import { decks } from '@/topics/flashcards/logic/flashcards';
import { habits } from '@/topics/habits/logic/habits';
import { homework } from '@/topics/homework/logic/homework';
import { plans } from '@/topics/plan/logic/plan';
import { comingReminders } from './reminders';
import type { Reminder, Settings } from './reminders';

/** Which are on, on this device. A list of one, so every part of the page hears about changes. */
const kept = storedList<Settings>('reminders', []);
export const useSettings = (): Settings => kept.use()[0] ?? {};
export const settings = (): Settings => kept.get()[0] ?? {};
const anyOn = () => Object.keys(settings()).length > 0;
const coming = () => comingReminders(settings(), { habits: habits.get(), homework: homework.get(), lessons: lessons.get(), terms: terms.get(), decks: decks.get(), plans: plans.get() }, new Date());

/**
 * What each one says stays here, where the service worker can find it when it's time (src/sw.js). The server's only
 * told when to wake this device up.
 */
async function keepWords(all: Reminder[]) {
  const words = Object.fromEntries(all.map((r) => [r.id, { title: r.title, body: r.body, q: r.q }]));
  await (await caches.open('reminders')).put('/reminders.json', Response.json(words));
}
const SENT = 'reminders-sent-2';
async function send(): Promise<void> {
  const all = coming();
  const times = all.map(({ id, at, until }) => ({ id, at, until }));
  await keepWords(all);
  // Only the week moving on isn't worth a trip, unless it's been most of a day
  const sent = localStorage.getItem(SENT) ?? '';
  const now = `${Math.floor(Date.now() / 43_200_000)} ${JSON.stringify(times)}`;
  if (sent === now) return;
  await save(alerts.get(), times);
  localStorage.setItem(SENT, now);
}
/** Throws with something to say if it can't be done. */
export async function change(next: Settings): Promise<void> {
  const was = settings();
  kept.set(Object.keys(next).length ? [next] : []);
  try {
    localStorage.removeItem(SENT);
    await send();
  } catch (e) {
    kept.set(Object.keys(was).length ? [was] : []);
    throw e;
  }
}

const ABOUT = ['habits', 'homework', 'classes', 'class-days', 'flashcards', 'study-plans'];
/** Keeps the server's list of times right while the page is open, as things get done and added. */
export function watch(): () => void {
  if (support() !== 'ok') return () => {};
  let timer = 0;
  const now = () => {
    clearTimeout(timer);
    timer = 0;
    if (anyOn()) void send().catch(() => {});
  };
  const soon = (ms: number) => {
    clearTimeout(timer);
    timer = window.setTimeout(now, ms);
  };
  const heard = (e: Event) => anyOn() && ABOUT.includes((e as CustomEvent<string>).detail) && soon(6000);
  // Leaving right after checking something off shouldn't mean being nagged about it
  const hide = () => document.hidden && timer && now();
  window.addEventListener(SAVED, heard);
  document.addEventListener('visibilitychange', hide);
  soon(5000);
  return () => {
    clearTimeout(timer);
    window.removeEventListener(SAVED, heard);
    document.removeEventListener('visibilitychange', hide);
  };
}
