import { motion } from 'motion/react';
import { useAsk } from '@/core/ask';
import { setOn, useOff } from '@/core/features';
import type { Feature } from '@/core/features';
import { AnswerLayout } from '@/core/ui/Answer';
import { SPRING_SNAPPY } from '@/core/ui/motion';
import { Button, Panel, cx } from '@/core/ui/primitives';
import { addons, turn } from '@/topics/addons/logic/store';
import { useLinked } from '@/topics/stocks/tape/link';

interface Item { id: Feature; icon: string; name: string; does: string; from?: string; needs?: Feature }
const MINE: Item[] = [
  { id: 'tape', icon: '▮', name: 'TAPE', does: "What you're gaining and losing, in your stocks pages and tiles", needs: 'stocks' },
  { id: 'theoweb', icon: '🌐', name: 'TheoWeb', does: "Anything ending in .theo takes you there, and it's one of the places to search" },
];
const LIVE: Item[] = [
  { id: 'weather', icon: '⛅', name: 'Weather', does: 'Now, by the hour and the week ahead', from: 'Open-Meteo' },
  { id: 'news', icon: '📰', name: 'News', does: 'Headlines, and news about anything', from: 'BBC News' },
  { id: 'sports', icon: '🏀', name: 'Sports', does: 'Scores, tables and what’s on next', from: 'TheSportsDB' },
  { id: 'stocks', icon: '📈', name: 'Stocks and crypto', does: 'Prices and how they’ve moved', from: 'Yahoo Finance and CoinGecko' },
  { id: 'maps', icon: '🗺️', name: 'Maps', does: 'Places, directions and things nearby', from: 'OpenStreetMap' },
  { id: 'watch', icon: '🎬', name: 'Movies and TV', does: 'What it’s about, who’s in it and when it’s on', from: 'Wikipedia and TVmaze' },
  { id: 'music', icon: '🎵', name: 'Music', does: 'Songs, albums and artists', from: 'Wikipedia and MusicBrainz' },
  { id: 'recipes', icon: '🍳', name: 'Recipes', does: 'Dishes by name, or from what you have in', from: 'TheMealDB' },
  { id: 'air', icon: '😷', name: 'Air and sun', does: 'Air quality and how strong the sun is', from: 'Open-Meteo' },
  { id: 'sky', icon: '🪐', name: 'Night sky', does: 'Planets, stars and the space station', from: 'Where the ISS at' },
  { id: 'quakes', icon: '🌎', name: 'Earthquakes and warnings', does: 'As they happen, and weather warnings in the US', from: 'USGS and the National Weather Service' },
  { id: 'lookup', icon: '📖', name: 'Look it up', does: 'Answers for anything else you type', from: 'Wikipedia' },
  { id: 'rooms', icon: '👥', name: 'Live rooms', does: 'Play and study with friends' },
  { id: 'elsewhere', icon: '🔎', name: 'Search elsewhere', does: 'Buttons for asking DuckDuckGo, Bing and others' },
];

export function IntegrationsScene() {
  const off = useOff();
  return (
    <AnswerLayout>
      <div className="py-2 text-center">
        <h2 className="text-3xl font-semibold tracking-tight">Integrations</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-balance text-muted">Choose what Asyou is connected to. Anything you turn off disappears until you want it back, and nothing you've saved is lost.</p>
      </div>
      <List title="Your apps" items={MINE} off={off} />
      <AddOns />
      <List title="Live information" items={LIVE} off={off} />
    </AnswerLayout>
  );
}

function List({ title, items, off }: { title: string; items: Item[]; off: string[] }) {
  const on = items.every((i) => !off.includes(i.id));
  return (
    <Panel title={title} actions={items.length > 2 && <Button size="sm" variant="ghost" onClick={() => items.forEach((i) => setOn(i.id, !on))}>{on ? 'Turn all off' : 'Turn all on'}</Button>}>
      <ul className="divide-y divide-line">{items.map((i) => <Row key={i.id} item={i} off={off} />)}</ul>
    </Panel>
  );
}

