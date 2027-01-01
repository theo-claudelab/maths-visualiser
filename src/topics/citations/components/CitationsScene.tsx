import { useEffect } from 'react';
import { say, uk } from '@/core/region';
import { AnswerLayout } from '@/core/ui/Answer';
import { useFlash } from '@/core/ui/fields';
import { useStoredState } from '@/core/ui/hooks';
import { XIcon } from '@/core/ui/icons';
import { Button, Panel, Segmented, Toggle, cx } from '@/core/ui/primitives';
import { BLANK, SOURCES, STYLES, cite, html, listName, pieces, plain, sources, styleOrder, titleNote } from '../logic/citations';
import type { CitationQuery, Details, Source, Style } from '../logic/citations';

type Text = Exclude<keyof Details, 'source' | 'group'>;
const FIELDS: Record<Source, [Text, string, string, boolean?][]> = {
  website: [['title', 'Page title', 'How Bees See'], ['within', 'Website name', 'National Geographic'], ['date', 'Date it was published', uk ? '3 March 2024, or just 2024' : 'March 3, 2024, or just 2024'], ['url', 'Web address', 'https://…'], ['read', 'Date you read it', '']],
  book: [['title', 'Book title', 'Beloved'], ['publisher', 'Publisher', 'Vintage International'], ['date', 'Year', '2004', true], ['edition', "Edition, if it isn't the first", '2nd', true], ['pages', "Page you're quoting", '12', true]],
  article: [['title', 'Article title', 'Sleep and Memory'], ['within', 'Journal name', 'Journal of Sleep'], ['volume', 'Volume', '12', true], ['issue', 'Issue', '3', true], ['pages', 'Pages', '45-61', true], ['date', 'Year', '2021', true], ['url', 'DOI or web address', '10.1000/xyz123']],
};
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const Shown = ({ text }: { text: string }) => <>{pieces(text).map((p, i) => (p.italic ? <i key={i}>{p.text}</i> : <span key={i}>{p.text}</span>))}</>;
/** With its italics where the place it's pasted allows them. */
async function copy(items: string[]) {
  const [rich, bare] = [items.map((k) => `<p style="margin-left:0.5in;text-indent:-0.5in">${html(k)}</p>`).join(''), items.map(plain).join('\n')];
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([rich], { type: 'text/html' }), 'text/plain': new Blob([bare], { type: 'text/plain' }) })]);
  } catch {
    await navigator.clipboard.writeText(bare);
  }
}

