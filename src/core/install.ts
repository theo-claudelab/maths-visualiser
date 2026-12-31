import { useSyncExternalStore } from 'react';

/** Chrome's and Edge's offer to install the site, kept until someone wants it. */
interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
let offer: InstallEvent | null = null;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

const installed = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
/** iPhones and iPads can only install from Safari's Share menu, so all we can do is say how. */
const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export type Install = 'offer' | 'by hand' | null;
const state = (): Install => (installed() ? null : offer ? 'offer' : apple() ? 'by hand' : null);
export const useInstall = (): Install => useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), state);

export async function install() {
  const e = offer;
  if (!e) return;
  offer = null; // it can only be used once
  await e.prompt();
  tell();
}

/** Listen for the offer, and keep the site for when there's no internet. */
export function startInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    offer = e as InstallEvent;
    tell();
  });
  window.addEventListener('appinstalled', () => ((offer = null), tell()));
  // A tab left open across an update can ask for a file that's gone: load the new version (once, not in a loop)
  window.addEventListener('vite:preloadError', () => {
    const last = Number(sessionStorage.getItem('reloaded') ?? 0);
    if (!navigator.onLine || Date.now() - last < 60_000) return;
    sessionStorage.setItem('reloaded', String(Date.now()));
    location.reload();
  });
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    // After the page is up, so it never competes with the first load
    window.addEventListener('load', () => setTimeout(() => navigator.serviceWorker.register('/sw.js').catch(() => {}), 1500));
  }
}
