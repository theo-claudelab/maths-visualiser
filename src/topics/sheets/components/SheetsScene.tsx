import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAsk } from '@/core/ask';
import { LOCALE } from '@/core/region';
import { AnswerLayout } from '@/core/ui/Answer';
import { useFlash } from '@/core/ui/fields';
import { rolled } from '@/core/ui/Rolling';
import { SPRING } from '@/core/ui/motion';
import { Button, Panel, cx } from '@/core/ui/primitives';
import { TEMPLATES, needs, readLine, work } from '../logic/sheet';
import type { Live, Sheet, SheetQuery } from '../logic/sheet';
import { show } from '../logic/show';
import { newSheet, saveSheet, sheets } from '../logic/store';
import { useLiveValues } from './useLiveValues';

export function SheetsScene({ problem }: { problem: SheetQuery }) {
  const all = sheets.use();
  const ask = useAsk();
  const low = problem.kind === 'open' ? problem.name.toLowerCase() : null;
  const open = low === null ? undefined : all.find((s) => s.name.toLowerCase() === low);
  const template = low === null ? undefined : TEMPLATES.find((t) => t.name.toLowerCase() === low);
  if (open) return <Editor key={open.id} sheet={open} />;
  // Nothing's kept until something's been changed
  if (template) return <Editor key={template.name} sheet={{ id: '', name: template.name, lines: template.lines, at: 0 }} />;
  return (
    <AnswerLayout>
      <div className="py-2 text-center">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Sums that keep up with each other</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-balance text-muted">Write a few lines, like “rent = $900”, and use the names in other lines. Change a number and everything follows.</p>
      </div>
      {all.length > 0 && (
        <Panel title="Your sheets">
          <ul className="divide-y divide-line">
            {all.map((s) => <li key={s.id}><button type="button" onClick={() => ask(`sheet ${s.name}`)} className="flex w-full items-baseline justify-between gap-3 py-3 text-left hover:text-accent"><span className="min-w-0 truncate font-medium">{s.name}</span><span className="shrink-0 text-sm text-muted">{new Date(s.at).toLocaleDateString(LOCALE, { month: 'short', day: 'numeric' })}</span></button></li>)}
          </ul>
        </Panel>
      )}
      <Panel title="Start one">
        <div className="trickle grid gap-2 sm:grid-cols-2">
          {[{ name: 'Blank sheet', about: 'Start from nothing', lines: null }, ...TEMPLATES].map((t) => (
            <button key={t.name} type="button" onClick={() => ask(`sheet ${t.lines ? t.name : newSheet('My sheet', ['']).name}`)} className="rounded-2xl border border-line bg-surface-2/60 px-4 py-3 text-left transition hover:border-accent/50 active:scale-[0.98]">
              <span className="block font-medium">{t.name}</span><span className="block text-sm text-muted">{t.about}</span>
            </button>
          ))}
        </div>
      </Panel>
    </AnswerLayout>
  );
}

/** Changing just the number in a line, leaving its name, sign and anything after it alone. */
const withNumber = (line: string, v: number) => {
  const at = /=|:/.exec(line)?.index ?? -1;
  return line.slice(0, at + 1) + line.slice(at + 1).replace(/-?\d[\d,]*(?:\.\d+)?/, v.toLocaleString('en-US', { maximumFractionDigits: 4 }));
};

