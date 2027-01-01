import { useEffect, useMemo, useState } from 'react';
import { useOff } from '@/core/features';
import { history } from '@/core/history';
import { useNow } from '@/core/live/useNow';
import { useRemote } from '@/core/live/useRemote';
import { dayOf } from '@/core/log';
import { storedList } from '@/core/stored';
import { XIcon } from '@/core/ui/icons';
import { lessons, terms } from '@/topics/classes/logic/classes';
import { decks } from '@/topics/flashcards/logic/flashcards';
import { habits } from '@/topics/habits/logic/habits';
import { homework } from '@/topics/homework/logic/homework';
import { plans } from '@/topics/plan/logic/plan';
import { spent } from '@/topics/spending/logic/spending';
import { followed, teamsOf } from '@/topics/sports/logic/follow';
import { fetchTeam } from '@/topics/sports/logic/sports';
import type { Team } from '@/topics/sports/logic/sports';
import { tilesFor } from './now';
import { DEFAULT, isPinned, usePins } from './pins';

/** Small things about the start page that have been turned off or put away. */
const away = storedList<'now' | 'setup'>('start-away', []);
export const useNowOn = () => !away.use().includes('now');
export const setNowOn = (on: boolean) => away.set(on ? away.get().filter((x) => x !== 'now') : [...away.get(), 'now']);

/** The tiles that come and go with the time of day, leaving out anything that's pinned anyway. */
export function useNowTiles(): string[] {
  const now = useNow(60_000);
  const on = useNowOn();
  const off = useOff();
  const pins = usePins();
  const stuff = { habits: habits.use(), homework: homework.use(), lessons: lessons.use(), terms: terms.use(), decks: decks.use(), plans: plans.use() };
  const mine = on && !off.includes('sports') ? teamsOf(followed.use()).slice(0, 3) : (followed.use(), []);
  const playing = [usePlaying(mine[0]), usePlaying(mine[1]), usePlaying(mine[2])].filter((t) => t !== null);
  const key = `${now.getTime()}`;
  return useMemo(() => {
    if (!on) return [];
    const any = stuff.habits.length > 0 || stuff.homework.length > 0 || spent.get().length > 0;
    return tilesFor(now, stuff, playing, any).filter((q) => !isPinned(pins, q) && !(q === 'what should I wear' && off.includes('weather')));
  }, [key, on, off, pins, ...Object.values(stuff), playing.map((t) => t.id).join()]);
}
/** The team, if there's a game today that's still to finish or only just has. */
function usePlaying(t: Team | undefined): Team | null {
  const d = useRemote(t ? `team:${t.id}` : null, (s) => fetchTeam(t!, s), 1200);
  const today = dayOf(new Date());
  return t && d.data && [d.data.now, d.data.next, d.data.last].some((g) => g?.at && dayOf(new Date(g.at)) === today) ? t : null;
}

/** Offered once, to someone who's new: not to anyone who's already made it theirs. */
export function SetupCard({ onPick }: { onPick: (q: string) => void }) {
  const gone = away.use().includes('setup');
  const pins = usePins();
  const used = [lessons.use(), habits.use(), homework.use(), plans.use(), decks.use(), followed.use(), spent.use()].some((l) => l.length > 0);
  const [settled] = useState(() => history().length > 25);
  // Once there's something of theirs here, it's done its job, even if all of that's deleted later
  useEffect(() => {
    if (used && !gone) away.set([...away.get(), 'setup']);
  }, [used, gone]);
  if (gone || used || settled || JSON.stringify(pins) !== JSON.stringify(DEFAULT)) return null;
  return (
    <div data-in="tile" className="relative mb-2.5">
      <button type="button" onClick={() => onPick('set up my day')} className="flex w-full items-center gap-3 rounded-2xl border border-accent/40 bg-accent-soft px-4 py-3 pr-12 text-left backdrop-blur hover:border-accent">
        <span aria-hidden className="text-2xl">👋</span>
        <span className="min-w-0"><span className="block font-medium">Make Asyou yours</span><span className="block truncate text-sm text-muted">Your town, teams, classes and habits</span></span>
      </button>
      <button type="button" aria-label="No thanks" onClick={() => away.set([...away.get(), 'setup'])} className="absolute inset-y-0 right-1 grid w-11 place-items-center text-muted hover:text-fg"><XIcon size={16} /></button>
    </div>
  );
}
