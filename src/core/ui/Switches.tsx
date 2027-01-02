import { useState } from 'react';
import { flushSync } from 'react-dom';
import { region, setRegion } from '../region';
import { setTheme, useTheme } from '../theme';
import { flipAway } from './intro';
import { cx } from './primitives';
import { burst } from './StarField';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const middle = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};
/** The two switches are the same shape: a track with a round knob that slides from one end to the other. */
const TRACK = 'group relative block h-8 w-[3.75rem] overflow-hidden rounded-full border border-line transition-colors duration-500';
const KNOB = 'absolute top-[3px] left-[3px] size-6 rounded-full shadow-md shadow-black/25 transition-transform duration-500 [transition-timing-function:cubic-bezier(.3,1.5,.5,1)] group-active:scale-90';
const PRESS = 'flex h-11 items-center rounded-full px-1';

/** Night and day: the moon slides across and becomes the sun, and the change spreads over the page from there. */
export function ThemeSwitch() {
  const light = useTheme() === 'light';
  const flip = (e: React.MouseEvent<HTMLElement>) => {
    const next = light ? 'dark' : 'light';
    const { x, y } = middle(e.currentTarget);
    if (calm()) return setTheme(next);
    burst(x, y);
    if (!document.startViewTransition) return setTheme(next);
    const change = document.startViewTransition(() => flushSync(() => setTheme(next)));
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    change.ready
      .then(() => document.documentElement.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 750, easing: 'cubic-bezier(.5,0,.2,1)', pseudoElement: '::view-transition-new(root)' }))
      .catch(() => {}); // pressed again before it got going
  };
  return (
    <button data-in="stay" type="button" role="switch" aria-checked={light} aria-label="Light mode" title={light ? 'Switch to dark mode' : 'Switch to light mode'} onClick={flip} className={PRESS}>
      <span className={cx(TRACK, light ? 'bg-[#8ec9f5]' : 'bg-[#1b2040]')}>
        {/* Stars by night, a cloud by day */}
        <svg viewBox="0 0 60 32" className="absolute inset-0 size-full" aria-hidden>
          <g fill="#fff" className={cx('transition duration-500', light && '-translate-y-6 opacity-0')}>
            <circle cx="38" cy="10" r="1.3" /><circle cx="49" cy="14" r="1" /><circle cx="42" cy="21" r="0.900" /><circle cx="52" cy="23" r="1.300" />
          </g>
          <path d="M9 23a4 4 0 0 1 .6-7.900 5.500 5.500 0 0 1 10.300-1.200A4.600 4.600 0 0 1 21 23Z" fill="#fff" className={cx('transition duration-500', !light && 'translate-y-6 opacity-0')} />
        </svg>
        <span className={cx(KNOB, 'overflow-hidden', light ? 'translate-x-7 bg-[#ffc93c]' : 'bg-[#e9ecf5]')}>
          <span className={cx('absolute inset-0 transition duration-500', light && 'translate-x-5 opacity-0')}>
            {[['30%', '24%', '26%'], ['56%', '50%', '20%'], ['24%', '60%', '15%']].map(([left, top, width]) => <i key={left} className="absolute aspect-square rounded-full bg-[#c3c9da]" style={{ left, top, width }} />)}
          </span>
        </span>
      </span>
    </button>
  );
}

/**
 * Each side of the flag goes as the turn passes halfway. The browser's own way of hiding the far side isn't enough:
 * Safari flattens the page while light and dark change over, and the side underneath shows through.
 */
const FACE = 'backface-hidden transition-opacity delay-250 duration-0';

/** American or British: the flag slides across and turns over, and the words on the page turn over after it. */
export function RegionSwitch() {
  const [to, setTo] = useState(region);
  const british = to === 'uk';
  const flip = async (e: React.MouseEvent<HTMLElement>) => {
    if (to !== region) return;
    const next = region === 'us' ? 'uk' : 'us';
    setTo(next);
    if (!calm()) {
      const { x, y } = middle(e.currentTarget);
      burst(x, y);
      await flipAway(x, y);
    }
    setRegion(next);
  };
  return (
    <button data-in="stay" type="button" aria-label={british ? 'British units and spelling. Switch to American' : 'American units and spelling. Switch to British'} title={british ? 'Switch to American units and spelling' : 'Switch to British units and spelling'} onClick={flip} className={PRESS}>
      <span className={cx(TRACK, 'bg-surface-2')}>
        <span className={cx('absolute inset-y-0 right-[9px] flex items-center text-xs font-bold transition duration-300', british && 'translate-x-3 opacity-0')}>US</span>
        <span className={cx('absolute inset-y-0 left-[9px] flex items-center text-xs font-bold transition duration-300', !british && '-translate-x-3 opacity-0')}>UK</span>
        <span className={cx(KNOB, 'perspective-[200px]', british && 'translate-x-7')}>
          <span className={cx('absolute inset-0 transition-transform duration-500 ease-[cubic-bezier(.4,0,.6,1)] transform-3d', british && 'rotate-y-180')}>
            <Flag className={cx(FACE, british && 'opacity-0')}>
              <path fill="#fff" d="M0 0h24v24H0z" />
              <path stroke="#c8313e" strokeWidth="2.700" d="M0 1.400h24M0 6.700h24M0 12h24M0 17.300h24M0 22.600h24" />
              <path fill="#2b3a78" d="M0 0h13v10.700H0z" />
              <g fill="#fff"><circle cx="5" cy="5" r="1" /><circle cx="8.500" cy="3.500" r="1" /><circle cx="8.500" cy="7.500" r="1" /><circle cx="4" cy="8.500" r="0.900" /><circle cx="11.500" cy="5.500" r="0.900" /></g>
            </Flag>
            <Flag className={cx(FACE, 'rotate-y-180', !british && 'opacity-0')}>
              <path fill="#2b3a78" d="M0 0h24v24H0z" />
              <path stroke="#fff" strokeWidth="5" d="M0 0l24 24M24 0L0 24" />
              <path stroke="#c8313e" strokeWidth="1.800" d="M0 0l24 24M24 0L0 24" />
              <path stroke="#fff" strokeWidth="7.500" d="M12 0v24M0 12h24" />
              <path stroke="#c8313e" strokeWidth="4.200" d="M12 0v24M0 12h24" />
            </Flag>
          </span>
        </span>
      </span>
    </button>
  );
}
const Flag = ({ className, children }: { className: string; children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" aria-hidden className={cx('absolute inset-0 size-full rounded-full', className)}>{children}</svg>
);
