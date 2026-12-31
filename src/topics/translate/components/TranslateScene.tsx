import { useEffect, useState } from 'react';
import { useAsk } from '@/core/ask';
import { useRemote } from '@/core/live/useRemote';
import { AnswerLayout } from '@/core/ui/Answer';
import { AlertIcon } from '@/core/ui/icons';
import { Select, useFlash } from '@/core/ui/fields';
import { Button, Panel, cx } from '@/core/ui/primitives';
import { LANGUAGES, MAX_LENGTH, languageName, translate, translateQuestion } from '../logic/translate';
import type { Translation } from '../logic/translate';

export function TranslateScene({ problem: t }: { problem: Translation }) {
  const ask = useAsk();
  // The box keeps what's being typed; the search bar gets a tidied copy
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? t.text;
  const wanted = { ...t, text: text.trim() };
  const result = useRemote(wanted.text && wanted.from !== wanted.to ? `translate:${wanted.from}:${wanted.to}:${wanted.text}` : null, (s) => translate(wanted, s), 500);
  const [copied, flash] = useFlash();
  const out = !wanted.text ? '' : wanted.from === wanted.to ? wanted.text : (result.data?.text ?? '');
  const detected = !t.from && !result.stale && result.data?.from ? result.data.from.split('-')[0] : null;
  const set = (next: Partial<Translation>) => ask(translateQuestion({ ...wanted, ...next }));
  return (
    <AnswerLayout>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        <Select label="From" value={t.from ?? ''} onChange={(v) => set({ from: v || null })}>
          <option value="">{detected ? `Detected: ${languageName(detected)}` : 'Detect language'}</option>
          {LANGUAGES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
        </Select>
        <Button aria-label="Swap languages" onClick={() => { const from = t.from ?? detected ?? 'en'; setDraft(null); ask(translateQuestion({ text: out || wanted.text, from: t.to, to: from === t.to ? 'en' : from })); }}>⇄</Button>
        <Select label="To" value={t.to} onChange={(v) => set({ to: v })}>
          {LANGUAGES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
        </Select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Panel>
          <textarea
            aria-label="Text to translate"
            placeholder="Type something to translate"
            maxLength={MAX_LENGTH}
            value={text}
            onFocus={() => setDraft(t.text)}
            onBlur={() => setDraft(null)}
            onChange={(e) => (setDraft(e.target.value), ask(translateQuestion({ ...t, text: e.target.value.replace(/\s+/g, ' ').trim() })))}
            className="block h-24 w-full sm:h-36 resize-none bg-transparent text-xl outline-none placeholder:text-muted/70"
          />
          <div className="mt-2 flex h-8 items-center justify-between text-xs text-muted">
            <Speak text={wanted.text} lang={t.from ?? detected ?? 'en'} />
            <span className="tabular-nums">{text.length} / {MAX_LENGTH}</span>
          </div>
        </Panel>
        <Panel>
          <div aria-live="polite" lang={t.to} dir="auto" className={cx('min-h-24 sm:h-36 sm:overflow-y-auto text-xl break-words transition-opacity', (result.stale || !out) && 'opacity-50')}>
            {result.error ? <span className="flex items-start gap-2 text-sm text-warn"><AlertIcon size={16} className="mt-0.5 shrink-0" /> {result.error}</span> : out || (wanted.text ? 'Translating…' : 'Translation')}
          </div>
          <div className="mt-2 flex h-8 items-center justify-between">
            <Speak text={result.error ? '' : out} lang={t.to} />
            {result.error ? <Button size="sm" onClick={result.retry}>Try again</Button> : out && <Button size="sm" variant="ghost" onClick={() => navigator.clipboard?.writeText(out).then(flash, () => {})}>{copied ? 'Copied' : 'Copy'}</Button>}
          </div>
        </Panel>
      </div>
      <p className="text-center text-xs text-muted">Translated by MyMemory. What you type is sent there, so leave out anything private.</p>
    </AnswerLayout>
  );
}

function Speak({ text, lang }: { text: string; lang: string }) {
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  if (!text || !('speechSynthesis' in window)) return <span />;
  return (
    <Button size="sm" variant="ghost" onClick={() => {
      speechSynthesis.cancel();
      speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(text), { lang }));
    }}>
      Listen
    </Button>
  );
}
