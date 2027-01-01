import type { ReactNode } from 'react';

/** A ring that fills up, with something in the middle. `at` goes from 0 to 1. */
export function Ring({ at, size = 220, width = 12, color = 'var(--accent)', children }: { at: number; size?: number; width?: number; color?: string; children?: ReactNode }) {
  const r = (size - width) / 2;
  const round = 2 * Math.PI * r;
  return (
    <span className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg aria-hidden viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" fill="none" strokeWidth={width}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--line)" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeLinecap="round" strokeDasharray={round} strokeDashoffset={round * (1 - Math.max(0, Math.min(1, at)))} opacity={at > 0.002 ? 1 : 0} className="transition-[stroke-dashoffset] duration-700 motion-reduce:transition-none" />
      </svg>
      <span className="relative min-w-0 px-5 text-center">{children}</span>
    </span>
  );
}
