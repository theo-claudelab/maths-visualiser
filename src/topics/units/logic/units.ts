import { LOCALE, by, say } from '@/core/region';
export interface Unit {
  /** Symbol shown after the number. */
  id: string;
  name: string;
  kind: string;
  /** To the base unit of its kind: value × factor + offset. */
  factor: number;
  offset?: number;
}
export interface Conversion {
  value: number;
  from: Unit;
  /** Null while no target has been given: show them all. */
  to: Unit | null;
  /** How the amount was written when it isn't just the number ("5 ft 11 in"). */
  written?: string;
}
export class UnitError extends Error {}

const UNITS: Unit[] = [];
const NAMES = new Map<string, Unit>();
/** id|name|factor|other names. Plurals are worked out, except for single letters: ms isn't metres. */
function kind(name: string, rows: string[]) {
  for (const row of rows) {
    const [id, unitName, factor, others = '', offset] = row.split('|');
    const u: Unit = { id, name: say(unitName), kind: name, factor: Number(factor), ...(offset && { offset: Number(offset) }) };
    UNITS.push(u);
    for (const n of [id, unitName, ...others.split(',')]) if (n) for (const x of n.length > 1 ? [n, `${n}s`] : [n]) if (!NAMES.has(x.toLowerCase())) NAMES.set(x.toLowerCase(), u);
  }
}
kind('Length', ['mm|millimeter|0.001|millimetre', 'cm|centimeter|0.01|centimetre', 'm|meter|1|metre', 'km|kilometer|1000|kilometre', 'in|inch|0.0254|inches,"', "ft|foot|0.3048|feet,'", 'yd|yard|0.9144', 'mi|mile|1609.344', 'nmi|nautical mile|1852', 'ly|light year|9460730472580800|light-year']);
kind('Weight', ['mg|milligram|0.000001', 'g|gram|0.001|gramme', 'kg|kilogram|1|kilo', 't|metric ton|1000|tonne', 'oz|ounce|0.028349523125', 'lb|pound|0.45359237', 'st|stone|6.35029318', by('ton|ton|907.18474|US ton,short ton', 'US ton|US ton|907.18474|short ton')]);
kind('Volume', ['ml|milliliter|0.001|millilitre', 'cl|centiliter|0.01|centilitre', 'l|liter|1|litre', 'm³|cubic meter|1000|m3,cubic metre', ...by(
  ['tsp|teaspoon|0.00492892159375', 'tbsp|tablespoon|0.01478676478125', 'fl oz|fluid ounce|0.0295735295625', 'cup|cup|0.2365882365|US cup', 'pt|pint|0.473176473|US pint,US pt', 'qt|quart|0.946352946', 'gal|gallon|3.785411784|US gallon,US gal', 'UK pt|UK pint|0.56826125|imperial pint', 'UK gal|UK gallon|4.54609|imperial gallon'],
  ['tsp|teaspoon|0.005', 'tbsp|tablespoon|0.015', 'fl oz|fluid ounce|0.0284130625', 'pt|pint|0.56826125|UK pint,UK pt,imperial pint', 'gal|gallon|4.54609|imperial gallon,UK gallon,UK gal', 'US cup|US cup|0.2365882365|cup', 'US pt|US pint|0.473176473', 'US gal|US gallon|3.785411784'],
)]);
kind('Temperature', ['°C|Celsius|1|c,centigrade,degrees c,degree c,degrees celsius,deg c', '°F|Fahrenheit|0.5555555555555556|f,degrees f,degree f,degrees fahrenheit,deg f|-17.77777777777778', 'K|kelvin|1||-273.15']);
kind('Speed', ['m/s|meter per second|1|mps,metres per second,meters per second', 'km/h|kilometer per hour|0.2777777777777778|kph,kmh,kmph,kilometres per hour,kilometers per hour', 'mph|mile per hour|0.44704|miles per hour,mi/h', 'kn|knot|0.5144444444444445|kt', 'ft/s|foot per second|0.3048|fps,feet per second']);
kind('Area', ['cm²|square centimeter|0.0001|cm2,cm^2,sq cm,square centimetre', 'm²|square meter|1|m2,m^2,sq m,square metre', 'ha|hectare|10000', 'km²|square kilometer|1000000|km2,km^2,sq km,square kilometre', 'sq ft|square foot|0.09290304|ft2,ft²,square feet', 'acre|acre|4046.8564224', 'sq mi|square mile|2589988.110336|mi2,mi²']);
kind('Time', ['ms|millisecond|0.001', 's|second|1|sec', 'min|minute|60', 'h|hour|3600|hr', 'day|day|86400', 'week|week|604800|wk', 'year|year|31556952|yr']);
kind('Data', ['bit|bit|0.125', 'B|byte|1', 'kB|kilobyte|1000', 'MB|megabyte|1000000', 'GB|gigabyte|1000000000|gig', 'TB|terabyte|1000000000000', 'PB|petabyte|1000000000000000', 'KiB|kibibyte|1024', 'MiB|mebibyte|1048576', 'GiB|gibibyte|1073741824']);
kind('Energy', ['J|joule|1', 'kJ|kilojoule|1000', 'cal|calorie|4.184', 'kcal|kilocalorie|4184', 'kWh|kilowatt hour|3600000|kilowatt-hour']);

