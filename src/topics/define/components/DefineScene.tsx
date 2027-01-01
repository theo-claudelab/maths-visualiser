import { useRemote } from '@/core/live/useRemote';
import { AnswerLayout, Headline, Waiting } from '@/core/ui/Answer';
import { Button, Panel, cx } from '@/core/ui/primitives';
import { fetchWord } from '../logic/define';

export function DefineScene({ problem: word }: { problem: string }) {
  const entry = useRemote(`define:${word}`, (signal) => fetchWord(word, signal), 400);
  const e = entry.error ? undefined : entry.data;
  if (!e) return <AnswerLayout><Waiting remote={entry} what={`“${word}”`} /></AnswerLayout>;
  return (
    <AnswerLayout>
      <Headline dim={entry.stale} value={e.word} note={e.phonetic} />
      {e.audio && (
        <div className="flex justify-center">
          <Button size="sm" onClick={() => void new Audio(e.audio!).play().catch(() => {})}>
            Hear it
          </Button>
        </div>
      )}
      {e.meanings.map((m, i) => (
        <Panel key={i} title={m.part} className={cx(entry.stale && 'opacity-50')}>
          <ol className="trickle list-decimal space-y-2.5 pl-5 marker:text-muted">
            {m.definitions.map((d, j) => (
              <li key={j}>
                {d.text}
                {d.example && <p className="mt-0.5 text-sm text-muted italic">“{d.example}”</p>}
              </li>
            ))}
          </ol>
          {m.synonyms.length > 0 && <p className="mt-3 text-sm text-muted">Similar: {m.synonyms.join(', ')}</p>}
        </Panel>
      ))}
      <p className="text-center text-xs text-muted">From the Free Dictionary, using Wiktionary</p>
    </AnswerLayout>
  );
}
