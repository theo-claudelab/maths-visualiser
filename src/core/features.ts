import { storedList } from './stored';

/**
 * The parts of Asyou that bring something in from elsewhere, which can each be switched off. What's off isn't
 * recognized, isn't offered, and never asks the internet for anything. Only what's off is kept, so new ones start on.
 */
export type Feature = 'tape' | 'theoweb' | 'news' | 'sports' | 'stocks' | 'weather' | 'maps' | 'watch' | 'music' | 'lookup' | 'recipes' | 'air' | 'sky' | 'quakes' | 'rooms' | 'elsewhere';
const off = storedList<string>('features-off', []);
export const useOff = off.use;
export const isOff = (f: Feature) => off.get().includes(f);
export const useIsOff = (f: Feature) => off.use().includes(f);
export const setOn = (f: Feature, on: boolean) => off.set(on ? off.get().filter((x) => x !== f) : [...new Set([...off.get(), f])]);
