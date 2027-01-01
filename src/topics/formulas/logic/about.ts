import { CONSTANTS, EQUATIONS, QUANTITIES } from './equations';
import type { Equation } from './equations';
import { nameIn, read } from './solve';

/** A quantity asked about on its own ("force", "density formula") or with only one number ("force 50 N"). */
export interface About {
  kind: 'about';
  name: string;
  equations: Equation[];
  /** What's been given already, by quantity, as it would be typed. */
  given: Record<string, string>;
}
/** Names that mean the science one when they're all that's typed. "Time", "length" and "area" have better answers. */
const ALONE = /^(?:(?:resultant |net )?force|speed|velocity|acceleration|weight|work done|(?:kinetic|potential|gravitational potential|elastic potential) energy|gpe|momentum|torque|moment|pressure|density|voltage|potential difference|current|resistance|power|charge|frequency|wavelength|wave speed|efficiency|specific heat capacity|specific latent heat|spring constant|concentration|percentage yield|rf value|magnification|cardiac output|population density|file size)$/;

const keysFor = (name: string) => Object.values(QUANTITIES).filter((q) => q.names.some((n) => n.toLowerCase() === name)).map((q) => q.key);
/** Equations for finding it first, then others it's in. */
function using(keys: string[]): Equation[] {
  const left = EQUATIONS.filter((e) => keys.includes(e.left));
  const right = EQUATIONS.filter((e) => !left.includes(e) && e.right.some(([k]) => keys.includes(k)));
  return [...left, ...right].slice(0, 6);
}

export function readAbout(input: string): About | null {
  let s = input.trim().toLowerCase().replace(/[?.!]+$/, '').replace(/\s+/g, ' ');
  const asked = /\b(?:formula|equation)s?\b/.test(s);
  s = s
    .replace(/^(?:what(?:'s| is| are)|give me|show me|how do (?:you|i) (?:find|work out|calculate|get)|find|calculate|work out) /, '')
    .replace(/^(?:the |an? )/, '')
    .replace(/^(?:formula|equation)s? (?:for|of|to find) (?:the )?/, '')
    .replace(/ (?:formula|equation)s?$/, '')
    .replace(/^net force$/, 'resultant force');
  const wordy = /^(?:what|who)\b/i.test(input.trim());
  if (ALONE.test(s) || (asked && keysFor(s).length)) {
    // "What is density" wants it explained: that's one to look up
    if (wordy && !asked) return null;
    const keys = keysFor(s);
    const equations = using(keys);
    return equations.length ? { kind: 'about', name: nameIn(equations[0], keys.find((k) => equations[0].left === k || equations[0].right.some(([r]) => r === k))!), equations, given: {} } : null;
  }
  // One number so far, and what it is
  const one = /^([a-z' ]+?)(?: is| =| of|:)? (-?[\d.,]+(?: ?(?:x|×) ?10\^-?\d+)?) ?(\S.*)?$/.exec(s);
  if (!one || (!one[3] && !ALONE.test(one[1])) || !keysFor(one[1]).length) return null;
  const r = read(input);
  if (!r || r.mentions.length !== 1 || r.wanted.length || !r.mentions[0].names?.length) return null;
  const m = r.mentions[0];
  // The unit has to be all that's left, or the rest of the question is something else
  if (one[3] && /\s/.test(one[3]) && !/^(?:m\/s|kg|g|j)\b[^ ]*( ?[°a-z²³]+)?$/.test(one[3])) return null;
  const equations = using(m.names!);
  return equations.length ? { kind: 'about', name: nameIn(equations[0], m.names!.find((k) => equations[0].left === k || equations[0].right.some(([x]) => x === k))!), equations, given: Object.fromEntries(m.names!.map((k) => [k, `${m.value}${m.unit && m.unit !== QUANTITIES[k].unit ? ` ${m.unit}` : ''}`])) } : null;
}

/** The quantities to fill in. Gravity is known already. */
export const fields = (e: Equation) => [e.left, ...e.right.map(([k]) => k)].filter((k) => !(k in CONSTANTS));
/** A full question once there's one left blank: "force 50 N, mass 5 kg, find the acceleration". */
export function questionFrom(e: Equation, values: Record<string, string>): string | null {
  const all = fields(e);
  const blank = all.filter((k) => !values[k]?.trim());
  if (blank.length !== 1) return null;
  const parts = all.filter((k) => k !== blank[0]).map((k) => {
    const v = values[k].trim();
    if (k === 'sc') return `scale ${v.includes(':') ? v : `1:${v}`}`;
    const unit = QUANTITIES[k].unit;
    return `${nameIn(e, k)} ${/[a-zA-ZΩµ%°]/.test(v.replace(/[×x]\s*10|e[+-]?\d+/i, '')) || !unit ? v : `${v} ${unit}`}`;
  });
  return `${parts.join(', ')}, find the ${e.left === 'size' && blank[0] === 'size' ? 'image file size' : e.left === 'sound' && blank[0] === 'sound' ? 'sound file size' : nameIn(e, blank[0])}`;
}
