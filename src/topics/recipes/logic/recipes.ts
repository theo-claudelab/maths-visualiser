import { RemoteError, getJson } from '@/core/live/useRemote';
import { storedList } from '@/core/stored';

export type RecipeQuery = { kind: 'find'; text: string } | { kind: 'with'; text: string } | { kind: 'saved' } | { kind: 'any' };
/** Recipes for something else. */
const NOT = /^(?:success|disaster|a|an|the|for|my|happiness|life)$/;
export function readRecipes(input: string): RecipeQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  if (/^(?:my |saved |my saved )(?:recipes?|cook ?book)$/.test(s)) return { kind: 'saved' };
  if (/^(?:recipes?|(?:a )?random recipe|what should i (?:cook|make)(?: for (?:dinner|lunch|breakfast))?(?: tonight| today)?|dinner ideas|what(?:'s| is) for dinner|recipe ideas)$/.test(s)) return { kind: 'any' };
  const w = /^(?:recipes? (?:with|using)|what (?:can|could|should) i (?:make|cook) (?:with|using|from)|meals? with|dishes with|dinner with) (?:some |a |an )?(.+)$/.exec(s);
  if (w) return { kind: 'with', text: w[1] };
  const m = /^(?:(?:find |show me |give me )?(?:an? |the |some )?(?:easy |simple |quick |good |best )?recipes? (?:for|of) (?:an? |the |some )?)(.+)$/.exec(s) ?? /^(?:an? |the |easy |simple |quick |good |best )*(.+?) recipes?$/.exec(s) ?? /^how (?:to|do (?:i|you)) (?:cook|bake) (?:an? |the |some )?(.+)$/.exec(s);
  return m && !NOT.test(m[1]) && m[1].length > 1 && m[1].length < 60 ? { kind: 'find', text: m[1] } : null;
}

export interface Brief { id: string; name: string; picture: string }
export interface Ingredient { what: string; amount: string }
export interface Recipe extends Brief { from: string; sort: string; ingredients: Ingredient[]; steps: string[]; video: string | null; source: string | null }
export const cookbook = storedList<Brief>('recipes', []);

type Meal = Record<string, string | null>;
const web = (u: string | null | undefined) => (u && /^https:\/\//.test(u) ? u : null);
const brief = (m: Meal): Brief => ({ id: m.idMeal ?? '', name: (m.strMeal ?? '').trim(), picture: web(m.strMealThumb) ?? '' });
export function readMeal(m: Meal): Recipe {
  const ingredients = Array.from({ length: 20 }, (_, i) => ({ what: (m[`strIngredient${i + 1}`] ?? '').trim(), amount: (m[`strMeasure${i + 1}`] ?? '').trim().replace(/\s+/g, ' ').replace(/\btbl?sp?s?\b|\btbls\b/gi, 'tbsp').replace(/\btea ?sp(?:oon)?s?\b/gi, 'tsp') })).filter((x) => x.what);
  return { ...brief(m), from: m.strArea && m.strArea !== 'Unknown' ? m.strArea : '', sort: m.strCategory ?? '', ingredients, steps: splitSteps(m.strInstructions ?? ''), video: web(m.strYoutube), source: web(m.strSource) };
}
/** One step at a time. They come as anything from numbered lines to one long paragraph. */
export function splitSteps(text: string): string[] {
  const lines = text.split(/\r?\n+/).map((l) => l.replace(/^\s*(?:step \d+\s*[.):-]?|\d+\s*[.):](?!\d)|\d+(?=\s*$)|\d+\s+(?=[A-Z])|[•▢*-])\s*/i, '').trim()).filter((l) => l && !/^(?:step \d+|method|instructions|directions):?$/i.test(l));
  return lines.flatMap((l) => {
    if (l.length < 260) return [l];
    // Two or so sentences each
    const out: string[] = [];
    for (const s of l.split(/(?<=[a-z)\d][.!])\s+(?=[A-Z])/)) {
      if (out.length && out.at(-1)!.length + s.length < 190) out[out.length - 1] += ` ${s}`;
      else out.push(s);
    }
    return out;
  });
}

