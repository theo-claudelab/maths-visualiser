import { Fraction } from '@/core/math/fraction';
import type { CheckResult, Line, Step } from '@/core/steps/types';
import { fixed, roundTo, sfToDp } from '@/topics/rounding/logic/rounding';

export class AreaError extends Error {
  name = 'AreaError';
}

export type ShapeId =
  | 'rectangle'
  | 'square'
  | 'triangle'
  | 'parallelogram'
  | 'trapezium'
  | 'circle'
  | 'semicircle'
  | 'sector'
  | 'cuboid'
  | 'cube'
  | 'cylinder'
  | 'cone'
  | 'sphere'
  | 'hemisphere'
  | 'prism'
  | 'pyramid';
export type Measure = 'area' | 'perimeter' | 'arc' | 'volume' | 'surface' | 'curved';
/** r radius, d diameter, h height, b base, a top (trapezium), l length, w width, s side, angle, slant, A cross-section area */
export type Dim = 'r' | 'd' | 'h' | 'b' | 'a' | 'l' | 'w' | 's' | 'angle' | 'slant' | 'A';
export type Dims = Partial<Record<Dim, Fraction>>;

const SOLID: ShapeId[] = ['cuboid', 'cube', 'cylinder', 'cone', 'sphere', 'hemisphere', 'prism', 'pyramid'];
export const isSolid = (s: ShapeId) => SOLID.includes(s);

const NAME: Record<ShapeId, string> = {
  rectangle: 'rectangle',
  square: 'square',
  triangle: 'triangle',
  parallelogram: 'parallelogram',
  trapezium: 'trapezoid',
  circle: 'circle',
  semicircle: 'semicircle',
  sector: 'sector',
  cuboid: 'rectangular prism',
  cube: 'cube',
  cylinder: 'cylinder',
  cone: 'cone',
  sphere: 'sphere',
  hemisphere: 'hemisphere',
  prism: 'prism',
  pyramid: 'pyramid',
};
const MEASURE_NAME: Record<Measure, string> = { area: 'Area', perimeter: 'Perimeter', arc: 'Arc length', volume: 'Volume', surface: 'Surface area', curved: 'Curved surface area' };
const DIM_NAME: Record<Dim, string> = { r: 'radius', d: 'diameter', h: 'height', b: 'base', a: 'top', l: 'length', w: 'width', s: 'side', angle: 'angle', slant: 'slant height', A: 'cross-section area' };

/** What each shape can have worked out, the first being the default. */
const MEASURES: Record<ShapeId, Measure[]> = {
  rectangle: ['area', 'perimeter'],
  square: ['area', 'perimeter'],
  triangle: ['area', 'perimeter'],
  parallelogram: ['area'],
  trapezium: ['area'],
  circle: ['area', 'perimeter'],
  semicircle: ['area', 'perimeter'],
  sector: ['area', 'arc', 'perimeter'],
  cuboid: ['volume', 'surface'],
  cube: ['volume', 'surface'],
  cylinder: ['volume', 'surface', 'curved'],
  cone: ['volume', 'surface', 'curved'],
  sphere: ['volume', 'surface'],
  hemisphere: ['volume', 'surface', 'curved'],
  prism: ['volume'],
  pyramid: ['volume'],
};
/** Numbers given without a label fill these, in order. */
const ORDER: Record<ShapeId, Dim[]> = {
  rectangle: ['l', 'w'],
  square: ['s'],
  triangle: ['b', 'h'],
  parallelogram: ['b', 'h'],
  trapezium: ['a', 'b', 'h'],
  circle: ['r'],
  semicircle: ['r'],
  sector: ['r', 'angle'],
  cuboid: ['l', 'w', 'h'],
  cube: ['s'],
  cylinder: ['r', 'h'],
  cone: ['r', 'h'],
  sphere: ['r'],
  hemisphere: ['r'],
  prism: ['A', 'l'],
  pyramid: ['s', 'h'],
};

// ─── Reading ────────────────────────────────────────────────────────────────

export interface AreaRequest {
  shape: ShapeId;
  measure: Measure;
  dims: Dims;
  /** Three sides of a triangle, for its perimeter. */
  sides?: Fraction[];
  unit: string;
  /** Decimal places for the rounded answer (from "to 2 dp", "3 sf"…); exact means "in terms of π". */
  dp: number;
  sf?: number;
  exact: boolean;
}

const SHAPES: [ShapeId, RegExp][] = [
  ['hemisphere', /\bhemi-?spher(?:e|es|ical)\b/],
  ['sphere', /\bspher(?:e|es|ical)\b|\bball\b/],
  ['semicircle', /\bsemi-?circ(?:le|les|ular)\b|\bhalf(?:\s+a)?\s+circle\b/],
  ['sector', /\bsectors?\b/],
  ['cuboid', /\bcuboids?\b|\bboxe?s?\b|\brectangular prism\b/],
  ['cube', /\bcubes?\b/],
  ['cylinder', /\bcylind(?:er|ers|rical)\b/],
  ['cone', /\bcon(?:e|es|ical)\b/],
  ['pyramid', /\bpyramids?\b/],
  ['prism', /\bprisms?\b/],
  ['trapezium', /\btrapezi(?:um|ums|a)\b|\btrapezoids?\b/],
  ['parallelogram', /\bparallelograms?\b/],
  ['triangle', /\btriangles?\b/],
  ['rectangle', /\brectangles?\b|\boblongs?\b/],
  ['square', /\bsquares?\b/],
  ['circle', /\bcircles?\b/],
];