function Row({ item: { id, icon, name, does, from, needs }, off }: { item: Item; off: string[] }) {
  const on = !off.includes(id);
  const waiting = on && !!needs && off.includes(needs);
  return (
    <li>
      <button type="button" role="switch" aria-checked={on} aria-label={name} onClick={() => setOn(id, !on)} className="flex w-full items-center gap-3.5 py-3 text-left">
        <span aria-hidden className={cx('grid size-11 shrink-0 place-items-center rounded-2xl text-xl transition duration-300', id === 'tape' ? 'bg-[#070a09] text-[#3dff9a] ring-1 ring-[#1b2723]' : id === 'theoweb' ? 'bg-black ring-1 ring-zinc-800' : 'bg-surface-2', !on && 'opacity-40 grayscale')}>
          {id === 'theoweb' ? <Globe /> : icon}
        </span>
        <span className={cx('min-w-0 flex-1 transition-opacity', !on && 'opacity-60')}>
          <span className="block font-medium">{name}</span>
          <span className="block text-sm text-muted">{does}</span>
          {from && <span className="mt-0.5 block text-xs text-muted">From {from}</span>}
        </span>
        <Switch on={on} />
      </button>
      {waiting && <p className="pb-3 pl-14.5 text-sm text-warn">Turn on Stocks too to see it.</p>}
      {id === 'tape' && on && !waiting && <Tape />}
    </li>
  );
}

const Switch = ({ on }: { on: boolean }) => (
  <span aria-hidden className={cx('relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200', on ? 'bg-accent' : 'bg-line')}>
      <motion.span className="absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow" initial={false} animate={{ x: on ? 20 : 0 }} transition={SPRING_SNAPPY} />
    </span>
);

/** What's been added from elsewhere, with the same switches. */
function AddOns() {
  const ask = useAsk();
  const all = addons.use();
  return (
    <Panel title="Add-ons" actions={<Button size="sm" variant="ghost" onClick={() => ask('add-ons')}>{all.length ? 'Manage' : 'See them'}</Button>}>
      {all.length ? (
        <ul className="divide-y divide-line">
          {all.map((a) => (
            <li key={a.id}>
              <button type="button" role="switch" aria-checked={a.on} aria-label={a.addon.name} onClick={() => turn(a.id, !a.on)} className="flex w-full items-center gap-3.5 py-3 text-left">
                <span aria-hidden className={cx('grid size-11 shrink-0 place-items-center rounded-2xl bg-surface-2 text-xl transition', !a.on && 'opacity-50 grayscale')}>{a.addon.icon}</span>
                <span className={cx('min-w-0 flex-1 transition-opacity', !a.on && 'opacity-60')}><span className="block font-medium">{a.addon.name}</span><span className="block text-sm text-muted">{a.addon.about}</span></span>
                <Switch on={a.on} />
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted">New kinds of answers that people make. Add one, or build your own.</p>}
    </Panel>
  );
}

function Tape() {
  const ask = useAsk();
  const linked = !!useLinked();
  return (
    <p className="flex items-center gap-2 pb-3 pl-14.5 text-sm text-muted">
      {linked ? <span className="text-good">Linked</span> : 'Not linked yet'}
      <Button size="sm" onClick={() => ask('my stocks')}>{linked ? 'See my stocks' : 'Link it'}</Button>
    </p>
  );
}

function Globe() {
  return (
    <svg viewBox="0 0 64 64" fill="none" stroke="#e4e4e7" strokeWidth="3.5" strokeLinecap="round" className="size-8">
      <circle cx="32" cy="32" r="21" /><path d="M11 32h42M32 11c8 6 8 36 0 42M32 11c-8 6-8 36 0 42" />
      <circle cx="47" cy="17" r="6.5" fill="#818cf8" stroke="#000" />
    </svg>
  );
}
