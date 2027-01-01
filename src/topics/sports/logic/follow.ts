import { storedList } from '@/core/stored';
import { teams } from './sports';
import type { Team } from './sports';

/** The teams you follow, by id, for the page about your day. */
export const followed = storedList<string>('teams', []);
export const teamsOf = (ids: string[]): Team[] => ids.flatMap((id) => teams.find((t) => t.id === id) ?? []);
export const follow = (id: string, on: boolean) => followed.set(on ? [...new Set([...followed.get(), id])].slice(0, 12) : followed.get().filter((x) => x !== id));
