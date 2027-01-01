import { useAsk } from '@/core/ask';
import { by } from '@/core/region';
import { useStoredState } from '@/core/ui/hooks';
import { AnswerLayout, Facts, Headline } from '@/core/ui/Answer';
import { Chip, Panel, cx } from '@/core/ui/primitives';
import { RichText } from '@/core/ui/Tex';
import { PAIRS } from '../logic/data';
import { countLine, readingLevel } from '../logic/grammar';
import type { GrammarQuery } from '../logic/grammar';

const pairName = (p: (typeof PAIRS)[number]) => (p.words[0] === 'i' ? 'I or me' : p.words.join(' or '));
const BOX = 'w-full rounded-2xl border border-line bg-surface p-4 text-lg outline-none focus:border-accent';

export function GrammarScene({ problem: p }: { problem: GrammarQuery }) {
  const ask = useAsk();
  if (p.kind === 'pair') {
    const x = PAIRS[p.i];
    return (
      <AnswerLayout>
        <div className={cx('grid gap-3', x.words.length > 2 ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
          {x.words.map((w, i) => <div key={w} className="rounded-2xl border border-line bg-surface p-5"><h2 className="text-3xl font-semibold text-accent">{w === 'i' ? 'I' : w}</h2><p className="mt-2 font-medium">{x.means[i]}</p><p className="mt-2 text-muted italic">{x.says[i]}</p></div>)}
        </div>
        <Panel title="Remember"><p className="text-lg"><RichText text={x.tip} /></p></Panel>
        <div className="trickle flex flex-wrap justify-center gap-2">{PAIRS.map((q, i) => i !== p.i && <Chip key={i} onClick={() => ask(q.words[0] === 'i' ? 'I vs me' : q.words.length > 2 ? `${q.words.slice(0, -1).join(', ')} or ${q.words.at(-1)}` : q.words.join(' vs '))}>{pairName(q)}</Chip>)}</div>
      </AnswerLayout>
    );
  }
  if (p.kind === 'verb') {
    const they = p.verb === 'be' ? 'am, is, are' : p.verb;
    return (
      <AnswerLayout>
        <Headline label={`Past tense of ${p.verb}`} value={p.past} note={p.regular ? 'A regular verb.' : 'An irregular verb: you just have to know it.'} />
        <Facts items={[{ label: 'Every day, I…', value: they }, { label: 'Yesterday, I…', value: p.past, active: true }, { label: 'I have…', value: p.done }]} />
        <div className="trickle flex flex-wrap justify-center gap-2">{['swim', 'go', 'lie', 'bring', 'drink', 'sneak', 'teach', 'freeze'].filter((v) => v !== p.verb).map((v) => <Chip key={v} onClick={() => ask(`past tense of ${v}`)}>{v}</Chip>)}</div>
      </AnswerLayout>
    );
  }
  if (p.kind === 'plural')
    return (
      <AnswerLayout>
        <Headline label={`More than one ${p.word}`} value={p.many} note={<span className="text-base">{p.note ?? (p.many === p.word ? 'Exactly the same. Nice and easy.' : '')}</span>} />
        <div className="trickle flex flex-wrap justify-center gap-2">{['octopus', 'cactus', 'moose', 'goose', 'crisis', 'quiz', 'mother-in-law', 'dwarf'].filter((v) => v !== p.word).map((v) => <Chip key={v} onClick={() => ask(`plural of ${v}`)}>{v}</Chip>)}</div>
      </AnswerLayout>
    );
  if (p.kind === 'syllables') {
    const n = p.words.reduce((t, w) => t + w.n, 0);
    return (
      <AnswerLayout>
        <Headline label={p.words.length > 1 ? 'Syllables in all' : `Syllables in ${p.words[0].word}`} value={n} />
        <div className="trickle flex flex-wrap justify-center gap-2">{p.words.map((w, i) => <span key={i} className="rounded-xl border border-line bg-surface px-3 py-1.5">{w.word} <b className="text-accent">{w.n}</b></span>)}</div>
        <p className="text-center text-sm text-muted">Counted by rule, so the odd word can be one out. Put a hand under your chin and say it: one drop, one syllable.</p>
      </AnswerLayout>
    );
  }
  return p.kind === 'haiku' ? <Haiku key={p.lines.join('/')} given={p.lines} /> : <Reading key={p.text} given={p.text} />;
}

function Haiku({ given }: { given: string[] }) {
  const [text, setText] = useStoredState('haiku', '');
  const ask = useAsk();
  const shown = given.length ? given.join('\n') : text;
  const lines = shown.split('\n').filter((l) => l.trim());
  const counts = [0, 1, 2].map((i) => countLine(lines[i] ?? ''));
  const want = [5, 7, 5];
  const yes = lines.length === 3 && counts.every((c, i) => c === want[i]);
  return (
    <AnswerLayout>
      <Headline label="Five, seven, five" value={yes ? 'It’s a haiku' : lines.length ? 'Not yet' : 'Haiku checker'} note={yes ? 'Bashō would nod, slowly.' : undefined} />
      <textarea aria-label="Your haiku" rows={4} value={shown} onChange={(e) => (given.length ? (setText(e.target.value), ask('haiku checker')) : setText(e.target.value))} placeholder={'Write your first line here\nThe second is the long one\nThen one more to end'} className={BOX} />
      <ol className="trickle grid grid-cols-3 gap-2">{want.map((w, i) => <li key={i} className={cx('rounded-2xl border p-3 text-center', counts[i] === w ? 'border-good/50 bg-good/10' : 'border-line bg-surface')}><p className="text-xs text-muted">Line {i + 1}</p><p className="text-2xl font-semibold tabular-nums">{counts[i]}<span className="text-base text-muted"> / {w}</span></p></li>)}</ol>
      {!shown && <div className="flex justify-center"><Chip onClick={() => setText('Haikus are easy\nBut sometimes they don’t make sense\nRefrigerator')}>Show me one</Chip></div>}
    </AnswerLayout>
  );
}

function Reading({ given }: { given: string }) {
  const [kept, setKept] = useStoredState('reading-text', '');
  const ask = useAsk();
  const text = given || kept;
  const r = readingLevel(text);
  const enough = r.words >= 10;
  const grade = Math.round(r.grade);
  const age = Math.max(5, grade + 5);
  const level = grade > 12 ? 'College' : grade < 1 ? by('Kindergarten', 'Reception') : by(`Grade ${grade}`, `Year ${grade + 1}`);
  return (
    <AnswerLayout>
      <Headline label="Reading level" value={enough ? level : '…'} note={enough ? `Easy enough for most ${age}-year-olds and up.` : 'Put in a few sentences.'} dim={!enough} />
      <textarea aria-label="Your writing" rows={8} value={text} onChange={(e) => { setKept(e.target.value); if (given) ask('reading level'); }} placeholder="Paste your essay, email or story" className={BOX} />
      {enough && (
        <>
          <Facts items={[{ label: 'Words', value: r.words }, { label: 'Sentences', value: r.sentences }, { label: 'Words a sentence', value: r.per.toFixed(1), active: r.per > 22 }, { label: 'Syllables a word', value: r.each.toFixed(2) }, { label: 'Reading ease', value: `${Math.round(r.ease)} / 100` }, { label: 'Time to read', value: r.words < 238 ? `${Math.max(1, Math.round((r.words / 238) * 60))} sec` : `${Math.round(r.words / 238)} min` }]} />
          {r.per > 15 && <Panel title="Longest sentence: a good place to cut"><p className="text-muted">{r.longest}.</p></Panel>}
        </>
      )}
    </AnswerLayout>
  );
}
