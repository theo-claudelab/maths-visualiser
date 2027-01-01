import { AnimatePresence, motion } from 'motion/react';
import { forget, useHistory } from '../history';
import { LOCALE } from '../region';
import { XIcon } from './icons';
import { SPRING, SPRING_SNAPPY } from './motion';
import { Button } from './primitives';

const SHEET = {
  open: { clipPath: 'inset(0% 0% 0% 0% round 1.5rem)', opacity: 1, y: 0, transition: { clipPath: { duration: 0.42, ease: [0.16, 1, 0.3, 1] }, y: SPRING, opacity: { duration: 0.1 }, delayChildren: 0.08, staggerChildren: 0.035 } },
  closed: { clipPath: 'inset(0% 6% 100% 6% round 1.5rem)', opacity: 0, y: -10, transition: { duration: 0.2, ease: 'easeIn' } },
} as const;
/** Each question swings down into place, like a page being turned back. */
const ROW = {
  open: { opacity: 1, rotateX: 0, y: 0, transition: SPRING_SNAPPY },
  closed: { opacity: 0, rotateX: -75, y: -14 },
} as const;
const SHOWN = 30;

function when(at: number): string {
  const d = new Date(at);
  const today = new Date().toDateString();
  if (d.toDateString() === today) return d.toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' });
  return d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' });
}

/** The questions asked before, unfolding out of the bottom of the search bar when it's held down. */
export function HistorySheet({ open, onPick, onClose }: { open: boolean; onPick: (q: string) => void; onClose: () => void }) {
  const all = useHistory();
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          variants={SHEET}
          initial="closed"
          animate="open"
          exit="closed"
          role="dialog"
          aria-label="Questions you've asked"
          // As tall as there's room for under the bar
          ref={(el) => void (el && (el.style.maxHeight = `${Math.max(220, innerHeight - el.parentElement!.getBoundingClientRect().bottom - 24)}px`))}
          className="absolute inset-x-0 top-full z-20 mt-2 flex origin-top flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl shadow-black/30"
        >
          <div className="flex items-center gap-2 px-4 pt-3 pb-2">
            <Rewind />
            <h2 className="font-semibold">Your questions</h2>
            <button type="button" aria-label="Close" onClick={onClose} className="ml-auto flex size-10 items-center justify-center rounded-xl text-muted hover:bg-surface-2 hover:text-fg"><XIcon size={16} /></button>
          </div>
          {all.length === 0 && <motion.p variants={ROW} className="px-4 pt-2 pb-6 text-sm text-muted">Nothing yet. Questions you ask will show up here.</motion.p>}
          <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2 [perspective:700px]">
            {all.slice(0, SHOWN).map((a) => (
              <motion.li key={a.q} variants={ROW} className="flex origin-top items-center rounded-xl hover:bg-surface-2">
                <button type="button" onClick={() => onPick(a.q)} className="flex min-w-0 flex-1 items-baseline justify-between gap-3 px-3 py-2.5 text-left">
                  <span className="truncate font-mono text-sm">{a.q}</span>
                  <span className="shrink-0 text-xs text-muted tabular-nums">{when(a.at)}</span>
                </button>
                <button type="button" aria-label={`Forget ${a.q}`} onClick={() => forget(a.q)} className="flex size-10 shrink-0 items-center justify-center rounded-xl text-muted hover:text-fg"><XIcon size={14} /></button>
              </motion.li>
            ))}
          </ul>
          {/* The rest, with searching, clearing and turning it off */}
          <div className="border-t border-line p-2 text-center"><Button size="sm" variant="ghost" onClick={() => onPick('history')}>{all.length ? 'Search or clear' : 'History settings'}</Button></div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** A clock whose hands run backwards as the sheet opens. */
function Rewind() {
  const hand = (turns: number) => ({ initial: { rotate: turns * 360 }, animate: { rotate: 0 }, transition: { duration: 1.1, ease: [0.16, 1, 0.3, 1] as const }, style: { transformBox: 'view-box' as const, transformOrigin: '12px 12px' } });
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="text-accent" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <motion.path d="M12 12V7" {...hand(3)} />
      <motion.path d="M12 12h3.500" {...hand(1)} />
    </svg>
  );
}
