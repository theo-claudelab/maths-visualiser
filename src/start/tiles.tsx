import { LOCALE, say, uk } from '@/core/region';
import type { ComponentType, ReactNode } from 'react';
import { hereZone, usePlace, zoneCity } from '@/core/live/places';
import { useNow } from '@/core/live/useNow';
import { useRefresh } from '@/core/live/useRefresh';
import { useRemote } from '@/core/live/useRemote';
import { route } from '@/core/router';
import { leftOn, useClocks } from '@/core/timers';
import { useStoredState } from '@/core/ui/hooks';
import { useActive } from '@/active';
import { topics } from '@/topics';
import type { Desk } from '@/topics/calculator/logic/calculate';
import { changes } from '@/topics/clocks/logic/clocks';
import type { ClocksQuery } from '@/topics/clocks/logic/clocks';
import { toHex } from '@/topics/colour/logic/colour';
import type { Colour } from '@/topics/colour/logic/colour';
import { HOME, exchange, fetchRates, money } from '@/topics/currency/logic/currency';
import type { Money } from '@/topics/currency/logic/currency';
import { daysBetween, weekNumber, plural, span, startOfDay } from '@/topics/dates/logic/dates';
import type { DateQuery } from '@/topics/dates/logic/dates';
import { GAMES } from '@/topics/games/logic/games';
import type { GameQuery } from '@/topics/games/logic/games';
import { pieces, startView } from '@/topics/grapher/logic/grapher';
import type { Graph } from '@/topics/grapher/logic/grapher';
import { comingUp } from '@/topics/holidays/logic/holidays';
import type { HolidayQuery } from '@/topics/holidays/logic/holidays';
import { MoonPicture } from '@/topics/moon/components/MoonPicture';
import { moonAt } from '@/topics/moon/logic/moon';
import { bests, nameOf } from '@/topics/practice/logic/practice';
import type { PracticeQuery } from '@/topics/practice/logic/practice';
import { dayOf, log } from '@/core/log';
import { studied } from '@/core/studied';
import { homework, leftToDo } from '@/topics/homework/logic/homework';
import { headline, isQuiet, weekOf } from '@/topics/week/logic/week';
import { rounds } from '@/topics/practice/logic/practice';
import { plans, schedule, taskName, title } from '@/topics/plan/logic/plan';
import type { PlanQuery } from '@/topics/plan/logic/plan';
import { fetchCoin, fetchShare, price } from '@/topics/stocks/logic/stocks';
import type { StockQuery } from '@/topics/stocks/logic/stocks';
import { coinSymbol } from '@/topics/stocks/tape/ask';
import { heldOf, sums, tradedOn } from '@/topics/stocks/tape/portfolio';
import { useTape } from '@/topics/stocks/tape/useTape';
import { fetchTeam } from '@/topics/sports/logic/sports';
import type { SportsQuery } from '@/topics/sports/logic/sports';
import { fetchNews } from '@/topics/news/logic/news';
import type { NewsQuery } from '@/topics/news/logic/news';
import { mine as myAlerts } from '@/topics/alerts/logic/device';
import { grow } from '@/topics/combine/logic/combine';
import type { CombineQuery } from '@/topics/combine/logic/combine';
import { notes } from '@/topics/mine/logic/mine';
import { show as sheetValue } from '@/topics/sheets/logic/show';
import { needs, readLine, work } from '@/topics/sheets/logic/sheet';
import type { SheetQuery } from '@/topics/sheets/logic/sheet';
import { sheets } from '@/topics/sheets/logic/store';
import { useLiveValues } from '@/topics/sheets/components/useLiveValues';
import type { ShortcutQuery } from '@/topics/shortcuts/logic/shortcuts';
import type { TimeQuery } from '@/topics/time/logic/time';
import { clockText, lengthText } from '@/topics/timer/logic/timer';
import type { TimerQuery } from '@/topics/timer/logic/timer';
import { convert, tidy } from '@/topics/units/logic/units';
import type { Conversion } from '@/topics/units/logic/units';
import { useSpot } from '@/topics/weather/logic/spot';
import { AIR, UV, bandOf, fetchAir } from '@/topics/air/logic/air';
import type { AirQuery } from '@/topics/air/logic/air';
import { clock as classTime, dayLabel, leftText, lessons, momentAt, termOf, terms, timeOn } from '@/topics/classes/logic/classes';
import { greeting } from '@/topics/day/logic/day';
import { deckNamed, decks, dueCount } from '@/topics/flashcards/logic/flashcards';
import type { FlashcardQuery } from '@/topics/flashcards/logic/flashcards';
import { habits, isDone, isDue } from '@/topics/habits/logic/habits';
import { fetchQuakes } from '@/topics/quakes/logic/quakes';
import type { DangerQuery } from '@/topics/quakes/logic/quakes';
import { between, cash, limits, spent, startOf, total } from '@/topics/spending/logic/spending';
import { dress, feelOf, feels } from '@/topics/wear/logic/wear';
import type { WearQuery } from '@/topics/wear/logic/wear';
import { describe, fetchWeather } from '@/topics/weather/logic/weather';
import type { WeatherQuery } from '@/topics/weather/logic/weather';

