import { describe, expect, it } from 'vitest';
import { InequalityError, solveInequality } from './solve';

const solve = (s: string) => solveInequality(s);
const lines = (s: string) => solve(s).steps.map((st) => st.latex);
const titles = (s: string) => solve(s).steps.map((st) => st.title);

describe('single inequalities', () => {
  it('solves 3x - 5 < 10', () => {
    const r = solve('3x - 5 < 10');
    expect(r.answer).toBe('x < 5');
    expect(lines('3x - 5 < 10')).toEqual(['3x < 15', 'x < 5', 'x < 5']);
    expect(titles('3x - 5 < 10')).toEqual(['Add $5$ to both sides', 'Divide both sides by $3$', 'Answer']);
  });

  it('expands brackets and collects letters on the left: 2(x + 1) ≥ x - 4', () => {
    const r = solve('2(x + 1) >= x - 4');
    expect(r.answer).toBe('x \\ge -6');
    expect(r.steps.map((s) => s.latex)).toEqual(['2x + 2 \\ge x - 4', 'x + 2 \\ge -4', 'x \\ge -6', 'x \\ge -6']);
  });

  it('flips the sign when dividing by a negative and flags it', () => {
    const r = solve('5 - 2x > 1');
    expect(r.answer).toBe('x < 2');
    const flip = r.steps.find((s) => s.tone === 'warning');
    expect(flip?.title).toMatch(/flip/);
    expect(flip?.latex).toBe('x < 2');
    expect(flip?.operation).toBe('\\div (-2)');
  });

  it('flips when multiplying by -1', () => {
    const r = solve('-x <= 3');
    expect(r.answer).toBe('x \\ge -3');
    expect(r.steps[0].tone).toBe('warning');
    expect(r.steps[0].title).toMatch(/Multiply both sides by \$-1\$/);
  });

  it('gives exact fractional answers', () => {
    expect(solve('3x > 5').answer).toBe('x > \\frac{5}{3}');
    expect(solve('6x <= -4').answer).toBe('x \\le -\\frac{2}{3}');
  });

  it('keeps decimals when the question uses them', () => {
    expect(solve('0.5x + 1 > 3').answer).toBe('x > 4');
    expect(solve('2x < 5.5').answer).toBe('x < 2.75');
    expect(solve('3x < 1.5').steps[0].title).toBe('Divide both sides by $3$');
  });

  it('swaps sides when the letter is only on the right', () => {
    const r = solve('10 > 3x - 5');
    expect(r.steps[0].latex).toBe('3x - 5 < 10');
    expect(r.steps[0].tone).toBe('key');
    expect(r.answer).toBe('x < 5');
  });

  it('collects letters on the left even when that makes the coefficient negative', () => {
    const r = solve('x + 3 > 4x - 6');
    expect(r.answer).toBe('x < 3');
    expect(r.steps.some((s) => s.tone === 'warning')).toBe(true);
  });

  it('clears fractions', () => {
    const r = solve('(x + 3)/4 > 2');
    expect(r.steps[0].title).toBe('Multiply both sides by $4$');
    expect(r.steps[0].latex).toBe('x + 3 > 8');
    expect(r.answer).toBe('x > 5');

    const s = solve('x/2 + x/3 >= 5');
    expect(s.steps[0].latex).toBe('3x + 2x \\ge 30');
    expect(s.answer).toBe('x \\ge 6');

    const t = solve('(x + 1)/2 < x/3');
    expect(t.steps[0].latex).toBe('3\\left(x + 1\\right) < 2x');
    expect(t.answer).toBe('x < -3');
  });

  it('expands negative brackets', () => {
    const r = solve('3 - 2(x - 5) <= 1');
    expect(r.steps[0].latex).toBe('3 - 2x + 10 \\le 1');
    expect(r.steps[1].latex).toBe('-2x + 13 \\le 1');
    expect(r.answer).toBe('x \\ge 6');
  });

  it('handles letters that cancel', () => {
    expect(solve('2x + 1 < 2x + 3').set).toEqual({ kind: 'interval', lower: null, upper: null });
    expect(solve('2x + 3 < 2x + 1').set.kind).toBe('empty');
  });

  it('accepts other letters', () => {
    expect(solve('4n + 1 >= 9').answer).toBe('n \\ge 2');
  });

  it('treats an already-solved inequality as solved', () => {
    const r = solve('x > 3');
    expect(r.steps).toHaveLength(1);
    expect(r.answer).toBe('x > 3');
  });

  it('agrees with brute-force checking on many inequalities', () => {
    const cases = ['3x - 5 < 10', '2(x + 1) >= x - 4', '5 - 2x > 1', '7 - 3(2 - x) <= 4x', '(2x - 1)/3 > x + 1', '-4x + 2 >= -x - 7'];
    const fns: Record<string, (x: number) => boolean> = {
      '3x - 5 < 10': (x) => 3 * x - 5 < 10,
      '2(x + 1) >= x - 4': (x) => 2 * (x + 1) >= x - 4,
      '5 - 2x > 1': (x) => 5 - 2 * x > 1,
      '7 - 3(2 - x) <= 4x': (x) => 7 - 3 * (2 - x) <= 4 * x,
      '(2x - 1)/3 > x + 1': (x) => (2 * x - 1) / 3 > x + 1,
      '-4x + 2 >= -x - 7': (x) => -4 * x + 2 >= -x - 7,
    };
    for (const c of cases) {
      const r = solve(c);
      for (let x = -20; x <= 20; x += 0.25) {
        const { set } = r;
        let inSet = set.kind !== 'empty';
        if (set.kind === 'interval') {
          const lo = set.lower, up = set.upper;
          if (lo) inSet &&= lo.inclusive ? x >= lo.value.toNumber() : x > lo.value.toNumber();
          if (up) inSet &&= up.inclusive ? x <= up.value.toNumber() : x < up.value.toNumber();
        }
        expect(inSet, `${c} at x=${x}`).toBe(fns[c](x));
      }
    }
  });
});

