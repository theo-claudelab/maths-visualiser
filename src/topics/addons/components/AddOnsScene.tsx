import { useState } from 'react';
import { useAsk } from '@/core/ask';
import { RemoteError, useRemote } from '@/core/live/useRemote';
import { sharedAddOn } from '@/core/share';
import { AnswerLayout, Facts, Headline, Waiting } from '@/core/ui/Answer';
import { useFlash } from '@/core/ui/fields';
import { Button, Chip, Panel, Segmented } from '@/core/ui/primitives';
import { AddOnError, fill, fillAddress, looksPrivate, pack, picture, readAddOn, siteOf, sites, unpack } from '../logic/addon';
import type { AddOn } from '../logic/addon';
import { READY, add, addons, check, remove, turn } from '../logic/store';
import type { Added, AddOnQuery } from '../logic/store';

const BOX = 'min-w-0 w-full rounded-xl border border-line bg-surface px-3 text-base text-fg outline-none placeholder:text-muted/60 focus:border-accent/60';
let shared = sharedAddOn;
/** Data from somewhere else, without saying who's asking or where from. */
async function getData(url: string, signal: AbortSignal): Promise<unknown> {
  const stop = AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(12_000)]) : signal;
  // Not followed if it points somewhere else, as only this site was agreed to
  const r = await fetch(url, { signal: stop, redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer' }).catch(() => { throw new RemoteError(`Couldn't get anything from ${siteOf(url)}. It may be down, or not let other sites use it.`); });
  if (!r.ok) throw new RemoteError(r.status === 404 ? 'Nothing was found.' : `${siteOf(url)} had a problem (${r.status}).`);
  let [text, size] = ['', 0];
  const [reader, words] = [r.body?.getReader(), new TextDecoder()];
  for (let x = await reader?.read(); x && !x.done; x = await reader!.read()) {
    if ((size += x.value.length) > 1_000_000) {
      void reader!.cancel();
      throw new RemoteError('That was too much data to show.');
    }
    text += words.decode(x.value, { stream: true });
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new RemoteError(`${siteOf(url)} didn't send back anything that can be read.`);
  }
}

export function AddOnsScene({ problem: p }: { problem: AddOnQuery }) {
  if (p.kind === 'use') return <Use key={`${p.id}${p.answer}`} p={p} />;
  if (p.kind === 'get') return <Get url={p.url} />;
  return <Home />;
}