/** Too short, or too much like algebra or English, to mean a unit unless a target unit follows. */
const NEEDS_TARGET = new Set(['m', 'k', 'g', 't', 'l', 'c', 'f', 's', 'h', 'b', 'j', 'st', 'pt', 'in', 'ha', 'ms', 'gs', 'ts', 'ls', 'cs', 'fs', 'hs', 'bs', 'js', 'ks', 'kn', 'kt', 'ly', 'cal', 'day', 'second', 'bit', 'yd', 'mi']);

const find = (s: string) => NAMES.get(s.trim().toLowerCase().replace(/\s+/g, ' ')) ?? null;
export const toBase = (v: number, u: Unit) => v * u.factor + (u.offset ?? 0);
export const convert = (v: number, from: Unit, to: Unit) => (toBase(v, from) - (to.offset ?? 0)) / to.factor;
export const KINDS = [...new Set(UNITS.map((u) => u.kind))];
export const unitsOf = (kind: string) => UNITS.filter((u) => u.kind === kind);
/** The question that reads back as this conversion. */
export const unitQuestion = (value: string, from: Unit, to: Unit | null) => `${value} ${from.id}${to ? ` in ${to.id}` : ''}`;
export const unitsLike = (u: Unit) => UNITS.filter((x) => x.kind === u.kind);

/** Sensible number of digits, no floating-point noise. */
export function tidy(v: number, digits = 6): string {
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e15 || a < 1e-6) {
    const [m, e] = v.toExponential(3).split('e');
    return `${Number(m)} × 10${[...String(Number(e))].map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)] ?? '⁻').join('')}`;
  }
  const whole = Math.floor(Math.log10(a)) + 1;
  return v.toLocaleString(LOCALE, { maximumFractionDigits: Math.min(12, Math.max(0, digits - Math.min(whole, digits))) });
}

const NUM = '(-?\\d[\\d,]*(?:\\.\\d+)?|-?\\.\\d+|an?)';
const amount = (s: string) => (/^an?$/.test(s) ? 1 : Number(s.replace(/,/g, '')));

