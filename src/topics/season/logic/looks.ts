import { by, uk } from '@/core/region';
import { addDays, daysBetween, easter, nthWeekday, startOfDay, thanksgiving } from '@/topics/dates/logic/dates';
import { moonDay, onToday } from './calendar';
import type { ShowLook } from './calendar';

export type Drift = 'snow' | 'petals' | 'motes' | 'leaves' | 'hearts' | 'clovers' | 'bats' | 'sparkle' | 'confetti' | 'fireworks' | { emoji: string[] };
export type Hat = 'snow' | 'leaf' | 'santa' | 'party' | 'clover' | 'witch' | 'star';
export type LookId = 'winter' | 'spring' | 'summer' | 'fall' | 'newyear' | 'lunar' | 'valentine' | 'patrick' | 'easter' | 'eid' | 'fourth' | 'school' | 'halloween' | 'diwali' | 'bonfire' | 'thanksgiving' | 'hanukkah' | 'christmas' | ShowLook;
export interface Look {
  name: string;
  icon: string;
  /** What it says on the day, or through the season. */
  hello: string;
  /** The two glows in the background, and the bar in the logo. */
  glow: [string, string];
  bar?: string;
  drift: Drift;
  /** For confetti and fireworks. */
  colors?: string[];
  hat?: Hat;
  /** Questions that go with it, for the box to suggest. */
  ideas: string[];
}
const GOLD = ['#fbbf24', '#fde68a', '#f59e0b'];
export const LOOKS: Record<LookId, Look> = {
  winter: { name: 'Winter', icon: '❄️', hello: 'Winter is here', glow: ['#60a5fa', '#a5b4fc'], drift: 'snow', hat: 'snow', ideas: ['weather tomorrow', '30 F in C'] },
  spring: { name: 'Spring', icon: '🌸', hello: 'Spring is here', glow: ['#f472b6', '#4ade80'], bar: '#f472b6', drift: 'petals', ideas: ['weather this weekend', 'days until Easter'] },
  summer: { name: 'Summer', icon: '☀️', hello: 'Enjoy the sun', glow: ['#f59e0b', '#22d3ee'], bar: '#fbbf24', drift: 'motes', ideas: ['sunset today', '90 F in C'] },
  fall: { name: by('Fall', 'Autumn'), icon: '🍂', hello: 'Leaves are falling', glow: ['#ea580c', '#ca8a04'], bar: '#f97316', drift: 'leaves', hat: 'leaf', ideas: ['days until Halloween', 'sunset today'] },
  newyear: { name: 'New Year', icon: '🎆', hello: 'Happy New Year!', glow: ['#a855f7', '#f59e0b'], bar: '#fbbf24', drift: 'fireworks', colors: [...GOLD, '#a78bfa', '#5eead4', '#f472b6'], hat: 'party', ideas: ["days until Valentine's Day", 'next holiday'] },
  lunar: { name: 'Lunar New Year', icon: '🏮', hello: 'Happy Lunar New Year!', glow: ['#dc2626', '#f59e0b'], bar: '#ef4444', drift: { emoji: ['🏮', '🧧', '🏮'] }, ideas: ['moon tonight', 'time in Beijing'] },
  valentine: { name: "Valentine's Day", icon: '💘', hello: "Happy Valentine's Day!", glow: ['#ec4899', '#f43f5e'], bar: '#fb7185', drift: 'hearts', ideas: ['what is love', 'moon tonight'] },
  patrick: { name: by("St. Patrick's Day", "St Patrick's Day"), icon: '☘️', hello: by("Happy St. Patrick's Day!", "Happy St Patrick's Day!"), glow: ['#16a34a', '#84cc16'], bar: '#22c55e', drift: 'clovers', hat: 'clover', ideas: ['time in Dublin', 'weather in Dublin'] },
  easter: { name: 'Easter', icon: '🐣', hello: 'Happy Easter!', glow: ['#f9a8d4', '#a3e635'], bar: '#facc15', drift: { emoji: ['🥚', '🌷', '🐣', '🌼'] }, ideas: ['when is Easter', 'weather tomorrow'] },
  eid: { name: 'Eid', icon: '🌙', hello: 'Eid Mubarak!', glow: ['#0d9488', '#f59e0b'], bar: '#fbbf24', drift: 'sparkle', colors: GOLD, hat: 'star', ideas: ['moon tonight', 'time in Mecca'] },
  fourth: { name: 'Independence Day', icon: '🎇', hello: 'Happy 4th of July!', glow: ['#2563eb', '#ef4444'], bar: '#ef4444', drift: 'fireworks', colors: ['#ef4444', '#f8fafc', '#3b82f6'], hat: 'star', ideas: ['sunset today', 'weather tomorrow'] },
  school: { name: 'Back to school', icon: '✏️', hello: 'Back to school', glow: ['#f59e0b', '#6366f1'], bar: '#fbbf24', drift: { emoji: ['✏️', '📚', '📐', '🍎'] }, ideas: ['practice mixed', 'study plan', 'flashcards'] },
  halloween: { name: 'Halloween', icon: '🎃', hello: 'Happy Halloween!', glow: ['#7c3aed', '#ea580c'], bar: '#f97316', drift: 'bats', hat: 'witch', ideas: ['days until Halloween', 'moon tonight'] },
  diwali: { name: 'Diwali', icon: '🪔', hello: 'Happy Diwali!', glow: ['#d946ef', '#f59e0b'], bar: '#fbbf24', drift: { emoji: ['🪔', '✨', '🪔', '✨'] }, hat: 'star', ideas: ['time in Delhi', 'moon tonight'] },
  bonfire: { name: 'Bonfire Night', icon: '🎆', hello: 'Remember, remember', glow: ['#ea580c', '#a855f7'], bar: '#f97316', drift: 'fireworks', colors: [...GOLD, '#f97316', '#a78bfa', '#4ade80'], ideas: ['weather tonight', 'sunset today'] },
  thanksgiving: { name: 'Thanksgiving', icon: '🦃', hello: 'Happy Thanksgiving!', glow: ['#c2410c', '#ca8a04'], bar: '#f97316', drift: 'leaves', hat: 'leaf', ideas: ['days until Christmas', '350 F in C', 'split $120 between 6'] },
  hanukkah: { name: 'Hanukkah', icon: '🕎', hello: 'Happy Hanukkah!', glow: ['#3b82f6', '#93c5fd'], bar: '#60a5fa', drift: 'sparkle', colors: ['#93c5fd', '#e0f2fe', '#fde68a'], hat: 'star', ideas: ['sunset today', 'moon tonight'] },
  christmas: { name: 'Christmas', icon: '🎄', hello: 'Merry Christmas!', glow: ['#dc2626', '#16a34a'], bar: '#ef4444', drift: 'snow', hat: 'santa', ideas: ['days until Christmas', 'let it snow', 'weather tomorrow'] },
  football: { name: 'Game day', icon: '🏈', hello: "It's game day", glow: ['#16a34a', '#b45309'], bar: '#22c55e', drift: { emoji: ['🏈', '🏈', '🎉'] }, ideas: ['NFL scores', 'split $85 between 5'] },
  basketball: { name: 'Basketball', icon: '🏀', hello: "It's game day", glow: ['#ea580c', '#7c3aed'], bar: '#f97316', drift: { emoji: ['🏀'] }, ideas: ['NBA scores', '23/50 as a percentage'] },
  games: { name: 'Big games', icon: '🏅', hello: 'Let the games begin', glow: ['#2563eb', '#f59e0b'], bar: '#fbbf24', drift: 'confetti', colors: ['#3b82f6', '#fbbf24', '#22c55e', '#ef4444', '#a78bfa'], ideas: ['100 m in yards', 'news'] },
  awards: { name: 'Awards night', icon: '🏆', hello: "It's awards night", glow: ['#f59e0b', '#b91c1c'], bar: '#fbbf24', drift: 'sparkle', colors: GOLD, hat: 'star', ideas: ["what's on tv tonight", 'news'] },
  movies: { name: 'Movie night', icon: '🍿', hello: 'Movie night', glow: ['#dc2626', '#f59e0b'], bar: '#ef4444', drift: { emoji: ['🍿', '🎬', '🍿', '🎟️'] }, ideas: ["what's on tv tonight", 'upcoming movies'] },
  music: { name: 'Music night', icon: '🎶', hello: 'Turn it up', glow: ['#a855f7', '#ec4899'], bar: '#d946ef', drift: { emoji: ['🎵', '🎶', '🎤'] }, ideas: ['Taylor Swift albums', 'metronome 120 bpm'] },
};

