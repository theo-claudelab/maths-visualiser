import { useEffect, useRef, useState } from 'react';
import { useAsk } from '@/core/ask';
import { AnswerLayout, Copyable } from '@/core/ui/Answer';
import { Slider } from '@/core/ui/fields';
import { Button, Chip, Panel, Segmented, cx } from '@/core/ui/primitives';
import { CODES, MORSE, NATO, caesar, codeQuestion, convert } from '../logic/codes';
import type { CodeId, CodeQuery } from '../logic/codes';

const SELF = new Set<CodeId>(['atbash', 'pig']);
export function CodeScene({ problem: q }: { problem: CodeQuery }) {
  const ask = useAsk();
  const set = (next: Partial<CodeQuery>) => ask(codeQuestion({ ...q, ...next }));
  const text = q.text || (q.decode ? '' : 'hello');
  const out = text ? convert({ ...q, text }) : '';
  const info = CODES[q.code];
  return (
    <AnswerLayout>
      <div className="py-3 text-center">
        <p className="mb-2 text-sm text-muted">{info.name}{q.decode && ', decoded'}{!q.text && !q.decode && ' for “hello”'}</p>
        <div className={cx('leading-snug font-semibold break-words', (out?.length ?? 0) > 40 ? 'text-2xl sm:text-3xl' : 'text-4xl sm:text-5xl', (q.code === 'binary' || q.code === 'morse') && !q.decode && 'font-mono text-2xl sm:text-4xl')}>{out === null ? <span className="text-xl text-warn">That isn't whole bytes: it needs 0s and 1s in eights.</span> : out ? <Copyable text={out}><span className="block text-center">{out}</span></Copyable> : <span className="text-xl text-muted">Type something after it to decode.</span>}</div>
      </div>
      {!SELF.has(q.code) && <div className="flex justify-center"><Segmented label="Direction" value={q.decode ? 'de' : 'en'} onChange={(v) => set(v === 'de' ? { decode: true, text: q.text && out ? out : q.text } : { decode: false, text: q.text && out ? out : q.text })} options={[{ value: 'en', label: 'Encode' }, { value: 'de', label: 'Decode' }]} /></div>}
      {q.code === 'morse' && out && <Player code={q.decode ? text : out} />}
      {q.code === 'caesar' && <Wheel q={q} text={text} set={set} />}
      {q.code === 'nato' && <Panel title="All 26"><ul className="trickle grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4">{NATO.map((w) => <li key={w}><b className="inline-block w-6 text-accent">{w[0]}</b>{w}</li>)}</ul></Panel>}
      <Panel><p className="text-muted">{info.about}</p></Panel>
      {q.code === 'morse' && <Panel title="The alphabet"><ul className="trickle grid grid-cols-3 gap-x-4 gap-y-1 font-mono sm:grid-cols-6">{Object.entries(MORSE).filter(([k]) => /\w/.test(k)).sort(([a], [b]) => Number(/\d/.test(a)) - Number(/\d/.test(b))).map(([k, v]) => <li key={k}><b className="inline-block w-6 text-accent">{k}</b>{v}</li>)}</ul></Panel>}
      <div className="trickle flex flex-wrap justify-center gap-2">{(Object.keys(CODES) as CodeId[]).map((c) => <Chip key={c} active={c === q.code} onClick={() => ask(codeQuestion({ ...q, code: c, text: (q.decode && out ? out : text), decode: false }))}>{CODES[c].name}</Chip>)}</div>
    </AnswerLayout>
  );
}

/** Beeps and flashes the message. */
function Player({ code }: { code: string }) {
  const [on, setOn] = useState(false);
  const [going, setGoing] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), [code]);
  const play = () => {
    if (going) return stop.current?.();
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 600;
    gain.gain.value = 0;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    const unit = 0.09;
    let t = 0.1;
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (const c of code.replace(/\s*\/\s*/g, '/')) {
      const len = c === '.' ? 1 : c === '-' ? 3 : 0;
      if (len) {
        gain.gain.setTargetAtTime(0.25, ctx.currentTime + t, 0.005);
        gain.gain.setTargetAtTime(0, ctx.currentTime + t + len * unit, 0.005);
        timers.push(setTimeout(() => setOn(true), t * 1000), setTimeout(() => setOn(false), (t + len * unit) * 1000));
        t += (len + 1) * unit;
      } else t += (c === '/' ? 6 : 2) * unit;
    }
    const done = () => { timers.forEach(clearTimeout); void ctx.close(); setGoing(false); setOn(false); stop.current = null; };
    timers.push(setTimeout(done, t * 1000 + 200));
    stop.current = done;
    setGoing(true);
  };
  return (
    <div className="flex items-center justify-center gap-4">
      <span aria-hidden className={cx('h-8 w-8 rounded-full border border-line', on ? 'bg-accent shadow-[0_0_24px_var(--accent)]' : 'bg-surface-2')} />
      <Button variant="primary" onClick={play}>{going ? 'Stop' : 'Play it'}</Button>
    </div>
  );
}

const ABC = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
function Wheel({ q, text, set }: { q: CodeQuery; text: string; set: (n: Partial<CodeQuery>) => void }) {
  const at = (i: number, r: number) => { const a = ((i / 26) * 360 - 90) * (Math.PI / 180); return [150 + r * Math.cos(a), 150 + r * Math.sin(a)] as const; };
  return (
    <>
      <Panel>
        <svg viewBox="0 0 300 300" className="mx-auto w-full max-w-xs" role="img" aria-label={`A cipher wheel turned ${q.shift} places`}>
          <circle cx={150} cy={150} r={142} fill="var(--surface-2)" stroke="var(--line)" />
          {ABC.map((c, i) => { const [x, y] = at(i, 124); return <text key={c} x={x} y={y + 5} textAnchor="middle" fontSize={15} fill="var(--fg)">{c}</text>; })}
          <g style={{ transform: `rotate(${(-q.shift * 360) / 26}deg)`, transformOrigin: '150px 150px', transition: 'transform .5s cubic-bezier(.3,1.3,.5,1)' }}>
            <circle cx={150} cy={150} r={104} fill="var(--accent-soft)" stroke="var(--accent)" />
            {ABC.map((c, i) => { const [x, y] = at(i, 88); return <text key={c} x={x} y={y + 5} textAnchor="middle" fontSize={15} fontWeight={600} fill="var(--accent)" transform={`rotate(${(i * 360) / 26} ${x} ${y})`}>{c}</text>; })}
          </g>
          <text x={150} y={146} textAnchor="middle" fontSize={13} fill="var(--muted)">outside → inside</text>
          <text x={150} y={168} textAnchor="middle" fontSize={20} fontWeight={700} fill="var(--fg)">+{q.shift}</text>
        </svg>
        <div className="mt-4"><Slider label="Shift" value={q.shift} min={0} max={25} onChange={(shift) => set({ shift })} /></div>
      </Panel>
      {q.decode && text && (
        <Panel title="Don't know the shift? Try them all">
          <ul className="trickle grid gap-x-6 sm:grid-cols-2">{Array.from({ length: 25 }, (_, i) => i + 1).map((n) => <li key={n}><button type="button" onClick={() => set({ shift: n })} className={cx('flex w-full gap-3 rounded-lg px-2 py-1 text-left hover:bg-surface-2', n === q.shift && 'bg-accent-soft')}><span className="w-5 text-right text-muted tabular-nums">{n}</span><span className="truncate">{caesar(text, -n)}</span></button></li>)}</ul>
        </Panel>
      )}
    </>
  );
}
