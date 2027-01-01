import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { useRemote } from '@/core/live/useRemote';
import { LOCALE, uk } from '@/core/region';
import { AnswerLayout, Headline, Waiting } from '@/core/ui/Answer';
import { useStoredState } from '@/core/ui/hooks';
import { SPRING } from '@/core/ui/motion';
import { Panel, Segmented } from '@/core/ui/primitives';
import { Whereabouts } from '@/topics/weather/components/Whereabouts';
import { useSpot } from '@/topics/weather/logic/spot';
import { fetchWeather } from '@/topics/weather/logic/weather';
import type { Weather } from '@/topics/weather/logic/weather';
import { dress, feelOf, feels, verdict } from '../logic/wear';
import type { Outfit, WearQuery } from '../logic/wear';

export function WearScene({ problem: p }: { problem: WearQuery }) {
  const { spot, key } = useSpot(p.place);
  const w = useRemote(`weather:${key}`, (signal) => fetchWeather(spot, signal), 350);
  return (
    <AnswerLayout>
      {w.data && !w.error ? <Look key={`${w.data.at.name}${p.day}`} w={w.data} q={p} stale={w.stale} /> : <Waiting remote={w} what="the weather" />}
      {!p.place && <Whereabouts like="what should I wear" />}
    </AnswerLayout>
  );
}

const WAYS = [{ value: '-4', label: 'I get cold easily' }, { value: '0', label: 'Normal' }, { value: '4', label: 'I run warm' }];
function Look({ w, q, stale }: { w: Weather; q: WearQuery; stale: boolean }) {
  const feel = feelOf(feels.use());
  const [f] = useStoredState('temp-f', !uk);
  const [picked, setDay] = useState<'0' | '1'>(q.day ? '1' : '0');
  const o = dress(w, picked === '1' ? 1 : 0, feel);
  const deg = (c: number) => `${Math.round(f ? (c * 9) / 5 + 32 : c)}°`.replace('-', '−');
  const rainAt = o.rainAt && new Date(o.rainAt).toLocaleTimeString(LOCALE, { hour: 'numeric' });
  return (
    <>
      <div className="flex justify-center"><Segmented size="sm" label="Which day" value={picked} onChange={setDay} options={[{ value: '0', label: 'Today' }, { value: '1', label: 'Tomorrow' }]} /></div>
      <Headline dim={stale} label={`${w.at.name}, feels like ${Math.round(o.low) === Math.round(o.high) ? deg(o.low) : `${deg(o.low)} to ${deg(o.high)}`}${feel ? ' to you' : ''}`} value={<span className="text-3xl text-balance sm:text-5xl">{q.about ? verdict(o, q.about) : o.says}</span>} note={o.rain !== 'no' && rainAt ? `Rain ${o.rain === 'yes' ? 'likely' : 'possible'} from about ${rainAt}` : undefined} />
      <Figure o={o} />
      {(q.about || o.why.length > 0) && <Panel><ul className="space-y-1.5 text-sm">{q.about && <li>{o.says}</li>}{o.why.map((t) => <li key={t}>{t}</li>)}</ul></Panel>}
      <div className="text-center">
        <Segmented size="sm" label="How easily you get cold" value={String(feel) as '0'} onChange={(v) => feels.set([Number(v)])} options={WAYS as { value: '0'; label: string }[]} />
        <p className="mt-2 text-xs text-muted">It's remembered, and changes what you're told next time.</p>
      </div>
    </>
  );
}

