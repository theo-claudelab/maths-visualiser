import { useCallback, useEffect, useRef, useState } from 'react';
import { useToggleKey } from '@/core/ask';
import { AnswerLayout } from '@/core/ui/Answer';
import { Button, Chip, Panel, cx } from '@/core/ui/primitives';
import { strike } from '@/topics/piano/logic/sound';
import { INSTRUMENTS, IN_TUNE, nameOfNote, octaveOf, pitch, reading } from '../logic/pitch';
import type { Instrument, Reading } from '../logic/pitch';

type State = 'off' | 'asking' | 'on' | 'refused' | 'none';
export function TunerScene({ problem: p }: { problem: { instrument: Instrument } }) {
  const [picked, setPicked] = useState<{ for: string; is: Instrument } | null>(null);
  const kind = picked?.for === p.instrument ? picked.is : p.instrument;
  const strings: readonly number[] = INSTRUMENTS[kind].strings;
  const [only, setOnly] = useState<number | null>(null);
  const [done, setDone] = useState<number[]>([]);
  useEffect(() => (setOnly(null), setDone([])), [kind]);
  const [state, setState] = useState<State>('off');
  const [hz, setHz] = useState<number | null>(null);
  const stop = useRef<() => void>(() => {});
  useEffect(() => () => stop.current(), []);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) return setState('none');
    setState('asking');
    let gone = false;
    stop.current = () => void (gone = true);
    try {
      // What phones do to make voices clearer bends and cuts off notes
      const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (gone) return mic.getTracks().forEach((t) => t.stop());
      const ctx = new AudioContext();
      void ctx.resume();
      const ears = ctx.createAnalyser();
      ears.fftSize = 4096;
      ctx.createMediaStreamSource(mic).connect(ears);
      const buf = new Float32Array(ears.fftSize);
      let last: number[] = [];
      let quiet = 0;
      const timer = window.setInterval(() => {
        if (document.hidden) return;
        ears.getFloatTimeDomainData(buf);
        const heard = pitch(buf, ctx.sampleRate);
        if (!heard) {
          // The last note stays up for a moment after it fades
          if (++quiet > 20) ((last = []), setHz(null));
          return;
        }
        quiet = 0;
        // A new note starts afresh, and a steady one is evened out
        if (last.length && Math.abs(Math.log2(heard.hz / last.at(-1)!)) > 0.06) last = [];
        last = [...last, heard.hz].slice(-5);
        setHz([...last].sort((a, b) => a - b)[last.length >> 1]);
      }, 70);
      const end = () => (clearInterval(timer), mic.getTracks().forEach((t) => t.stop()), void ctx.close());
      stop.current = end;
      mic.getTracks()[0].addEventListener('ended', () => setState('off'));
      setState('on');
    } catch (e) {
      if (!gone) setState(e instanceof DOMException && e.name === 'NotFoundError' ? 'none' : 'refused');
    }
  }, []);
  const toggle = () => {
    if (state !== 'on') return void start();
    stop.current();
    stop.current = () => {};
    setHz(null);
    setState('off');
  };
  useToggleKey(toggle, state === 'on');

  const r = hz === null ? null : reading(hz, kind, only);
  const good = !!r && Math.abs(r.cents) <= IN_TUNE;
  // Held steady for a moment, not just passed through
  const held = good ? r.string : null;
  useEffect(() => {
    if (held === null) return;
    const t = setTimeout(() => setDone((d) => (d.includes(held) ? d : [...d, held])), 500);
    return () => clearTimeout(t);
  }, [held]);
  const all = strings.length > 0 && done.length === strings.length;
  return (
    <AnswerLayout>
      <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Instrument">{(Object.keys(INSTRUMENTS) as Instrument[]).map((k) => <Chip key={k} active={k === kind} onClick={() => setPicked({ for: p.instrument, is: k })}>{INSTRUMENTS[k].name}</Chip>)}</div>
      <Panel className="text-center">
        <Dial r={r} good={good} />
        <p role="status" className={cx('min-h-7 text-lg font-medium', good ? 'text-good' : r ? 'text-warn' : 'text-muted')}>
          {state !== 'on' ? (state === 'asking' ? 'Say yes to using the microphone' : ' ') : !r ? (all ? 'All in tune!' : strings.length ? 'Play one string' : 'Play a note') : good ? 'In tune' : r.cents < 0 ? (Math.abs(r.cents) > 60 ? 'Much too low, tighten it' : 'Too low, tighten it a little') : Math.abs(r.cents) > 60 ? 'Much too high, loosen it' : 'Too high, loosen it a little'}
        </p>
        <Button variant={state === 'on' ? 'secondary' : 'primary'} className="mt-4 h-12! px-7! text-base!" disabled={state === 'asking'} onClick={toggle}>{state === 'on' ? 'Stop listening' : 'Start tuning'}</Button>
        {state === 'refused' && <p role="alert" className="mx-auto mt-3 max-w-sm text-sm text-warn">The microphone is blocked for this site. Allow it in your browser's settings, or tune by ear with the strings below.</p>}
        {state === 'none' && <p role="alert" className="mx-auto mt-3 max-w-sm text-sm text-warn">There's no microphone to listen with. You can still tune by ear with the strings below.</p>}
        <p className="mt-3 text-xs text-muted">The sound stays on your device. Nothing is recorded.</p>
      </Panel>
      {strings.length > 0 && (
        <Panel title="Strings">
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${strings.length}, minmax(0, 1fr))` }}>
            {strings.map((n, i) => (
              <button key={i} type="button" aria-pressed={only === i} onClick={() => (state === 'on' ? setOnly(only === i ? null : i) : strike(n, 0.9, 4))} aria-label={`${nameOfNote(n)} string${done.includes(i) ? ', in tune' : ''}`} className={cx('rounded-2xl border py-3 text-center transition active:scale-95', done.includes(i) ? 'border-good bg-good-soft text-good' : r?.string === i || only === i ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-surface-2/60')}>
                <span className="block text-xl font-semibold">{nameOfNote(n)}</span><span className="block text-xs opacity-70">{octaveOf(n)}</span>
              </button>
            ))}
          </div>
          <p className="mt-3 text-center text-sm text-muted">{state === 'on' ? 'It works out which string you’re playing. Tap one to stay on it.' : 'Tap one to hear how it should sound.'}</p>
        </Panel>
      )}
    </AnswerLayout>
  );
}

/** A needle, half a semitone each way. */
function Dial({ r, good }: { r: Reading | null; good: boolean }) {
  const turn = r ? Math.max(-50, Math.min(50, r.cents)) * 1.2 : 0;
  const ink = good ? 'var(--good)' : r ? 'var(--warn)' : 'var(--line)';
  return (
    <svg viewBox="0 0 300 190" role="img" aria-label={r ? `${nameOfNote(r.note)}, ${Math.round(Math.abs(r.cents))} cents ${r.cents < 0 ? 'low' : 'high'}` : 'No note'} className="mx-auto block w-full max-w-sm">
      {Array.from({ length: 21 }, (_, i) => i - 10).map((i) => (
        <line key={i} x1="150" x2="150" y1={i % 5 ? 20 : 14} y2="32" transform={`rotate(${i * 6} 150 170)`} stroke={Math.abs(i) <= 1 ? 'var(--good)' : 'var(--axis)'} strokeWidth={i % 5 ? 2 : 3.5} strokeLinecap="round" />
      ))}
      <g style={{ transform: `rotate(${turn}deg)`, transformOrigin: '150px 170px' }} className="transition-transform duration-150 ease-out"><path d="M150 42V104" stroke={ink} strokeWidth="5" strokeLinecap="round" /></g>
      <text x="150" y="168" textAnchor="middle" fontSize="66" fontWeight="700" fill={good ? 'var(--good)' : 'currentColor'} opacity={r ? 1 : 0.25}>{r ? nameOfNote(r.note) : '–'}</text>
    </svg>
  );
}
