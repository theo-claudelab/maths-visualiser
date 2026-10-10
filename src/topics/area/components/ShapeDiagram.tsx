import { motion } from 'motion/react';
import { SPRING } from '@/core/ui/motion';
import type { Dim, Dims, Measure, ShapeId } from '../logic/area';

const W = 360;
const H = 250;
const MAX_W = 250;
const MAX_H = 165;
const CX = W / 2;
const CY = H / 2 + 5;

interface Guide {
  d: string;
  dim: Dim;
}
interface Label {
  x: number;
  y: number;
  dim: Dim;
  anchor?: 'start' | 'middle' | 'end';
}
interface Drawing {
  /** The outline you'd fill (area / volume). */
  body: string;
  /** The edges you'd walk round (perimeter); defaults to the body. */
  edge?: string;
  /** Visible edges inside a solid. */
  lines?: string[];
  /** Hidden edges, dashed. */
  hidden?: string[];
  guides?: Guide[];
  labels: Label[];
  /** Small marks: right angles, the sector's angle arc. */
  marks?: string[];
}

/** Keep pictures recognisable: nothing thinner than 1 : 2.6. */
const clampRatio = (a: number, b: number): [number, number] => {
  const r = Math.min(2.6, Math.max(1 / 2.6, a / b));
  return [r, 1];
};
/** Scale a w × h box to fit the picture. */
const fit = (w: number, h: number) => {
  const s = Math.min(MAX_W / w, MAX_H / h);
  return [w * s, h * s] as const;
};
const num = (f?: { toNumber(): number }) => f?.toNumber() ?? 1;
const P = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;
const poly = (...pts: [number, number][]) => `M ${pts.map(([x, y]) => P(x, y)).join(' L ')} Z`;
const line = (a: [number, number], b: [number, number]) => `M ${P(...a)} L ${P(...b)}`;
const rightAngle = (x: number, y: number, dx: number, dy: number, s = 10) => `M ${P(x + dx * s, y)} L ${P(x + dx * s, y + dy * s)} L ${P(x, y + dy * s)}`;
const ellipse = (cx: number, cy: number, rx: number, ry: number, half?: 'front' | 'back') =>
  half === 'front' ? `M ${P(cx - rx, cy)} A ${rx} ${ry} 0 0 0 ${P(cx + rx, cy)}` : half === 'back' ? `M ${P(cx - rx, cy)} A ${rx} ${ry} 0 0 1 ${P(cx + rx, cy)}` : `M ${P(cx - rx, cy)} A ${rx} ${ry} 0 1 0 ${P(cx + rx, cy)} A ${rx} ${ry} 0 1 0 ${P(cx - rx, cy)}`;

