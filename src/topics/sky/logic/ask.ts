export interface SkyQuery { about: 'sky' | 'station'; place: string | null; /** One planet to find. */ planet: Planet | null }
export const PLANETS = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'] as const;
export type Planet = (typeof PLANETS)[number];
export function readSky(input: string): SkyQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/’/g, "'").replace(/\s+/g, ' ');
  const WHEN = '(?: (?:tonight|now|right now|today|this evening|this week|next|from here|in the sky|overhead|over me|above me))*';
  const IN = '(?: (?:in|from|over|at|near) (?!the sky)(.{2,40}?))?';
  let m = new RegExp(`^(?:when (?:can i see|will|is|does|do i see) |where(?:'s| is) |see |spot |track |next )?(?:the )?(?:(?:international )?space station|iss)(?: (?:pass(?:es|ing)?|tracker|location|visible|times?|fly(?:ing)? over|sightings?|overhead|be visible))*${WHEN}${IN}${WHEN}$`).exec(s);
  // "ISS" and "space station" by themselves could be for looking up
  if (m && !/^(?:the )?(?:international )?space station$/.test(s)) return { about: 'station', place: m[1] ?? null, planet: null };
  m = new RegExp(`^(?:what|which) (?:planets?|stars?)(?: (?:can i see|are (?:visible|out|up)|is (?:visible|out|up)|can (?:you|we) see|to see))${WHEN}${IN}${WHEN}$`).exec(s) ?? new RegExp(`^(?:the )?(?:(?:planets|stars)(?: visible| out)?(?: tonight| now| in the sky| this evening)+|(?:night|tonight's) sky|stargazing|sky (?:tonight|map)|star map|what(?:'s| is) (?:(?:up )?in the (?:night )?sky|that bright star))(?: tonight)?${IN}(?: tonight)?$`).exec(s);
  if (m) return { about: 'sky', place: m[1] ?? null, planet: null };
  m = new RegExp(`^(?:where(?:'s| is)|can i see|when can i see|how (?:do i|to) (?:find|see)|find|is|see) (mercury|venus|mars|jupiter|saturn)(?: (?:visible|out|up))?${WHEN}$`).exec(s) ?? /^(mercury|venus|mars|jupiter|saturn) tonight$/.exec(s);
  return m && !/^(?:find|is|see|how to see) \w+$/.test(s) ? { about: 'sky', place: null, planet: PLANETS.find((p) => p.toLowerCase() === m![1])! } : null;
}