/** Where summer's in December. */
const SOUTH = /^(?:Australia|Antarctica)\/|^Pacific\/(?:Auckland|Chatham|Fiji|Tongatapu|Apia)|^America\/(?:Argentina\/|Buenos_Aires|Sao_Paulo|Santiago|Montevideo|Asuncion|La_Paz|Lima|Punta_Arenas)|^Africa\/(?:Johannesburg|Harare|Maputo|Windhoek|Gaborone|Maseru|Mbabane|Lusaka)|^Indian\/(?:Mauritius|Antananarivo|Reunion)/;
export const isSouth = (zone: string) => SOUTH.test(zone);
const SEASONS: LookId[] = ['winter', 'spring', 'summer', 'fall'];
export const seasonOf = (now: Date, south: boolean): LookId => SEASONS[(Math.floor(((now.getMonth() + 1) % 12) / 3) + (south ? 2 : 0)) % 4];

export interface Showing { id: LookId; hello: string; /** Whether the name's drawn specially too. On ordinary days it's just itself, so that a drawing means something. */ doodle: boolean }
/** How many days before a holiday the name joins in. The background can start sooner. */
const DRAWN = 7;
/** How the page looks today: the day itself if it's a special one, then a big show, then a holiday that's close, then the season. */
export function lookFor(now: Date, south = false): Showing {
  const today = startOfDay(now);
  const y = today.getFullYear();
  /** Days until something, less than 0 once it's gone. */
  const to = (d: Date | null) => (d ? daysBetween(today, d) : NaN);
  const near = (id: LookId, day: Date | null, before: number, after = 0, called = LOOKS[id].name): { id: LookId; n: number; before: number; after: number; called: string } => ({ id, n: to(day), before, after, called });
  const turn = to(new Date(y, 11, 31));
  if (turn === 0) return { id: 'newyear', hello: "It's New Year's Eve!", doodle: true };
  const days = [
    near('newyear', new Date(y, 0, 1), 0),
    near('lunar', moonDay('lunar', y), 0, 2),
    near('valentine', new Date(y, 1, 14), 4),
    near('eid', moonDay('eid', y), 0, 1),
    near('patrick', new Date(y, 2, 17), 2),
    near('easter', easter(y), 2, uk ? 1 : 0),
    ...(uk ? [near('bonfire', new Date(y, 10, 5), 0)] : [near('fourth', new Date(y, 6, 4), 3), near('thanksgiving', thanksgiving(y), 3)]),
    near('diwali', moonDay('diwali', y), 0),
    near('halloween', new Date(y, 9, 31), 16),
    near('christmas', new Date(y, 11, 25), 24, 1),
  ];
  const isDay = days.find((d) => d.n <= 0 && d.n >= -d.after);
  if (isDay) return { id: isDay.id, hello: LOOKS[isDay.id].hello, doodle: true };
  const show = onToday(now);
  if (show) return { id: show.look!, hello: show.kind === 'screen' ? `${show.name} is out today` : show.days && to(show.date) < 0 ? `${show.name}: on now` : `${show.name}: today`, doodle: true };
  const lights = to(moonDay('hanukkah', y));
  if (lights <= 0 && lights >= -8) return { id: 'hanukkah', hello: LOOKS.hanukkah.hello, doodle: true };
  const soon = days.filter((d) => d.n > 0 && d.n <= d.before).sort((a, b) => a.n - b.n)[0];
  if (soon) return { id: soon.id, hello: soon.n === 1 ? `${soon.called} is tomorrow` : `${soon.called} is ${soon.n} days away`, doodle: soon.n <= DRAWN };
  const back = uk ? new Date(y, 8, 7) : nthWeekday(y, 8, 1, 1);
  if (!south && today >= (uk ? new Date(y, 8, 1) : addDays(back, -18)) && today <= back) return { id: 'school', hello: LOOKS.school.hello, doodle: today >= addDays(back, -DRAWN) };
  const id = seasonOf(now, south);
  // The day most calendars start it on
  const first = [[2, 20], [5, 21], [8, 22], [11, 21]].some(([m, d]) => today.getMonth() === m && today.getDate() === d);
  return { id, hello: first ? `It’s the first day of ${LOOKS[id].name.toLowerCase()}` : LOOKS[id].hello, doodle: first };
}

