import { dateOf } from '@/core/log';
import { LOCALE } from '@/core/region';
import { minutesText } from '@/core/studied';
import { headline } from './week';
import type { Week } from './week';

export const range = (w: Week) => `${dateOf(w.from).toLocaleDateString(LOCALE, { month: 'short', day: 'numeric' })} – ${dateOf(w.to).toLocaleDateString(LOCALE, { month: 'short', day: 'numeric' })}`;
/** What goes on the picture. Money never does: it's for showing people. */
export function brags(w: Week, teams: string[]): { big: string; small: string }[] {
  return [
    w.habits && { big: `${w.habits.done}/${w.habits.due}`, small: 'habits kept' },
    w.habits?.best && { big: `${w.habits.best.n} ${w.habits.best.weeks ? 'weeks' : 'days'}`, small: `in a row: ${w.habits.best.name}` },
    w.minutes >= 1 && { big: minutesText(w.minutes), small: 'studying' },
    w.answers && { big: `${Math.round((w.answers.right / w.answers.of) * 100)}%`, small: `right, out of ${w.answers.of}` },
    w.homework > 0 && { big: String(w.homework), small: w.homework === 1 ? 'thing handed in' : 'things finished' },
    ...teams.map((t) => ({ big: t.slice(0, t.indexOf(' ')), small: t.slice(t.indexOf(' ') + 1) })),
  ].filter((x) => !!x).slice(0, 6);
}
/** Draws the card in the colors the page is in. */
export async function drawWeek(w: Week, teams: string[]): Promise<Blob | null> {
  await document.fonts.ready;
  const [W, H] = [1080, 1350];
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = canvas.getContext('2d')!;
  const css = getComputedStyle(document.documentElement);
  const ink = (v: string) => css.getPropertyValue(v).trim();
  const font = (size: number, weight = 600) => void (g.font = `${weight} ${size}px "Inter Variable", system-ui, sans-serif`);
  const fit = (text: string, size: number, most: number, weight = 600) => {
    for (let s = size; ; s -= 2) {
      font(s, weight);
      if (g.measureText(text).width <= most || s < 24) return;
    }
  };
  g.fillStyle = ink('--bg');
  g.fillRect(0, 0, W, H);
  for (const [x, y, color] of [[120, 60, ink('--accent')], [980, 1290, ink('--good')]] as const) {
    const glow = g.createRadialGradient(x, y, 0, x, y, 760);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'transparent');
    g.globalAlpha = 0.22;
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);
  }
  g.globalAlpha = 1;
  const PAD = 84;
  g.fillStyle = ink('--muted');
  font(36, 500);
  g.fillText(range(w), PAD, 140);
  g.fillStyle = ink('--fg');
  fit(headline(w), 92, W - PAD * 2, 700);
  g.fillText(headline(w), PAD, 246);
  const all = brags(w, teams);
  const cols = all.length > 1 ? 2 : 1;
  const [gap, cw] = [28, (W - PAD * 2 - (cols - 1) * 28) / cols];
  all.forEach((b, i) => {
    const [x, y] = [PAD + (i % cols) * (cw + gap), 320 + Math.floor(i / cols) * 232];
    g.fillStyle = ink('--surface');
    g.strokeStyle = ink('--line');
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(x, y, cw, 204, 40);
    g.fill();
    g.stroke();
    g.fillStyle = ink('--fg');
    fit(b.big, 76, cw - 72, 700);
    g.fillText(b.big, x + 36, y + 110);
    g.fillStyle = ink('--muted');
    fit(b.small, 32, cw - 72, 500);
    g.fillText(b.small, x + 36, y + 162);
  });
  const top = Math.max(...w.daily);
  if (top > 0) {
    const [y, h, bw] = [1172, 130, (W - PAD * 2 - 6 * 20) / 7];
    w.daily.forEach((n, i) => {
      const x = PAD + i * (bw + 20);
      const tall = Math.max(10, (n / top) * h);
      g.fillStyle = n ? ink('--accent') : ink('--line');
      g.beginPath();
      g.roundRect(x, y - tall, bw, tall, [12, 12, 0, 0]);
      g.fill();
      g.fillStyle = ink('--muted');
      font(28, 500);
      g.textAlign = 'center';
      g.fillText(dateOf(w.from + i).toLocaleDateString(LOCALE, { weekday: 'short' }), x + bw / 2, y + 42);
      g.textAlign = 'left';
    });
  }
  g.fillStyle = ink('--muted');
  font(34, 600);
  g.fillText('Asyou', PAD, H - 56);
  font(28, 500);
  g.textAlign = 'right';
  g.fillText('asyou.vercel.app', W - PAD, H - 56);
  return new Promise((done) => canvas.toBlob(done, 'image/png'));
}