const NUM = String.raw`(\d+(?:\.\d+)?)`;
const UNIT = String.raw`(?:\s*(mm|cm|km|m)\b)?`;
/** Labels written as words: "radius 5", "radius of 5 cm", "5 cm radius", "3 m tall". */
const WORDS: [Dim, string][] = [
  ['A', String.raw`cross[- ]?section(?:al)?(?: area)?|area of (?:the )?cross[- ]?section`],
  ['slant', String.raw`slant(?: height| length)?`],
  ['r', String.raw`radius|radii`],
  ['d', String.raw`diameter`],
  ['h', String.raw`(?:perpendicular |vertical )?height|high|tall|depth|deep`],
  ['b', String.raw`base(?: length)?`],
  ['w', String.raw`width|wide|breadth`],
  ['l', String.raw`length|long`],
  ['s', String.raw`side(?: length)?s?|edges?(?: length)?`],
  ['angle', String.raw`angle`],
];

export function readArea(input: string): AreaRequest | null {
  let t = ` ${input.toLowerCase().replace(/[−–]/g, '-').replace(/×/g, ' x ').replace(/π|\bpi\b/g, 'π').replace(/\s+/g, ' ')} `;
  const shape = SHAPES.find(([, re]) => re.test(t))?.[0];
  if (!shape) return null;
  // Algebra ("a rectangle with sides x + 2 and 3x"), and trigonometry's triangles with named angles, belong elsewhere
  if (/\d\s*[a-z]\b(?<!\d\s*(?:mm|cm|km|m|x))|\b[a-z]\s*[+\-*/^²]\s*\d/.test(t.replace(/\b(?:to|in|by|of|and|a|r|d|h|b|l|w|s)\b\s*=?/g, ' '))) return null;
  if (/\b[a-c]\s*=\s*\d+(?:\.\d+)?\s*°|\b[A-C]\s*=/.test(input) && shape === 'triangle') return null;

  // How accurate: "to 1 dp", "to 3 sf", "nearest whole number", "in terms of π"
  let dp = 1;
  let sf: number | undefined;
  const exact = /in terms of π|exact/.test(t);
  t = t.replace(/(?:give (?:your|the) answer )?(?:correct )?to (?:the )?(\d+) ?(d\.?p\.?|decimal places?|s\.?f\.?|sig(?:nificant)?\.? fig(?:ure)?s?)/, (_, n, kind) => {
    if (/^s|^sig/.test(kind)) sf = Number(n);
    else dp = Number(n);
    return ' ';
  });
  t = t.replace(/(?:to )?(?:the )?nearest (?:whole number|integer)/, () => {
    dp = 0;
    return ' ';
  });
  t = t.replace(/in terms of π|exact(?:ly)?/g, ' ');

  // What to work out
  const crossSection = new RegExp(WORDS[0][1]).test(t);
  const measureText = crossSection ? t.replace(new RegExp(WORDS[0][1], 'g'), ' ') : t;
  let measure: Measure | undefined = /volume|capacity|how much .* hold/.test(measureText)
    ? 'volume'
    : /curved (?:surface )?area|lateral/.test(measureText)
      ? 'curved'
      : /surface area/.test(measureText)
        ? 'surface'
        : /arc(?: length)?\b/.test(measureText)
          ? 'arc'
          : /perimeter|circumference|distance (?:a)?round|fence|border/.test(measureText)
            ? 'perimeter'
            : /\barea\b/.test(measureText)
              ? 'area'
              : undefined;
  const unit = /\d\s*(mm|cm|km|m)\b/.exec(t)?.[1] ?? '';
  const dims: Dims = {};
  const found = (d: Dim, v: string) => {
    if (!(d in dims)) dims[d] = Fraction.parse(v);
    return ' ';
  };
  // A triangle's perimeter just needs its three sides
  if (shape === 'triangle' && measure === 'perimeter') {
    const all = [...t.matchAll(new RegExp(NUM, 'g'))].map((m) => Fraction.parse(m[1]));
    if (all.length !== 3) throw new AreaError('Give all three sides, like "perimeter of a triangle with sides 3, 4 and 5".');
    return { shape, measure, dims: {}, sides: all, unit, dp, sf, exact };
  }
  // Parallel sides of a trapezium: "parallel sides 3 and 5"
  t = t.replace(new RegExp(String.raw`parallel sides?(?: of)? ${NUM}${UNIT} and ${NUM}`), (_, a, _u, b) => (found('a', a), found('b', b)));
  // Angles: "60°", "angle 60", "60 degrees"
  t = t.replace(new RegExp(String.raw`${NUM}\s*(?:°|degrees?)`, 'g'), (_, v) => found('angle', v));
  for (const [dim, words] of WORDS) {
    t = t.replace(new RegExp(String.raw`\b(?:${words})\b\s*(?:=|:|of|is)?\s*${NUM}${UNIT}`, 'g'), (_, v) => found(dim, v));
    t = t.replace(new RegExp(String.raw`${NUM}${UNIT}\s*(?:${words})\b`, 'g'), (_, v) => found(dim, v));
  }
  // Single letters need an equals sign: r = 5, h=10
  t = t.replace(new RegExp(String.raw`\b([rdhblwsa])\s*=\s*${NUM}${UNIT}`, 'g'), (_, k: string, v) => found((k === 'l' && shape === 'cone' ? 'slant' : k) as Dim, v));
  // Anything left over fills the shape's dimensions in order: "rectangle 5 by 3", "cuboid 2 x 3 x 4"
  const loose = [...t.matchAll(new RegExp(NUM, 'g'))].map((m) => m[1]);
  for (const v of loose) {
    const slot = ORDER[shape].find((d) => !(d in dims) && !(d === 'r' && dims.d) && !(d === 'h' && dims.slant && shape === 'cone'));
    if (slot) dims[slot] = Fraction.parse(v);
  }

  // A shape word alone ("complete the square", "Pascal's triangle") isn't a question about area
  if (!measure && !Object.keys(dims).length) return null;
  if (!measure && (shape === 'square' || shape === 'triangle') && !/\b(?:side|base|height|area|perimeter)/.test(input.toLowerCase())) return null;
  measure ??= MEASURES[shape][0];
  if (!MEASURES[shape].includes(measure)) {
    if (measure === 'surface' && !isSolid(shape)) measure = 'area';
    else if (measure === 'area' && isSolid(shape)) measure = 'surface';
    else throw new AreaError(`I can work out the ${MEASURES[shape].map((m) => MEASURE_NAME[m].toLowerCase()).join(' or ')} of a ${NAME[shape]}.`);
  }
  if (measure === 'perimeter' && shape === 'circle' && /circumference/.test(t)) measure = 'perimeter';
  normalise(shape, dims);
  return { shape, measure, dims, unit, dp, sf, exact };
}

