import { useSyncExternalStore } from 'react';

export type Theme = 'dark' | 'light';
const listeners = new Set<() => void>();
const root = () => document.documentElement;

export const theme = (): Theme => (root().classList.contains('light') ? 'light' : 'dark');

/** Choose light or dark, and remember it. index.html reads it back before the page is drawn, so it never flashes. */
export function setTheme(t: Theme) {
  root().classList.toggle('light', t === 'light');
  root().classList.toggle('dark', t === 'dark');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'light' ? '#e4e4f6' : '#1c1d2d');
  try {
    localStorage.setItem('theme', t);
  } catch {
    /* storage unavailable: it lasts until the page closes */
  }
  listeners.forEach((l) => l());
}
export const useTheme = () =>
  useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), theme);