function draw(shape: ShapeId, D: Dims): Drawing {
  switch (shape) {
    case 'rectangle':
    case 'square': {
      const [w, h] = shape === 'square' ? fit(1, 1).map((v) => v * 0.8) : fit(...clampRatio(num(D.l), num(D.w)));
      const [x0, y0] = [CX - w / 2, CY - h / 2];
      const k: Dim = shape === 'square' ? 's' : 'l';
      return {
        body: poly([x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]),
        labels: shape === 'square' ? [{ x: CX, y: y0 + h + 22, dim: k }] : [{ x: CX, y: y0 + h + 22, dim: k }, { x: x0 + w + 10, y: CY + 5, dim: 'w', anchor: 'start' }],
      };
    }
    case 'triangle':
    case 'parallelogram': {
      const slant = shape === 'parallelogram' ? 0.35 : 0;
      const [rb, rh] = clampRatio(num(D.b), num(D.h));
      const [w, h] = fit(rb * (1 + slant), rh);
      const bw = w / (1 + slant);
      const [x0, y1] = [CX - w / 2, CY + h / 2];
      const apexX = shape === 'triangle' ? x0 + bw * 0.32 : x0 + bw * slant;
      const pts: [number, number][] = shape === 'triangle' ? [[x0, y1], [x0 + bw, y1], [apexX, y1 - h]] : [[x0, y1], [x0 + bw, y1], [x0 + bw + bw * slant, y1 - h], [apexX, y1 - h]];
      return {
        body: poly(...pts),
        guides: [{ d: line([apexX, y1 - h], [apexX, y1]), dim: 'h' }],
        marks: [rightAngle(apexX, y1, 1, -1)],
        labels: [
          { x: x0 + bw / 2, y: y1 + 22, dim: 'b' },
          { x: apexX - 8, y: y1 - h / 2, dim: 'h', anchor: 'end' },
        ],
      };
    }
    case 'trapezium': {
      const [a, b, hh] = [num(D.a), num(D.b), num(D.h)];
      const wide = Math.max(a, b);
      const [rw, rh] = clampRatio(wide, hh);
      const [w, h] = fit(rw, rh);
      const s = w / wide;
      const [aw, bw] = [Math.max(a * s, 24), Math.max(b * s, 24)];
      const [y0, y1] = [CY - h / 2, CY + h / 2];
      const topX = CX - aw / 2;
      return {
        body: poly([CX - bw / 2, y1], [CX + bw / 2, y1], [CX + aw / 2, y0], [topX, y0]),
        guides: [{ d: line([topX, y0], [topX, y1]), dim: 'h' }],
        marks: [rightAngle(topX, y1, 1, -1)],
        labels: [
          { x: CX, y: y0 - 10, dim: 'a' },
          { x: CX, y: y1 + 22, dim: 'b' },
          { x: Math.min(topX, CX - bw / 2) - 8, y: CY + 5, dim: 'h', anchor: 'end' },
        ],
      };
    }
    case 'circle': {
      const R = 78;
      const useD = !!D.d && !D.r;
      return {
        body: ellipse(CX, CY, R, R),
        guides: [{ d: useD ? line([CX - R, CY], [CX + R, CY]) : line([CX, CY], [CX + R, CY]), dim: useD ? 'd' : 'r' }],
        marks: [`M ${P(CX - 2, CY)} a 2 2 0 1 0 4 0 a 2 2 0 1 0 -4 0`],
        labels: [{ x: useD ? CX : CX + R / 2, y: CY - 10, dim: useD ? 'd' : 'r' }],
      };
    }
    case 'semicircle': {
      const R = 120;
      const y = CY + 55;
      return {
        body: `M ${P(CX - R, y)} A ${R} ${R} 0 0 1 ${P(CX + R, y)} Z`,
        guides: [{ d: line([CX, y], [CX + R * Math.cos(-Math.PI / 4), y + R * Math.sin(-Math.PI / 4)]), dim: 'r' }],
        labels: [{ x: CX + R * 0.42, y: y - R * 0.3, dim: 'r', anchor: 'start' }],
      };
    }
    case 'sector': {
      const t = (num(D.angle) * Math.PI) / 180;
      const big = t > Math.PI;
      const R = big ? 82 : Math.min(150, MAX_W / 2 / Math.max(Math.sin(t / 2), 0.35));
      const [cx, cy] = big ? [CX, CY] : [CX, CY + Math.min(R, MAX_H) / 2 + 10];
      const a0 = -Math.PI / 2 - t / 2;
      const a1 = -Math.PI / 2 + t / 2;
      const at = (a: number, r = R): [number, number] => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
      const arcMark = 22;
      return {
        body: `M ${P(cx, cy)} L ${P(...at(a0))} A ${R} ${R} 0 ${big ? 1 : 0} 1 ${P(...at(a1))} Z`,
        guides: [{ d: line([cx, cy], at(a0)), dim: 'r' }],
        marks: [`M ${P(...at(a0, arcMark))} A ${arcMark} ${arcMark} 0 ${big ? 1 : 0} 1 ${P(...at(a1, arcMark))}`],
        labels: [
          { x: (cx + at(a0)[0]) / 2 - 10, y: (cy + at(a0)[1]) / 2 + 4, dim: 'r', anchor: 'end' },
          { x: cx, y: cy - arcMark - 8 + (big ? 0 : 0), dim: 'angle' },
        ],
      };
    }
    case 'cuboid':
    case 'cube': {
      const [l, w, h] = shape === 'cube' ? [1, 1, 1] : [num(D.l), num(D.w), num(D.h)];
      const big = Math.max(l, w, h);
      const [L, Wd, Hh] = [l, w, h].map((v) => Math.max(v / big, 0.3));
      const [kx, ky] = [0.55, -0.4];
      const s = Math.min(MAX_W / (L + kx * Wd), MAX_H / (Hh - ky * Wd));
      const [fw, fh, dx, dy] = [L * s, Hh * s, kx * Wd * s, ky * Wd * s];
      const x0 = CX - (fw + dx) / 2;
      const y1 = CY + (fh - dy) / 2;
      const A: [number, number] = [x0, y1];
      const B: [number, number] = [x0 + fw, y1];
      const C: [number, number] = [x0 + fw, y1 - fh];
      const Dd: [number, number] = [x0, y1 - fh];
      const sh = (p: [number, number]): [number, number] => [p[0] + dx, p[1] + dy];
      return {
        body: poly(A, B, sh(B), sh(C), sh(Dd), Dd),
        lines: [line(Dd, C), line(C, B), line(C, sh(C))],
        hidden: [line(A, sh(A)), line(sh(A), sh(B)), line(sh(A), sh(Dd))],
        labels:
          shape === 'cube'
            ? [{ x: x0 + fw / 2, y: y1 + 22, dim: 's' }]
            : [
                { x: x0 + fw / 2, y: y1 + 22, dim: 'l' },
                { x: x0 - 8, y: y1 - fh / 2, dim: 'h', anchor: 'end' },
                { x: B[0] + dx / 2 + 8, y: B[1] + dy / 2 + 12, dim: 'w', anchor: 'start' },
              ],
      };
    }
    case 'prism': {
      const s = 1;
      const [tw, th] = [80 * s, 80 * s];
      const [dx, dy] = [170, -60];
      const x0 = CX - (tw + dx) / 2;
      const y1 = CY + (th - dy) / 2;
      const A: [number, number] = [x0, y1];
      const B: [number, number] = [x0 + tw, y1];
      const Cc: [number, number] = [x0 + tw * 0.4, y1 - th];
      const sh = (p: [number, number]): [number, number] => [p[0] + dx, p[1] + dy];
      return {
        body: poly(A, B, sh(B), sh(Cc), Cc),
        lines: [poly(A, B, Cc), line(B, sh(B)), line(Cc, sh(Cc))],
        hidden: [line(A, sh(A)), line(sh(A), sh(B)), line(sh(A), sh(Cc))],
        labels: [
          { x: x0 + tw * 0.46, y: y1 - th * 0.3, dim: 'A' },
          { x: B[0] + dx / 2 + 6, y: B[1] + dy / 2 + 16, dim: 'l', anchor: 'start' },
        ],
      };
    }
    case 'pyramid': {
      const [rs, rh] = clampRatio(num(D.s), num(D.h));
      const s = Math.min(MAX_W / (rs * 1.45), MAX_H / (rh + rs * 0.35));
      const [bw, ph, dx, dy] = [rs * s, rh * s, rs * s * 0.45, -rs * s * 0.35];
      const x0 = CX - (bw + dx) / 2;
      const y1 = CY + (ph - dy) / 2 - 4;
      const A: [number, number] = [x0, y1];
      const B: [number, number] = [x0 + bw, y1];
      const C: [number, number] = [x0 + bw + dx, y1 + dy];
      const Dd: [number, number] = [x0 + dx, y1 + dy];
      const mid: [number, number] = [x0 + (bw + dx) / 2, y1 + dy / 2];
      const T: [number, number] = [mid[0], mid[1] - ph];
      return {
        body: poly(A, B, C, T),
        lines: [line(A, T), line(B, T), line(C, T)],
        hidden: [line(A, Dd), line(Dd, C), line(Dd, T)],
        guides: [{ d: line(T, mid), dim: 'h' }],
        labels: [
          { x: x0 + bw / 2, y: y1 + 22, dim: 's' },
          { x: mid[0] + 8, y: mid[1] - ph / 2, dim: 'h', anchor: 'start' },
        ],
      };
    }
    case 'cylinder': {
      const [rw, rh] = clampRatio(num(D.r) * 2, num(D.h));
      const [w, hh] = fit(rw, rh + rw * 0.5);
      const R = w / 2;
      const ry = R * 0.28;
      const h = hh - 2 * ry;
      const [yt, yb] = [CY - h / 2, CY + h / 2];
      return {
        body: `M ${P(CX - R, yt)} A ${R} ${ry} 0 0 1 ${P(CX + R, yt)} L ${P(CX + R, yb)} A ${R} ${ry} 0 0 1 ${P(CX - R, yb)} Z`,
        lines: [ellipse(CX, yt, R, ry), ellipse(CX, yb, R, ry, 'front')],
        hidden: [ellipse(CX, yb, R, ry, 'back')],
        guides: [{ d: line([CX, yt], [CX + R, yt]), dim: 'r' }],
        labels: [
          { x: CX + R / 2, y: yt - ry - 8, dim: 'r' },
          { x: CX + R + 10, y: CY + 5, dim: 'h', anchor: 'start' },
        ],
      };
    }
    case 'cone': {
      const r = num(D.r);
      const h = D.h ? num(D.h) : Math.sqrt(Math.max(num(D.slant) ** 2 - r * r, r * r));
      const [rw, rh] = clampRatio(r * 2, h);
      const [w, hh] = fit(rw, rh + rw * 0.3);
      const R = w / 2;
      const ry = R * 0.28;
      const ph = hh - ry;
      const yb = CY + ph / 2;
      const T: [number, number] = [CX, yb - ph];
      return {
        body: `M ${P(...T)} L ${P(CX + R, yb)} A ${R} ${ry} 0 0 1 ${P(CX - R, yb)} Z`,
        lines: [ellipse(CX, yb, R, ry, 'front')],
        hidden: [ellipse(CX, yb, R, ry, 'back')],
        guides: [
          { d: line(T, [CX, yb]), dim: 'h' },
          { d: line([CX, yb], [CX + R, yb]), dim: 'r' },
          { d: line(T, [CX + R, yb]), dim: 'slant' },
        ],
        marks: [rightAngle(CX, yb, 1, -1, 8)],
        labels: [
          { x: CX + R / 2, y: yb + 20, dim: 'r' },
          { x: CX - 8, y: yb - ph / 2, dim: 'h', anchor: 'end' },
          { x: CX + R / 2 + 12, y: yb - ph / 2, dim: 'slant', anchor: 'start' },
        ],
      };
    }
    case 'sphere':
    case 'hemisphere': {
      const R = shape === 'sphere' ? 80 : 115;
      const ry = R * 0.28;
      const cy = shape === 'sphere' ? CY : CY + R / 2 - 5;
      return {
        body: shape === 'sphere' ? ellipse(CX, cy, R, R) : `M ${P(CX - R, cy)} A ${R} ${R} 0 0 1 ${P(CX + R, cy)} A ${R} ${ry} 0 0 1 ${P(CX - R, cy)} Z`,
        lines: [ellipse(CX, cy, R, ry, 'front'), ...(shape === 'hemisphere' ? [ellipse(CX, cy, R, ry, 'back')] : [])],
        hidden: shape === 'sphere' ? [ellipse(CX, cy, R, ry, 'back')] : [],
        guides: [{ d: line([CX, cy], [CX + R, cy]), dim: 'r' }],
        labels: [{ x: CX + R / 2, y: cy - 10, dim: 'r' }],
      };
    }
  }
}

