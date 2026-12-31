export interface Colour {
  r: number;
  g: number;
  b: number;
  name: string | null;
}
const NAMES: Record<string, string> = {
  black: '000000', white: 'ffffff', red: 'ff0000', green: '008000', blue: '0000ff', yellow: 'ffff00', orange: 'ffa500', purple: '800080', pink: 'ffc0cb', brown: 'a52a2a', grey: '808080', gray: '808080', silver: 'c0c0c0', gold: 'ffd700', cyan: '00ffff', magenta: 'ff00ff', lime: '00ff00', teal: '008080', navy: '000080', maroon: '800000', olive: '808000', turquoise: '40e0d0', indigo: '4b0082', violet: 'ee82ee', coral: 'ff7f50', salmon: 'fa8072', crimson: 'dc143c', tomato: 'ff6347', lavender: 'e6e6fa', beige: 'f5f5dc', ivory: 'fffff0', khaki: 'f0e68c', tan: 'd2b48c', chocolate: 'd2691e', orchid: 'da70d6', plum: 'dda0dd', aquamarine: '7fffd4', skyblue: '87ceeb', hotpink: 'ff69b4', rebeccapurple: '663399',
};
const fromHex = (h: string, name: string | null = null): Colour => {
  const x = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  return { r: parseInt(x.slice(0, 2), 16), g: parseInt(x.slice(2, 4), 16), b: parseInt(x.slice(4, 6), 16), name };
};

export function readColour(input: string): Colour | null {
  const s = input.trim().toLowerCase().replace(/^colou?r /, '');
  if (/^(?:picker|colou?r picker|colou?r|pick a colou?r)$/.test(s)) return { r: 139, g: 140, b: 248, name: null };
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(s);
  if (hex) return fromHex(hex[1]);
  // Part way from three digits to six: keep showing the three-digit colour
  if (/^#[0-9a-f]{4,5}$/.test(s)) return fromHex(s.slice(1, 4));
  const key = s.replace(/ /g, '');
  // ("tan" on its own is trigonometry)
  if (Object.hasOwn(NAMES, key) && !(key === 'tan' && s === input.trim().toLowerCase())) return fromHex(NAMES[key], s);
  let m = /^rgba?\(?\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})\s*\)?$/.exec(s);
  if (m && m.slice(1).every((x) => Number(x) <= 255)) return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), name: null };
  m = /^hsla?\(?\s*(\d{1,3})(?:deg|°)?[\s,]+(\d{1,3})%?[\s,]+(\d{1,3})%?\s*\)?$/.exec(s);
  if (m && Number(m[2]) <= 100 && Number(m[3]) <= 100) return fromHsl(Number(m[1]) % 360, Number(m[2]), Number(m[3]));
  return null;
}

export const toHex = ({ r, g, b }: Pick<Colour, 'r' | 'g' | 'b'>) => `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
export function toHsl({ r, g, b }: Pick<Colour, 'r' | 'g' | 'b'>): [number, number, number] {
  const [x, y, z] = [r / 255, g / 255, b / 255];
  const max = Math.max(x, y, z), min = Math.min(x, y, z), d = max - min, l = (max + min) / 2;
  const h = !d ? 0 : max === x ? ((y - z) / d + 6) % 6 : max === y ? (z - x) / d + 2 : (x - y) / d + 4;
  return [Math.round(h * 60) % 360, Math.round((d ? d / (1 - Math.abs(2 * l - 1)) : 0) * 100), Math.round(l * 100)];
}
export function fromHsl(h: number, s: number, l: number): Colour {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return { r: f(0), g: f(8), b: f(4), name: null };
}
/** WCAG contrast against black and white. */
export function contrast(c: Colour): { white: number; black: number } {
  const lin = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  const l = 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  return { white: 1.05 / (l + 0.05), black: (l + 0.05) / 0.05 };
}

/** Hue, saturation and brightness: what a picker's square and slider show. */
export function toHsv({ r, g, b }: Pick<Colour, 'r' | 'g' | 'b'>): [number, number, number] {
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, max ? d / max : 0, max / 255];
}
export function fromHsv(h: number, s: number, v: number): Colour {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))));
  };
  return { r: f(5), g: f(3), b: f(1), name: null };
}
