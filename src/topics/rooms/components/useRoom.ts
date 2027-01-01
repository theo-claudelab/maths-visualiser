import { useCallback, useEffect, useRef, useState } from 'react';
import { LOBBY, newest, readState } from '../logic/room';
import type { Member, Play, Stage, State } from '../logic/room';

/** This tab's proof of who it is in a room. Kept for the tab only, so a reload is still you and a second tab is someone else. */
function myId(): string {
  try {
    const kept = sessionStorage.getItem('room-id');
    if (kept) return kept;
    const id = crypto.randomUUID();
    sessionStorage.setItem('room-id', id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}
type Without<T> = T extends unknown ? Omit<T, 'v' | 'by'> : never;
export type NewStage = Without<Stage>;
export interface Room {
  me: string | null;
  members: Member[];
  stage: Stage;
  play: Play;
  trouble: 'full' | 'offline' | null;
  /** Nobody's touched this tab for a long time, so it's stopped asking. */
  asleep: boolean;
  wake: () => void;
  begin: (s: NewStage) => void;
  act: (p: Partial<Play>) => void;
  wave: (e: string) => void;
}
const IDLE = 20 * 60_000;

/** Being in a room: sends what you've done, gets what everyone else has, every second or two. */
export function useRoom(code: string, name: string): Room {
  const [id] = useState(myId);
  const [me, setMe] = useState<string | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [trouble, setTrouble] = useState<Room['trouble']>(null);
  const [asleep, setAsleep] = useState(false);
  const [mine, setMine] = useState<State>({ stage: LOBBY, play: { v: 0 } });
  const now = useRef(mine);
  const touched = useRef(Date.now());
  const poke = useRef<() => void>(() => {});
  const change = useCallback((next: State) => {
    now.current = next;
    setMine(next);
  }, []);

  useEffect(() => {
    let timer = 0;
    let [gone, busy, again, failed] = [false, false, false, 0];
    const turn = async () => {
      clearTimeout(timer);
      if (gone) return;
      if (busy) return void (again = true);
      if (Date.now() - touched.current > IDLE) return setAsleep(true);
      busy = true;
      again = false;
      try {
        const r = await fetch('/api/room', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, id, name, state: now.current }), signal: AbortSignal.timeout(8000) });
        if (gone) return;
        if (r.status === 409) setTrouble('full');
        else if (!r.ok) throw new Error(String(r.status));
        else {
          const d = (await r.json()) as { me: string; members: (Omit<Member, 'state'> & { state: unknown })[] };
          if (gone) return;
          const all = d.members.map((m) => ({ ...m, state: readState(m.state) })).sort((a, b) => a.since - b.since || (a.pub < b.pub ? -1 : 1));
          const stage = newest(now.current.stage, all);
          // A new round has started: whatever you did in the last one is over
          if (stage !== now.current.stage && (stage.v !== now.current.stage.v || stage.by !== now.current.stage.by)) {
            change({ ...now.current, stage, play: { v: stage.v } });
            again = true;
          }
          setMe(d.me);
          setMembers(all);
          setTrouble(null);
          failed = 0;
        }
      } catch {
        if (gone) return;
        if (++failed > 2) setTrouble('offline');
      } finally {
        busy = false;
      }
      const quiet = Date.now() - touched.current > 60_000;
      timer = window.setTimeout(turn, again ? 60 : document.hidden ? 12_000 : failed ? Math.min(15_000, 2000 * failed) : quiet && now.current.stage.kind !== 'quiz' ? 3500 : 1400);
    };
    poke.current = () => {
      touched.current = Date.now();
      void turn();
    };
    const touch = () => (touched.current = Date.now());
    const back = () => !document.hidden && void turn();
    const leave = () => navigator.sendBeacon?.('/api/room', JSON.stringify({ code, id, leave: true }));
    window.addEventListener('pointerdown', touch);
    window.addEventListener('keydown', touch);
    window.addEventListener('pagehide', leave);
    document.addEventListener('visibilitychange', back);
    // A moment first, so a code that's still being typed isn't joined
    timer = window.setTimeout(turn, 500);
    return () => {
      gone = true;
      clearTimeout(timer);
      window.removeEventListener('pointerdown', touch);
      window.removeEventListener('keydown', touch);
      window.removeEventListener('pagehide', leave);
      document.removeEventListener('visibilitychange', back);
      leave();
    };
  }, [code, id, name, change]);

  const begin = (s: NewStage) => {
    const stage = { ...s, v: now.current.stage.v + 1, by: me ?? '' } as Stage;
    change({ ...now.current, stage, play: { v: stage.v } });
    poke.current();
  };
  const act = (p: Partial<Play>) => {
    change({ ...now.current, play: { ...now.current.play, ...p, v: now.current.stage.v } });
    poke.current();
  };
  const wave = (e: string) => {
    change({ ...now.current, wave: { e, n: (now.current.wave?.n ?? 0) + 1 } });
    poke.current();
  };
  const wake = () => {
    setAsleep(false);
    poke.current();
  };
  // Your own part is what you last did, not what came back a moment ago
  const shown = members.map((m) => (m.pub === me ? { ...m, state: mine } : m));
  return { me, members: shown, stage: mine.stage, play: mine.play, trouble, asleep, wake, begin, act, wave };
}
