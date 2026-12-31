import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { hereZone, zoneCity } from './core/live/places';
import { useNow } from './core/live/useNow';
import { SPRING_SOFT } from './core/ui/motion';
import { MoonPicture } from './topics/moon/components/MoonScene';
import { moonAt } from './topics/moon/logic/moon';
import { isoWeek } from './topics/dates/logic/dates';

/** The start screen's live tiles. Each opens the full answer. */
export function Today({ onPick }: { onPick: (input: string) => void }) {
  const now = useNow();
  const moon = moonAt(now);
  const start = new Date(now.getFullYear(), 0, 1).getTime();
  const done = (now.getTime() - start) / (new Date(now.getFullYear() + 1, 0, 1).getTime() - start);
  const tiles: { ask: string; label: string; value: ReactNode; note: ReactNode }[] = [
    { ask: 'time', label: 'Time', value: now.toLocaleTimeString('en-GB'), note: zoneCity(hereZone()) },
    { ask: 'today', label: 'Date', value: now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }), note: `Week ${isoWeek(now)}` },
    {
      ask: 'new year',
      label: String(now.getFullYear()),
      value: `${(Math.floor(done * 1000) / 10).toFixed(1)}%`,
      note: (
        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-2">
          <span className="block h-full rounded-full bg-accent" style={{ width: `${done * 100}%` }} />
        </span>
      ),
    },
    {
      ask: 'moon phase',
      label: 'Moon',
      value: (
        <span className="flex items-center gap-2">
          <span className="w-7 shrink-0">
            <MoonPicture phase={moon.phase} />
          </span>
          {Math.round(moon.lit * 100)}%
        </span>
      ),
      note: moon.name,
    },
  ];
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING_SOFT, delay: 0.15 }} className="mx-auto mt-4 grid max-w-2xl grid-cols-2 gap-2.5 sm:grid-cols-4">
      {tiles.map((t) => (
        <button key={t.ask} type="button" onClick={() => onPick(t.ask)} className="min-w-0 rounded-2xl border border-line bg-surface/80 px-4 py-3 text-left backdrop-blur hover:border-accent/50">
          <span className="block text-xs text-muted">{t.label}</span>
          <span className="mt-0.5 block text-xl font-semibold whitespace-nowrap tabular-nums">{t.value}</span>
          <span className="block truncate text-xs text-muted">{t.note}</span>
        </button>
      ))}
    </motion.div>
  );
}