export function readUnits(input: string): Conversion | null {
  let s = input.trim().toLowerCase().replace(/[?=]+$/, '').replace(/[−–]/g, '-').replace(/[’′]/g, "'").replace(/[”″]/g, '"').replace(/\s+/g, ' ').trim();
  s = s.replace(/^(?:what(?:'s| is) |convert |how (?:long|much|far|big|heavy|fast|hot) is )/, '');
  // "Mass of 5 kg in lb": what it's a measure of doesn't change the answer
  s = s.replace(/^(?:the )?(?:mass|weight|length|height|distance|width|depth|volume|area|temperature|speed)(?: of| is|:)? (?=[\d.-]+ ?\S.* (?:in|to|into|as) )/, '');

  if (/^unit(?:s| convert(?:er|or)| conversions?)$/.test(s)) return { value: 1, from: NAMES.get(by('mile', 'km'))!, to: NAMES.get(by('km', 'mile'))! };

  // How many km (are there) in 5 miles?
  let m = new RegExp(`^(?:how many )?([a-z][a-z ]*?)(?: are| is)?(?: there)? in ${NUM} ?(.+)$`).exec(s);
  if (m) {
    const [to, from] = [find(m[1]), find(m[3])];
    if (to && from) return pair(amount(m[2]), from, to);
  }

  // 5 ft 11 (in) in cm
  m = /^(\d+) ?(?:ft|feet|foot|') ?(\d+(?:\.\d+)?) ?(?:inches|inch|in|")?(?: (?:in|to|as) (.+))?$/.exec(s);
  if (m && Number(m[2]) < 12) {
    const to = m[3] ? find(m[3]) : null;
    if (to && to.kind !== 'Length') throw new UnitError(`Feet and inches are a length, so they can't be turned into ${to.name}s.`);
    return { value: Number(m[1]) * 12 + Number(m[2]), from: NAMES.get('inch')!, to, written: `${m[1]} ft ${m[2]} in` };
  }

  m = new RegExp(`^${NUM} ?([a-z°"'][^\\d]*?[23]?)(?:( into| in| to| as| =)(?![a-z]) ?(.*))?$`).exec(s);
  if (!m) return null;
  const name = m[2].replace(/^°\s?/, '');
  const from = find(name) ?? find(m[2]);
  if (!from) return null;
  if (m[3]) {
    const to = m[4] ? (find(m[4].replace(/^°\s?/, '')) ?? find(m[4])) : null;
    // ("5 miles in k" is on its way to km, not a mistake about kelvin)
    const onTheWay = m[4] && [...NAMES].some(([n, u]) => u.kind === from.kind && n.startsWith(m![4]));
    if (to && (to.kind === from.kind || !onTheWay)) return pair(amount(m[1]), from, to);
    // The target is still being typed: fine if it could turn into a unit
    if (m[4] && ![...NAMES.keys()].some((n) => n.startsWith(m![4]))) return null;
  }
  return !m[3] && (NEEDS_TARGET.has(name) || /^an?$/.test(m[1])) ? null : { value: amount(m[1]), from, to: null };
}

function pair(value: number, from: Unit, to: Unit): Conversion {
  if (from.kind !== to.kind) throw new UnitError(`${from.name} measures ${from.kind.toLowerCase()} and ${to.name} measures ${to.kind.toLowerCase()}, so one can't be turned into the other.`);
  return { value, from, to };
}

/** How to get from one to the other: "1 mi = 1.60934 km", or the temperature formula. */
export function rule(from: Unit, to: Unit): string {
  if (from.id === '°C' && to.id === '°F') return '°F = °C × 9/5 + 32';
  if (from.id === '°F' && to.id === '°C') return '°C = (°F − 32) × 5/9';
  if (from.kind === 'Temperature') return from.id === to.id ? '' : to.id === 'K' && from.id === '°C' ? 'K = °C + 273.15' : from.id === 'K' && to.id === '°C' ? '°C = K − 273.15' : `via °C`;
  return `1 ${from.id} = ${tidy(convert(1, from, to))} ${to.id}`;
}

/** Round marks from 0 (or below it) up past v, for a ruler. */
export function ticks(lo: number, hi: number, about = 5): number[] {
  const raw = (hi - lo) / about;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((k) => k * p).find((k) => k >= raw * 0.999)!;
  const out: number[] = [];
  for (let i = Math.ceil(lo / step - 1e-9); i * step <= hi * (1 + 1e-9) + 1e-12 && out.length < 20; i++) out.push(Number((i * step).toPrecision(10)));
  return out;
}
