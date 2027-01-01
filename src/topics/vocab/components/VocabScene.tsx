import { useState } from 'react';
import { useAsk } from '@/core/ask';
import { by, say } from '@/core/region';
import { AnswerLayout, Headline } from '@/core/ui/Answer';
import { Button, Chip, Panel, Segmented, cx } from '@/core/ui/primitives';
import { RichText } from '@/core/ui/Tex';
import { LANGS, NOTES, SETS } from '../logic/data';
import type { Lang, SetId } from '../logic/data';
import { numberIn, rowsOf } from '../logic/vocab';
import type { VocabQuery } from '../logic/vocab';

const canSpeak = () => typeof speechSynthesis !== 'undefined';
function speak(text: string, lang: Lang) {
  if (!canSpeak()) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace('…', ''));
  u.lang = LANGS[lang].code;
  u.rate = 0.85;
  speechSynthesis.speak(u);
}
const Speaker = () => <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-accent" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H3v6h3l5 4zM15.5 9a4 4 0 0 1 0 6M18.5 6a8 8 0 0 1 0 12" /></svg>;
const english = (set: SetId, s: string) => (set === 'weather' && s === 'fall' ? by('fall', 'autumn') : s === 'the check, please' ? by(s, 'the bill, please') : say(s));

export function VocabScene({ problem: p }: { problem: VocabQuery }) {
  const ask = useAsk();
  if (p.kind === 'note') return <NoteCard id={p.id} />;
  const langs = (Object.keys(LANGS) as Lang[]).map((k) => ({ value: k, label: LANGS[k].name }));
  if (p.kind === 'number') {
    const text = numberIn(p.lang, p.n);
    return (
      <AnswerLayout>
        <Headline label={`${p.n.toLocaleString('en-US')} in ${LANGS[p.lang].name}`} value={<span className="text-3xl sm:text-5xl">{text}</span>} />
        <div className="flex justify-center"><Button variant="primary" onClick={() => speak(text, p.lang)}>Hear it</Button></div>
        <div className="flex justify-center"><Segmented label="Language" size="sm" value={p.lang} onChange={(l) => ask(`${p.n} in ${LANGS[l].name}`)} options={langs} /></div>
        {p.lang === 'fr' && p.n % 100 >= 70 && <p className="text-center text-sm text-muted">{p.n % 100 < 80 ? 'The seventies are “sixty-ten” and up.' : 'Eighty is “four twenties”, left over from counting in twenties.'} In Switzerland and Belgium, 70 and 90 are simply septante and nonante.</p>}
        <div className="flex justify-center"><Chip onClick={() => ask(`numbers in ${LANGS[p.lang].name}`)}>All the numbers</Chip></div>
      </AnswerLayout>
    );
  }
  return <List key={p.lang + p.set} lang={p.lang} set={p.set} langs={langs} />;
}

function List({ lang, set, langs }: { lang: Lang; set: SetId; langs: { value: Lang; label: string }[] }) {
  const ask = useAsk();
  const rows = rowsOf(set, lang);
  const [mode, setMode] = useState<'list' | 'test'>('list');
  const [seen, setSeen] = useState<Set<number>>(new Set());
  const q = (l: Lang, s: SetId) => `${say(SETS[s].name).toLowerCase()} in ${LANGS[l].name}`.replace('the body', 'body parts').replace('food and drink', 'food');
  return (
    <AnswerLayout>
      <div className="text-center"><p className="text-sm text-muted">{LANGS[lang].name}</p><h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{say(SETS[set].name)}</h2></div>
      <div className="flex flex-wrap justify-center gap-3">
        <Segmented label="Language" size="sm" value={lang} onChange={(l) => ask(q(l, set))} options={langs} />
        <Segmented label="Show" size="sm" value={mode} onChange={(m) => (setMode(m), setSeen(new Set()))} options={[{ value: 'list', label: 'Learn' }, { value: 'test', label: 'Test me' }]} />
      </div>
      <p className="text-center text-sm text-muted">{mode === 'test' ? 'Say it, then tap to check.' : canSpeak() ? 'Tap one to hear it.' : ''}</p>
      <ul className="trickle grid gap-1.5 sm:grid-cols-2">
        {rows.map(([en, word], i) => {
          const hidden = mode === 'test' && !seen.has(i);
          return (
            <li key={en}>
              <button type="button" onClick={() => { setSeen(new Set([...seen, i])); speak(word, lang); }} className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-left hover:border-accent/50">
                <span className="w-2/5 text-sm text-muted">{english(set, en)}</span>
                <span lang={lang} className={cx('flex-1 text-lg font-semibold transition', hidden && 'text-transparent [text-shadow:0_0_12px_var(--muted)] select-none')} aria-hidden={hidden}>{word}</span>
                <Speaker />
              </button>
            </li>
          );
        })}
      </ul>
      <div className="trickle flex flex-wrap justify-center gap-2">{(Object.keys(SETS) as SetId[]).map((s) => <Chip key={s} active={s === set} onClick={() => ask(q(lang, s))}>{say(SETS[s].name)}</Chip>)}{Object.values(NOTES).filter((n) => n.lang === lang).map((n) => <Chip key={n.title} onClick={() => ask(NOTE_ASK[n.title])}>{n.title}</Chip>)}</div>
    </AnswerLayout>
  );
}

const NOTE_ASK: Record<string, string> = { 'Ser or estar?': 'ser vs estar', 'Por or para?': 'por vs para', 'Der, die or das?': 'der die das', 'Passé composé or imparfait?': 'passé composé vs imparfait', 'Tu or vous?': 'tu or vous', 'Preterite or imperfect?': 'preterite vs imperfect' };
function NoteCard({ id }: { id: string }) {
  const ask = useAsk();
  const n = NOTES[id];
  return (
    <AnswerLayout>
      <div className="text-center"><p className="text-sm text-muted">{LANGS[n.lang].name}</p><h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{n.title}</h2><p className="mx-auto mt-3 max-w-xl text-lg text-balance"><RichText text={n.says} /></p></div>
      <ul className="trickle space-y-1.5">{n.rows.map(([w, when, ex], i) => <li key={i}><button type="button" onClick={() => speak(ex, n.lang)} className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-left hover:border-accent/50"><b className="w-20 shrink-0 text-accent sm:w-24">{w}</b><span className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-3"><span className="block text-sm text-muted sm:w-2/5">{when}</span><span lang={n.lang} className="block font-medium">{ex}</span></span><Speaker /></button></li>)}</ul>
      <Panel title="Remember"><p><RichText text={n.tip} /></p></Panel>
      <div className="trickle flex flex-wrap justify-center gap-2">{Object.values(NOTES).filter((x) => x !== n).map((x) => <Chip key={x.title} onClick={() => ask(NOTE_ASK[x.title])}>{x.title}</Chip>)}</div>
    </AnswerLayout>
  );
}