const symbol = (d: Dim) => (d === 'angle' ? 'θ' : d === 'slant' ? 'l' : d);

export function ShapeDiagram({ shape, measure, dims, unit, focus, filled }: { shape: ShapeId; measure: Measure; dims: Dims; unit: string; focus: Dim[]; filled: boolean }) {
  const pic = draw(shape, dims);
  const tracing = measure === 'perimeter' || measure === 'arc';
  const lit = (d: Dim) => focus.includes(d);
  const text = (d: Dim) => {
    const v = dims[d];
    if (!v) return symbol(d);
    const value = v.toLatex({ decimals: true }).replace(/\\frac\{(\d+)\}\{(\d+)\}/, '$1/$2');
    return `${symbol(d)} = ${value}${d === 'angle' ? '°' : unit ? (d === 'A' ? ` ${unit}²` : ` ${unit}`) : ''}`;
  };
  // Only label what we know (or what the step is about)
  const labels = pic.labels.filter((l) => dims[l.dim] || lit(l.dim));
  const guides = (pic.guides ?? []).filter((g) => dims[g.dim] || lit(g.dim));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="img" aria-label={`A ${shape}`}>
      <motion.path d={pic.body} fill="var(--accent)" initial={false} animate={{ fillOpacity: filled && !tracing ? 0.3 : 0.07 }} transition={SPRING} stroke="var(--fg)" strokeOpacity={0.85} strokeWidth={2} strokeLinejoin="round" />
      {pic.hidden?.map((d, i) => <path key={`h${i}`} d={d} fill="none" stroke="var(--muted)" strokeWidth={1.5} strokeDasharray="5 5" />)}
      {pic.lines?.map((d, i) => <path key={`l${i}`} d={d} fill="none" stroke="var(--fg)" strokeOpacity={0.85} strokeWidth={2} strokeLinejoin="round" />)}
      {pic.marks?.map((d, i) => <path key={`m${i}`} d={d} fill="none" stroke="var(--muted)" strokeWidth={1.5} />)}
      {tracing && (
        <motion.path
          d={measure === 'arc' ? arcOf(pic.body) : (pic.edge ?? pic.body)}
          fill="none"
          stroke="var(--good)"
          strokeWidth={4}
          strokeLinecap="round"
          initial={false}
          animate={{ pathLength: filled ? 1 : 0, opacity: filled ? 1 : 0 }}
          transition={{ duration: 1.4, ease: 'easeInOut' }}
        />
      )}
      {guides.map((g) => (
        <motion.path key={g.dim} d={g.d} fill="none" strokeWidth={lit(g.dim) ? 3 : 1.8} strokeDasharray={g.dim === 'h' ? '6 4' : undefined} initial={false} animate={{ stroke: lit(g.dim) ? 'var(--warn)' : 'var(--s2)' }} transition={SPRING} />
      ))}
      {labels.map((l) => (
        <motion.text
          key={l.dim}
          x={l.x}
          y={l.y}
          textAnchor={l.anchor ?? 'middle'}
          fontSize={14}
          fontWeight={700}
          initial={false}
          animate={{ fill: lit(l.dim) ? 'var(--warn)' : 'var(--fg)', scale: lit(l.dim) ? 1.08 : 1 }}
          style={{ transformBox: 'fill-box', transformOrigin: 'center', paintOrder: 'stroke', stroke: 'var(--surface)', strokeWidth: 4 }}
          transition={SPRING}
        >
          {text(l.dim)}
        </motion.text>
      ))}
    </svg>
  );
}

/** Just the curved part of a sector's outline: "M c L p A …" → "M p A …". */
function arcOf(body: string) {
  const m = /L ([\d.]+ [\d.]+) (A [^Z]+)/.exec(body);
  return m ? `M ${m[1]} ${m[2]}` : body;
}
