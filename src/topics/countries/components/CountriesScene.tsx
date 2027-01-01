import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useAsk } from '@/core/ask';
import { by, LOCALE, uk } from '@/core/region';
import { AnswerLayout, Headline } from '@/core/ui/Answer';
import { Button, Chip, Panel, cx } from '@/core/ui/primitives';
import { useStoredState } from '@/core/ui/hooks';
import { CONTINENTS, COUNTRIES, NOTE, flagOf } from '../logic/data';
import type { Country } from '../logic/data';
import { quizQuestion, rankText, short } from '../logic/countries';
import type { CountryQuery } from '../logic/countries';

export function CountriesScene({ problem: p }: { problem: CountryQuery }) {
  return p.kind === 'country' ? <Card c={p.country} about={p.about} /> : p.kind === 'list' ? <List continent={p.continent} /> : <Quiz key={`${p.of}${p.continent}`} of={p.of} continent={p.continent} />;
}

const Flag = ({ c, className, alt = '' }: { c: Country; className: string; alt?: string }) => <img src={flagOf(c)} alt={alt} className={cx('aspect-[3/2] shrink-0 object-contain', c.code !== 'NP' && 'rounded-[6%] shadow-[0_0_0_1px_var(--line)]', className)} />;

const SQ_MILE = 2.589988;
const areaText = (km2: number) => { const v = by(km2 / SQ_MILE, km2); return `${(v < 10 ? Number(v.toPrecision(2)) : Math.round(v / 10 ** Math.max(0, Math.floor(Math.log10(v)) - 2)) * 10 ** Math.max(0, Math.floor(Math.log10(v)) - 2)).toLocaleString(LOCALE)} ${by('sq mi', 'km²')}`; };