const API = 'https://www.themealdb.com/api/json/v1/1';
const meals = async (path: string, signal: AbortSignal) => {
  const r = await getJson<{ meals: Meal[] | null | string }>(`${API}/${path}`, signal);
  return Array.isArray(r.meals) ? r.meals : [];
};
const singular = (w: string) => w.replace(/(cook|brown|smooth|p)ies$/, '$1ie').replace(/ies$/, 'y').replace(/(?<=[^s])s$/, '');
const SMALL = new Set(['and', 'with', 'the', 'of', 'in', 'a', 'on', 'for', 'style', 'easy', 'homemade', 'best', 'quick']);
const plain = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^\p{L}\d]+/u).filter((w) => w.length > 2 && !SMALL.has(w)).map(singular);
/** They spell it lasagna in some names and lasagne in others, and so on. */
const SAME: Record<string, string> = { lasagne: 'lasagna', choc: 'chocolate', chilli: 'chili', mac: 'macaroni', yoghurt: 'yogurt', hamburger: 'burger', doughnut: 'donut', cheeseburger: 'burger' };
const wordsOf = (t: string) => plain(t).map((w) => SAME[w] ?? w);
interface Hit { meal: Brief; /** What's in it, and what sort of thing it is. */ text: string }
/** What counts as having each word: the name itself, then part of a longer one in the name, then something that's in it. */
const holds = (name: string[], text: string[], w: string) => (name.includes(w) ? 3 : w.length > 3 && name.some((n) => n.includes(w)) ? 2 : text.includes(w) ? 1 : 0);
/** The ones with every word if there are any, or else whatever comes closest. The last word is the dish, so it counts for more, and "pancakes" is likelier to mean plain ones than ones with everything on. */
export function rank(list: Hit[], asked: string): { list: Brief[]; /** Whether these are what was asked for, and not just near it. */ sure: boolean } {
  const words = [...new Set(wordsOf(asked))];
  const top = list
    .map(({ meal, text }) => {
      const [name, more] = [wordsOf(meal.name), wordsOf(text)];
      const each = words.map((w) => holds(name, more, w));
      return { meal, all: each.every(Boolean), n: each.reduce((a: number, x, i) => a + x * (i === words.length - 1 ? 2 : 1), 0) - meal.name.length / 200 };
    })
    .sort((a, b) => b.n - a.n);
  const all = top.filter((x) => x.all);
  return { list: (all.length ? all : top.filter((x) => x.n > 0).slice(0, 12)).map((x) => x.meal), sure: all.length > 0 };
}
const SORTS = ['Beef', 'Breakfast', 'Chicken', 'Dessert', 'Goat', 'Lamb', 'Pasta', 'Pork', 'Seafood', 'Side', 'Starter', 'Vegan', 'Vegetarian'];
/** Things that are a kind of something, by the names this cookbook has for them. */
const KINDS: Record<string, string[]> = {
  pasta: ['Bowtie Pasta', 'Farfalle', 'Macaroni', 'Penne Rigate', 'Penne Pasta', 'Rigatoni', 'Spaghetti', 'Tagliatelle', 'Fettuccine', 'Linguine Pasta', 'Lasagne Sheets', 'Pappardelle Pasta'],
  noodle: ['Noodles', 'Egg Noodles', 'Rice Noodles', 'Udon Noodles', 'Rice Stick Noodles', 'Flat Rice Noodles'],
  taco: ['Hard Taco Shells'],
};
/** Recipes by what they're called, falling back to ones that have the words somewhere in them. */
export async function findRecipes(text: string, signal: AbortSignal): Promise<{ list: Brief[]; sure: boolean }> {
  const described = (m: Meal) => ({ meal: brief(m), text: [...readMeal(m).ingredients.map((i) => i.what), m.strCategory ?? ''].join(' ') });
  // The cookbook's mostly British, and it only finds the spelling it's given
  const other = text.replace(/\blasagna\b/i, 'lasagne').replace(/\bchili\b/i, 'chilli').replace(/\byogurt\b/i, 'yoghurt').replace(/\bdonuts?\b/i, 'doughnut');
  const exact = [...new Map((await Promise.all([...new Set([text, other])].map((t) => meals(`search.php?s=${encodeURIComponent(t)}`, signal)))).flat().map((m) => [m.idMeal, m])).values()];
  if (exact.length) return { list: rank(exact.map(described), text).list, sure: true };
  // No dish has all of that in its name, so see what's called, made with or sorted under each word. "Chicken pasta" is mostly found as chicken dishes with some sort of pasta in them.
  const words = [...new Set(wordsOf(text))].slice(0, 3);
  const found = new Map<string, Hit>();
  const look = async (path: string, w: string | null) => {
    for (const m of await meals(path, signal)) {
      const b = brief(m);
      const had = found.get(b.id);
      found.set(b.id, { meal: b, text: `${had?.text ?? ''} ${w ?? described(m).text}` });
    }
  };
  await Promise.all(
    words.flatMap((w) => {
      const sort = SORTS.find((c) => c.toLowerCase() === w);
      return [look(`search.php?s=${encodeURIComponent(w)}`, null), ...[w, ...(KINDS[w] ?? [])].map((i) => look(`filter.php?i=${encodeURIComponent(i.toLowerCase().replace(/ /g, '_'))}`, w)), ...(sort ? [look(`filter.php?c=${sort}`, w)] : [])];
    }),
  );
  return rank([...found.values()], text);
}
/** Recipes with something in them, or with all of a few things. */
export async function recipesWith(text: string, signal: AbortSignal): Promise<Brief[]> {
  const things = text.split(/\s*(?:,|&|\band\b)\s*/).map((t) => t.trim()).filter(Boolean).slice(0, 4);
  const one = async (t: string) => {
    for (const w of new Set([t, singular(t), `${singular(t)}s`])) {
      const got = await meals(`filter.php?i=${encodeURIComponent(w.replace(/ /g, '_'))}`, signal);
      if (got.length) return got.map(brief);
    }
    return [];
  };
  const lists = await Promise.all(things.map(one));
  const count = new Map<string, { b: Brief; n: number }>();
  for (const l of lists) for (const b of l) count.set(b.id, { b, n: (count.get(b.id)?.n ?? 0) + 1 });
  const most = Math.max(0, ...[...count.values()].map((x) => x.n));
  return [...count.values()].filter((x) => x.n === most).map((x) => x.b);
}
export async function getRecipe(id: string, signal: AbortSignal): Promise<Recipe> {
  const [m] = await meals(`lookup.php?i=${encodeURIComponent(id)}`, signal);
  if (!m) throw new RemoteError("That recipe isn't there any more.");
  return readMeal(m);
}
export async function anyRecipes(signal: AbortSignal): Promise<Brief[]> {
  const got = (await Promise.all([1, 2, 3, 4, 5, 6].map(() => meals('random.php', signal)))).flat();
  return [...new Map(got.map((m) => [m.idMeal, brief(m)])).values()];
}