/** Fold synonyms into the letters each shape's formula uses. */
function normalise(shape: ShapeId, D: Dims) {
  const move = (to: Dim, ...from: Dim[]) => {
    for (const f of from)
      if (!D[to] && D[f]) {
        D[to] = D[f];
        delete D[f];
      }
  };
  if (shape === 'rectangle') move('l', 'b', 's'), move('w', 'h', 's');
  if (shape === 'square' || shape === 'cube') move('s', 'l', 'w', 'b', 'h');
  if (shape === 'pyramid') move('s', 'b', 'l');
  if (shape === 'cuboid') move('l', 'b'), move('w', 's'), move('h', 'd');
  if (shape === 'prism') move('l', 'h', 'd', 'w');
  if (shape === 'parallelogram' || shape === 'triangle') move('b', 'l', 'w', 's');
  if (shape === 'cone') move('slant', 'l', 's');
}

// ─── Values: a + bπ, exactly ────────────────────────────────────────────────

export interface Value {
  k: Fraction;
  p: Fraction;
  /** Worked from a rounded square root, so only the decimal is meaningful. */
  approx?: boolean;
}
const V = (k: Fraction | number, p: Fraction | number = 0, approx = false): Value => ({ k: Fraction.from(k), p: Fraction.from(p), approx });
const vAdd = (a: Value, b: Value): Value => ({ k: a.k.add(b.k), p: a.p.add(b.p), approx: a.approx || b.approx });
export const vNum = (v: Value) => v.k.toNumber() + v.p.toNumber() * Math.PI;
const n = (f: Fraction) => f.toLatex({ decimals: true });
const piTex = (p: Fraction) => (p.eq(1) ? '\\pi' : p.isInteger() || p.isTerminating() ? `${n(p)}\\pi` : `\\frac{${p.n}}{${p.d}}\\pi`);
export function vTex(v: Value): string {
  if (v.p.isZero()) return n(v.k);
  if (v.k.isZero()) return piTex(v.p);
  return `${piTex(v.p)} + ${n(v.k)}`;
}

/** √x exactly if it's a perfect square, otherwise to plenty of decimal places. */
function sqrt(x: Fraction): [Fraction, boolean] {
  const root = (b: bigint) => {
    if (b < 0n) return null;
    let r = BigInt(Math.round(Math.sqrt(Number(b))));
    while (r * r > b) r--;
    while ((r + 1n) * (r + 1n) <= b) r++;
    return r * r === b ? r : null;
  };
  const [a, b] = [root(x.n), root(x.d)];
  if (a !== null && b !== null) return [Fraction.of(a, b), true];
  return [Fraction.parse(Math.sqrt(x.toNumber()).toFixed(6)), false];
}

// ─── Formulas ───────────────────────────────────────────────────────────────

interface Part {
  label: string;
  formula: string;
  sub: string;
  value: Value;
}
interface Working {
  formula: string;
  why: string;
  sub: string;
  value: Value;
  /** Surface areas add up several faces. */
  parts?: Part[];
  /** The dimensions the formula uses (lit up in the picture). */
  uses: Dim[];
}

const need = (shape: ShapeId, D: Dims, ...dims: Dim[]) => {
  const missing = dims.filter((d) => !D[d]);
  if (missing.length) throw new AreaError(`To work this out I need the ${missing.map((d) => DIM_NAME[d]).join(' and ')} of the ${NAME[shape]}${missing.length === 1 && dims.length === 1 ? ', like "radius 5"' : ''}.`);
  return dims.map((d) => D[d]!);
};

