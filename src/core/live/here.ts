import { storedList } from '../stored';

/**
 * Where you are, if you've said so. It stays on this device (it's left out of sync), and it's only ever as
 * exact as two decimal places, about a kilometer: plenty for the weather, and not your front door.
 */
export interface Here { latitude: number; longitude: number; /** If a town was typed, rather than found. */ name?: string }
const kept = storedList<Here>('here', []);
const ok = (h: Here | undefined) => (h && Number.isFinite(h.latitude) && Number.isFinite(h.longitude) ? h : null);
export const useHere = () => ok(kept.use()[0]);
export const setHere = (p: { latitude: number; longitude: number; name: string }) => kept.set([{ latitude: Number(p.latitude.toFixed(2)), longitude: Number(p.longitude.toFixed(2)), name: p.name }]);
export const forgetHere = () => kept.set([]);
export const canLocate = () => typeof navigator !== 'undefined' && 'geolocation' in navigator;
export const locate = () =>
  new Promise<boolean>((done) => {
    navigator.geolocation.getCurrentPosition(
      (p) => (kept.set([{ latitude: Number(p.coords.latitude.toFixed(2)), longitude: Number(p.coords.longitude.toFixed(2)) }]), done(true)),
      () => done(false),
      { timeout: 15_000, maximumAge: 600_000 },
    );
  });
