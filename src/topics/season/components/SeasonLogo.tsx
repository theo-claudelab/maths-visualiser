import { useRef } from 'react';
import { Logo } from '@/core/ui/Logo';
import { sparkle } from '@/core/ui/sparkle';
import { LOOKS } from '../logic/looks';
import type { LookId } from '../logic/looks';
import { DOODLES } from './doodles';
import { Hat } from './Hat';

/** The name on the start page, drawn for the time of year. Tapping it makes the letters jump and the o do a turn. */
export function SeasonLogo({ id, onTap }: { id?: LookId; onTap: () => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  const doodle = id && DOODLES[id];
  const hat = id && LOOKS[id].hat;
  const play = () => {
    onTap();
    const el = ref.current;
    if (!el || !doodle || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const jump = (x: Element, i: number) => x.animate([{ transform: 'none' }, { transform: 'translateY(-.24em) rotate(-5deg) scale(1.04)', easing: 'ease-in' }, { transform: 'none' }], { duration: 420, delay: i * 70, easing: 'ease-out' });
    el.querySelectorAll('[data-letter]').forEach(jump);
    const o = el.querySelector('[data-o]');
    o?.animate([{ transform: 'none' }, { transform: 'translateY(-34px) rotate(180deg) scale(1.15)' }, { transform: 'rotate(360deg)' }], { duration: 850, delay: 210, easing: 'cubic-bezier(.4,0,.3,1)' });
    sparkle(o, 14);
  };
  return (
    <span ref={ref} onClick={play} title={id && LOOKS[id].name} className={`block touch-manipulation select-none [text-shadow:none] ${doodle ? 'mb-7 text-[3.75rem] leading-none sm:text-7xl' : 'mb-5 text-4xl sm:text-5xl'}`}>
      <Logo
        key={id}
        ink={doodle?.ink}
        wearing={hat && <Hat kind={hat} />}
        over={doodle && (
          // No wider than nothing, standing on the line, so the letters stay where they are
          <svg viewBox="0 0 10 10" className="doodle relative z-10 -mr-[0.1em] inline-block size-[0.1em] overflow-visible align-baseline">
            <g><g transform="translate(137.5 -17)"><g data-o style={{ transformBox: 'fill-box', transformOrigin: 'center' }}><g className={doodle.moves && `d-${doodle.moves}`}>{doodle.o}</g></g></g></g>
            {doodle.more && <g><g transform="translate(0 10)">{doodle.more}</g></g>}
          </svg>
        )}
      />
    </span>
  );
}
