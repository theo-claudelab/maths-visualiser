import { AnswerLayout, Facts } from '@/core/ui/Answer';
import { Panel } from '@/core/ui/primitives';
import { contrast, fromHsl, toHex, toHsl } from '../logic/colour';
import type { Colour } from '../logic/colour';

export function ColourScene({ problem: c }: { problem: Colour }) {
  const hex = toHex(c);
  const [h, s, l] = toHsl(c);
  const { white, black } = contrast(c);
  const rgb = `rgb(${c.r}, ${c.g}, ${c.b})`;
  const hsl = `hsl(${h}, ${s}%, ${l}%)`;
  const readable = (r: number) => `${r.toFixed(1)}:1, ${r >= 7 ? 'excellent' : r >= 4.5 ? 'good' : r >= 3 ? 'large text only' : 'hard to read'}`;
  return (
    <AnswerLayout>
      <div className="flex h-44 flex-col items-center justify-center rounded-3xl border border-line transition-colors duration-200 sm:h-56" style={{ backgroundColor: hex, color: white > black ? '#fff' : '#000' }}>
        <p className="text-4xl font-semibold tracking-tight sm:text-5xl">{hex}</p>
        {c.name && <p className="mt-1 capitalize opacity-80">{c.name}</p>}
      </div>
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
        <div className="flex h-14 overflow-hidden rounded-2xl">
          {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((x) => (
            <span key={x} className="flex-1 transition-colors duration-200" style={{ backgroundColor: toHex(fromHsl(h, s, x)) }} title={toHex(fromHsl(h, s, x))} />
          ))}
        </div>
      </Panel>
    </AnswerLayout>
  );
}
