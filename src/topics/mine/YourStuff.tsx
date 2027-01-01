import { motion } from 'motion/react';
import { useMemo } from 'react';
import { Chip } from '@/core/ui/primitives';
import { SPRING } from '@/core/ui/motion';
import { findMine } from './logic/mine';

/** When something's only being looked up, anything of yours about it comes first. */
export function YourStuff({ q, onPick }: { q: string; onPick: (q: string) => void }) {
  const hits = useMemo(() => findMine(q).filter((h) => h.kind !== 'Asked before' && h.kind !== 'Pinned').slice(0, 3), [q]);
  if (!hits.length) return null;
  return (
    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SPRING} className="overflow-hidden">
      <div role="group" aria-label="In your stuff" className="flex flex-wrap items-center gap-2 px-4 pt-3 text-sm">
        <span className="text-muted">Yours:</span>
        {hits.map((h, i) => <Chip key={i} onClick={() => onPick(h.q)}><span className="block max-w-56 truncate">{h.kind}: {h.title}</span></Chip>)}
      </div>
    </motion.div>
  );
}
