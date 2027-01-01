import { degreesToRadians, ecfToLookAngles, eciToEcf, eciToGeodetic, degreesLat, degreesLong, gstime, jday, propagate, sunPos, twoline2satrec } from 'satellite.js';
import type { SatRec } from 'satellite.js';
import { getJson } from '@/core/live/useRemote';
import { storedList } from '@/core/stored';
import type { Look, Spot } from './sky';

const kept = storedList<{ lines: [string, string]; at: number }>('station', []);
/** The space station's orbit, as the two lines of numbers everyone uses for it. New ones come out every day. */
export async function fetchOrbit(signal: AbortSignal): Promise<[string, string]> {
  // It can take seconds to answer, and one from earlier today is as good
  const had = kept.get()[0];
  if (had && Math.abs(Date.now() - had.at) < 12 * 3_600_000) return had.lines;
  const r = await getJson<{ line1: string; line2: string }>('https://api.wheretheiss.at/v1/satellites/25544/tles', signal);
  const lines: [string, string] = [r.line1, r.line2];
  kept.set([{ lines, at: Date.now() }]);
  return lines;
}
export interface Pass { from: Date; to: Date; top: Date; start: Look; peak: Look; end: Look }
const AU = 149_597_870.7;
const EARTH = 6378;
/** Whether the Earth's between it and the sun: on the far side, and nearer the middle of the shadow than the Earth is wide. */
function shaded(sun: number[], p: number[]): boolean {
  const far = Math.hypot(...sun);
  const along = (p[0] * sun[0] + p[1] * sun[1] + p[2] * sun[2]) / far;
  return along < 0 && Math.sqrt(Math.max(0, p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - along * along)) < EARTH;
}
interface At extends Look { lit: boolean; dark: boolean }
function at(rec: SatRec, t: Date, s: Spot): At | null {
  const p = propagate(rec, t);
  if (!p || typeof p.position === 'boolean') return null;
  const home = { latitude: degreesToRadians(s.latitude), longitude: degreesToRadians(s.longitude), height: 0 };
  const g = gstime(t);
  const a = ecfToLookAngles(home, eciToEcf(p.position, g));
  const { rsun } = sunPos(jday(t));
  const sun = ecfToLookAngles(home, eciToEcf({ x: rsun[0] * AU, y: rsun[1] * AU, z: rsun[2] * AU }, g));
  const deg = 180 / Math.PI;
  // You can only see it with the sun on it and your own sky dark
  return { up: a.elevation * deg, way: (((a.azimuth * deg) % 360) + 360) % 360, lit: !shaded(rsun, [p.position.x, p.position.y, p.position.z]), dark: sun.elevation * deg < -6 };
}
/** Times it goes over where you could see it, for the next few days. */
export function passes(lines: [string, string], s: Spot, now: Date, days = 7): Pass[] {
  const rec = twoline2satrec(...lines);
  const out: Pass[] = [];
  let run: { t: Date; l: Look }[] = [];
  const close = () => {
    const top = run.reduce((a, b) => (b.l.up > a.l.up ? b : a), run[0]);
    // A low or very short one isn't worth going outside for
    if (run.length > 6 && top.l.up >= 20) out.push({ from: run[0].t, to: run.at(-1)!.t, top: top.t, start: run[0].l, peak: top.l, end: run.at(-1)!.l });
    run = [];
  };
  for (let t = now.getTime(); t < now.getTime() + days * 86_400_000; ) {
    const p = at(rec, new Date(t), s);
    const seen = p && p.up >= 10 && p.lit && p.dark;
    if (seen) run.push({ t: new Date(t), l: { up: p.up, way: p.way } });
    else if (run.length) close();
    // It takes minutes to cross the sky, so there's no need to look closely while it's well down
    t += p && p.up > 0 ? 10_000 : p && p.up > -20 ? 30_000 : 120_000;
  }
  if (run.length) close();
  return out;
}
/** What it's over right now. */
export function over(lines: [string, string], now: Date): { lat: number; lon: number } | null {
  const p = propagate(twoline2satrec(...lines), now);
  if (!p || typeof p.position === 'boolean') return null;
  const g = eciToGeodetic(p.position, gstime(now));
  return { lat: degreesLat(g.latitude), lon: degreesLong(g.longitude) };
}