export type SeasonQuery = { only: 'all' | 'holiday' | 'screen' | 'event'; looks: boolean };
export function readSeason(input: string): SeasonQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ');
  if (/^(?:the )?(?:season(?:al)?|holiday|festive) (?:look|theme|background|decoration|effect|animation|change|logo|doodle)s?$|^preview (?:the )?(?:(?:season(?:al)?|holiday|festive) )?(?:look|theme|effect|holiday|season|logo|doodle)s?$|^(?:logo )?doodles?$|^(?:change|turn off|turn on|stop) (?:the )?(?:(?:season(?:al)?|holiday|festive) (?:look|theme|background|decoration|effect|animation|stuff)s?|snow|decorations|fireworks|falling leaves)$|^seasonal$/.test(s)) return { only: 'all', looks: true };
  if (/^what season (?:is it|are we in)(?: now| right now)?$/.test(s)) return { only: 'all', looks: true };
  if (/^(?:what(?:'s| is) )?coming up(?: next| soon| this year)?$|^upcoming(?: events| things| dates)?$|^what(?:'s| is) (?:happening|on) (?:soon|this year)$/.test(s)) return { only: 'all', looks: false };
  if (/^(?:upcoming|new|coming) (?:movies|films|(?:tv )?shows|movies and (?:tv|shows)|movie releases)(?: (?:\d{4}|this year|coming out))?$|^what (?:movies|films|shows) are (?:coming out|coming up)(?: soon| this year)?$|^(?:movies|films) coming (?:out|soon)(?: soon| this year)?$/.test(s)) return { only: 'screen', looks: false };
  if (/^upcoming (?:entertainment|awards?(?: shows?)?|big games|sports events)$/.test(s)) return { only: 'event', looks: false };
  return null;
}