function Use({ p: { addon, answer, values } }: { p: Extract<AddOnQuery, { kind: 'use' }> }) {
  const a = addon.answers[answer];
  const ask = a.ask ? fillAddress(a.ask, values) : null;
  const [fine, setFine] = useState<string | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const hold = !!ask && fine !== ask && looksPrivate(values);
  const got = useRemote(ask && !hold ? `addon:${ask}` : null, (s) => getData(ask!, s), 600);
  const from = <p className="text-center text-xs text-muted">{addon.icon} From the add-on {addon.name}{addon.by && `, by ${addon.by}`}{ask && `, with data from ${siteOf(ask)}`}</p>;
  if (hold)
    return (
      <AnswerLayout>
        <Panel className="text-center"><p className="font-medium">Send this to {siteOf(ask)}?</p><p className="mx-auto mt-1 max-w-sm text-sm text-balance text-muted">It looks like it could be private, and this add-on would send it to that site.</p><Button variant="primary" className="mt-4" onClick={() => setFine(ask)}>Send it</Button></Panel>
        {from}
      </AnswerLayout>
    );
  if (ask && (got.data === undefined || got.stale)) return <AnswerLayout><Waiting remote={got} what={addon.name} />{from}</AnswerLayout>;
  const f = (s?: string) => (s ? fill(s, values, got.data).trim() : '');
  const [found, open, page] = [a.image, a.open, a.page].map((u) => (u ? fillAddress(u, values, got.data) : null));
  const image = picture(addon, found);
  const facts = (a.facts ?? []).map(([l, v]) => ({ label: f(l), value: f(v) })).filter((x) => x.value);
  return (
    <AnswerLayout>
      {image && <img src={image} alt="" referrerPolicy="no-referrer" className="mx-auto max-h-56 rounded-2xl" />}
      {(a.value || a.title) && <Headline label={a.value ? f(a.title) : undefined} value={<span className="break-words">{f(a.value) || f(a.title)}</span>} note={f(a.note) || undefined} />}
      {facts.length > 0 && <Facts items={facts} />}
      {page && opened !== page && <Panel className="text-center"><p className="mx-auto max-w-sm text-sm text-balance text-muted">This add-on shows a page from <b className="font-medium text-fg">{siteOf(page)}</b>, which isn't part of Asyou.</p><Button variant="primary" className="mt-4" onClick={() => setOpened(page)}>Show the page</Button></Panel>}
      {page && opened === page && (
        <div className="overflow-hidden rounded-3xl border border-line">
          <div className="flex items-center gap-3 bg-surface-2 px-4 py-2 text-sm"><p className="min-w-0 flex-1"><b className="font-medium break-words">{siteOf(page)}</b> <span className="text-muted">isn't part of Asyou. Don't type passwords or card numbers here.</span></p><Button size="sm" variant="ghost" onClick={() => setOpened(null)}>Close</Button></div>
          <iframe key={page} src={page} title={addon.name} sandbox="allow-scripts allow-forms" allow="" referrerPolicy="no-referrer" className="block h-[65dvh] w-full bg-white" />
        </div>
      )}
      {open && <div className="flex flex-col items-center gap-2"><a href={open} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center gap-2 rounded-2xl bg-accent px-5 font-medium text-white transition active:scale-[0.98]">{f(a.button) || `Open ${siteOf(open)}`}<span aria-hidden>↗</span></a>{a.button && <span className="text-xs text-muted">Goes to {siteOf(open)}</span>}</div>}
      {from}
    </AnswerLayout>
  );
}

function Get({ url }: { url: string }) {
  const got = useRemote(`addon-file:${url}`, async (s) => {
    try {
      return readAddOn(await getData(url, s));
    } catch (e) {
      throw e instanceof AddOnError ? new RemoteError(e.message) : e;
    }
  });
  return <AnswerLayout>{got.data && !got.stale ? <Offer addon={got.data} from={url} /> : <Waiting remote={got} what="the add-on" />}</AnswerLayout>;
}
/** What it does and who it talks to, before it's added. */
function Offer({ addon, from, onDone }: { addon: AddOn; from?: string; onDone?: () => void }) {
  const ask = useAsk();
  const s = sites(addon);
  const whens = addon.answers.flatMap((a) => a.when);
  const had = addons.use().some((a) => a.addon.name.toLowerCase() === addon.name.toLowerCase());
  return (
    <Panel className="py-7! text-center">
      <p aria-hidden className="text-5xl">{addon.icon}</p>
      <h2 className="mt-3 text-2xl font-semibold tracking-tight break-words">Add “{addon.name}”?</h2>
      <p className="mx-auto mt-1.5 max-w-sm text-sm text-balance text-muted">{addon.about}{addon.by && ` By ${addon.by}.`}</p>
      <div className="mx-auto mt-5 max-w-sm rounded-2xl bg-surface-2/60 px-4 py-3 text-left text-sm">
        <p>Answers when you type {whens.slice(0, 4).map((w, i) => <span key={w}>{i > 0 && ', '}<b className="font-medium">{w.replace(/\{([^:}]+)[^}]*\}/g, '…')}</b></span>)}.</p>
        {whens.length > 4 && <details className="mt-1 text-muted"><summary className="cursor-pointer">And {whens.length - 4} more</summary>{whens.slice(4).map((w) => w.replace(/\{([^:}]+)[^}]*\}/g, '…')).join(', ')}</details>}
        <p className="mt-2 text-muted">{s.data.length ? <>It sends what you type there to <b className="font-medium text-fg">{s.data.join(', ')}</b>.</> : "It doesn't get data from anywhere."}{s.pages.length > 0 && ` It can show or link to ${s.pages.join(', ')}.`} It can't see anything else you ask or keep here.</p>
      </div>
      <div className="mt-5 flex justify-center gap-2">
        {onDone && <Button onClick={onDone}>Not now</Button>}
        <Button variant="primary" onClick={() => (add(addon, from), onDone?.(), ask(addon.examples[0] ?? 'add-ons'))}>{had ? 'Replace the one I have' : 'Add it'}</Button>
      </div>
    </Panel>
  );
}