// ——— Amounts ———

const FRACTIONS: Record<string, number> = { '¼': 1 / 4, '½': 1 / 2, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8, '⅕': 1 / 5 };
const NUMBER = '(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+\\s?[¼½¾⅓⅔⅛⅜⅝⅞⅕]|[¼½¾⅓⅔⅛⅜⅝⅞⅕]|\\d+(?:\\.\\d+)?)';
export function readAmount(s: string): number {
  const f = /([¼½¾⅓⅔⅛⅜⅝⅞⅕])/.exec(s)?.[1];
  const rest = s.replace(/[¼½¾⅓⅔⅛⅜⅝⅞⅕]/, ' ').trim();
  return rest.split(/\s+/).filter(Boolean).reduce((a, p) => { const [n, d] = p.split('/').map(Number); return a + (d ? n / d : n); }, f ? FRACTIONS[f] : 0);
}
/** A number the way a recipe writes it: 1½, ⅓, 250. */
export function writeAmount(n: number, metric = false): string {
  if (metric) return String(n >= 100 ? Math.round(n / 5) * 5 : n >= 10 ? Math.round(n) : Number(n.toFixed(1)));
  const whole = Math.floor(n + 0.04);
  const part = n - whole;
  if (part < 0.05) return String(whole);
  if (n >= 10) return String(Math.round(n));
  const [sign] = Object.entries(FRACTIONS).filter(([c]) => c !== '⅕').sort((a, b) => Math.abs(a[1] - part) - Math.abs(b[1] - part))[0];
  return `${whole || ''}${sign}`;
}
const METRIC = /^\s*(?:g|kg|ml|l|cl|dl|grams?|gm|kilos?|litres?|liters?)\b/i;
/** The same amount for more or fewer people. Only the amount changes: "1 (14 oz) can" becomes "2 (14 oz) cans"-ish, never 28 oz ones. */
export function scale(amount: string, by: number): string {
  if (by === 1 || !/\d|[¼½¾⅓⅔⅛⅜⅝⅞⅕]/.test(amount)) return amount;
  const range = new RegExp(`^(\\D{0,12}?)(${NUMBER})(\\s*(?:-|–|to)\\s*)(${NUMBER})(.*)$`).exec(amount);
  if (range) return `${range[1]}${writeAmount(readAmount(range[2]) * by, METRIC.test(range[5]))}${range[3]}${writeAmount(readAmount(range[4]) * by, METRIC.test(range[5]))}${range[5]}`;
  const m = new RegExp(`^(\\D{0,12}?)(${NUMBER})(.*)$`).exec(amount);
  return m ? `${m[1]}${writeAmount(readAmount(m[2]) * by, METRIC.test(m[3]))}${m[3]}` : amount;
}
/** Grams and milliliters for people who cook in ounces, or null if it's already in something they'd have. */
export function inAmerican(amount: string): string | null {
  const m = new RegExp(`^(${NUMBER})\\s?(g|grams?|gm|kg|ml|l|lit(?:er|re)s?)\\b`, 'i').exec(amount);
  if (!m) return null;
  const n = readAmount(m[1]);
  const u = m[2].toLowerCase();
  if (/^(?:g|gm|gram)/.test(u) || u === 'kg') {
    const oz = (n * (u === 'kg' ? 1000 : 1)) / 28.35;
    return oz >= 16 ? `${writeAmount(Math.round((oz / 16) * 4) / 4)} lb` : `${writeAmount(Math.round(oz * 2) / 2 || 0.25)} oz`;
  }
  const ml = n * (u === 'ml' ? 1 : 1000);
  return ml < 15 ? `${writeAmount(Math.round(ml / 1.2325) / 4)} tsp` : ml < 59 ? `${writeAmount(Math.round(ml / 14.79))} tbsp` : `${writeAmount(Math.round((ml / 237) * 4) / 4)} cups`.replace(/^([¼½¾1]) cups/, '$1 cup');
}