function working(shape: ShapeId, measure: Measure, D: Dims & { approx?: boolean }, sides?: Fraction[]): Working {
  const half = Fraction.of(1, 2);
  const third = Fraction.of(1, 3);
  const sq = (x: Fraction) => x.mul(x);
  switch (`${shape}.${measure}`) {
    case 'rectangle.area': {
      const [l, w] = need(shape, D, 'l', 'w');
      return { formula: 'A = l \\times w', sub: `${n(l)} \\times ${n(w)}`, value: V(l.mul(w)), why: 'Length times width: that is how many unit squares fit inside.', uses: ['l', 'w'] };
    }
    case 'rectangle.perimeter': {
      const [l, w] = need(shape, D, 'l', 'w');
      return { formula: 'P = 2(l + w)', sub: `2 \\times (${n(l)} + ${n(w)})`, value: V(l.add(w).mul(2)), why: 'The perimeter is the distance all the way round: two lengths and two widths.', uses: ['l', 'w'] };
    }
    case 'square.area': {
      const [s] = need(shape, D, 's');
      return { formula: 'A = s^2', sub: `${n(s)}^2`, value: V(sq(s)), why: 'All four sides are the same, so the area is the side times itself.', uses: ['s'] };
    }
    case 'square.perimeter': {
      const [s] = need(shape, D, 's');
      return { formula: 'P = 4s', sub: `4 \\times ${n(s)}`, value: V(s.mul(4)), why: 'Four equal sides.', uses: ['s'] };
    }
    case 'triangle.area': {
      const [b, h] = need(shape, D, 'b', 'h');
      return { formula: 'A = \\tfrac{1}{2} \\times b \\times h', sub: `\\tfrac{1}{2} \\times ${n(b)} \\times ${n(h)}`, value: V(half.mul(b).mul(h)), why: 'A triangle is exactly half of a rectangle with the same base and height. Use the perpendicular height, at right angles to the base.', uses: ['b', 'h'] };
    }
    case 'triangle.perimeter': {
      if (!sides) throw new AreaError('Give all three sides, like "perimeter of a triangle with sides 3, 4 and 5".');
      return { formula: 'P = a + b + c', sub: sides.map(n).join(' + '), value: V(sides.reduce((a, b) => a.add(b))), why: 'Add up all three sides.', uses: [] };
    }
    case 'parallelogram.area': {
      const [b, h] = need(shape, D, 'b', 'h');
      return { formula: 'A = b \\times h', sub: `${n(b)} \\times ${n(h)}`, value: V(b.mul(h)), why: 'Cut the triangle off one end and slide it to the other: it makes a rectangle, base times perpendicular height.', uses: ['b', 'h'] };
    }
    case 'trapezium.area': {
      const [a, b, h] = need(shape, D, 'a', 'b', 'h');
      return { formula: 'A = \\tfrac{1}{2}(a + b)h', sub: `\\tfrac{1}{2} \\times (${n(a)} + ${n(b)}) \\times ${n(h)}`, value: V(half.mul(a.add(b)).mul(h)), why: 'Two copies of a trapezoid fit together into a parallelogram with base $a + b$, so the trapezoid is half of that.', uses: ['a', 'b', 'h'] };
    }
    case 'circle.area': {
      const [r] = need(shape, D, 'r');
      return { formula: 'A = \\pi r^2', sub: `\\pi \\times ${n(r)}^2`, value: V(0, sq(r)), why: 'Square the radius, then multiply by $\\pi$. (Square first, then multiply.)', uses: ['r'] };
    }
    case 'circle.perimeter': {
      if (D.d && !D.r) return { formula: 'C = \\pi d', sub: `\\pi \\times ${n(D.d)}`, value: V(0, D.d), why: 'The circumference is $\\pi$ times the diameter: a bit more than 3 diameters fit round the edge.', uses: ['d'] };
      const [r] = need(shape, D, 'r');
      return { formula: 'C = 2\\pi r', sub: `2 \\times \\pi \\times ${n(r)}`, value: V(0, r.mul(2)), why: 'The circumference is $\\pi$ times the diameter, and the diameter is $2r$.', uses: ['r'] };
    }
    case 'semicircle.area': {
      const [r] = need(shape, D, 'r');
      return { formula: 'A = \\tfrac{1}{2}\\pi r^2', sub: `\\tfrac{1}{2} \\times \\pi \\times ${n(r)}^2`, value: V(0, half.mul(sq(r))), why: 'Half of a whole circle, $\\pi r^2$.', uses: ['r'] };
    }
    case 'semicircle.perimeter': {
      const [r] = need(shape, D, 'r');
      return {
        formula: 'P = \\pi r + 2r',
        sub: `\\pi \\times ${n(r)} + 2 \\times ${n(r)}`,
        value: V(r.mul(2), r),
        why: "Half the circumference (the curved part), plus the straight edge across the bottom, which is the diameter. Don't forget the straight edge!",
        uses: ['r'],
        parts: [
          { label: 'Curved edge', formula: '\\tfrac{1}{2} \\times 2\\pi r', sub: `\\pi \\times ${n(r)}`, value: V(0, r) },
          { label: 'Straight edge', formula: '2r', sub: `2 \\times ${n(r)}`, value: V(r.mul(2)) },
        ],
      };
    }
    case 'sector.area': {
      const [r, t] = need(shape, D, 'r', 'angle');
      return { formula: 'A = \\frac{\\theta}{360} \\times \\pi r^2', sub: `\\frac{${n(t)}}{360} \\times \\pi \\times ${n(r)}^2`, value: V(0, t.div(360).mul(sq(r))), why: `The sector is $\\frac{${n(t)}}{360}$ of the whole circle, so take that fraction of the circle's area.`, uses: ['r', 'angle'] };
    }
    case 'sector.arc': {
      const [r, t] = need(shape, D, 'r', 'angle');
      return { formula: 'L = \\frac{\\theta}{360} \\times 2\\pi r', sub: `\\frac{${n(t)}}{360} \\times 2 \\times \\pi \\times ${n(r)}`, value: V(0, t.div(360).mul(r).mul(2)), why: `The arc is $\\frac{${n(t)}}{360}$ of the whole way round, so take that fraction of the circumference.`, uses: ['r', 'angle'] };
    }
    case 'sector.perimeter': {
      const [r, t] = need(shape, D, 'r', 'angle');
      const arc = V(0, t.div(360).mul(r).mul(2));
      return {
        formula: 'P = \\frac{\\theta}{360} \\times 2\\pi r + 2r',
        sub: `\\frac{${n(t)}}{360} \\times 2\\pi \\times ${n(r)} + 2 \\times ${n(r)}`,
        value: vAdd(arc, V(r.mul(2))),
        why: 'The curved arc plus the two straight radii.',
        uses: ['r', 'angle'],
        parts: [
          { label: 'Arc', formula: '\\frac{\\theta}{360} \\times 2\\pi r', sub: `\\frac{${n(t)}}{360} \\times 2\\pi \\times ${n(r)}`, value: arc },
          { label: 'Two radii', formula: '2r', sub: `2 \\times ${n(r)}`, value: V(r.mul(2)) },
        ],
      };
    }
    case 'cuboid.volume': {
      const [l, w, h] = need(shape, D, 'l', 'w', 'h');
      return { formula: 'V = l \\times w \\times h', sub: `${n(l)} \\times ${n(w)} \\times ${n(h)}`, value: V(l.mul(w).mul(h)), why: 'One layer of unit cubes covers $l \\times w$, and there are $h$ layers.', uses: ['l', 'w', 'h'] };
    }
    case 'cuboid.surface': {
      const [l, w, h] = need(shape, D, 'l', 'w', 'h');
      const parts: Part[] = [
        { label: 'Top and bottom', formula: '2lw', sub: `2 \\times ${n(l)} \\times ${n(w)}`, value: V(l.mul(w).mul(2)) },
        { label: 'Front and back', formula: '2lh', sub: `2 \\times ${n(l)} \\times ${n(h)}`, value: V(l.mul(h).mul(2)) },
        { label: 'Two ends', formula: '2wh', sub: `2 \\times ${n(w)} \\times ${n(h)}`, value: V(w.mul(h).mul(2)) },
      ];
      return { formula: 'S = 2lw + 2lh + 2wh', sub: parts.map((p) => p.sub).join(' + '), value: parts.map((p) => p.value).reduce(vAdd), why: 'Six rectangular faces, in three matching pairs.', uses: ['l', 'w', 'h'], parts };
    }
    case 'cube.volume': {
      const [s] = need(shape, D, 's');
      return { formula: 'V = s^3', sub: `${n(s)}^3`, value: V(s.pow(3)), why: 'Length times width times height, and they are all the same.', uses: ['s'] };
    }
    case 'cube.surface': {
      const [s] = need(shape, D, 's');
      return { formula: 'S = 6s^2', sub: `6 \\times ${n(s)}^2`, value: V(sq(s).mul(6)), why: 'Six identical square faces.', uses: ['s'] };
    }
    case 'cylinder.volume': {
      const [r, h] = need(shape, D, 'r', 'h');
      return { formula: 'V = \\pi r^2 h', sub: `\\pi \\times ${n(r)}^2 \\times ${n(h)}`, value: V(0, sq(r).mul(h)), why: 'A cylinder is a prism: the area of the circle on the end, times the height.', uses: ['r', 'h'] };
    }
    case 'cylinder.curved': {
      const [r, h] = need(shape, D, 'r', 'h');
      return { formula: 'A = 2\\pi r h', sub: `2 \\times \\pi \\times ${n(r)} \\times ${n(h)}`, value: V(0, r.mul(h).mul(2)), why: 'Unroll the curved side and it is a rectangle: the circumference $2\\pi r$ by the height.', uses: ['r', 'h'] };
    }
    case 'cylinder.surface': {
      const [r, h] = need(shape, D, 'r', 'h');
      const parts: Part[] = [
        { label: 'Two circles', formula: '2\\pi r^2', sub: `2 \\times \\pi \\times ${n(r)}^2`, value: V(0, sq(r).mul(2)) },
        { label: 'Curved side', formula: '2\\pi r h', sub: `2 \\times \\pi \\times ${n(r)} \\times ${n(h)}`, value: V(0, r.mul(h).mul(2)) },
      ];
      return { formula: 'S = 2\\pi r^2 + 2\\pi r h', sub: parts.map((p) => p.sub).join(' + '), value: parts.map((p) => p.value).reduce(vAdd), why: 'Two circles for the ends, plus the curved side, which unrolls into a rectangle $2\\pi r$ by $h$.', uses: ['r', 'h'], parts };
    }
    case 'cone.volume': {
      const [r, h] = need(shape, D, 'r', 'h');
      return { formula: 'V = \\tfrac{1}{3}\\pi r^2 h', sub: `\\tfrac{1}{3} \\times \\pi \\times ${n(r)}^2 \\times ${n(h)}`, value: V(0, third.mul(sq(r)).mul(h)), why: 'A cone holds exactly a third of the cylinder it fits in. Use the perpendicular height, not the slant.', uses: ['r', 'h'] };
    }
    case 'cone.curved': {
      const [r, l] = need(shape, D, 'r', 'slant');
      return { formula: 'A = \\pi r l', sub: `\\pi \\times ${n(r)} \\times ${n(l)}`, value: V(0, r.mul(l), !!D.approx), why: 'The curved surface of a cone is $\\pi r l$, where $l$ is the slant height.', uses: ['r', 'slant'] };
    }
    case 'cone.surface': {
      const [r, l] = need(shape, D, 'r', 'slant');
      const parts: Part[] = [
        { label: 'Circular base', formula: '\\pi r^2', sub: `\\pi \\times ${n(r)}^2`, value: V(0, sq(r)) },
        { label: 'Curved surface', formula: '\\pi r l', sub: `\\pi \\times ${n(r)} \\times ${n(l)}`, value: V(0, r.mul(l), !!D.approx) },
      ];
      return { formula: 'S = \\pi r^2 + \\pi r l', sub: parts.map((p) => p.sub).join(' + '), value: parts.map((p) => p.value).reduce(vAdd), why: 'The circle on the bottom plus the curved surface, $\\pi r l$ ($l$ is the slant height).', uses: ['r', 'slant'], parts };
    }
    case 'sphere.volume': {
      const [r] = need(shape, D, 'r');
      return { formula: 'V = \\tfrac{4}{3}\\pi r^3', sub: `\\tfrac{4}{3} \\times \\pi \\times ${n(r)}^3`, value: V(0, Fraction.of(4, 3).mul(r.pow(3))), why: 'The formula for a sphere: cube the radius first.', uses: ['r'] };
    }
    case 'sphere.surface': {
      const [r] = need(shape, D, 'r');
      return { formula: 'S = 4\\pi r^2', sub: `4 \\times \\pi \\times ${n(r)}^2`, value: V(0, sq(r).mul(4)), why: 'Exactly four times the area of a circle with the same radius.', uses: ['r'] };
    }
    case 'hemisphere.volume': {
      const [r] = need(shape, D, 'r');
      return { formula: 'V = \\tfrac{2}{3}\\pi r^3', sub: `\\tfrac{2}{3} \\times \\pi \\times ${n(r)}^3`, value: V(0, Fraction.of(2, 3).mul(r.pow(3))), why: 'Half of a sphere: half of $\\tfrac{4}{3}\\pi r^3$.', uses: ['r'] };
    }
    case 'hemisphere.curved': {
      const [r] = need(shape, D, 'r');
      return { formula: 'A = 2\\pi r^2', sub: `2 \\times \\pi \\times ${n(r)}^2`, value: V(0, sq(r).mul(2)), why: "Half of a sphere's $4\\pi r^2$.", uses: ['r'] };
    }
    case 'hemisphere.surface': {
      const [r] = need(shape, D, 'r');
      const parts: Part[] = [
        { label: 'Curved half', formula: '2\\pi r^2', sub: `2 \\times \\pi \\times ${n(r)}^2`, value: V(0, sq(r).mul(2)) },
        { label: 'Flat circle', formula: '\\pi r^2', sub: `\\pi \\times ${n(r)}^2`, value: V(0, sq(r)) },
      ];
      return { formula: 'S = 2\\pi r^2 + \\pi r^2 = 3\\pi r^2', sub: `3 \\times \\pi \\times ${n(r)}^2`, value: V(0, sq(r).mul(3)), why: "Half of a sphere's surface, $2\\pi r^2$, plus the flat circle on the bottom, $\\pi r^2$.", uses: ['r'], parts };
    }
    case 'prism.volume': {
      const [A, l] = need(shape, D, 'A', 'l');
      return { formula: 'V = A \\times l', sub: `${n(A)} \\times ${n(l)}`, value: V(A.mul(l)), why: 'Any prism: the area of the cross-section (the end face), times the length.', uses: ['A', 'l'] };
    }
    case 'pyramid.volume': {
      const [s, h] = need(shape, D, 's', 'h');
      const base = D.w ? s.mul(D.w) : sq(s);
      return {
        formula: 'V = \\tfrac{1}{3} \\times \\text{base area} \\times h',
        sub: `\\tfrac{1}{3} \\times ${D.w ? `${n(s)} \\times ${n(D.w)}` : `${n(s)}^2`} \\times ${n(h)}`,
        value: V(third.mul(base).mul(h)),
        why: 'A pyramid is a third of the prism it fits inside: a third of the base area times the height.',
        uses: ['s', 'h'],
      };
    }
  }
  throw new AreaError(`I can't work out the ${MEASURE_NAME[measure].toLowerCase()} of a ${NAME[shape]} yet.`);
}

