import { EGGS } from './eggs';
/** Which Easter eggs this person has found, kept on their device. */
const KEY = 'eggs';
export const found = (): string[] => {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(kept) ? kept.filter((id) => EGGS.some((x) => x.id === id)) : [];
  } catch {
    return [];
  }
};
export function find(id: string): { count: number; fresh: boolean } {
  const all = found();
  const fresh = !all.includes(id);
  if (fresh) {
    all.push(id);
    try {
      localStorage.setItem(KEY, JSON.stringify(all));
    } catch {
      /* it still works, just not remembered */
    }
  }
  return { count: all.length, fresh };
}