describe('linear equations', () => {
  it('solves without flipping', () => {
    const r = solve('5 - 2x = 1');
    expect(r.kind).toBe('equation');
    expect(r.answer).toBe('x = 2');
    expect(r.steps.some((s) => s.tone === 'warning')).toBe(false);
  });
  it('handles brackets and letters on both sides', () => {
    expect(solve('3(x - 2) = x + 4').answer).toBe('x = 5');
    expect(solve('x/3 + 1 = 5').answer).toBe('x = 12');
  });
});

describe('animation frames', () => {
  it('starts from the question as tokens', () => {
    const r = solve('3x - 5 < 10');
    expect(r.start.map((t) => t.tex)).toEqual(['3x', '- 5', '<', '10']);
  });
  it('adds to both sides, cancels, then simplifies, keeping ids', () => {
    const r = solve('3x - 5 < 10');
    const [f1, f2, f3] = r.steps[0].frames!;
    expect(f1.map((t) => t.tex)).toEqual(['3x', '- 5', '+ 5', '<', '10', '+ 5']);
    expect(f1.filter((t) => t.tone === 'new')).toHaveLength(2);
    expect(f2.filter((t) => t.tone === 'cancel').map((t) => t.tex)).toEqual(['- 5', '+ 5']);
    expect(f2.filter((t) => t.tone === 'merge').map((t) => t.tex)).toEqual(['10', '+ 5']);
    expect(f3.map((t) => t.tex)).toEqual(['3x', '<', '15']);
    // "15" is the same token as the original "10", so it morphs in place
    expect(f3[2].id).toBe(r.start[3].id);
    expect(f3[0].id).toBe(r.start[0].id);
  });
  it('shows division as fractions and flags the flip', () => {
    const r = solve('-2x > 4');
    const [f1, f2] = r.steps[0].frames!;
    expect(f1.map((t) => t.tex)).toEqual(['\\frac{-2x}{-2}', '>', '\\frac{4}{-2}']);
    expect(f1[1].tone).toBe('flip');
    expect(f2.map((t) => t.tex)).toEqual(['x', '<', '-2']);
  });
  it('swaps sides by moving the same tokens', () => {
    const r = solve('10 > 3x - 5');
    const ids = r.steps[0].frames![0].map((t) => t.id);
    expect(ids.slice(0, 2)).toEqual([r.start[2].id, r.start[3].id]);
  });
  it('collect like terms highlights then merges', () => {
    const r = solve('2x + 3 - x > 1');
    const [f1, f2] = r.steps[0].frames!;
    expect(f1.map((t) => t.tex)).toEqual(['2x', '- x', '+ 3', '>', '1']);
    expect(f1.filter((t) => t.tone === 'merge')).toHaveLength(2);
    expect(f2.map((t) => t.tex)).toEqual(['x', '+ 3', '>', '1']);
  });
});

