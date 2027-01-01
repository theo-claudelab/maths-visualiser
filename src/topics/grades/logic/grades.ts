export type GradesQuery = { kind: 'final'; now: number; weight: number; want: number } | { kind: 'gpa' } | { kind: 'score'; got: number; of: number };
export const needed = (now: number, weight: number, want: number) => (want - now * (1 - weight / 100)) / (weight / 100);
/** The usual American scale. */
export const LETTERS: [string, number, number][] = [['A+', 97, 4], ['A', 93, 4], ['A-', 90, 3.7], ['B+', 87, 3.3], ['B', 83, 3], ['B-', 80, 2.7], ['C+', 77, 2.3], ['C', 73, 2], ['C-', 70, 1.7], ['D+', 67, 1.3], ['D', 63, 1], ['D-', 60, 0.7], ['F', 0, 0]];
export const letterOf = (percent: number) => LETTERS.find(([, from]) => Math.round(percent) >= from) ?? LETTERS.at(-1)!;
export const finalQuestion = (q: { now: number; weight: number; want: number }) => `final worth ${q.weight}%, I have ${q.now}%, want ${q.want}%`;
export function gpaOf(rows: { grade: string; credits: number }[], weighted: number[] = []) {
  const credits = rows.reduce((n, r) => n + r.credits, 0);
  return credits ? rows.reduce((n, r, i) => n + ((LETTERS.find(([l]) => l === r.grade)?.[2] ?? 0) + (weighted[i] ?? 0)) * r.credits, 0) / credits : 0;
}
export function readGrades(input: string): GradesQuery | null {
  const s = input.trim().toLowerCase().replace(/[?.!]+$/, '').replace(/\s+/g, ' ');
  if (/^(?:gpa(?: calculator)?|(?:work out |calculate )?my gpa)$/.test(s)) return { kind: 'gpa' };
  const score = /^(?:what (?:grade|letter grade) is |grade for |grade )?(\d+(?:\.\d+)?) ?(?:\/|out of) ?(\d+(?:\.\d+)?)(?: as a (?:letter )?grade)?$/.exec(s);
  if (score && /grade/.test(s) && Number(score[2]) > 0) return { kind: 'score', got: Number(score[1]), of: Number(score[2]) };
  const letter = /^(?:what (?:letter )?grade is (?:an? )?|letter grade (?:for )?)(\d+(?:\.\d+)?)%?$/.exec(s);
  if (letter) return { kind: 'score', got: Number(letter[1]), of: 100 };
  if (/^(?:what (?:grade |score |mark )?do i need (?:to get )?(?:on|in) (?:my|the) final(?: exam)?|final (?:grade|exam)(?: grade)? calculator|grade calculator)$/.test(s)) return { kind: 'final', now: 85, weight: 20, want: 86 };
  const m = /^final (?:exam )?(?:is )?worth (\d+(?:\.\d+)?)%?,? i(?:'m| have| am)(?: at| on)? (?:an? )?(\d+(?:\.\d+)?)%?,?(?: and)?(?: i)? want (?:an? )?(\d+(?:\.\d+)?)%?$/.exec(s);
  if (!m) return null;
  const [weight, now, want] = m.slice(1).map(Number);
  return weight > 0 && weight <= 100 ? { kind: 'final', weight, now, want } : null;
}
