import { motion } from 'motion/react';
import { useMemo } from 'react';
import { ChevronRightIcon } from '@/core/ui/icons';
import { coming, when } from '../logic/calendar';
import { useLook, useToday } from '../logic/store';

/** A line on the start page for the time of year, and what's next. */
export function SeasonCard({ onPick }: { onPick: (q: string) => void }) {
  const now = useLook();
  const today = useToday();
  // Not the thing it's already talking about
  const next = useMemo(() => coming(today).find((c) => c.date > today && !now?.hello.includes(c.name.replace(/ Day$/, ''))), [today, now]);
  if (!now) return null;
  return (
    <button data-in="tile" type="button" onClick={() => onPick("what's coming up")} className="group mb-2.5 flex w-full items-center gap-3 rounded-2xl border border-line bg-surface/80 px-3.5 py-2.5 text-left backdrop-blur hover:border-accent/50">
      <motion.span key={now.id} aria-hidden initial={{ scale: 0.4, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 12 }} className="text-2xl">{now.look.icon}</motion.span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{now.hello}</span>
        {next && <span className="block truncate text-xs text-muted">Next: {next.name}, {when(next, today)}</span>}
      </span>
      <ChevronRightIcon size={16} />
    </button>
  );
}
