import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useAsk } from '@/core/ask';
import { AnswerLayout } from '@/core/ui/Answer';
import { PlusIcon, XIcon } from '@/core/ui/icons';
import { Button, Panel, Segmented } from '@/core/ui/primitives';
import { ticks } from '@/core/viz/scale';
import { MAX_CURVES, compile, gridStep, intersections, keyPoints, pieces, question, startView, zoom } from '../logic/grapher';
import type { Angle, Graph, Point, View } from '../logic/grapher';

// Set in index.css for each theme, checked for colour-blind separation; each curve is also labelled A, B, C
const COLOURS = ['var(--g1)', 'var(--g2)', 'var(--g3)'];
const LETTERS = ['A', 'B', 'C'];
const show = (v: number) => String(Number(v.toPrecision(5))).replace('-', '−');

export function GrapherScene({ problem }: { problem: Graph }) {
  const { curves } = problem;
  const ask = useAsk();
  const key = curves.map((c) => c.text).join();
  const trig = curves.some((c) => c.trig);
  const [angle, setAngle] = useState<Angle>('degrees');
  const [view, setView] = useState<View>(() => startView(curves, angle));
  // Keep the view while a formula is edited; start over when it switches between angles and numbers
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    setView(startView(curves, angle));
  }, [trig, angle]);
  const [at, setAt] = useState<number | null>(null);

  const fs = useMemo(() => curves.map((c) => (x: number) => c.f(x, angle)), [key, angle]);
  const paths = useMemo(() => fs.map((f) => pieces(f, view)), [fs, view]);
  const points = useMemo(() => fs.map((f) => keyPoints(f, view)), [fs, view]);
  const crosses = useMemo(() => fs.flatMap((f, i) => fs.slice(i + 1).flatMap((g, j) => intersections(f, g, view).map((p) => ({ ...p, pair: `${LETTERS[i]} and ${LETTERS[i + 1 + j]}` })))), [fs, view]);

  const clip = useId();
  const svg = useRef<SVGSVGElement>(null);
  // Drawn at its real size, so the writing is as big on a phone as anywhere else
  const [W, setW] = useState(640);
  const H = W * 0.75;
  useEffect(() => {
    const ro = new ResizeObserver(() => setW(Math.max(240, svg.current?.clientWidth ?? 640)));
    ro.observe(svg.current!);
    return () => ro.disconnect();
  }, []);
  const sx = (x: number) => ((x - view.x0) / (view.x1 - view.x0)) * W;
  const sy = (y: number) => H - ((y - view.y0) / (view.y1 - view.y0)) * H;
  const where = (e: { clientX: number; clientY: number }, v = view) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: v.x0 + ((e.clientX - r.left) / r.width) * (v.x1 - v.x0), y: v.y1 - ((e.clientY - r.top) / r.height) * (v.y1 - v.y0) };
  };

  // Drag to move, two fingers to zoom
  const fingers = useRef(new Map<number, { clientX: number; clientY: number }>());
  const grab = useRef<{ view: View; spots: { x: number; y: number }[]; gap: number; box: DOMRect } | null>(null);
  const hold = () => {
    const f = [...fingers.current.values()];
    grab.current = f.length ? { view, spots: f.map((p) => where(p)), gap: f.length > 1 ? Math.hypot(f[0].clientX - f[1].clientX, f[0].clientY - f[1].clientY) : 0, box: svg.current!.getBoundingClientRect() } : null;
  };
  const drag = () => {
    const g = grab.current;
    const f = [...fingers.current.values()];
    if (!g || !f.length) return;
    let v = g.view;
    if (f.length > 1 && g.gap) v = zoom(v, g.gap / Math.max(20, Math.hypot(f[0].clientX - f[1].clientX, f[0].clientY - f[1].clientY)));
    const now = where(f[0], v);
    const [dx, dy] = [g.spots[0].x - now.x, g.spots[0].y - now.y];
    setView({ x0: v.x0 + dx, x1: v.x1 + dx, y0: v.y0 + dy, y1: v.y1 + dy });
  };
  // Pinching a trackpad (or Ctrl and the wheel) zooms; plain scrolling still scrolls the page
  useEffect(() => {
    const el = svg.current!;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      setView((v) => {
        const p = where(e, v);
        return zoom(v, Math.exp(Math.max(-0.5, Math.min(0.5, e.deltaY * 0.01))), p.x, p.y);
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const some = W < 450 ? 1.8 : 1;
  const stepX = gridStep((view.x1 - view.x0) * some, trig && angle === 'degrees');
  const stepY = gridStep((view.y1 - view.y0) * some, false);
  const axisX = Math.min(H - 20, Math.max(2, sy(0)));
  const axisY = Math.min(W - 6, Math.max(34, sx(0)));
  const change = (i: number, text: string) => compile(text) && ask(question(curves.map((c, k) => (k === i ? text : c.text))));
  return (
    <AnswerLayout
      side={
        <>
          <Panel title="Formulas">
            <div className="space-y-2">
              {curves.map((c, i) => (
                <Formula key={i} index={i} text={c.text} onChange={(t) => change(i, t)} onRemove={curves.length > 1 ? () => ask(question(curves.filter((_, k) => k !== i).map((x) => x.text))) : undefined} />
              ))}
            </div>
            {curves.length < MAX_CURVES && (
              <Button size="sm" className="mt-3" onClick={() => ask(question([...curves.map((c) => c.text), ['x', '2x + 1'][curves.length - 1]]))}>
                <PlusIcon size={14} /> Add another
              </Button>
            )}
          </Panel>
          <Panel title="Key points in view">
            <div className="space-y-3 text-sm">
              {curves.map((_, i) => (
                <KeyPoints key={i} letter={curves.length > 1 ? LETTERS[i] : null} points={points[i]} />
              ))}
              {crosses.length > 0 && (
                <p>
                  <span className="text-muted">Curves meet: </span>
                  {crosses.slice(0, 8).map((p) => `${curves.length > 2 ? `${p.pair} ` : ''}(${show(p.x)}, ${show(p.y)})`).join(', ')}
                </p>
              )}
            </div>
          </Panel>
        </>
      }
    >
      <Panel
        title="Graph"
        actions={
          <>
            {trig && <Segmented size="sm" label="Angles in" value={angle} onChange={setAngle} options={[{ value: 'degrees', label: 'Degrees' }, { value: 'radians', label: 'Radians' }]} />}
            <Button size="sm" variant="ghost" aria-label="Zoom out" onClick={() => setView((v) => zoom(v, 1.5))}>−</Button>
            <Button size="sm" variant="ghost" aria-label="Zoom in" onClick={() => setView((v) => zoom(v, 1 / 1.5))}>+</Button>
            <Button size="sm" variant="ghost" onClick={() => setView(startView(curves, angle))}>Reset</Button>
          </>
        }
      >
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          tabIndex={0}
          role="img"
          aria-label={`Graph of ${curves.map((c) => `y = ${c.text}`).join(' and ')}. Arrow keys read off values.`}
          className="block w-full cursor-grab touch-none rounded-2xl bg-surface-2/40 select-none active:cursor-grabbing"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            fingers.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
            setAt(where(e).x);
            hold();
          }}
          onPointerMove={(e) => {
            if (fingers.current.has(e.pointerId)) {
              fingers.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
              drag();
            } else setAt(where(e).x);
          }}
          onPointerUp={(e) => (fingers.current.delete(e.pointerId), hold())}
          onPointerCancel={(e) => (fingers.current.delete(e.pointerId), hold())}
          onPointerLeave={(e) => e.pointerType === 'mouse' && !fingers.current.size && setAt(null)}
          onKeyDown={(e) => {
            const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
            if (d) (e.preventDefault(), setAt((x) => (x ?? (view.x0 + view.x1) / 2) + (d * (view.x1 - view.x0)) / 100));
            if (e.key === '+' || e.key === '=') (e.preventDefault(), setView((v) => zoom(v, 1 / 1.5)));
            if (e.key === '-') (e.preventDefault(), setView((v) => zoom(v, 1.5)));
          }}
        >
          <clipPath id={clip}>
            <rect width={W} height={H} />
          </clipPath>
          {ticks(view.x0, view.x1, stepX).map((t) => (
            <g key={`x${t}`}>
              <line x1={sx(t)} x2={sx(t)} y1={0} y2={H} stroke="var(--grid)" />
              {t !== 0 && sx(t) > 16 && sx(t) < W - 16 && <text x={sx(t)} y={axisX + 15} textAnchor="middle" fontSize={12} fill="var(--muted)">{show(t)}{trig && angle === 'degrees' ? '°' : ''}</text>}
            </g>
          ))}
          {ticks(view.y0, view.y1, stepY).map((t) => (
            <g key={`y${t}`}>
              <line x1={0} x2={W} y1={sy(t)} y2={sy(t)} stroke="var(--grid)" />
              {t !== 0 && sy(t) > 10 && sy(t) < H - 10 && <text x={axisY - 6} y={sy(t)} textAnchor="end" dominantBaseline="central" fontSize={12} fill="var(--muted)">{show(t)}</text>}
            </g>
          ))}
          <line x1={0} x2={W} y1={sy(0)} y2={sy(0)} stroke="var(--axis)" strokeWidth={1.5} />
          <line x1={sx(0)} x2={sx(0)} y1={0} y2={H} stroke="var(--axis)" strokeWidth={1.5} />
          <g clipPath={`url(#${clip})`}>
            {paths.map((ps, i) => ps.map((p, j) => <path key={`${i}:${j}`} d={p.map(([x, y], k) => `${k ? 'L' : 'M'}${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`).join('')} fill="none" stroke={COLOURS[i]} strokeWidth={2.5} strokeLinejoin="round" />))}
            {curves.length > 1 && fs.map((f, i) => {
              // Name each curve where there's room: the last place in the right half that's in view
              const x = Array.from({ length: 30 }, (_, k) => view.x1 - ((view.x1 - view.x0) * (k + 2 + i * 2)) / 40).find((v) => f(v) > view.y0 + (view.y1 - view.y0) * 0.05 && f(v) < view.y1 - (view.y1 - view.y0) * 0.08);
              return x === undefined ? null : <text key={i} x={sx(x) + 6} y={sy(f(x)) - 8} fontSize={15} fontWeight={700} fill="var(--fg)" stroke="var(--surface)" strokeWidth={4} paintOrder="stroke">{LETTERS[i]}</text>;
            })}
            {points.flatMap((ps, i) => ps.slice(0, 40).map((p, j) => <circle key={`${i}:${j}`} cx={sx(p.x)} cy={sy(p.y)} r={4} fill={COLOURS[i]} stroke="var(--surface)" strokeWidth={2} />))}
            {crosses.map((p, i) => <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r={5} fill="var(--surface)" stroke="var(--fg)" strokeWidth={2} />)}
            {at !== null && (
              <>
                <line x1={sx(at)} x2={sx(at)} y1={0} y2={H} stroke="var(--axis)" strokeDasharray="4 4" />
                {fs.map((f, i) => Number.isFinite(f(at)) && <circle key={i} cx={sx(at)} cy={sy(f(at))} r={5.5} fill={COLOURS[i]} stroke="var(--fg)" strokeWidth={2} />)}
              </>
            )}
          </g>
        </svg>
        <p className="mt-3 flex min-h-5 flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums" role="status">
          {at === null ? (
            <span className="text-muted">Drag to move, pinch to zoom, point at the curve to read it.</span>
          ) : (
            <>
              <span>x = {show(at)}</span>
              {fs.map((f, i) => (
                <span key={i} className="flex items-center gap-1.5">
                  <span className="h-0.5 w-3 rounded" style={{ background: COLOURS[i] }} />
                  {curves.length > 1 && LETTERS[i]} y = {Number.isFinite(f(at)) ? show(f(at)) : 'undefined'}
                </span>
              ))}
            </>
          )}
        </p>
      </Panel>
    </AnswerLayout>
  );
}

function Formula({ index, text, onChange, onRemove }: { index: number; text: string; onChange: (t: string) => void; onRemove?: () => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface-2/60 pr-1 pl-3 focus-within:border-accent/60">
      <span className="flex items-center gap-1.5 text-sm font-semibold">
        <span className="h-3 w-3 rounded-full" style={{ background: COLOURS[index] }} />
        {LETTERS[index]}
      </span>
      <span className="font-mono text-sm text-muted">y =</span>
      <input
        aria-label={`Formula ${LETTERS[index]}`}
        value={draft ?? text}
        spellCheck={false}
        autoCapitalize="off"
        aria-invalid={draft !== null && !compile(draft)}
        onFocus={() => setDraft(text)}
        onBlur={() => setDraft(null)}
        onChange={(e) => (setDraft(e.target.value), !/[,;]| and /i.test(e.target.value) && onChange(e.target.value))}
        className="h-11 min-w-0 flex-1 bg-transparent font-mono outline-none aria-invalid:text-bad"
      />
      {onRemove && (
        <button type="button" aria-label={`Remove ${LETTERS[index]}`} onClick={onRemove} className="rounded-xl p-2 text-muted hover:text-fg">
          <XIcon size={14} />
        </button>
      )}
    </div>
  );
}

function KeyPoints({ letter, points }: { letter: string | null; points: Point[] }) {
  const list = (kind: Point['kind'], say: (p: Point) => string) => {
    const ps = points.filter((p) => p.kind === kind);
    return ps.length ? ps.slice(0, 6).map(say).join(', ') + (ps.length > 6 ? ` and ${ps.length - 6} more` : '') : null;
  };
  const both = (p: Point) => `(${show(p.x)}, ${show(p.y)})`;
  const rows = [
    ['Crosses the x-axis at', list('root', (p) => show(p.x))],
    ['Crosses the y-axis at', list('start', (p) => show(p.y))],
    ['Highest points', list('max', both)],
    ['Lowest points', list('min', both)],
  ].filter((r) => r[1]);
  return (
    <div>
      {letter && <p className="font-semibold">{letter}</p>}
      {rows.length ? rows.map(([k, v]) => <p key={k}><span className="text-muted">{k}: </span><span className="tabular-nums">{v}</span></p>) : <p className="text-muted">None here.</p>}
    </div>
  );
}
