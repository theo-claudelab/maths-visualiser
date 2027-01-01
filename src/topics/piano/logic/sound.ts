import { hzOf } from '@/topics/tuner/logic/pitch';

let ctx: AudioContext | null = null;
let out: AudioNode | null = null;
/** Plays a note, and returns what to call when the key's let go. */
export function strike(note: number, loud = 0.5, seconds = 3): () => void {
  if (!ctx) {
    ctx = new AudioContext();
    // Keeps a handful of notes at once from crackling
    const c = ctx.createDynamicsCompressor();
    c.connect(ctx.destination);
    out = c;
  }
  if (ctx.state !== 'running') void ctx.resume();
  const at = ctx.currentTime;
  const hz = hzOf(note);
  const vol = ctx.createGain();
  const last = seconds * (note < 55 ? 1.4 : 1);
  vol.gain.setValueAtTime(0, at);
  vol.gain.linearRampToValueAtTime(loud * 0.5, at + 0.006);
  vol.gain.exponentialRampToValueAtTime(loud * 0.17, at + 0.35);
  vol.gain.exponentialRampToValueAtTime(0.0008, at + last);
  vol.connect(out!);
  // A string's overtones get quieter the higher they are
  const voices = [1, 0.42, 0.2, 0.09, 0.05].filter((_, i) => hz * (i + 1) < 9000).map((v, i) => {
    const o = ctx!.createOscillator();
    const g = ctx!.createGain();
    o.frequency.value = hz * (i + 1) * (1 + 0.0002 * i * i);
    g.gain.value = v;
    o.connect(g).connect(vol);
    o.start(at);
    o.stop(at + last);
    return o;
  });
  return () => {
    const now = ctx!.currentTime;
    vol.gain.cancelAndHoldAtTime?.(now);
    vol.gain.setTargetAtTime(0, now, 0.09);
    for (const o of voices) try { o.stop(now + 0.6); } catch { /* over already */ }
  };
}
