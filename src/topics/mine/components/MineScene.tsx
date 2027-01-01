import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useAsk, useEnter } from '@/core/ask';
import { LOCALE } from '@/core/region';
import { AnswerLayout } from '@/core/ui/Answer';
import { SPRING } from '@/core/ui/motion';
import { Button, Panel } from '@/core/ui/primitives';
import { addNote, findMine, notes, saveNote } from '../logic/mine';
import type { Hit, MineQuery, Note } from '../logic/mine';

export const ICONS: Record<Hit['kind'], string> = { Note: '📝', Card: '🃏', Deck: '🗂️', Sheet: '🧮', Board: '👥', Shortcut: '⚡', Source: '📚', Class: '🔔', Habit: '✅', Homework: '✏️', Recipe: '🍳', Spent: '💸', Pinned: '📌', 'Asked before': '🕘' };

export function MineScene({ problem: p }: { problem: MineQuery }) {
  if (p.kind === 'find') return <Find text={p.text} />;
  return <AnswerLayout><Write key={p.kind} start={p.kind === 'note' ? p.text : ''} typed={p.kind === 'note'} /><Notes /></AnswerLayout>;
}

function Write({ start, typed }: { start: string; typed: boolean }) {
  const ask = useAsk();
  const [text, setText] = useState(start);
  // Carries on following the search bar
  useEffect(() => setText(start), [start]);
  const save = () => {
    if (!text.trim()) return;
    addNote(text);
    setText('');
    if (typed) ask('my notes');
  };
  useEnter(typed ? save : null);
  return (
    <Panel>
      <form onSubmit={(e) => (e.preventDefault(), save())}>
        <textarea aria-label="New note" value={text} rows={Math.min(8, Math.max(2, text.split('\n').length))} maxLength={4000} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.metaKey || e.ctrlKey) && save()} placeholder="Write a note" className="w-full resize-none bg-transparent text-lg outline-none placeholder:text-muted/70" />
        <div className="mt-2 flex items-center justify-between gap-3"><span className="text-xs text-muted">Kept on this device{' '}(and your others, with sync on)</span><Button type="submit" variant="primary" disabled={!text.trim()}>Save note</Button></div>
      </form>
    </Panel>
  );
}
function Notes() {
  const all = notes.use();
  const ask = useAsk();
  if (!all.length) return <p className="text-center text-sm text-muted">Nothing yet. Next time, type “note” and what to remember straight into the box.</p>;
  return (
    <>
      <div className="columns-1 gap-3 sm:columns-2">
        <AnimatePresence initial={false}>{all.map((n) => <One key={n.id} n={n} />)}</AnimatePresence>
      </div>
      <div className="flex justify-center"><Button variant="ghost" onClick={() => ask('search my stuff')}>Search all your stuff</Button></div>
    </>
  );
}
function One({ n }: { n: Note }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const drop = () => {
    setGone(true);
    timer.current = window.setTimeout(() => saveNote(n.id, ''), 4000);
  };
  return (
    <motion.article layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={SPRING} className="mb-3 break-inside-avoid rounded-2xl border border-line bg-surface/80 p-4 backdrop-blur focus-within:border-accent/50">
      {gone ? <p className="flex items-center justify-between text-sm text-muted">Deleted <Button size="sm" onClick={() => (clearTimeout(timer.current), setGone(false))}>Undo</Button></p> : (
        <>
          <textarea aria-label="Note" value={draft ?? n.text} rows={Math.min(14, (draft ?? n.text).split('\n').reduce((a, l) => a + Math.max(1, Math.ceil(l.length / 34)), 0))} onFocus={() => setDraft(n.text)} onChange={(e) => setDraft(e.target.value)} onBlur={() => { if (draft !== null && draft.trim() && draft !== n.text) saveNote(n.id, draft); setDraft(null); }} className="block w-full resize-none bg-transparent outline-none" />
          <p className="mt-2 flex items-center justify-between text-xs text-muted">{new Date(n.at).toLocaleDateString(LOCALE, { month: 'short', day: 'numeric' })}<button type="button" aria-label="Delete note" onClick={drop} className="-m-2 p-2 hover:text-fg">Delete</button></p>
        </>
      )}
    </motion.article>
  );
}

function Find({ text: t }: { text: string }) {
  const ask = useAsk();
  const [text, setText] = useState(t);
  useEffect(() => setText(t), [t]);
  const hits = findMine(text);
  const kinds = [...new Set(hits.map((h) => h.kind))];
  return (
    <AnswerLayout>
      <input type="search" aria-label="Search your own stuff" value={text} onChange={(e) => setText(e.target.value)} placeholder="Notes, cards, sheets, things you've asked…" autoCapitalize="off" className="h-14 w-full rounded-2xl border border-line bg-surface/80 px-5 text-lg backdrop-blur outline-none placeholder:text-muted/70 focus:border-accent/60" />
      {!text.trim() ? <p className="text-center text-sm text-balance text-muted">This looks through your notes, flashcards, sheets, boards, shortcuts, citations, classes, habits, spending, saved recipes, pins and everything you've asked before. None of it leaves this device.</p> : !hits.length ? <p className="text-center text-sm text-muted">Nothing of yours has “{text.trim()}” in it.</p> : kinds.map((k) => (
        <Panel key={k} title={{ Note: 'Notes', Card: 'Flashcards', Deck: 'Decks', Sheet: 'Sheets', Board: 'Boards', Shortcut: 'Shortcuts', Source: 'Citations', Class: 'Classes', Habit: 'Habits', Homework: 'Homework', Recipe: 'Saved recipes', Spent: 'Spending', Pinned: 'Pinned', 'Asked before': 'Asked before' }[k]}>
          <ul className="divide-y divide-line">{hits.filter((h) => h.kind === k).slice(0, 12).map((h, i) => <li key={i}><button type="button" onClick={() => ask(h.q)} className="flex w-full items-center gap-3 py-2.5 text-left hover:text-accent"><span aria-hidden>{ICONS[k]}</span><span className="min-w-0 flex-1"><span className="block truncate font-medium">{h.title}</span>{h.more && h.more !== h.title && <span className="block truncate text-sm text-muted">{h.more}</span>}</span></button></li>)}</ul>
        </Panel>
      ))}
    </AnswerLayout>
  );
}