const TOP: Record<Outfit['top'], { fill: string; dark: string; long: boolean; wide: number }> = {
  tshirt: { fill: '#38bdf8', dark: '#0284c7', long: false, wide: 0 }, long: { fill: '#34d399', dark: '#059669', long: true, wide: 0 }, hoodie: { fill: '#a78bfa', dark: '#7c3aed', long: true, wide: 2 },
  jacket: { fill: '#60a5fa', dark: '#2563eb', long: true, wide: 3 }, coat: { fill: '#c2855a', dark: '#8a5a38', long: true, wide: 5 }, puffer: { fill: '#f87171', dark: '#dc2626', long: true, wide: 8 },
};
const SKIN = '#e0a87e';
const pop = { initial: { opacity: 0, scale: 0.7 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.7 }, transition: SPRING };
/** Someone wearing it. */
function Figure({ o }: { o: Outfit }) {
  const t = TOP[o.top];
  const s = t.wide;
  const hem = o.top === 'coat' ? 158 : 138;
  const pants = o.legs === 'shorts' ? '#f5c26b' : '#3b4a6b';
  const leg = o.legs === 'shorts' ? 162 : 204;
  const arm = (d: 1 | -1) => <g key={d}><path d={`M${100 + d * (22 + s / 2)} 86 L${100 + d * (40 + s)} ${d > 0 && o.rain === 'yes' ? 96 : 130}`} stroke={SKIN} strokeWidth="11" strokeLinecap="round" /><path d={`M${100 + d * (21 + s / 2)} 86 L${t.long ? `${100 + d * (38 + s)} ${d > 0 && o.rain === 'yes' ? 95 : 122}` : `${100 + d * (30 + s)} 103`}`} stroke={t.dark} strokeWidth={14 + s} strokeLinecap="round" />{o.gloves && <circle cx={100 + d * (41 + s)} cy={d > 0 && o.rain === 'yes' ? 96 : 132} r="8.5" fill="#ef4444" />}</g>;
  return (
    <svg viewBox="0 0 200 232" role="img" aria-label={o.says} className="mx-auto block h-64 overflow-visible">
      <ellipse cx="100" cy="220" rx="52" ry="6" fill="var(--line)" />
      {/* legs, shoes */}
      {[-1, 1].map((d) => <g key={d}><path d={`M${100 + d * 10} 134 V206`} stroke={SKIN} strokeWidth="13" strokeLinecap="round" /><path d={`M${100 + d * 10} 134 V${leg}`} stroke={pants} strokeWidth={o.legs === 'warm' ? 20 : 17} strokeLinecap="butt" />{o.boots ? <path d={`M${100 + d * 10 - 9} 190 h18 v20 h${d > 0 ? 7 : 0} v8 h${d > 0 ? -25 : -25} v-8 h${d > 0 ? 0 : 7}z`} fill="#7c4a2d" /> : <path d={`M${100 + d * 10 - (d > 0 ? 8 : 15)} 218 v-6 a8 8 0 0 1 8-7 h7 a8 8 0 0 1 8 7 v6z`} fill="#f4f4f5" stroke="#a1a1aa" />}</g>)}
      {/* head */}
      <rect x="93" y="58" width="14" height="18" rx="6" fill={SKIN} />
      <circle cx="100" cy="44" r="21" fill={SKIN} />
      <path d="M79 42a21 21 0 0 1 42 0c-8-9-15-11-22-11s-13 4-20 11z" fill="#4a3226" />
      {o.shades ? <g fill="#18181b"><rect x="84" y="41" width="14" height="9" rx="4" /><rect x="102" y="41" width="14" height="9" rx="4" /><path d="M96 43h8" stroke="#18181b" strokeWidth="2" /></g> : <g fill="#27272a"><circle cx="92" cy="46" r="2.4" /><circle cx="108" cy="46" r="2.4" /></g>}
      <path d="M93 54q7 6 14 0" stroke="#7a3e23" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      {/* arms, top */}
      {arm(-1)}{arm(1)}
      <motion.path key={o.top} initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} transition={SPRING} d={`M${80 - s} 78 q20 -9 ${40 + 2 * s} 0 l${2 + s / 3} ${hem - 78} q${-22 - s} 7 ${-44 - 2 * s - (2 * s) / 3} 0z`} fill={t.fill} />
      {o.top === 'hoodie' && <><path d="M82 76q18 16 36 0q-4-9-18-9t-18 9z" fill={t.dark} /><path d="M86 118h28l5 14H81z" fill={t.dark} opacity="0.5" /></>}
      {(o.top === 'jacket' || o.top === 'coat' || o.top === 'puffer') && <path d={`M100 76V${hem + 3}`} stroke={t.dark} strokeWidth="2.5" />}
      {o.top === 'puffer' && [92, 106, 120].map((y) => <path key={y} d={`M71 ${y}q29 7 58 0`} stroke={t.dark} strokeWidth="2" fill="none" />)}
      <AnimatePresence>
        {o.scarf && <motion.g key="scarf" {...pop}><path d="M82 72q18 12 36 0" stroke="#facc15" strokeWidth="11" strokeLinecap="round" fill="none" /><path d="M111 76l5 28" stroke="#eab308" strokeWidth="10" strokeLinecap="round" /></motion.g>}
        {o.hat === 'beanie' && <motion.g key="beanie" {...pop}><path d="M78 36a22 22 0 0 1 44 0z" fill="#ef4444" /><rect x="76" y="31" width="48" height="9" rx="4.5" fill="#b91c1c" /><circle cx="100" cy="12" r="6" fill="#fecaca" /></motion.g>}
        {o.hat === 'sun' && <motion.g key="sun" {...pop}><path d="M81 31a19 17 0 0 1 38 0z" fill="#fbbf24" /><ellipse cx="100" cy="32" rx="33" ry="5.5" fill="#f59e0b" /></motion.g>}
        {o.rain === 'yes' && <motion.g key="umbrella" {...pop}><path d={`M${142 + s} 112V14`} stroke="#71717a" strokeWidth="3.5" strokeLinecap="round" /><path d={`M${78 + s} 26a64 42 0 0 1 128 0q-11-9-21 0q-11-9-21 0q-11-9-22 0q-11-9-21 0q-11-9-22 0q-10-9-21 0z`} fill="#6366f1" /></motion.g>}
        {(o.rain === 'yes' || o.snow) && <motion.g key="falling" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>{[14, 40, 62, 24, 50, 8].map((x, i) => (o.snow ? <circle key={i} cx={x} cy={30 + i * 29} r="3" fill="var(--accent)" opacity="0.45" /> : <path key={i} d={`M${x} ${28 + i * 29}l-4 12`} stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />))}</motion.g>}
      </AnimatePresence>
    </svg>
  );
}
