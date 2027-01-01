import { useRef, useState } from 'react';
import { useAsk } from '@/core/ask';
import { AnswerLayout, Facts } from '@/core/ui/Answer';
import { Panel } from '@/core/ui/primitives';
import { contrast, fromHsl, fromHsv, toHex, toHsl, toHsv } from '../logic/colour';
import type { Colour } from '../logic/colour';

export function ColourScene({ problem: c }: { problem: Colour }) {
  const ask = useAsk();
  const hex = toHex(c);
  const [h, s, l] = toHsl(c);
  const { white, black } = contrast(c);
  const rgb = `rgb(${c.r}, ${c.g}, ${c.b})`;
  const hsl = `hsl(${h}, ${s}%, ${l}%)`;
  const readable = (r: number) => `${r.toFixed(1)}:1, ${r >= 7 ? 'excellent' : r >= 4.5 ? 'good' : r >= 3 ? 'large text only' : 'hard to read'}`;
  return (
    <AnswerLayout>
      <Picker colour={c} />
      <Facts
        items={[
          { label: 'Hex', value: hex, copy: hex },
          { label: 'RGB', value: rgb, copy: rgb },
          { label: 'HSL', value: hsl, copy: hsl },
          { label: 'White text on it', value: readable(white) },
          { label: 'Black text on it', value: readable(black) },
          { label: 'Opposite', value: toHex(fromHsl((h + 180) % 360, s, l)), copy: toHex(fromHsl((h + 180) % 360, s, l)) },
        ]}
      />
      <Panel title="Dark to light">
        <div className="trickle flex h-14 overflow-hidden rounded-2xl">
          {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((x) => (
            <button type="button" aria-label={toHex(fromHsl(h, s, x))} onClick={() => ask(toHex(fromHsl(h, s, x)))} key={x} className="flex-1" style={{ backgroundColor: toHex(fromHsl(h, s, x)) }} title={toHex(fromHsl(h, s, x))} />
          ))}
        </div>
      </Panel>
    </AnswerLayout>
  );
}

/** A square of strengths and brightnesses for one hue, and a slider for the hue. */
function Picker({ colour: c }: { colour: Colour }) {
  const ask = useAsk();
  const hex = toHex(c);
  const [hue, sat, val] = toHsv(c);
  // Greys and black have no hue of their own, so remember the one being used
  const [held, setHeld] = useState({ hex, hue });
  const h = held.hex === hex || sat === 0 ? held.hue : hue;
  const { white, black } = contrast(c);
  const box = useRef<HTMLDivElement>(null);
  const pick = (h2: number, s: number, v: number) => {
    const next = toHex(fromHsv(h2, Math.max(0, Math.min(1, s)), Math.max(0, Math.min(1, v))));
    setHeld({ hex: next, hue: h2 });
    if (next !== hex) ask(next);
  };
  const point = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    pick(h, (e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height);
  };
  return (
    <div className="grid gap-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div>
        <div
          ref={box}
          role="slider"
          tabIndex={0}
          aria-label="Strength and brightness"
          aria-valuenow={Math.round(sat * 100)}
          aria-valuetext={`${Math.round(sat * 100)}% strong, ${Math.round(val * 100)}% bright`}
          className="relative h-56 cursor-crosshair touch-none rounded-3xl"
          style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${h} 100% 50%))` }}
          onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), point(e))}
          onPointerMove={(e) => e.buttons && point(e)}
          onKeyDown={(e) => {
            const d = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, 0.02], ArrowDown: [0, -0.02] }[e.key];
            if (d) (e.preventDefault(), pick(h, sat + d[0], val + d[1]));
          }}
        >
          <span className="pointer-events-none absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-3 border-white shadow-[0_0_0_1px_#000]" style={{ left: `${sat * 100}%`, top: `${(1 - val) * 100}%`, background: hex }} />
        </div>
        <input type="range" aria-label="Hue" min={0} max={359} value={Math.round(h)} onChange={(e) => pick(Number(e.target.value), sat, val)} className="slider slider-hue mt-4" />
      </div>
      <div className="flex min-h-32 flex-col items-center justify-center rounded-3xl border border-line" style={{ backgroundColor: hex, color: white > black ? '#fff' : '#000' }}>
        <p className="text-3xl font-semibold tracking-tight">{hex}</p>
        {c.name && <p className="mt-1 capitalize opacity-80">{c.name}</p>}
      </div>
    </div>
  );
}