// ─── Solving ────────────────────────────────────────────────────────────────

export interface AreaSolution {
  shape: ShapeId;
  measure: Measure;
  dims: Dims;
  unit: string;
  question: string;
  start: Line;
  steps: Step[];
  answer: string;
  value: Value;
  dp: number;
  /** The rounded answer, as written. */
  rounded: string;
  exact: boolean;
  /** The dimensions to light up on each step. */
  focus: Dim[][];
  /** The step where the shape fills in (area / volume) or its edge is traced (perimeter). */
  fillAt: number;
}

export function solveArea(input: string): AreaSolution {
  const req = readArea(input);
  if (!req) throw new AreaError('Try "area of a circle with radius 5" or "volume of a cylinder r = 3, h = 10".');
  const { shape, measure, unit } = req;
  const D: Dims & { approx?: boolean } = { ...req.dims };
  const u = unit ? `\\text{ ${unit}}` : '';
  const power = measure === 'volume' ? '^3' : measure === 'perimeter' || measure === 'arc' ? '' : '^2';
  const units = unit ? `\\text{ ${unit}}${power}` : power ? ` \\text{ units}${power}` : '';
  const steps: Step[] = [];
  const focus: Dim[][] = [];

  // Halve a diameter first
  const round = ['circle', 'semicircle', 'sector', 'cylinder', 'cone', 'sphere', 'hemisphere'].includes(shape);
  if (round && D.d && !D.r && !(shape === 'circle' && measure === 'perimeter')) {
    D.r = D.d.div(2);
    steps.push({ title: 'Halve the diameter to get the radius', latex: `r = ${n(D.d)} \\div 2 = ${n(D.r)}${u}`, explanation: 'The formula uses the radius, which is half of the diameter. Mixing these up is the most common mistake!', hint: 'The radius is half the diameter.', tone: 'key' });
    focus.push(['d', 'r']);
  }
  // A cone's slant height or perpendicular height, by Pythagoras
  if (shape === 'cone' && D.r) {
    if ((measure === 'surface' || measure === 'curved') && !D.slant && D.h) {
      const [l, ok] = sqrt(D.r.mul(D.r).add(D.h.mul(D.h)));
      D.slant = l;
      D.approx = !ok;
      steps.push({ title: 'Find the slant height with the Pythagorean theorem', latex: `l = \\sqrt{${n(D.r)}^2 + ${n(D.h)}^2} ${ok ? '=' : '\\approx'} ${ok ? n(l) : +l.toNumber().toFixed(3)}${u}`, explanation: 'The radius, the height and the slant height make a right triangle, with the slant height as the hypotenuse.', hint: 'l² = r² + h²', tone: 'key' });
      focus.push(['r', 'h', 'slant']);
    } else if (measure === 'volume' && !D.h && D.slant) {
      const [h, ok] = sqrt(D.slant.mul(D.slant).sub(D.r.mul(D.r)));
      D.h = h;
      steps.push({ title: 'Find the height with the Pythagorean theorem', latex: `h = \\sqrt{${n(D.slant)}^2 - ${n(D.r)}^2} ${ok ? '=' : '\\approx'} ${ok ? n(h) : +h.toNumber().toFixed(3)}${u}`, explanation: "The volume needs the perpendicular height, not the slant. They make a right triangle with the radius.", hint: 'h² = l² − r²', tone: 'key' });
      focus.push(['r', 'h', 'slant']);
      if (!ok) D.approx = true;
    }
  }

  const w = working(shape, measure, D, req.sides);
  const value: Value = { ...w.value, approx: w.value.approx || (D.approx && measure === 'volume') };
  const label = measure === 'perimeter' && round && shape === 'circle' ? 'Circumference' : MEASURE_NAME[measure];
  steps.push({ title: `Use the formula for the ${label.toLowerCase()} of a ${NAME[shape]}`, latex: w.formula, frames: [[{ id: 'q', tex: w.formula, tone: 'focus' }]], explanation: w.why, hint: 'Which formula fits this shape?', tone: 'key' });
  focus.push(w.uses);
  steps.push({ title: 'Put the numbers in', latex: `${w.formula.split('=')[0]}= ${w.sub}`, frames: [[{ id: 'q', tex: `${w.formula.split('=')[0]}= ${w.sub}`, tone: 'new' }]], explanation: w.uses.length ? `${w.uses.filter((d) => D[d]).map((d) => `$${d === 'angle' ? '\\theta' : d === 'slant' ? 'l' : d} = ${n(D[d]!)}$`).join(', ')}.` : 'Substitute each length.', hint: 'Swap each letter for its number.' });
  focus.push(w.uses);
  const fillAt = steps.length;
  const lhs = w.formula.split('=')[0].trim();
  const exactTex = value.approx ? null : vTex(value);
  const dp = req.sf !== undefined ? sfToDp(Fraction.parse(vNum(value).toFixed(10)), req.sf) : req.dp;
  const decimal = Fraction.parse(vNum(value).toFixed(10));
  const rounded = fixed(roundTo(decimal, dp), Math.max(0, dp));
  // No π and no rounding needed: the answer is exact as it stands
  const plain = value.p.isZero() && !value.approx && value.k.isTerminating() && value.k.toDecimalString().split('.')[1]?.length <= Math.max(dp, 2);
  const isPlain = plain || (value.p.isZero() && !value.approx && value.k.isInteger());
  if (w.parts) {
    steps.push({
      title: 'Work out each part',
      latex: w.parts.map((p) => `\\text{${p.label}: } ${p.sub} = ${p.value.approx ? `${+vNum(p.value).toFixed(3)}` : vTex(p.value)}`).join(' \\\\ '),
      explanation: 'Do each face separately, then add them up.',
      hint: 'Work out each face on its own.',
    });
    focus.push(w.uses);
  }
  const workedTex = exactTex ?? `${+vNum(value).toFixed(4)}`;
  steps.push({
    title: w.parts ? 'Add them up' : 'Work it out',
    latex: `${lhs} = ${workedTex}${isPlain ? units : ''}`,
    frames: [[{ id: 'q', tex: `${lhs} = ${workedTex}`, tone: 'merge' }]],
    explanation: value.p.isZero() ? (value.approx ? 'Use the unrounded slant height to keep it accurate.' : 'Multiply it out.') : `Keep $\\pi$ as a symbol for now: $${exactTex}$ is the exact answer${req.exact ? ', which is what the question asks for' : ''}.`,
    hint: value.p.isZero() ? 'Multiply the numbers.' : 'Work out the numbers and keep π.',
  });
  focus.push(w.uses);
  if (!isPlain && !req.exact) {
    steps.push({
      title: `Round to ${req.sf !== undefined ? `${req.sf} significant figure${req.sf === 1 ? '' : 's'}` : dp === 0 ? 'a whole number' : `${dp} decimal place${dp === 1 ? '' : 's'}`}`,
      latex: `${exactTex ?? workedTex} ${exactTex ? `= ${+vNum(value).toFixed(5)}\\ldots` : ''} \\approx ${rounded}${units}`,
      explanation: value.p.isZero() ? 'Round at the very end.' : `Use the $\\pi$ button on your calculator (not 3.14) and round at the very end.`,
      hint: 'π ≈ 3.14159…',
    });
    focus.push([]);
  }
  const answer = req.exact && exactTex ? `${lhs} = ${exactTex}${units}` : isPlain ? `${lhs} = ${n(value.k)}${units}` : `${lhs} ${exactTex ? `= ${exactTex} ` : ''}\\approx ${rounded}${units}`;
  steps.push({ title: 'Answer', latex: answer, explanation: units ? `${power === '^2' ? 'Area is in square units' : power === '^3' ? 'Volume is in cubic units' : 'A length is in plain units'}${unit ? `: ${unit}${power === '^2' ? '²' : power === '^3' ? '³' : ''}` : ''}.` : undefined, tone: 'result' });
  focus.push(w.uses);

  const given = (Object.entries(req.dims) as [Dim, Fraction][]).map(([d, v]) => `${d === 'angle' ? '\\theta' : d === 'slant' ? 'l' : d} = ${n(v)}${d === 'angle' ? '^\\circ' : d === 'A' ? (unit ? `\\text{ ${unit}}^2` : '') : u}`);
  const q = `\\text{${label} of a ${NAME[shape]}${given.length ? ': ' : ''}}${given.join(',\\; ')}`;
  return {
    shape,
    measure,
    dims: { ...req.dims, ...(D.r && { r: D.r }), ...(D.slant && { slant: D.slant }), ...(D.h && { h: D.h }) },
    unit,
    question: q,
    start: [{ id: 'q', tex: q }],
    steps,
    answer,
    value,
    dp,
    rounded: isPlain ? n(value.k) : rounded,
    exact: req.exact,
    focus,
    fillAt,
  };
}

