import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';
import { ChevronRightIcon } from '@/core/ui/icons';
import { Button } from '@/core/ui/primitives';
import { GROUPS } from '../logic/groups';
import { LOOKS } from '../logic/looks';
import { choose, tryOn, useTrying } from '../logic/store';

const ALL = GROUPS.flatMap(([, ids]) => ids);
/** While a look's being tried on: step through the rest, keep this one, or go back to how it was. */
export function PreviewBar({ started }: { /** Something's been asked, so the trying on is over. */ started: boolean }) {
  const id = useTrying();
  useEffect(() => {
    if (started) tryOn(null);
  }, [started]);
  useEffect(() => {
    if (!id) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && tryOn(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [id]);
  const step = (by: number) => id && tryOn(ALL[(ALL.indexOf(id) + by + ALL.length) % ALL.length]);
  const arrow = 'grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-fg';
  return (
    <AnimatePresence>
      {id && (
        <motion.div key="preview" role="group" aria-label="Preview" initial={{ y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 90, opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 32 }} className="fixed inset-x-3 bottom-[calc(.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-2xl border border-line bg-surface p-2 shadow-xl">
          <div className="flex items-center">
            <button type="button" aria-label="Previous look" onClick={() => step(-1)} className={`${arrow} rotate-180`}><ChevronRightIcon size={20} /></button>
            <p role="status" className="min-w-0 flex-1 text-center">
              <span className="block text-xs text-muted">Preview {ALL.indexOf(id) + 1} of {ALL.length}</span>
              <span className="block truncate font-medium"><span aria-hidden>{LOOKS[id].icon}</span> {LOOKS[id].name}</span>
            </p>
            <button type="button" aria-label="Next look" onClick={() => step(1)} className={arrow}><ChevronRightIcon size={20} /></button>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button size="sm" variant="ghost" onClick={() => (choose(id), tryOn(null))}>Keep this one</Button>
            <Button size="sm" variant="primary" onClick={() => tryOn(null)}>Done</Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
