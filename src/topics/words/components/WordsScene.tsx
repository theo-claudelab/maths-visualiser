import { LOCALE } from '@/core/region';
import { useEffect, useState } from 'react';
import { AnswerLayout, Facts, Headline } from '@/core/ui/Answer';
import { Panel } from '@/core/ui/primitives';
import { count, duration } from '../logic/words';
import type { WordsQuery } from '../logic/words';

// What's in the box stays here (not in the address, which can't hold an essay) while you look at other things
let kept = '';

export function WordsScene({ problem: { text: asked, letters } }: { problem: WordsQuery }) {
  const [text, setText] = useState(asked || kept);
  useEffect(() => {
    if (asked) setText(asked);
  }, [asked]);
  kept = text;
  const c = count(text);
  const main = letters ? c.letters : c.words;
  const word = letters ? 'letter' : 'word';
  return (
    <AnswerLayout>
      <Headline value={main.toLocaleString(LOCALE)} note={`${word}${main === 1 ? '' : 's'}`} />
      <textarea
        aria-label="Your text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Type or paste your writing here"
        rows={7}
        className="block w-full resize-y rounded-3xl border border-line bg-surface/80 p-5 text-[15px] leading-relaxed outline-none placeholder:text-muted focus:border-accent/60 focus:ring-4 focus:ring-accent/10"
      />
      <Facts
        items={[
          { label: 'Words', value: c.words.toLocaleString(LOCALE) },
          { label: 'Characters', value: c.characters.toLocaleString(LOCALE) },
          { label: 'Without spaces', value: c.solid.toLocaleString(LOCALE) },
          { label: 'Sentences', value: c.sentences },
          { label: 'Paragraphs', value: c.paragraphs },
          { label: 'Time to read', value: duration(c.reading) },
          { label: 'Time to say', value: duration(c.speaking) },
        ]}
      />
      {c.common.length > 0 && (
        <Panel title="Used most">
          <ul className="trickle flex flex-wrap gap-2 text-sm">
            {c.common.map(([w, n]) => (
              <li key={w} className="rounded-full border border-line px-3 py-1">
                {w} <span className="text-muted tabular-nums">×{n}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <p className="text-center text-xs text-muted">Your writing stays on this device.</p>
    </AnswerLayout>
  );
}