function Card({ c, about }: { c: Country; about?: string }) {
  const ask = useAsk();
  const home = COUNTRIES.find((x) => x.code === by('US', 'GB'))!;
  const times = c.people / home.people;
  const size = c.area / home.area;
  const much = (n: number) => (n >= 1.95 ? `about ${Number(n.toPrecision(2))} times` : n > 1.1 ? 'a little more than' : n > 0.9 ? 'about the same as' : `about ${n >= 0.01 ? `${Number((n * 100).toPrecision(1))}%` : `1 part in ${Math.round(1 / n).toLocaleString(LOCALE)}`} of`);
  const city = c.capital.replace(/ \(.*/, '');
  const rows: [string, string, string, string?][] = [
    ['capital', 'Capital', c.capital],
    ['people', 'People', short(c.people), rankText(c, 'people')],
    ['area', 'Area', areaText(c.area), rankText(c, 'area').replace('most of', 'biggest of')],
    ['money', 'Money', `${c.money[0].toUpperCase()}${c.money.slice(1)}`, c.moneyCode],
    ['languages', c.languages.includes(',') ? 'Official languages' : 'Main language', c.languages],
  ];
  const main = rows.find(([k]) => k === about);
  return (
    <AnswerLayout>
      <div className="text-center">
        <motion.div key={c.code} initial={{ rotateY: -80, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 12 }} className="mb-2 flex justify-center"><Flag c={c} className="h-28" /></motion.div>
        <Headline label={main ? `${main[1]} of ${c.name}` : c.continent} value={main ? main[2] : c.name} />
      </div>
      <Panel>
        <dl className="trickle divide-y divide-line">
          {rows.map(([k, label, value, extra]) => (
            <div key={k} className={cx('flex items-baseline justify-between gap-4 py-2.5', k === about && 'text-accent')}>
              <dt className="shrink-0 text-sm text-muted">{label}</dt>
              <dd className="text-right font-medium">{value}{extra && <span className="ml-2 text-sm font-normal text-muted">{extra}</span>}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      {c !== home && (
        <Panel title={`Next to ${uk ? 'the UK' : 'the US'}`}>
          <Bars label="People" a={[c.name, times]} b={home.name} note={`${much(times)} the ${by('US', 'UK')}`} />
          <Bars label="Area" a={[c.name, size]} b={home.name} note={`${much(size)} the ${by('US', 'UK')}`} />
        </Panel>
      )}
      {NOTE[c.code] && <p className="text-center text-balance text-muted">{NOTE[c.code]}</p>}
      <div className="flex flex-wrap justify-center gap-2">
        <Chip onClick={() => ask(`time in ${city}`)}>Time there</Chip>
        <Chip onClick={() => ask(`weather in ${city}`)}>Weather there</Chip>
        {c.moneyCode !== home.moneyCode && <Chip onClick={() => ask(`100 ${home.moneyCode} to ${c.moneyCode}`)}>Change money</Chip>}
        <Chip onClick={() => ask(`countries in ${c.continent}`)}>More in {c.continent}</Chip>
        <Chip onClick={() => ask('flag quiz')}>Flag quiz</Chip>
        <Chip onClick={() => ask(`look up ${c.name}`)}>Read more</Chip>
      </div>
    </AnswerLayout>
  );
}

function Bars({ label, a: [name, n], b, note }: { label: string; a: [string, number]; b: string; note: string }) {
  const most = Math.max(n, 1);
  return (
    <div className="mb-4 last:mb-0">
      <p className="mb-1.5 flex justify-between gap-3 text-sm"><span>{label}</span><span className="text-muted">{note}</span></p>
      {[[name, n], [b, 1]].map(([who, v], i) => (
        <div key={i} className="mb-1 h-5 overflow-hidden rounded-md bg-surface-2">
          <motion.div initial={{ width: 0 }} animate={{ width: `${Math.max(0.4, (Number(v) / most) * 100)}%` }} transition={{ type: 'spring', stiffness: 90, damping: 18 }} className={cx('h-full rounded-md', i ? 'bg-muted/40' : 'bg-accent')} />
          <span className="sr-only">{who}</span>
        </div>
      ))}
    </div>
  );
}

function List({ continent }: { continent: string | null }) {
  const ask = useAsk();
  const shown = COUNTRIES.filter((c) => !continent || c.continent === continent).sort((a, b) => a.name.replace(/^The /, '').localeCompare(b.name.replace(/^The /, '')));
  return (
    <AnswerLayout wide>
      <Headline label={continent ? `Countries in ${continent}` : 'Countries'} value={String(shown.length)} />
      {!continent && <p className="text-center text-sm text-muted">The 193 members of the United Nations, with Vatican City, Palestine, Kosovo and Taiwan, which not everybody counts.</p>}
      <div className="trickle flex flex-wrap justify-center gap-2">{CONTINENTS.map((k) => <Chip key={k} active={k === continent} onClick={() => ask(`countries in ${k}`)}>{k}</Chip>)}</div>
      <ul className="trickle grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {shown.map((c) => (
          <li key={c.code}>
            <button type="button" onClick={() => ask(`flag of ${c.name.replace(/^The /, '')}`)} className="flex h-full w-full items-center gap-3 rounded-xl border border-line bg-surface p-3 text-left transition hover:border-accent/50">
              <Flag c={c} className="h-6" />
              <span className="min-w-0"><b className="block text-sm leading-tight font-medium">{c.name}</b><span className="text-xs text-muted">{c.capital}</span></span>
            </button>
          </li>
        ))}
      </ul>
    </AnswerLayout>
  );
}

function Quiz({ of, continent }: { of: 'flags' | 'capitals'; continent: string | null }) {
  const ask = useAsk();
  const [used, setUsed] = useState<string[]>([]);
  const [q, setQ] = useState(() => quizQuestion(of, continent, []));
  const [picked, setPicked] = useState<string | null>(null);
  const [run, setRun] = useState(0);
  const [best, setBest] = useStoredState(`quiz-${of}`, 0);
  const right = picked === q.answer.code;
  const next = () => { const u = [...used, q.answer.code]; setUsed(u); setQ(quizQuestion(of, continent, u)); setPicked(null); };
  const pick = (code: string) => {
    if (picked) return;
    setPicked(code);
    const now = code === q.answer.code ? run + 1 : 0;
    setRun(now);
    if (now > best) setBest(now);
  };
  useEffect(() => {
    if (!right) return;
    const t = setTimeout(next, 900);
    return () => clearTimeout(t);
  }, [right, q]);
  return (
    <AnswerLayout>
      <div className="flex justify-between text-sm text-muted"><span>In a row: <b className="text-fg tabular-nums">{run}</b></span><span>Best: <b className="text-fg tabular-nums">{best}</b></span></div>
      <Panel>
        <AnimatePresence mode="wait">
          <motion.div key={q.answer.code} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30, transition: { duration: 0.15 } }}>
            <p className="py-4 text-center">{of === 'flags' ? <Flag c={q.answer} alt="A flag" className="mx-auto h-32" /> : <span className="text-2xl font-semibold">What is the capital of {q.answer.name.replace(/^The /, 'the ')}?</span>}</p>
            <div className="trickle grid gap-2 sm:grid-cols-2">
              {q.choices.map((c) => {
                const correct = picked && c === q.answer;
                return (
                  <button key={c.code} type="button" disabled={!!picked} onClick={() => pick(c.code)} className={cx('min-h-12 rounded-xl border px-4 py-2 font-medium transition', correct ? 'border-good bg-good/15 text-good' : picked === c.code ? 'border-bad bg-bad/15 text-bad' : 'border-line hover:border-accent/50', picked && !correct && picked !== c.code && 'opacity-50')}>
                    {of === 'flags' ? c.name : c.capital}{correct ? ' ✓' : picked === c.code ? ' ✗' : ''}
                  </button>
                );
              })}
            </div>
          </motion.div>
        </AnimatePresence>
        <div className="mt-4 flex h-10 justify-center">{picked && !right && <Button variant="primary" onClick={next}>Next one</Button>}</div>
      </Panel>
      <div className="flex flex-wrap justify-center gap-2">
        <Chip active={of === 'flags'} onClick={() => ask('flag quiz')}>Flags</Chip>
        <Chip active={of === 'capitals'} onClick={() => ask('capitals quiz')}>Capitals</Chip>
        {CONTINENTS.map((k) => <Chip key={k} active={k === continent} onClick={() => ask(`${of === 'flags' ? 'flags' : 'capitals'} of ${k} quiz`)}>{k}</Chip>)}
      </div>
    </AnswerLayout>
  );
}
