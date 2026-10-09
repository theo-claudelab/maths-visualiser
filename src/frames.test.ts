import { describe, expect, it } from 'vitest';
import { route } from './core/router';
import type { Line, Step } from './core/steps/types';
import { topics } from './topics';

/** Every animation frame must have unique token ids, or React can't track which piece moved where. */
describe('animation frames have unique token ids', () => {
  const inputs = topics.flatMap((t) => t.examples.map((e) => e.input)).concat(['make x the subject of ax + b = cx + d', 'factorise 10a^2b + 15ab^2', '5 - 2x > 1']);
  for (const input of inputs) {
    it(input, () => {
      const r = route(input, topics);
      if (r.kind !== 'match') return;
      const p = (r.problem ?? {}) as { steps?: Step[]; start?: Line };
      const frames = [p.start ?? [], ...(p.steps ?? []).flatMap((s) => s.frames ?? [])];
      for (const f of frames) {
        const ids = f.map((t) => t.id);
        expect(ids.filter((id, i) => ids.indexOf(id) !== i), JSON.stringify(f.map((t) => [t.id, t.tex]))).toEqual([]);
      }
    });
  }
});
