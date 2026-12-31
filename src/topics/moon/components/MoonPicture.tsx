import { useId } from 'react';
import { litPath } from '../logic/moon';

export function MoonPicture({ phase }: { phase: number }) {
  const id = useId();
  return (
    <svg viewBox="-52 -52 104 104" className="block w-full" aria-hidden>
      <clipPath id={id}>
        <path d={litPath(phase, 48)} />
      </clipPath>
      <circle r={48} fill="var(--moon-dark)" stroke="var(--line)" />
      <g clipPath={`url(#${id})`}>
        <circle r={48} fill="#e6e4da" />
        {[[-16, -18, 13], [12, -22, 9], [20, 2, 11], [-22, 10, 8], [2, 22, 7], [-4, -2, 6], [22, 24, 5]].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#c4c1b4" opacity={0.7} />
        ))}
      </g>
    </svg>
  );
}