function Editor({ sheet: first }: { sheet: Sheet }) {
  const ask = useAsk();
  const [s, setS] = useState(first);
  const [on, setOn] = useState<number | null>(null);
  const [sure, setSure] = useState(false);
  const [copied, flash] = useFlash();
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const go = useRef<{ at: number; end: boolean } | null>(null);
  // Changes from another device, or this one in another tab
  useEffect(() => { if (first.id && first.at > s.at) setS(first); }, [first]);
  const wants = useMemo(() => needs(s.lines), [s.lines]);
  const live: Live = useLiveValues(wants);
  const rows = useMemo(() => work(s.lines, live), [s.lines, live]);
  useEffect(() => {
    const g = go.current;
    const el = g && boxes.current[g.at];
    if (!el) return;
    go.current = null;
    el.focus();
    const at = g.end ? el.value.length : 0;
    el.setSelectionRange(at, at);
  });
  const change = (lines: string[], name = s.name) => {
    if (!s.id) {
      const made = newSheet(name, lines);
      setS(made);
      // A template that's been changed is yours now, under its own name
      if (made.name !== s.name) ask(`sheet ${made.name}`);
      return;
    }
    const next = { ...s, name, lines, at: Date.now() };
    setS(next);
    saveSheet(next);
  };
  const line = (i: number, text: string) => change(s.lines.map((l, k) => (k === i ? text : l)));
  const r = on === null ? undefined : rows[on];
  const slide = r?.kind === 'value' && r.plain && !r.percent ? r.value : null;
  return (
    <AnswerLayout>
      <div className="flex items-center gap-2">
        <NameBox key={s.name} name={s.name} onName={(name) => { const free = name.trim().slice(0, 40); if (!free || free === s.name || sheets.get().some((x) => x.id !== s.id && x.name.toLowerCase() === free.toLowerCase())) return false; change(s.lines, free); ask(`sheet ${free}`); return true; }} />
        <Button size="sm" variant="ghost" onClick={() => ask('sheets')}>All sheets</Button>
      </div>
      <Panel className="p-0! sm:p-0!">
        <ul>
          <AnimatePresence initial={false}>
            {s.lines.map((text, i) => {
              const row = rows[i];
              const head = row?.kind === 'head';
              const total = row?.kind === 'value' && /\b(?:total|left|each|altogether|sum|home)\b/i.test(readLine(text).name ?? '');
              return (
                <motion.li key={i} layout="position" transition={SPRING} className={cx('flex items-center gap-3 border-b border-line/60 px-4 last:border-0 focus-within:bg-accent-soft sm:px-5', head && 'bg-surface-2/50')}>
                  <input
                    ref={(el) => void (boxes.current[i] = el)}
                    aria-label={`Line ${i + 1}`}
                    value={text}
                    placeholder={s.lines.length === 1 ? 'rent = $900' : ''}
                    autoCapitalize="off"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="next"
                    onFocus={() => setOn(i)}
                    onChange={(e) => line(i, e.target.value)}
                    onPaste={(e) => {
                      const many = e.clipboardData.getData('text').split(/\r?\n/);
                      if (many.length < 2) return;
                      e.preventDefault();
                      change([...s.lines.slice(0, i), ...(text ? [text] : []), ...many, ...s.lines.slice(i + 1)].slice(0, 200));
                    }}
                    onKeyDown={(e) => {
                      const el = e.currentTarget;
                      e.stopPropagation();
                      if (e.key === 'Enter' && s.lines.length < 200) {
                        e.preventDefault();
                        const cut = el.selectionStart ?? text.length;
                        go.current = { at: i + 1, end: false };
                        change([...s.lines.slice(0, i), text.slice(0, cut).trimEnd(), text.slice(cut).trimStart(), ...s.lines.slice(i + 1)]);
                      } else if (e.key === 'Backspace' && !text && s.lines.length > 1) {
                        e.preventDefault();
                        go.current = { at: Math.max(0, i - 1), end: true };
                        change(s.lines.filter((_, k) => k !== i));
                      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                        const to = boxes.current[i + (e.key === 'ArrowUp' ? -1 : 1)];
                        if (to) (e.preventDefault(), to.focus());
                      }
                    }}
                    className={cx('h-12 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted/60', head && 'font-semibold', total && 'font-semibold')}
                  />
                  <span className={cx('max-w-[45%] shrink-0 text-right tabular-nums', total ? 'text-lg font-semibold text-accent' : 'font-medium', row?.kind === 'error' && 'text-sm font-normal text-warn')}>
                    {row?.kind === 'wait' ? <span className="text-muted">…</span> : row?.kind === 'error' ? (on === i ? row.message : '?') : row && rolled(show(row))}
                  </span>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      </Panel>
      {slide !== null && on !== null && (
        <Panel>
          <Nudge key={on} start={slide} value={slide} name={readLine(s.lines[on]).name ?? 'This number'} onChange={(v) => line(on, withNumber(s.lines[on], v))} />
        </Panel>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => { go.current = { at: s.lines.length, end: true }; change([...s.lines, '']); }}>Add a line</Button>
        <Button onClick={() => navigator.clipboard?.writeText([s.name, ...s.lines.map((l, i) => { const v = rows[i] && show(rows[i]); return v && readLine(l).text !== v ? `${l}  →  ${v}` : l; })].join('\n')).then(flash, () => {})}>{copied ? 'Copied' : 'Copy'}</Button>
        {s.id && <Button variant="ghost" onBlur={() => setSure(false)} onClick={() => { if (!sure) return setSure(true); sheets.set(sheets.get().filter((x) => x.id !== s.id)); ask('sheets'); }}>{sure ? 'Delete it for good?' : 'Delete'}</Button>}
      </div>
      <details className="text-sm text-muted">
        <summary className="cursor-pointer py-1 hover:text-fg">What you can write</summary>
        <ul className="mt-2 space-y-1.5 [&_code]:rounded [&_code]:bg-surface-2 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-fg">
          <li><code>rent = $900</code> gives a line a name, to use in the others</li>
          <li><code>tip = 20% of bill</code> or <code>bill + 20%</code></li>
          <li><code>total</code> or <code>average</code> of the lines above, back to the last gap</li>
          <li><code>price of Apple</code> and <code>50 USD in EUR</code> keep themselves up to date</li>
          <li><code># Heading</code> and <code>// a note to yourself</code></li>
        </ul>
      </details>
    </AnswerLayout>
  );
}
function NameBox({ name, onName }: { name: string; onName: (n: string) => boolean }) {
  const [v, setV] = useState(name);
  const keep = () => void (v.trim() !== name && !onName(v) && setV(name));
  return <input aria-label="Name of this sheet" value={v} maxLength={40} onChange={(e) => setV(e.target.value)} onBlur={keep} onKeyDown={(e) => (e.stopPropagation(), e.key === 'Enter' && e.currentTarget.blur())} className="min-w-0 flex-1 rounded-lg bg-transparent text-2xl font-semibold tracking-tight outline-none focus:text-accent" />;
}
/** Slides a number, from nothing to double what it was when you started. */
function Nudge({ start, value, name, onChange }: { start: number; value: number; name: string; onChange: (v: number) => void }) {
  const [base] = useState(Math.max(Math.abs(start), 1));
  const step = 10 ** Math.max(-2, Math.floor(Math.log10(base)) - 1);
  return (
    <label className="block text-sm">
      <span className="mb-2 flex justify-between text-muted"><span>Slide {name}</span><span className="font-medium text-fg tabular-nums">{value.toLocaleString(LOCALE)}</span></span>
      <input type="range" min={0} max={Math.max(base * 2, value)} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-(--accent)" />
    </label>
  );
}