export type Piece = { text: string } | { text: string; seconds: number } | { text: string; also: string };
const WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, ten: 10, fifteen: 15, twenty: 20, thirty: 30, half: 0.5 };
const TIME = /\b(\d+(?:\.\d+)?|an?|one|two|three|four|five|ten|fifteen|twenty|thirty)(?:\s?(?:-|–|to|or)\s?(\d+(?:\.\d+)?))?(?:\s+(?:more|further|additional))?[\s-]?(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b(?:\s(?:and\s)?(\d+)\s?(?:minutes?|mins?)\b)?/gi;
const HEAT = /\b(\d{2,3})\s?(?:°|º|˚|degrees?\s?)?\s?(C|F)\b(?!\w)/g;
/** A step cut up, with the times that can be timed and the temperatures for the other kind of oven picked out. */
export function pieces(step: string, american: boolean): Piece[] {
  const marks: { at: number; to: number; piece: Piece }[] = [];
  for (const m of step.matchAll(TIME)) {
    // For a range, the shorter one: it's better to look too soon
    const n = WORDS[m[1].toLowerCase()] ?? Number(m[1]);
    const seconds = Math.round(n * (/^h/i.test(m[3]) ? 3600 : /^m/i.test(m[3]) ? 60 : 1) + Number(m[4] ?? 0) * 60);
    if (seconds >= 20 && seconds <= 12 * 3600 && !(/^an?$/i.test(m[1]) && /^s/i.test(m[3]))) marks.push({ at: m.index, to: m.index + m[0].length, piece: { text: m[0], seconds } });
  }
  for (const m of step.matchAll(HEAT)) {
    const n = Number(m[1]);
    if (n < 60 || (m[2] === 'C') !== american) continue;
    // A "200C (400F)" already says both
    if (new RegExp(`\\d\\s?(?:°|º)?\\s?${american ? 'F' : 'C'}\\b`).test(step)) continue;
    const other = american ? Math.round((n * 9) / 5 + 32) : Math.round(((n - 32) * 5) / 9);
    marks.push({ at: m.index, to: m.index + m[0].length, piece: { text: m[0], also: `${Math.round(other / 5) * 5}°${american ? 'F' : 'C'}` } });
  }
  marks.sort((a, b) => a.at - b.at);
  const out: Piece[] = [];
  let at = 0;
  for (const k of marks) {
    if (k.at < at) continue;
    if (k.at > at) out.push({ text: step.slice(at, k.at) });
    out.push(k.piece);
    at = k.to;
  }
  if (at < step.length) out.push({ text: step.slice(at) });
  return out;
}
/** What the timer's for: the first thing the step says to do. "Simmer", "Bake". */
export const timerName = (step: string, recipe: string) => /\b(simmer|bake|boil|roast|fry|rest|chill|cook|marinate|grill|broil|steam|knead|soak|cool|rise|prove|proof|sauté|saute|toast|heat)\b/i.exec(step)?.[1].toLowerCase().replace(/^./, (c) => c.toUpperCase()) ?? recipe.slice(0, 24);