/** What a tile shows: a name, the answer, and a line underneath. */
export interface Face {
  label: ReactNode;
  value: ReactNode;
  note?: ReactNode;
}
type TileProps<P> = { problem: P; q: string; show: (f: Face) => ReactNode };

const inDays = (n: number) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `${n.toLocaleString(LOCALE)} days`);
const short = (d: Date) => d.toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' });
const words = (q: string) => <span className="line-clamp-2 font-mono text-sm leading-snug font-medium whitespace-normal">{q}</span>;

/** The answer in small, for topics that have one worth watching. The rest show the question. */
const TILES: Record<string, ComponentType<TileProps<any>>> = {
  day: ({ show }: TileProps<unknown>) => {
    const now = useNow(30_000);
    const m = momentAt(now, lessons.use(), termOf(terms.use()));
    const today = dayOf(now);
    const left = habits.use().filter((h) => isDue(h, today) && !isDone(h, today)).length;
    const cards = dueCount(decks.use(), now);
    const rest = [left && `${left} habit${left === 1 ? '' : 's'} to go`, cards && `${cards} card${cards === 1 ? '' : 's'} due`].filter(Boolean);
    const next = m.next?.day === today ? m.next.lesson : null;
    return show({ label: m.now ? `Now: ${m.now.name}` : next ? 'Next class' : 'My day', value: next ? `${next.name} ${classTime(next.start)}` : m.now ? `Until ${classTime(m.now.end)}` : (rest.shift() ?? greeting(now.getHours())), note: rest.join(', ') || undefined });
  },
  classes: ({ show }: TileProps<unknown>) => {
    const now = useNow();
    const all = lessons.use();
    const m = momentAt(now, all, termOf(terms.use()));
    const today = dayOf(now);
    if (!all.length) return show({ label: say('Class schedule'), value: 'Add yours' });
    if (m.now) return show({ label: `${m.now.name} ends in`, value: leftText(timeOn(today, m.now.end).getTime() - now.getTime()), note: m.next?.day === today ? `Then ${m.next.lesson.name}` : 'Last one today' });
    if (!m.next) return show({ label: say('Class schedule'), value: 'Nothing next' });
    return show({ label: m.next.day === today ? `${m.next.lesson.name} in` : 'Next class', value: m.next.day === today ? leftText(timeOn(today, m.next.lesson.start).getTime() - now.getTime()) : m.next.lesson.name, note: m.next.day === today ? m.next.lesson.room : `${dayLabel(m.next.day, today)}, ${classTime(m.next.lesson.start)}` });
  },
  homework: ({ show }: TileProps<unknown>) => {
    const today = dayOf(useNow(60_000));
    const left = leftToDo(homework.use());
    const soon = left.filter((h) => h.due !== null && h.due <= today + 1);
    const top = soon[0] ?? left[0];
    return show({ label: soon.length > 1 ? `${soon.length} due by tomorrow` : 'Homework', value: top ? <span className="text-base">{top.text}</span> : 'All done', note: top ? (top.due === null ? 'Whenever' : top.due < today ? 'Overdue' : `Due ${dayLabel(top.due, today).replace(/^To/, 'to')}`) : undefined });
  },
  week: ({ show }: TileProps<unknown>) => {
    const today = dayOf(useNow(60_000));
    const w = weekOf(today, { habits: habits.use(), log: log.use(), studied: studied.use(), homework: homework.use(), spent: spent.use() });
    return show({ label: 'My week', value: <span className="text-base">{isQuiet(w) ? 'Just starting' : headline(w)}</span>, note: w.habits ? `${w.habits.done} of ${w.habits.due} habits` : 'See how it went' });
  },
  habits: ({ show }: TileProps<unknown>) => {
    const today = dayOf(useNow(60_000));
    const due = habits.use().filter((h) => isDue(h, today));
    const done = due.filter((h) => isDone(h, today)).length;
    return show({ label: 'Habits', value: due.length ? (done === due.length ? 'All done' : `${done} of ${due.length}`) : 'None today', note: due.length ? <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-good transition-[width]" style={{ width: `${(done / due.length) * 100}%` }} /></span> : undefined });
  },
  spending: ({ show }: TileProps<unknown>) => {
    const today = dayOf(useNow(60_000));
    const limit = limits.use()[0];
    const every = limit?.every ?? 'week';
    const sum = total(between(spent.use(), startOf(today, every), today));
    return show({ label: `Spent this ${every}`, value: cash(sum), note: limit ? (sum > limit.amount ? `${cash(sum - limit.amount)} over` : `${cash(limit.amount - sum)} left`) : undefined });
  },
  flashcards: ({ problem: p, show }: TileProps<FlashcardQuery>) => {
    const all = decks.use();
    const one = p.name ? deckNamed(p.name, all) : undefined;
    const n = dueCount(one ? [one] : all, useNow(60_000));
    return show({ label: one?.name ?? 'Flashcards', value: !all.length ? 'Make a set' : n ? `${n} due` : 'All done', note: n ? 'Tap to review' : undefined });
  },
  wear: ({ problem: p, show }: TileProps<WearQuery>) => {
    const { spot, key } = useSpot(p.place);
    const w = useRemote(`weather:${key}`, (signal) => fetchWeather(spot, signal), 0);
    useRefresh(w.retry, 15);
    const feel = feelOf(feels.use());
    return show({ label: p.day ? 'Wear tomorrow' : 'Wear today', value: w.data ? <span className="line-clamp-2 text-sm leading-snug font-medium whitespace-normal">{dress(w.data, p.day, feel).says.replace(/^Wear (.)/, (_, c: string) => c.toUpperCase())}</span> : w.error ? '–' : '…' });
  },
  air: ({ problem: p, show }: TileProps<AirQuery>) => {
    const { spot, key } = useSpot(p.place);
    const a = useRemote(`air:${key}`, (signal) => fetchAir(spot, signal), 0);
    useRefresh(a.retry, 30);
    const v = a.data && (p.about === 'uv' ? a.data.uv : a.data.now);
    const band = v != null ? bandOf(p.about === 'uv' ? UV : AIR, v) : null;
    return show({ label: p.about === 'uv' ? 'UV index' : 'Air quality', value: v != null ? Math.round(v) : a.data || a.error ? '–' : '…', note: band ? <><span aria-hidden className="mr-1 inline-block size-2 rounded-full" style={{ background: band.color }} />{band.name}</> : undefined });
  },
  quakes: ({ problem: p, q, show }: TileProps<DangerQuery>) => {
    const d = useRemote(p.about === 'quakes' ? 'quakes:week' : null, (signal) => fetchQuakes('week', signal), 0);
    useRefresh(d.retry, 10);
    const top = d.data?.[0];
    return p.about === 'quakes' ? show({ label: 'Latest big earthquake', value: top ? top.size.toFixed(1) : d.error ? '–' : '…', note: top?.place }) : show({ label: 'Warnings', value: words(q) });
  },
  time: ({ problem: p, q, show }: TileProps<TimeQuery>) => {
    const now = useNow();
    const { place } = usePlace(p.kind === 'place' ? p.place : null);
    if (p.kind !== 'here' && p.kind !== 'place') return show({ label: 'Time zones', value: words(q) });
    const zone = p.kind === 'here' ? hereZone() : place?.zone;
    if (!zone) return show({ label: 'Time', value: '…', note: q });
    const day = now.toLocaleDateString(LOCALE, { timeZone: zone, weekday: 'long' });
    return show({ label: p.kind === 'here' ? 'Time' : place!.name, value: now.toLocaleTimeString(LOCALE, { timeZone: zone }), note: p.kind === 'here' ? zoneCity(zone) : day });
  },
  dates: ({ problem: p, q, show }: TileProps<DateQuery>) => {
    const now = useNow();
    const today = startOfDay(now);
    if (p.kind === 'today') return show({ label: 'Date', value: short(now), note: `Week ${weekNumber(now)}` });
    if (q.trim().toLowerCase() === 'new year') {
      const start = new Date(now.getFullYear(), 0, 1).getTime();
      const done = (now.getTime() - start) / (new Date(now.getFullYear() + 1, 0, 1).getTime() - start);
      return show({
        label: String(now.getFullYear()),
        value: `${(Math.floor(done * 1000) / 10).toFixed(1)}%`,
        note: (
          <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-2">
            <span className="block h-full rounded-full bg-accent" style={{ width: `${done * 100}%` }} />
          </span>
        ),
      });
    }
    if (p.kind === 'age') {
      const age = span(p.born, today);
      return show({ label: `Born ${p.born.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' })}`, value: plural(age.years, 'year'), note: `and ${plural(age.months, 'month')}` });
    }
    if (p.kind === 'between') return show({ label: `${short(p.from)} to ${short(p.to)}`, value: plural(Math.abs(daysBetween(p.from, p.to)), 'day') });
    const n = daysBetween(today, p.date);
    return show({ label: (p.kind === 'date' && p.name) || short(p.date), value: n < 0 ? `${plural(-n, 'day')} ago` : inDays(n), note: `${short(p.date)} ${p.date.getFullYear()}` });
  },
  sheets: ({ problem: p, show }: TileProps<SheetQuery>) => {
    const all = sheets.use();
    const s = p.kind === 'open' ? all.find((x) => x.name.toLowerCase() === p.name.toLowerCase()) : undefined;
    const rows = work(s?.lines ?? [], useLiveValues(needs(s?.lines ?? [])));
    // The last line with an answer is nearly always the point of it
    const at = rows.reduce((a, r, i) => (r.kind === 'value' ? i : a), -1);
    if (!s || at < 0) return show({ label: 'Sheets', value: s?.name ?? (p.kind === 'open' ? p.name : all.length ? `${all.length} sheet${all.length === 1 ? '' : 's'}` : 'Start one') });
    return show({ label: s.name, value: sheetValue(rows[at]), note: readLine(s.lines[at]).name ?? undefined });
  },
  alerts: ({ show }: TileProps<unknown>) => {
    const on = myAlerts.use().filter((a) => !a.over).length;
    return show({ label: 'Alerts', value: on ? `${on} on` : 'None yet' });
  },
  mine: ({ problem: p, show }: TileProps<{ kind: string }>) => {
    const n = notes.use()[0];
    return show(p.kind === 'find' ? { label: 'Your stuff', value: 'Search it' } : { label: 'Notes', value: n ? n.text.split('\n')[0] : 'Write one' });
  },
  shortcuts: ({ problem: p, show }: TileProps<ShortcutQuery>) => show({ label: 'Shortcut', value: p.kind === 'list' ? 'Your words' : p.word, note: p.kind === 'list' ? undefined : p.does.join(' + ') }),
  combine: ({ problem: p, q, show }: TileProps<CombineQuery>) => {
    const a = p.kind === 'invest' ? p.asset : null;
    const d = useRemote(a && `share:${a.symbol ?? a.name}:MAX`, (s) => fetchShare(a!.symbol ? { symbol: a!.symbol } : { text: a!.name }, 'MAX', s)).data;
    if (p.kind !== 'invest') return show({ label: 'What if', value: words(q) });
    const g = d && grow(d.points, p.amount, p.monthly, p.year, p.month);
    return show({ label: `${price(p.amount, 'USD', LOCALE)}${p.monthly ? ' a month' : ''} in ${p.asset.name}, ${p.year}`, value: g ? price(Math.round(g.now * 100) / 100, 'USD', LOCALE) : '…', note: g ? `${g.now >= g.put ? '▲' : '▼'} ${Math.round(Math.abs(g.now / g.put - 1) * 100)}%` : undefined });
  },
  moon: ({ show }: TileProps<null>) => {
    const m = moonAt(useNow(60_000));
    return show({
      label: 'Moon',
      value: (
        <span className="flex items-center gap-2">
          <span className="w-7 shrink-0"><MoonPicture phase={m.phase} /></span>
          {Math.round(m.lit * 100)}%
        </span>
      ),
      note: m.name,
    });
  },
  stocks: ({ problem: p, q, show }: TileProps<StockQuery>) => {
    const key = p.kind === 'board' ? null : `${p.kind === 'coin' ? `coin:${p.id}` : `share:${p.kind === 'share' ? p.symbol : p.text}`}:1D`;
    const d = useRemote(key, (s) => (p.kind === 'coin' ? fetchCoin(p.id, s) : fetchShare(p.kind === 'share' ? { symbol: p.symbol } : { text: p.kind === 'find' ? p.text : '' }, '1D', s)), 0);
    useRefresh(d.retry, 10);
    const { link, snap, trouble } = useTape(60);
    const [hidden] = useStoredState('tape-hidden', false);
    const signed = (v: number) => `${v < 0 ? '−' : '+'}${price(Math.round(Math.abs(v) * 100) / 100, 'USD', LOCALE)}`;
    if (p.kind === 'board') {
      if (!link) return show({ label: 'Stocks', value: words(q) });
      if (!snap) return show({ label: 'My stocks today', value: trouble ? '–' : '…', note: trouble ? "Can't get it now" : 'Getting your stocks' });
      const s = sums(snap.kept.portfolios, snap.prices);
      const color = s.day > 0 ? 'text-good' : s.day < 0 ? 'text-bad' : undefined;
      const percent = `${s.moved > 0 ? '▲' : s.moved < 0 ? '▼' : ''} ${Math.abs(s.moved).toFixed(2)}%`;
      return show({ label: `My stocks ${tradedOn(snap.prices)}`, value: <span className={color}>{hidden ? percent : signed(s.day)}</span>, note: hidden ? undefined : <><span className={color}>{percent}</span> of {price(s.value, 'USD', LOCALE)}</> });
    }
    const held = snap && d.data && !hidden && p.count === null ? heldOf(snap, p.kind === 'coin' ? coinSymbol(p.symbol) : d.data.symbol) : undefined;
    const name = p.kind === 'find' ? p.text : p.name;
    if (!d.data) return show({ label: name, value: d.error ? '–' : '…', note: d.error ? "Can't get it now" : 'Getting the price' });
    const moved = d.data.before ? (d.data.price / d.data.before - 1) * 100 : 0;
    const index = p.kind === 'share' && p.symbol.startsWith('^');
    return show({ label: p.count !== null ? `${p.count} ${name}` : name, value: index ? d.data.price.toLocaleString(LOCALE, { maximumFractionDigits: 0 }) : price(d.data.price * (p.count ?? 1), d.data.currency, LOCALE), note: <span className={moved > 0 ? 'text-good' : moved < 0 ? 'text-bad' : ''}>{moved >= 0 ? '▲' : '▼'} {Math.abs(moved).toFixed(2)}%{held?.day != null && ` · you ${signed(held.day)}`}</span> });
  },
  sports: ({ problem: p, q, show }: TileProps<SportsQuery>) => {
    const t = p.kind === 'team' ? p.teams[0] : null;
    const d = useRemote(t && `team:${t.id}`, (s) => fetchTeam(t!, s), 0);
    useRefresh(d.retry, 10);
    if (!t) return show({ label: 'Sports', value: words(q) });
    const g = d.data && (d.data.now ?? d.data.next ?? d.data.last);
    if (!g) return show({ label: t.name, value: d.data ? 'No games' : d.error ? '–' : '…', note: d.error ? "Can't get it now" : undefined });
    const [mine, other] = g.home.id === t.id ? [g.home, g.away] : [g.away, g.home];
    const vs = `${g.home.id === t.id ? 'vs' : 'at'} ${other.name}`;
    return g.state === 'soon' ? show({ label: t.name, value: g.at ? new Date(g.at).toLocaleString(LOCALE, { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : 'Soon', note: vs }) : show({ label: t.name, value: `${mine.score}–${other.score}`, note: `${g.state === 'live' ? 'Live' : 'Final'} ${vs}` });
  },
  news: ({ problem: p, show }: TileProps<NewsQuery>) => {
    const d = useRemote(`news:${p.section}:${p.about ?? ''}`, (s) => fetchNews(p, s), 0);
    useRefresh(d.retry, 15);
    return show({ label: p.about ? `News: ${p.about}` : 'Top headline', value: d.data ? <span className="line-clamp-3 text-sm leading-snug font-medium">{d.data[0]?.title ?? 'Nothing today'}</span> : d.error ? '–' : '…' });
  },
  weather: ({ problem: p, show }: TileProps<WeatherQuery>) => {
    const { spot, key } = useSpot(p.place, p.guess);
    const name = 'place' in spot ? spot.place : 'Weather';
    const w = useRemote(`weather:${key}`, (signal) => fetchWeather(spot, signal), 0);
    useRefresh(w.retry, 15);
    const [f] = useStoredState('temp-f', !uk);
    if (!w.data) return show({ label: name, value: w.error ? '–' : '…', note: w.error ? "Can't get it now" : 'Getting the weather' });
    const deg = (c: number) => `${Math.round(f ? (c * 9) / 5 + 32 : c)}°`.replace('-', '−');
    const [icon, text] = describe(w.data.now.code, w.data.now.day);
    const day = w.data.days[0];
    return show({ label: w.data.at.name, value: `${icon} ${deg(w.data.now.temp)}`, note: `${text}, ${deg(day.min)} to ${deg(day.max)}` });
  },
  currency: ({ problem: p, show }: TileProps<Money>) => {
    const to = p.to ?? (p.from === HOME ? 'EUR' : HOME);
    const r = useRemote('rates', fetchRates, 0);
    useRefresh(r.retry, 60);
    const label = `${money(p.amount, p.from)} in ${to}`;
    if (!r.data) return show({ label, value: r.error ? '–' : '…', note: r.error ? "Can't get it now" : 'Getting the rate' });
    const v = exchange(p.amount, p.from, to, r.data);
    return show({ label, value: v === null ? '–' : money(v, to), note: `Rate from ${short(new Date(`${r.data.date}T12:00`))}` });
  },
  units: ({ problem: p, q, show }: TileProps<Conversion>) => (p.to ? show({ label: p.written ?? `${tidy(p.value)} ${p.from.id}`, value: `${tidy(convert(p.value, p.from, p.to), 5)} ${p.to.id}` }) : show({ label: 'Units', value: words(q) })),
  calculator: ({ problem: p, show }: TileProps<Desk>) => (p.sum ? show({ label: p.text, value: tidy(p.sum.value, 8) }) : show({ label: 'Calculator', value: 'Open', note: 'Any sum' })),
  holidays: ({ problem: p, show }: TileProps<HolidayQuery>) => {
    const now = useNow(60_000);
    const next = comingUp(p.where, now)[0];
    return show({ label: p.where === 'us' ? 'Next holiday' : 'Bank holiday', value: inDays(daysBetween(now, next.date)), note: `${next.name}, ${short(next.date)}` });
  },
  clocks: ({ problem: p, show }: TileProps<ClocksQuery>) => {
    const now = useNow(60_000);
    const next = changes(p.place.zone, startOfDay(now)).find((c) => (p.way === 'back' ? c.by < 0 : p.way === 'forward' ? c.by > 0 : true));
    return show(next ? { label: `Clocks go ${next.by > 0 ? 'forward' : 'back'}`, value: inDays(daysBetween(now, next.at)), note: short(next.at) } : { label: 'Clocks', value: "Don't change", note: p.place.name });
  },
  timer: ({ problem: p, show }: TileProps<TimerQuery>) => {
    const { timers } = useClocks();
    const now = useNow(250, timers.some((t) => t.endsAt !== null)).getTime();
    if (p.kind === 'stopwatch') return show({ label: 'Stopwatch', value: 'Open' });
    const t = timers.find((x) => Math.round(x.length / 1000) === p.seconds && x.name === p.name);
    return show({ label: p.name || 'Timer', value: t ? (t.rangAt ? "Time's up" : clockText(Math.ceil(leftOn(t, now) / 1000))) : lengthText(p.seconds), note: t ? 'Going' : 'Tap to open' });
  },
  colour: ({ problem: p, show }: TileProps<Colour>) => show({ label: say('Color'), value: toHex(p), note: <span className="mt-1.5 block h-1.5 rounded-full" style={{ background: toHex(p) }} /> }),
  grapher: ({ problem: p, q, show }: TileProps<Graph>) => {
    const v = startView(p.curves, 'degrees');
    const x = (n: number) => (((n - v.x0) / (v.x1 - v.x0)) * 100).toFixed(1);
    const y = (n: number) => (40 - ((n - v.y0) / (v.y1 - v.y0)) * 40).toFixed(1);
    return show({
      label: q.replace(/^(?:graph|plot|draw)(?: of)? /i, ''),
      value: (
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="mt-1 block h-11 w-full overflow-hidden rounded-lg" aria-label={`Graph of ${q}`} role="img">
          <path d={`M0 ${y(0)}H100M${x(0)} 0V40`} stroke="var(--line)" vectorEffect="non-scaling-stroke" />
          {p.curves.map((c, i) => (
            <path key={i} d={pieces((n) => c.f(n, 'degrees'), v, 120).map((run) => `M${run.map(([a, b]) => `${x(a)} ${y(b)}`).join('L')}`).join('')} fill="none" stroke={`var(--g${i + 1})`} strokeWidth={2} vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
      ),
    });
  },
  games: ({ problem: p, show }: TileProps<GameQuery>) => show({ label: 'Game', value: <span className="text-base">{p.game === 'menu' ? 'Games' : GAMES[p.game].name}</span>, note: p.game === 'numbers' ? "Today's puzzle" : 'Play' }),
  plan: ({ problem: p, q, show }: TileProps<PlanQuery>) => {
    const today = dayOf(useNow(60_000));
    const done = rounds.use();
    const mine = plans.use().find((x) => p.kind === 'saved' && x.subject === p.subject);
    if (!mine) return show({ label: 'Study plan', value: words(q) });
    const next = schedule(mine, done, today).find((s) => !s.done);
    const left = mine.test - today;
    return show({ label: `${title(mine.subject)} ${mine.what} ${left < 0 ? 'is over' : left === 0 ? 'today' : left === 1 ? 'tomorrow' : `in ${left} days`}`, value: left < 0 || !next ? 'Done' : next.day > today ? 'Done for today' : taskName(next.task), note: left >= 0 && next ? (next.day > today ? `Next: ${taskName(next.task)}` : 'Ten questions today') : undefined });
  },
  practice: ({ problem: p, show }: TileProps<PracticeQuery>) => {
    const b = bests.use().find((x) => x.topic === p.topic);
    return show({ label: 'Practice', value: <span className="text-base">{p.topic ? nameOf(p.topic) : say('Math')}</span>, note: b ? `Best ${b.right} out of ${b.of}` : 'Ten questions' });
  },
};

/** Works out what a pinned question is, and draws its answer with `show`. */
export function Tile({ q, show }: { q: string; show: (f: Face) => ReactNode }) {
  const r = route(q, useActive().topics);
  const full = route(q, topics);
  // Its feature is switched off, so it would be something else or nothing at all
  if (full.kind === 'match' && !(r.kind === 'match' && r.module === full.module)) return show({ label: full.module.name, value: <span className="text-base text-muted">Turned off</span>, note: q });
  if (r.kind !== 'match') return show({ label: 'Not readable', value: words(q) });
  const Kind = TILES[r.module.id];
  return Kind ? <Kind problem={r.problem} q={q} show={show} /> : show({ label: r.badge, value: words(q) });
}
