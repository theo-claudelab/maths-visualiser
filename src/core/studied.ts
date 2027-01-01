import { useEffect } from 'react';
import { dayOf } from './log';
import { storedList } from './stored';

/** Minutes spent studying here each day: practice, flashcards and the like, while they're on screen and in use. */
export interface Studied { day: number; min: number }
export const studied = storedList<Studied>('study-time', []);
const TOPICS = ['practice', 'flashcards', 'mistakes', 'vocab', 'plan', 'essay'];
const STEP = 30_000;
const AWAY = 2 * 60_000;
export const addMinutes = (all: Studied[], day: number, min: number): Studied[] => {
  const was = all.find((s) => s.day === day);
  return [...all.filter((s) => s !== was && s.day > day - 120), { day, min: (was?.min ?? 0) + min }];
};
export function useStudyTime(topic: string | undefined) {
  const on = !!topic && TOPICS.includes(topic);
  useEffect(() => {
    if (!on) return;
    let last = Date.now();
    const here = () => void (last = Date.now());
    const t = setInterval(() => !document.hidden && Date.now() - last < AWAY && studied.set(addMinutes(studied.get(), dayOf(new Date()), STEP / 60_000)), STEP);
    window.addEventListener('pointerdown', here);
    window.addEventListener('keydown', here);
    return () => {
      clearInterval(t);
      window.removeEventListener('pointerdown', here);
      window.removeEventListener('keydown', here);
    };
  }, [on]);
}
export const minutesText = (min: number) => (min < 60 ? `${Math.round(min)} min` : `${Math.floor(min / 60)} h${Math.round(min % 60) ? ` ${Math.round(min % 60)} min` : ''}`);
