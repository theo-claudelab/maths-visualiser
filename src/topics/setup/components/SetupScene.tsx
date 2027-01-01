import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useAsk } from '@/core/ask';
import { useOff } from '@/core/features';
import { canLocate, locate, setHere, useHere } from '@/core/live/here';
import { geocode } from '@/core/live/places';
import { by } from '@/core/region';
import { AnswerLayout } from '@/core/ui/Answer';
import { TextField } from '@/core/ui/fields';
import { SPRING } from '@/core/ui/motion';
import { Button, Chip, Panel, cx } from '@/core/ui/primitives';
import { clock, fromBox, inkOf, lessons, toBox } from '@/topics/classes/logic/classes';
import { play } from '@/topics/eggs/logic/effects';
import { addHabit, habits, howOften, iconFor } from '@/topics/habits/logic/habits';
import { support } from '@/topics/alerts/logic/device';
import { change, useSettings } from '@/topics/reminders/logic/device';
import { USUAL } from '@/topics/reminders/logic/reminders';
import { follow, followed } from '@/topics/sports/logic/follow';
import { findTeams, teams } from '@/topics/sports/logic/sports';
import { homeCity } from '@/topics/weather/logic/weather';

type Step = 'town' | 'teams' | 'classes' | 'habits' | 'end';
export function SetupScene() {
  const off = useOff();
  const steps: Step[] = (['town', 'teams', 'classes', 'habits', 'end'] as Step[]).filter((s) => !(s === 'town' && off.includes('weather')) && !(s === 'teams' && off.includes('sports')));
  const [[at, way], setAt] = useState([0, 1]);
  const step = steps[at];
  const go = (by: number) => {
    setAt([Math.min(steps.length - 1, Math.max(0, at + by)), by]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const next = () => {
    if (at === steps.length - 2) play('party');
    go(1);
  };
  return (
    <AnswerLayout>
      <div className="flex items-center gap-3 px-1">
        <Button size="sm" variant="ghost" className={cx(!at && 'invisible')} onClick={() => go(-1)}>Back</Button>
        <div role="progressbar" aria-label="Setting up" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={at + 1} className="flex flex-1 justify-center gap-1.5">{steps.map((s, i) => <motion.span key={s} animate={{ width: i === at ? 28 : 8 }} transition={SPRING} className={cx('h-2 rounded-full transition-colors', i <= at ? 'bg-accent' : 'bg-line')} />)}</div>
        <Button size="sm" variant="ghost" className={cx(step === 'end' && 'invisible')} onClick={next}>Skip</Button>
      </div>
      <AnimatePresence mode="wait" initial={false} custom={way}>
        <motion.div key={step} initial={{ opacity: 0, x: 50 * way }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -50 * way }} transition={{ duration: 0.2 }}>
          {step === 'town' ? <Town onNext={next} /> : step === 'teams' ? <Teams onNext={next} /> : step === 'classes' ? <Classes onNext={next} /> : step === 'habits' ? <Habits onNext={next} /> : <End />}
        </motion.div>
      </AnimatePresence>
      <p className="text-center text-xs text-balance text-muted">It's all kept on this device, and you can change it any time.</p>
    </AnswerLayout>
  );
}
function Card({ icon, title, note, next, onNext, children }: { icon: string; title: string; note: string; next?: string; onNext?: () => void; children?: ReactNode }) {
  return (
    <Panel className="py-7!">
      <div className="mb-5 text-center">
        <p aria-hidden className="text-5xl">{icon}</p>
        <h2 className="mt-3 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{title}</h2>
        <p className="mx-auto mt-1.5 max-w-sm text-sm text-balance text-muted">{note}</p>
      </div>
      {children}
      {next && <div className="mt-6 flex justify-center"><Button variant="primary" className="h-12! px-8! text-base!" onClick={onNext}>{next}</Button></div>}
    </Panel>
  );
}

function Town({ onNext }: { onNext: () => void }) {
  const here = useHere();
  const [text, setText] = useState('');
  const [state, setState] = useState<'ready' | 'busy' | 'lost'>('ready');
  const [wrong, setWrong] = useState<string | null>(null);
  const find = async () => {
    if (!text.trim() || state === 'busy') return;
    setState('busy');
    setWrong(null);
    try {
      const p = await geocode(text.trim(), AbortSignal.timeout(10_000));
      setHere({ latitude: p.latitude, longitude: p.longitude, name: p.name });
      setText('');
    } catch (e) {
      setWrong(e instanceof Error && e.name !== 'TimeoutError' ? e.message : "Couldn't look that up. Try again.");
    }
    setState('ready');
  };
  return (
    <Card icon="🌤️" title="Where are you?" note="For the weather, what to wear and the night sky. It's only ever kept to the nearest mile or so." next={here ? 'Next' : `Use ${homeCity()}`} onNext={onNext}>
      {here ? <p className="text-center text-lg font-medium">📍 {here.name ?? 'Using your location'}</p> : canLocate() && state !== 'lost' && <div className="flex justify-center"><Button disabled={state === 'busy'} onClick={() => (setState('busy'), void locate().then((ok) => setState(ok ? 'ready' : 'lost')))}>📍 {state === 'busy' ? 'Finding you…' : 'Use my location'}</Button></div>}
      {state === 'lost' && <p className="text-center text-sm text-muted">Couldn't get your location. Type your town instead.</p>}
      <form className="mx-auto mt-4 flex max-w-sm items-end gap-2" onSubmit={(e) => { e.preventDefault(); void find(); }}>
        <div className="min-w-0 flex-1"><TextField label={here ? 'Or somewhere else' : 'Or your town'} value={text} placeholder={by('Boston', 'Leeds')} autoComplete="address-level2" onChange={(e) => setText(e.target.value)} /></div>
        <Button type="submit" className="h-11!" disabled={!text.trim() || state === 'busy'}>Set</Button>
      </form>
      {wrong && <p role="alert" className="mt-2 text-center text-sm text-warn">{wrong}</p>}
    </Card>
  );
}

const POPULAR = by(['Lakers', 'Celtics', 'Warriors', 'Knicks', 'Chiefs', 'Cowboys', 'Eagles', '49ers', 'Yankees', 'Dodgers', 'Red Sox', 'Cubs', 'Inter Miami', 'Real Madrid', 'Barcelona', 'Maple Leafs'], ['Arsenal', 'Liverpool', 'Manchester United', 'Manchester City', 'Chelsea', 'Tottenham', 'Newcastle', 'Aston Villa', 'Everton', 'Leeds', 'Real Madrid', 'Barcelona']);
function Teams({ onNext }: { onNext: () => void }) {
  const mine = followed.use();
  const [text, setText] = useState('');
  const month = new Date().getMonth();
  const found = text.trim().length > 2 ? findTeams(text, month) : [];
  const picked = mine.flatMap((id) => teams.find((t) => t.id === id) ?? []);
  const rest = POPULAR.flatMap((n) => findTeams(n, month)[0] ?? []).filter((t) => !mine.includes(t.id));
  return (
    <Card icon="🏟️" title="Any teams?" note="Their games and scores show up in your day, and on the start page when they play." next={picked.length ? 'Next' : 'None, next'} onNext={onNext}>
      <div className="flex flex-wrap justify-center gap-2">
        {picked.map((t) => <Chip key={t.id} active onClick={() => follow(t.id, false)}>✓ {t.name}</Chip>)}
        {(found.length ? found.filter((t) => !mine.includes(t.id)) : rest).map((t) => <Chip key={t.id} onClick={() => (follow(t.id, true), setText(''))}>{t.name}</Chip>)}
      </div>
      <div className="mx-auto mt-4 max-w-sm"><TextField label="Look for another" value={text} placeholder={by('Denver Nuggets', 'Brighton')} onChange={(e) => setText(e.target.value)} />{text.trim().length > 2 && !found.length && <p className="mt-1.5 text-sm text-muted">No team by that name yet</p>}</div>
    </Card>
  );
}

const SUBJECTS = by(['Math', 'English', 'Science', 'History', 'Spanish', 'PE', 'Art', 'Lunch'], ['Maths', 'English', 'Science', 'History', 'French', 'PE', 'Art', 'Lunch']);
/** Classes in the order they come, all the same length. The details can be put right later on the schedule. */
function Classes({ onNext }: { onNext: () => void }) {
  const had = lessons.use();
  const [names, setNames] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [start, setStart] = useState('08:00');
  const [long, setLong] = useState(50);
  const [gap, setGap] = useState(5);
  const first = fromBox(start) ?? 480;
  const times = names.map((_, i) => first + i * (long + gap));
  const add = (n: string) => n.trim() && setNames([...names, n.trim().slice(0, 40)]);
  const done = () => {
    if (names.length) lessons.set([...lessons.get(), ...names.map((name, i) => ({ id: crypto.randomUUID(), name, start: times[i], end: Math.min(1439, times[i] + long), days: [1, 2, 3, 4, 5] }))]);
    onNext();
  };
  if (had.length) return <Card icon="🔔" title={by('Your classes are in', 'Your lessons are in')} note={`${new Set(had.map((l) => l.name)).size} of them. Ask “class schedule” to change any.`} next="Next" onNext={onNext} />;
  const pick = 'h-10 rounded-xl border border-line bg-surface-2/60 px-2 text-fg';
  return (
    <Card icon="🔔" title={by('Your classes, in order', 'Your lessons, in order')} note="Tap them in the order you have them. You can sort out rooms and different days later." next={names.length ? `Add ${names.length === 1 ? 'it' : `all ${names.length}`}` : 'Not now'} onNext={done}>
      {names.length > 0 && (
        <ol className="mx-auto mb-4 max-w-sm divide-y divide-line">
          {names.map((n, i) => <motion.li key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3 py-1.5"><span aria-hidden className="h-7 w-1.5 rounded-full" style={{ background: inkOf({ name: n }) }} /><span className="min-w-0 flex-1 truncate font-medium">{n}</span><span className="text-sm text-muted tabular-nums">{clock(times[i])}</span><Button size="sm" variant="ghost" aria-label={`Take out ${n}`} onClick={() => setNames(names.filter((_, k) => k !== i))}>✕</Button></motion.li>)}
        </ol>
      )}
      <div className="flex flex-wrap justify-center gap-2">{SUBJECTS.filter((s) => !names.includes(s)).map((s) => <Chip key={s} onClick={() => add(s)}>+ {s}</Chip>)}</div>
      <form className="mx-auto mt-4 flex max-w-sm items-end gap-2" onSubmit={(e) => { e.preventDefault(); add(text); setText(''); }}>
        <div className="min-w-0 flex-1"><TextField label="Another" value={text} maxLength={40} placeholder="Chemistry" onChange={(e) => setText(e.target.value)} /></div>
        <Button type="submit" className="h-11!" disabled={!text.trim()}>Add</Button>
      </form>
      {names.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm text-muted">
          <label className="flex items-center gap-2">First at <input type="time" value={start} onChange={(e) => setStart(e.target.value || toBox(480))} className={pick} /></label>
          <label className="flex items-center gap-2">each <select value={long} onChange={(e) => setLong(Number(e.target.value))} className={pick}>{[30, 40, 42, 45, 47, 50, 55, 60, 75, 80, 90, 100].map((n) => <option key={n} value={n}>{n} min</option>)}</select></label>
          <label className="flex items-center gap-2">with <select value={gap} onChange={(e) => setGap(Number(e.target.value))} className={pick}>{[0, 3, 4, 5, 6, 7, 10, 15].map((n) => <option key={n} value={n}>{n} min</option>)}</select> between</label>
        </div>
      )}
    </Card>
  );
}

const IDEAS = ['Read every day', 'Drink water every day', 'Homework on weekdays', 'Gym 3 times a week', 'Practice piano every day', 'Bed by 10 every day', 'Walk the dog every day', 'Clean my room once a week', 'No phone after 9 every day'];
function Habits({ onNext }: { onNext: () => void }) {
  const mine = habits.use();
  // Only the ones picked just now can be taken back here: others may have a streak on them
  const [fresh, setFresh] = useState<string[]>([]);
  const has = (name: string) => mine.find((h) => h.name === name);
  return (
    <Card icon="✅" title="Anything to keep up?" note="Check them off each day and watch the streak grow." next={mine.length ? 'Next' : 'Not now'} onNext={onNext}>
      <div className="flex flex-wrap justify-center gap-2">
        {IDEAS.map((i) => {
          const q = howOften(i);
          const on = has(q.name);
          return <Chip key={i} active={!!on} onClick={() => { if (!on) { addHabit(q); setFresh([...fresh, q.name]); } else if (fresh.includes(q.name) && !on.done.length) habits.set(habits.get().filter((h) => h.id !== on.id)); }}>{iconFor(q.name)} {i}</Chip>;
        })}
      </div>
    </Card>
  );
}

function End() {
  const ask = useAsk();
  const on = useSettings();
  const some = { habits: habits.use().length > 0, classes: lessons.use().length > 0 };
  const [state, setState] = useState<'ready' | 'busy' | 'on'>('ready');
  const [wrong, setWrong] = useState<string | null>(null);
  const already = Object.keys(on).length > 0;
  const turnOn = async () => {
    setState('busy');
    await change({ ...(some.habits && { habits: USUAL.habits }), ...(some.classes && { classes: USUAL.classes }), homework: USUAL.homework, tests: USUAL.tests, ...on }).then(() => setState('on'), (e: unknown) => (setWrong(e instanceof Error ? e.message : 'That didn’t work.'), setState('ready')));
  };
  return (
    <Card icon="🎉" title="You're all set" note="Your day is all on one page now, and the start page changes to suit the time of day." next="See my day" onNext={() => ask('my day')}>
      {support() === 'ok' && (!already || state === 'on') && (
        <div className="mx-auto max-w-sm rounded-2xl border border-line bg-surface-2/60 p-4 text-center">
          <p className="text-sm">{state === 'on' ? '⏰ Reminders are on. Ask “my reminders” to change them.' : 'Want a nudge before homework’s due, and for habits and classes?'}</p>
          {state !== 'on' && <Button size="sm" className="mt-3" disabled={state === 'busy'} onClick={() => void turnOn()}>{state === 'busy' ? 'One moment…' : 'Turn on reminders'}</Button>}
          {wrong && <p role="alert" className="mt-2 text-sm text-warn">{wrong}</p>}
        </div>
      )}
      <p className="mt-4 text-center text-sm text-balance text-muted">Try typing “math worksheet due Friday”, or “algebra test Friday”.</p>
    </Card>
  );
}