export function CitationsScene({ problem }: { problem: CitationQuery }) {
  const [style, setStyle] = useStoredState<Style>('citation-style', styleOrder[0]);
  const [d, setD] = useStoredState<Details>('citation-draft', { ...BLANK, read: today() });
  useEffect(() => {
    if (problem.style) setStyle(problem.style);
    if (problem.source) setD((was) => ({ ...was, source: problem.source! }));
  }, [problem.style, problem.source]);
  const list = sources.use();
  const ready = !!d.title.trim();
  const c = cite(d, style);
  const change = (k: Partial<Details>) => setD((was) => ({ ...was, ...k }));
  const entries = list.map((s) => ({ id: s.id, ...cite(s, style) })).sort((a, b) => a.sort.localeCompare(b.sort));
  const BOX = 'mt-1.5 h-11 w-full min-w-0 rounded-2xl border border-line bg-surface-2/60 px-4 text-[16px] outline-none placeholder:text-muted/70 focus:border-accent/60 focus:ring-4 focus:ring-accent/10 sm:text-sm';
  return (
    <AnswerLayout>
      <div className="flex flex-wrap justify-between gap-2">
        <Segmented<Style> label="Style" value={style} onChange={setStyle} options={styleOrder.map((k) => ({ value: k, label: STYLES[k] }))} />
        <Segmented<Source> label="What it is" value={d.source} onChange={(source) => change({ source })} options={(Object.keys(SOURCES) as Source[]).map((k) => ({ value: k, label: SOURCES[k] }))} />
      </div>
      <Panel>
        <form onSubmit={(e) => e.preventDefault()} className="grid grid-cols-6 gap-x-3 gap-y-4">
          <div className="col-span-6">
            <label className="text-sm font-medium" htmlFor="c-authors">{d.group ? say('Organization') : 'Author'}</label>
            <input id="c-authors" className={BOX} value={d.authors} onChange={(e) => change({ authors: e.target.value })} placeholder={d.group ? say('World Health Organization') : 'Jane Doe; John Smith'} autoComplete="off" />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
              <span>{d.group ? '' : 'Put a semicolon between authors. Leave it empty if there is none.'}</span>
              <Toggle checked={d.group} onChange={(group) => change({ group })} label={say('An organization, not a person')} />
            </div>
          </div>
          {FIELDS[d.source].map(([k, name, like, small]) => (
            <div key={k} className={small ? 'col-span-3 sm:col-span-2' : k === 'title' || k === 'url' || (k === 'within' && d.source === 'article') ? 'col-span-6' : 'col-span-6 sm:col-span-3'}>
              <label className="text-sm font-medium" htmlFor={`c-${k}`}>{name}</label>
              <input id={`c-${k}`} type={k === 'read' ? 'date' : 'text'} inputMode={k === 'url' ? 'url' : undefined} className={BOX} value={d[k]} onChange={(e) => change({ [k]: e.target.value })} placeholder={like} autoComplete="off" />
            </div>
          ))}
        </form>
      </Panel>
      <Panel title={listName[style]} actions={ready && <Copy items={[c.full]} />}>
        <p className={cx('pl-8 -indent-8 leading-relaxed break-words', !ready && 'text-muted')} aria-live="polite">{ready ? <Shown text={c.full} /> : 'Fill in the title and your citation appears here.'}</p>
        {ready && (
          <div className="mt-4 flex items-start justify-between gap-3 border-t border-line pt-4">
            <p className="min-w-0 text-sm break-words"><span className="mr-2 text-muted">{style === 'chicago' ? 'Footnote' : 'In your sentence'}</span><Shown text={c.inText} /></p>
            <Copy items={[c.inText]} />
          </div>
        )}
        <p className="mt-4 text-sm text-muted">{say(titleNote[style])}{ready && (d.source === 'book' && style !== 'apa' && style !== 'harvard' && !d.pages.trim() ? ' Change 12 to the page you used.' : '')}</p>
        {ready && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => (sources.set([...list, { ...d, id: `${Date.now()}` }]), setD({ ...BLANK, source: d.source, read: today() }))}>Add to my list</Button>
            <Button variant="ghost" onClick={() => setD({ ...BLANK, source: d.source, read: today() })}>Clear</Button>
          </div>
        )}
      </Panel>
      {entries.length > 0 && (
        <Panel title={`My ${listName[style].toLowerCase()} · ${entries.length}`} actions={<Copy items={entries.map((e) => e.full)} label="Copy all" />}>
          <ol className="trickle space-y-3">
            {entries.map((e) => (
              <li key={e.id} className="flex items-start gap-3">
                <p className="min-w-0 flex-1 pl-8 -indent-8 leading-relaxed break-words"><Shown text={e.full} /></p>
                <button type="button" aria-label={`Remove ${plain(e.full).slice(0, 60)}`} onClick={() => sources.set(list.filter((s) => s.id !== e.id))} className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-fg"><XIcon size={15} /></button>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm text-muted">In alphabetical order, as it should be. It's kept in this browser, and on your other devices if you turn on sync.</p>
        </Panel>
      )}
    </AnswerLayout>
  );
}
function Copy({ items, label = 'Copy' }: { items: string[]; label?: string }) {
  const [copied, flash] = useFlash();
  return <Button size="sm" onClick={() => void copy(items).then(flash, () => {})}>{copied ? 'Copied' : label}</Button>;
}