describe('double inequalities', () => {
  it('solves -3 < 2x + 1 ≤ 7', () => {
    const r = solve('-3 < 2x + 1 <= 7');
    expect(r.kind).toBe('double');
    expect(r.steps.map((s) => s.latex)).toEqual(['-4 < 2x \\le 6', '-2 < x \\le 3', '-2 < x \\le 3']);
    expect(r.steps[0].title).toBe('Subtract $1$ from all three parts');
  });

  it('does not call a reorder "collect like terms"', () => {
    expect(titles('-3 < 1 - 2x <= 7')).not.toContain('Collect like terms');
    expect(titles('5 - 2x > 1')).not.toContain('Collect like terms');
    expect(titles('2x + 3 - x > 1')).toContain('Collect like terms');
  });

  it('flips both signs and reorders when dividing by a negative', () => {
    const r = solve('-3 < 1 - 2x <= 7');
    expect(r.answer).toBe('-3 \\le x < 2');
    const titles = r.steps.map((s) => s.title);
    expect(titles).toContain('Divide all three parts by $-2$ and flip the signs');
    expect(titles).toContain('Write it in ascending order');
    expect(r.steps.find((s) => s.tone === 'warning')?.latex).toBe('2 > x \\ge -3');
  });

  it('rewrites descending double inequalities', () => {
    const r = solve('7 >= 2x + 1 > -3');
    expect(r.steps[0].latex).toBe('-3 < 2x + 1 \\le 7');
    expect(r.answer).toBe('-2 < x \\le 3');
  });

  it('detects impossible double inequalities', () => {
    expect(solve('5 < 2x + 1 < 3').set.kind).toBe('empty');
  });

  it('clears fractions in all three parts', () => {
    const r = solve('1 < x/2 <= 3');
    expect(r.steps[0].latex).toBe('2 < x \\le 6');
    expect(r.answer).toBe('2 < x \\le 6');
  });
});

describe('input validation', () => {
  const err = (s: string) => {
    try {
      solve(s);
    } catch (e) {
      expect(e).toBeInstanceOf(InequalityError);
      return (e as Error).message;
    }
    throw new Error(`expected "${s}" to fail`);
  };
  it('explains what is wrong', () => {
    expect(err('3x + 1')).toMatch(/Add a sign/);
    expect(err('x^2 = 4')).toMatch(/quadratic/);
    expect(err('1 = x < 3')).toMatch(/double/);
    expect(err('5 > 3')).toMatch(/no letter/);
    expect(err('x + y > 3')).toMatch(/graph/);
    expect(err('x^2 > 4')).toMatch(/not linear/);
    expect(err('-3 < x > 2')).toMatch(/same way/);
    expect(err('x < 2x + 1 < 5')).toMatch(/middle/);
    expect(err('2(x + 1 > 3')).toMatch(/parenthesis/);
  });
});