function Home() {
  const ask = useAsk();
  const mine = addons.use();
  const [link, setLink] = useState('');
  const [editing, setEditing] = useState<Added | 'new' | null>(null);
  const [offered, setOffered] = useState<{ addon?: AddOn; wrong?: string } | null>(() => {
    if (!shared) return null;
    try {
      return { addon: unpack(shared) };
    } catch (e) {
      return { wrong: e instanceof Error ? e.message : '' };
    }
  });
  const done = () => ((shared = null), setOffered(null));
  if (offered?.addon) return <AnswerLayout><Offer addon={offered.addon} onDone={done} /></AnswerLayout>;
  if (editing) return <AnswerLayout><Maker first={editing === 'new' ? null : editing} onDone={() => setEditing(null)} /></AnswerLayout>;
  const ready = READY.filter((r) => !mine.some((m) => m.addon.name === r.name));
  return (
    <AnswerLayout>
      <div className="py-2 text-center">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Answers made by people</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-balance text-muted">An add-on teaches Asyou something new to answer. Make your own in a minute, or add someone else's from a link.</p>
        <Button variant="primary" className="mt-5 h-12! px-6!" onClick={() => setEditing('new')}>Make an add-on</Button>
      </div>
      {offered?.wrong && <p role="alert" className="text-center text-sm text-warn">{offered.wrong}</p>}
      {mine.length > 0 && <Panel title="Yours"><ul className="divide-y divide-line">{mine.map((a) => <One key={a.id} a={a} onEdit={() => setEditing(a)} />)}</ul></Panel>}
      {ready.length > 0 && (
        <Panel title="Ready to add">
          <ul className="divide-y divide-line">{ready.map((a) => <li key={a.name} className="flex items-center gap-3.5 py-3"><Icon a={a} /><span className="min-w-0 flex-1"><span className="block font-medium">{a.name}</span><span className="block text-sm text-muted">{a.about}</span></span><Button size="sm" aria-label={`Add ${a.name}`} onClick={() => setOffered({ addon: a })}>Add</Button></li>)}</ul>
        </Panel>
      )}
      <Panel title="From a link">
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const m = /#addon=([\w-]+)$/.exec(link.trim()); if (m) { try { setOffered({ addon: unpack(m[1]) }); } catch (x) { setOffered({ wrong: x instanceof Error ? x.message : '' }); } } else if (/^https:\/\/\S+$/.test(link.trim())) ask(`add-on ${link.trim()}`); }}>
          <input type="url" aria-label="Link to an add-on" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" className={`${BOX} h-11`} /><Button type="submit" className="h-11!" disabled={!/^https:\/\/\S+\.\S+|#addon=/.test(link.trim())}>Get it</Button>
        </form>
        <p className="mt-3 text-sm text-muted">Building one on your own site? <a href="/add-ons.txt" target="_blank" className="underline underline-offset-2 hover:text-fg">Here's how they're written</a>.</p>
      </Panel>
    </AnswerLayout>
  );
}
const Icon = ({ a }: { a: AddOn }) => <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-2xl bg-surface-2 text-xl">{a.icon}</span>;
function One({ a, onEdit }: { a: Added; onEdit: () => void }) {
  const ask = useAsk();
  const [copied, flash] = useFlash();
  const c = check(a.addon);
  return (
    <li className="py-3">
      <div className="flex items-center gap-3.5"><Icon a={a.addon} /><span className="min-w-0 flex-1"><span className="block font-medium">{a.addon.name}</span><span className="block text-sm text-muted">{a.addon.about}</span></span>{!a.on && <span className="text-sm text-muted">Off</span>}</div>
      {typeof c === 'string' && <p className="mt-2 pl-14.5 text-sm text-warn">Not working until it's changed. {c}</p>}
      <div className="mt-2 flex flex-wrap gap-1.5 pl-14.5">
        {a.on && typeof c !== 'string' && a.addon.examples[0] && <Chip onClick={() => ask(a.addon.examples[0])}>{a.addon.examples[0]}</Chip>}
        <Button size="sm" variant="ghost" onClick={() => turn(a.id, !a.on)}>{a.on ? 'Turn off' : 'Turn on'}</Button>
        <Button size="sm" variant="ghost" onClick={onEdit}>Change</Button>
        <Button size="sm" variant="ghost" onClick={() => void navigator.clipboard?.writeText(`${window.location.origin}/#addon=${pack(a.addon)}`).then(flash, () => {})}>{copied ? 'Link copied' : 'Share'}</Button>
        <Button size="sm" variant="ghost" onClick={() => remove(a.id)}>Remove</Button>
      </div>
    </li>
  );
}

const simple = (a: AddOn) => a.answers.length === 1 && Object.keys(a.answers[0]).every((k) => ['when', 'value', 'title', 'note', 'open'].includes(k));
function Maker({ first, onDone }: { first: Added | null; onDone: () => void }) {
  const ask = useAsk();
  const a = first?.addon;
  const r = a?.answers[0];
  const [way, setWay] = useState<'form' | 'code'>(!a || simple(a) ? 'form' : 'code');
  const [v, setV] = useState({ name: a?.name ?? '', icon: a?.icon ?? '🧩', when: r?.when.join('\n') ?? '', value: r?.value ?? '', note: r?.note ?? '', open: r?.open ?? '', try: a?.examples[0] ?? '' });
  const [code, setCode] = useState(a ? JSON.stringify(a, null, 2) : '');
  const [wrong, setWrong] = useState<string | null>(null);
  const build = () => ({ name: v.name, icon: v.icon, about: a?.about || v.value.slice(0, 100), by: a?.by, examples: v.try ? [v.try] : [], answers: [{ when: v.when.split('\n').map((x) => x.trim()).filter(Boolean), ...(r?.title && { title: r.title }), value: v.value, note: v.note, open: v.open }] });
  const save = () => {
    try {
      const made = readAddOn(way === 'form' ? build() : JSON.parse(code));
      if (v.try && way === 'form' && !made.examples.length) return setWrong(`“${v.try}” doesn't match anything in the first box.`);
      add(made, undefined, first?.id);
      onDone();
      ask(made.examples[0] ?? 'add-ons');
    } catch (e) {
      setWrong(e instanceof AddOnError ? e.message : "That isn't written quite right: check the quotes, commas and brackets.");
    }
  };
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => (setWrong(null), setV({ ...v, [k]: e.target.value }));
  return (
    <Panel title={a ? `Change ${a.name}` : 'Make an add-on'} actions={<Segmented size="sm" label="How to write it" value={way} onChange={(w) => { if (w === 'code') setCode(JSON.stringify(build(), null, 2)); setWay(w); }} options={[{ value: 'form', label: 'Simple' }, { value: 'code', label: 'Code' }]} />}>
      <form onSubmit={(e) => (e.preventDefault(), save())} className="space-y-4 text-sm text-muted">
        {way === 'form' ? (
          <>
            <div className="flex gap-3"><label className="block w-16">Icon<input value={v.icon} maxLength={8} onChange={set('icon')} className={`${BOX} mt-1.5 h-11 text-center`} /></label><label className="block flex-1">Name<input value={v.name} maxLength={40} onChange={set('name')} placeholder="Pizza maker" className={`${BOX} mt-1.5 h-11`} /></label></div>
            <label className="block">When someone types (put what changes in curly brackets)<textarea rows={2} value={v.when} onChange={set('when')} placeholder="pizza for {people:number}" spellCheck={false} autoCapitalize="off" className={`${BOX} mt-1.5 resize-none py-2`} /></label>
            <label className="block">Answer with (sums go after an equals sign)<input value={v.value} onChange={set('value')} placeholder="{=people * 3} slices" className={`${BOX} mt-1.5 h-11`} /></label>
            <label className="block">A line underneath, if you like<input value={v.note} onChange={set('note')} placeholder="That's 3 each" className={`${BOX} mt-1.5 h-11`} /></label>
            <label className="block">A page to open, if you like<input value={v.open} onChange={set('open')} placeholder="https://example.com/search?q={people}" autoCapitalize="off" className={`${BOX} mt-1.5 h-11`} /></label>
            <label className="block">Something to try it with<input value={v.try} onChange={set('try')} placeholder="pizza for 6" className={`${BOX} mt-1.5 h-11`} /></label>
          </>
        ) : <label className="block">The whole add-on (<a href="/add-ons.txt" target="_blank" className="underline underline-offset-2">how it's written</a>)<textarea rows={16} value={code} onChange={(e) => (setWrong(null), setCode(e.target.value))} spellCheck={false} autoCapitalize="off" className={`${BOX} mt-1.5 py-2 font-mono text-sm!`} /></label>}
        {wrong && <p role="alert" className="text-warn">{wrong}</p>}
        <div className="flex gap-2"><Button type="submit" variant="primary">Save add-on</Button><Button onClick={onDone}>Cancel</Button></div>
      </form>
    </Panel>
  );
}
