import { Body, Equator, Horizon, Illumination, Observer, SearchAltitude, SearchRiseSet } from 'astronomy-engine';
import { PLANETS } from './ask';
import type { Planet } from './ask';

/** In degrees: how far up, and which way round from north. */
export interface Look { up: number; way: number }
export interface Spot { latitude: number; longitude: number }
const seen = (s: Spot) => new Observer(s.latitude, s.longitude, 0);
function look(body: Body, at: Date, o: Observer): Look {
  const e = Equator(body, at, o, true, true);
  const h = Horizon(at, o, e.ra, e.dec, 'normal');
  return { up: h.altitude, way: h.azimuth };
}
const WAYS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
export const wayName = (deg: number) => WAYS[Math.round(deg / 45) % 8];
export const highName = (up: number) => (up < 20 ? 'low' : up < 50 ? 'halfway up' : up < 75 ? 'high' : 'nearly overhead');

/** When it's dark enough to look: the night that's going on, or else the next one. Null where the sun won't set. */
export function nightOf(now: Date, s: Spot): { from: Date; to: Date } | null {
  const o = seen(s);
  const dark = (at: Date) => look(Body.Sun, at, o).up < -6;
  const end = (from: Date) => SearchAltitude(Body.Sun, o, +1, from, 2, -6)?.date ?? null;
  if (dark(now)) {
    const began = SearchAltitude(Body.Sun, o, -1, new Date(now.getTime() - 86_400_000), 1, -6)?.date ?? now;
    const to = end(now);
    return to && { from: began, to };
  }
  const from = SearchAltitude(Body.Sun, o, -1, now, 1, -6)?.date;
  const to = from && end(from);
  return from && to ? { from, to } : null;
}

export interface Sight {
  name: Planet | 'Moon';
  /** Lower is brighter. */
  bright: number;
  /** When it's up in the dark, and when it's highest. Null if it's not tonight. */
  out: { from: Date; to: Date; best: Date; look: Look } | null;
}
const STEP = 10 * 60_000;
/** Everything worth looking for tonight, in the order it can be seen. */
export function sights(night: { from: Date; to: Date }, s: Spot): Sight[] {
  const o = seen(s);
  return ([...PLANETS, 'Moon'] as const)
    .map((name): Sight => {
      const body = Body[name];
      let out: Sight['out'] = null;
      for (let t = night.from.getTime(); t <= night.to.getTime(); t += STEP) {
        const at = new Date(t);
        const l = look(body, at, o);
        // Any lower and it's behind houses and trees
        if (l.up < 8) continue;
        if (!out) out = { from: at, to: at, best: at, look: l };
        else {
          out.to = at;
          if (l.up > out.look.up) [out.best, out.look] = [at, l];
        }
      }
      return { name, bright: Illumination(body, night.from).mag, out };
    })
    .sort((a, b) => (a.out?.from.getTime() ?? Infinity) - (b.out?.from.getTime() ?? Infinity) || a.bright - b.bright);
}
/** Name, how far round the sky in hours, how far up from its equator in degrees, and how bright. */
const STARS: [string, number, number, number][] = [
  ['Sirius', 6.752, -16.72, -1.46], ['Canopus', 6.4, -52.7, -0.74], ['Arcturus', 14.261, 19.18, -0.05], ['Vega', 18.616, 38.78, 0.03], ['Capella', 5.278, 46, 0.08], ['Rigel', 5.242, -8.2, 0.13], ['Procyon', 7.655, 5.22, 0.34], ['Betelgeuse', 5.919, 7.41, 0.5], ['Altair', 19.846, 8.87, 0.76], ['Aldebaran', 4.599, 16.51, 0.86], ['Antares', 16.49, -26.43, 0.96], ['Spica', 13.42, -11.16, 0.97], ['Pollux', 7.755, 28.03, 1.14], ['Fomalhaut', 22.961, -29.62, 1.16], ['Deneb', 20.69, 45.28, 1.25], ['Regulus', 10.139, 11.97, 1.4], ['Castor', 7.577, 31.89, 1.58], ['Polaris', 2.53, 89.26, 1.98],
  // Without names: Orion's belt and corners, the Big Dipper, Cassiopeia, the Pleiades
  ['', 5.603, -1.2, 1.69], ['', 5.679, -1.94, 1.74], ['', 5.533, -0.3, 2.23], ['', 5.418, 6.35, 1.64], ['', 5.796, -9.67, 2.06],
  ['', 11.062, 61.75, 1.79], ['', 11.031, 56.38, 2.37], ['', 11.897, 53.69, 2.44], ['', 12.257, 57.03, 3.31], ['', 12.9, 55.96, 1.77], ['', 13.399, 54.93, 2.23], ['', 13.792, 49.31, 1.86],
  ['', 0.153, 59.15, 2.27], ['', 0.675, 56.54, 2.24], ['', 0.945, 60.72, 2.47], ['', 1.43, 60.24, 2.68], ['', 1.907, 63.67, 3.38], ['', 3.79, 24.11, 2.87],
];
/** The stars that make each shape, by their place in the list above. */
export const LINES: [number, number][] = [[7, 21], [7, 19], [21, 20], [20, 18], [18, 19], [20, 5], [19, 22], [23, 24], [24, 25], [25, 26], [26, 23], [26, 27], [27, 28], [28, 29], [30, 31], [31, 32], [32, 33], [33, 34]];
export interface Dot extends Look { name: string; bright: number; planet: boolean }
export function skyAt(at: Date, s: Spot): { stars: Dot[]; planets: Dot[]; sun: number } {
  const o = seen(s);
  return {
    stars: STARS.map(([name, ra, dec, bright]) => { const h = Horizon(at, o, ra, dec, 'normal'); return { name, bright, up: h.altitude, way: h.azimuth, planet: false }; }),
    planets: ([...PLANETS, 'Moon'] as const).map((name) => ({ name, bright: Illumination(Body[name], at).mag, planet: true, ...look(Body[name], at, o) })),
    sun: look(Body.Sun, at, o).up,
  };
}
/** When something next comes up or goes down. */
export const nextRise = (name: Planet, now: Date, s: Spot) => SearchRiseSet(Body[name], seen(s), +1, now, 2)?.date ?? null;
