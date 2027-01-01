import { LOCALE } from '@/core/region';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { cx } from './primitives';

const BOX = 'w-full min-w-0 rounded-2xl border border-line bg-surface-2/60 px-4 outline-none transition-colors focus:border-accent/60 focus:ring-4 focus:ring-accent/10';

/** A number you can type. It keeps exactly what you're typing, and reports each value that makes sense. */
export function NumberField({ value, onChange, label, big, prefix, suffix, min = -Infinity, max = Infinity }: { value: number; onChange: (v: number) => void; label: string; big?: boolean; prefix?: string; suffix?: string; min?: number; max?: number }) {
  const [draft, setDraft] = useState<string | null>(null);
  const read = (s: string) => {
    const v = Number(s.replace(/,/g, '').replace(/−/g, '-'));
    return s.trim() && Number.isFinite(v) && v >= min && v <= max ? v : null;
  };
  const shown = draft ?? plain(value);
  return (
    <label className="relative block min-w-0">
      {prefix && <span className={cx('pointer-events-none absolute inset-y-0 left-4 flex items-center text-muted', big && 'text-2xl')}>{prefix}</span>}
      <input
        aria-label={label}
        inputMode="decimal"
        value={shown}
        aria-invalid={draft !== null && read(draft) === null}
        onFocus={(e) => (setDraft(shown), e.currentTarget.select())}
        onBlur={() => setDraft(null)}
        onChange={(e) => {
          setDraft(e.target.value);
          const v = read(e.target.value);
          if (v !== null) onChange(v);
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className={cx(BOX, 'tabular-nums aria-invalid:border-bad/50', big ? 'h-16 text-2xl font-semibold' : 'h-11', prefix && (big ? 'pl-10' : 'pl-8'), suffix && 'pr-10')}
      />
      {suffix && <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-muted">{suffix}</span>}
    </label>
  );
}
/** A number written so it can be read back: no commas, no exponent, no floating-point noise. */
export const plain = (v: number) => {
  const n = Number(v.toPrecision(10));
  return Math.abs(n) >= 1e15 || (n !== 0 && Math.abs(n) < 1e-6) ? n.toLocaleString(LOCALE, { useGrouping: false, maximumSignificantDigits: 6 }) : String(n);
};

export function Select({ value, onChange, label, children }: { value: string; onChange: (v: string) => void; label: string; children: ReactNode }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={cx(BOX, 'select h-11 cursor-pointer appearance-none truncate')}>
      {children}
    </select>
  );
}

/** A labelled slider with its value beside it. */
export function Slider({ label, value, onChange, min, max, step = 1, show }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; show?: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 flex items-baseline justify-between text-sm">
        <span className="text-muted">{label}</span>
        <span className="font-semibold tabular-nums">{show ?? value}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={Math.min(max, Math.max(min, value))} onChange={(e) => onChange(Number(e.target.value))} className="slider" style={{ '--at': `${((Math.min(max, Math.max(min, value)) - min) / (max - min)) * 100}%` } as React.CSSProperties} />
    </label>
  );
}

/** Whether `fn` has been called in the last second or so: for "Copied". */
export function useFlash(ms = 1200): [boolean, () => void] {
  const [on, setOn] = useState(0);
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => setOn(0), ms);
    return () => clearTimeout(t);
  }, [on, ms]);
  return [on > 0, () => setOn((n) => n + 1)];
}

/** A plain text box in the same look as the others. */
export const TextField = ({ label, className, ...rest }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) => (
  <label className={cx('block min-w-0', className)}>
    <span className="mb-1.5 block text-sm text-muted">{label}</span>
    {/* 16px, or iPhones zoom in on it */}
    <input autoComplete="off" {...rest} className={cx(BOX, 'h-11 text-[16px] placeholder:text-muted/70')} />
  </label>
);

/** Which days of the week, as seven buttons. 0 is Sunday. */
export function DayPicker({ value, onChange, label }: { value: number[]; onChange: (v: number[]) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex gap-1.5">
      {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d, i) => {
        const on = value.includes(i);
        return <button key={d} type="button" aria-label={d} aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== i) : [...value, i].sort())} className={cx('h-11 min-w-0 flex-1 rounded-xl border text-sm font-medium transition active:scale-95', on ? 'border-accent bg-accent text-accent-fg' : 'border-line bg-surface text-muted hover:border-accent/50')}>{d[0]}</button>;
      })}
    </div>
  );
}