// ─── Checking ───────────────────────────────────────────────────────────────

/** "25π", "25pi", "100π/3", "(100/3)π", "6π + 12", or a plain number. */
function readAnswer(input: string): Value | number | null {
  const s = input.toLowerCase().replace(/\s+/g, '').replace(/pi|π/g, 'π').replace(/[−–]/g, '-').replace(/(?:(?:mm|cm|km|m)[²³23]?|units?[²³23]?|[²³])$/, '');
  const num = String.raw`\d+(?:\.\d+)?`;
  const piTerm = new RegExp(String.raw`^\(?(${num})?(?:\/(${num}))?\)?π(?:\/(${num}))?$`);
  const parts = s.split(/\+/);
  let total: Value = V(0);
  let anyPi = false;
  for (const part of parts) {
    const m = piTerm.exec(part);
    if (m) {
      anyPi = true;
      let c = Fraction.parse(m[1] ?? '1');
      if (m[2]) c = c.div(Fraction.parse(m[2]));
      if (m[3]) c = c.div(Fraction.parse(m[3]));
      total = vAdd(total, V(0, c));
    } else if (new RegExp(`^${num}$`).test(part)) total = vAdd(total, V(Fraction.parse(part)));
    else if (new RegExp(`^${num}/${num}$`).test(part)) {
      const [a, b] = part.split('/');
      total = vAdd(total, V(Fraction.parse(a).div(Fraction.parse(b))));
    } else return null;
  }
  return anyPi || parts.length > 1 ? total : vNum(total);
}

export function checkArea(input: string, sol: AreaSolution): CheckResult {
  const got = readAnswer(input.trim());
  if (got === null) return { status: 'invalid', message: 'Type a number, like 78.5, or an answer in terms of π, like 25π.' };
  const want = vNum(sol.value);
  if (typeof got !== 'number') {
    if (!sol.value.approx && got.k.eq(sol.value.k) && got.p.eq(sol.value.p)) return { status: 'correct', message: 'Correct! That is the exact answer.' };
    return { status: 'incorrect', message: `Not quite. Check the formula: ${sol.steps.find((s) => s.title.startsWith('Use the formula'))?.latex ?? ''}`.replace(/\$/g, '') };
  }
  const tol = 0.5 * 10 ** -Math.max(sol.dp, 0) + 1e-9;
  if (Math.abs(got - want) <= tol) return { status: 'correct', message: 'Correct!' };
  if (Math.abs(got - want) <= Math.abs(want) * 0.01 + 0.05) return { status: 'partial', message: `Very close. Round carefully${sol.value.p.isZero() ? '' : ' and use the π button rather than 3.14'}.` };
  const ratio = got / want;
  if (sol.dims.d && Math.abs(ratio - (sol.measure === 'volume' ? 8 : 4)) < 0.02) return { status: 'incorrect', message: 'That looks like the diameter was used instead of the radius. Halve it first.' };
  if (sol.shape !== 'circle' && sol.shape !== 'sector' && Math.abs(ratio - 2) < 0.02) return { status: 'incorrect', message: 'Twice the answer: did you forget to halve (or to divide by 3 for a cone or pyramid)?' };
  if (Math.abs(ratio - 3) < 0.02) return { status: 'incorrect', message: 'Three times the answer: a cone or pyramid is a third of the prism.' };
  return { status: 'incorrect', message: 'Not quite. Check which formula you used and which lengths go in.' };
}
