import { dealChips } from './curl';
import { keep, paceTo } from './pace';
import { burst, keepStars } from './StarField';

/**
 * The opening: the A draws itself in the middle of the screen, its bar turns into a typing cursor and types out the
 * rest of the name, the name flies up to its place, and everything else arrives one piece after another.
 *
 * index.html draws the A, before any of this has downloaded, and hides the page while <html> has the class "intro".
 * Things marked data-in then arrive in the order they're in on the page, all on one clock. A key or a tap finishes
 * it there and then, and with reduced motion it doesn't happen at all.
 */
export const introducing = typeof document !== 'undefined' && document.documentElement.classList.contains('intro');
const POP = 'cubic-bezier(.2,1.5,.4,1)';
const OUT = 'cubic-bezier(.16,1,.3,1)';

/** What turns over when the spelling changes, and how long after the switch is pressed the change gets there. */
function flipping(x: number, y: number) {
  return [...document.querySelectorAll<HTMLElement>("[data-in]:not([data-in='bar'], [data-in='stay']), [data-turns]")].map((el) => {
    const r = el.getBoundingClientRect();
    return { el, after: Math.min(330, Math.hypot(r.left + r.width / 2 - x, Math.min(r.top + r.height / 2, innerHeight) - y) * 0.3) };
  });
}
/** The strip of topics is drawn from where its chips are on screen, so it can only fade. */
const turning = (el: HTMLElement, frames: Keyframe[]) => (el.dataset.in === 'chips' ? frames.map(({ opacity }) => ({ opacity })) : frames);
const AWAY: Keyframe[] = [{ transform: 'perspective(600px) rotateX(0)', opacity: 1 }, { transform: 'perspective(600px) rotateX(88deg)', opacity: 0 }];
const BACK: Keyframe[] = [{ transform: 'perspective(600px) rotateX(-88deg)', opacity: 0 }, { transform: 'perspective(600px) rotateX(0)', opacity: 1 }];
/** (Not for long if the page is in the background, where there aren't any) */
const frame = () => new Promise((r) => (requestAnimationFrame(r), setTimeout(r, 100)));
/** Turns every piece of the page over, nearest the switch first. The page then starts again and turns them back. */
export async function flipAway(x: number, y: number) {
  keep('flip-from', { x, y });
  paceTo(0, 480);
  const all = flipping(x, y);
  await Promise.allSettled(all.map(({ el, after }) => el.animate(turning(el, AWAY), { delay: after, duration: 190, easing: 'ease-in', fill: 'both' }).finished));
  // The flag has to land, and be drawn there: what's on screen now is what stays up while the page starts again
  const stay = [...document.querySelectorAll("[data-in='stay']")].flatMap((el) => el.getAnimations({ subtree: true }));
  await Promise.race([Promise.allSettled(stay.map((a) => a.finished)), new Promise((r) => setTimeout(r, 400))]);
  for (const { el } of all) el.toggleAttribute('data-gone', true);
  await frame();
  await frame();
  keepStill();
}
/**
 * A still of what's left on screen (the search bar, the switches, the stars). index.html puts it up before anything
 * else has loaded, so starting the page again never shows an empty one.
 */
function keepStill() {
  const root = document.getElementById('root');
  if (!root) return;
  try {
    const sky = keepStars();
    dispatchEvent(new Event('flip-away')); // the time of year's pieces put themselves by too
    const still = root.cloneNode(true) as HTMLElement;
    // The bar stays lit if you were in it
    const lit = document.activeElement?.closest<HTMLElement>('[class*="focus-within:ring"]');
    if (lit) {
      const { borderColor, boxShadow } = getComputedStyle(lit);
      Object.assign(still.querySelectorAll<HTMLElement>('*')[[...root.querySelectorAll('*')].indexOf(lit)].style, { borderColor, boxShadow });
    }
    const drawn = [...root.querySelectorAll('canvas')];
    still.querySelectorAll('canvas').forEach((c, i) => {
      // The stars are drawn again from a list: a picture of them shows up late in Safari, so they'd blink
      if (c.closest('[data-gone], [data-stars]') || !drawn[i].width || !drawn[i].height) return;
      const img = new Image();
      img.decoding = 'sync';
      img.src = drawn[i].toDataURL();
      img.className = c.className;
      img.style.cssText = c.style.cssText;
      c.replaceWith(img);
    });
    const typed = root.querySelectorAll('input');
    still.querySelectorAll('input').forEach((x, i) => x.setAttribute('value', typed[i].value));
    // The colors behind everything carry on from where they'd got to
    const drift = document.getAnimations().find((a) => (a as CSSAnimation).animationName === 'drift');
    const at = Number(drift?.currentTime ?? 0) - Number(drift?.effect?.getTiming().delay ?? 0);
    sessionStorage.setItem('still', JSON.stringify({ html: still.innerHTML, sky, style: `${document.documentElement.style.cssText};--drift:${-Math.round(at)}ms` }));
  } catch {
    /* too big to keep: it starts again without one */
  }
  // Where it can, the browser keeps showing this page until the next one has something to show (and index.html says the same)
  document.head.append(Object.assign(document.createElement('style'), { textContent: '@view-transition { navigation: auto; }' }));
}
async function flipBack() {
  document.getElementById('splash')?.remove();
  let from = { x: innerWidth, y: 0 };
  try {
    from = JSON.parse(sessionStorage.getItem('flip-from') ?? '') as typeof from;
  } catch {
    /* from the corner */
  }
  // Until the page is really there: its pieces are up, and have been drawn
  for (let i = 0; i < 120 && !document.querySelector("[data-in='bar'] input"); i++) await frame();
  await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 400))]);
  await frame();
  // And it's over the work of starting, so nothing catches as the pieces turn: a few quick frames in a row, or near enough
  for (let quick = 0, last = performance.now(), end = last + 500; quick < 4 && last < end; ) {
    await frame();
    const t = performance.now();
    quick = t - last < 24 ? quick + 1 : 0;
    last = t;
  }
  paceTo(1, 900);
  for (const { el, after } of flipping(from.x, from.y)) el.animate(turning(el, BACK), { delay: after, duration: 420, easing: 'cubic-bezier(.2,1.3,.4,1)', fill: 'backwards' });
  // The still comes down in the same frame as the real thing shows
  document.documentElement.classList.remove('flip');
  document.getElementById('still')?.remove();
  setTimeout(() => document.documentElement.classList.remove('again'), 3000);
}

export async function playIntro() {
  const root = document.documentElement;
  if (root.classList.contains('flip')) return void flipBack();
  const splash = document.getElementById('splash');
  const all: Animation[] = [];
  let over = false;
  const finish = () => {
    if (over) return;
    over = true;
    root.classList.remove('intro', 'intro-on', 'landed');
    splash?.remove();
    for (const a of all) a.cancel();
    dealChips(null);
    window.removeEventListener('keydown', finish, true);
    window.removeEventListener('pointerdown', finish, true);
  };
  if (!introducing || !splash) return finish();
  window.addEventListener('keydown', finish, true);
  window.addEventListener('pointerdown', finish, true);
  try {
    // The page is up, the A has finished drawing, and the letters will be in the right font (within reason)
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    await Promise.all([
      wait(60),
      Promise.race([Promise.allSettled(splash.getAnimations({ subtree: true }).map((a) => a.finished)), wait(1200)]),
      Promise.race([document.fonts.load('600 48px "Inter Variable"', 'syou'), wait(700)]),
    ]);
    if (over) return;
    const run = (el: Element | null, frames: Keyframe[], delay: number, duration: number, easing = OUT) => {
      if (!el) return;
      const a = el.animate(frames, { delay, duration, easing, fill: 'both' });
      all.push(a);
      return a;
    };
    const word = splash.firstElementChild as HTMLElement;
    const mark = word.querySelector('svg')!;
    const bar = word.querySelector('rect')!;
    const letters = [...word.querySelectorAll<HTMLElement>('i')];
    for (const l of letters) l.style.display = 'inline-block';
    const box = (el: Element) => el.getBoundingClientRect();
    const [w, m] = [box(word), box(mark)];
    // The word starts with its A, not its middle, in the middle of the screen
    const off = w.left + w.width / 2 - (m.left + m.width / 2);

    // The bar stands up as a cursor and types: each letter lands as it goes by. (44 of the drawing's units are the A's width.)
    const unit = 44 / m.width;
    const TYPE = 110;
    const past = (el: Element) => (box(el).right + 4 - (m.left + m.width / 2)) * unit;
    const cursor = (x: number) => `translate(${x}px, -15px) rotate(90deg) scale(2.3, .55)`;
    const typing = 180 + letters.length * TYPE;
    const total = typing + 330;
    run(bar, [
      { transform: 'none', easing: 'cubic-bezier(.5,0,.2,1)' },
      { transform: cursor(27), offset: 180 / total, easing: OUT },
      ...letters.map((l, i) => ({ transform: cursor(past(l)), offset: (180 + (i + 1) * TYPE) / total, easing: i === letters.length - 1 ? 'cubic-bezier(.6,0,.2,1)' : OUT })),
      { transform: 'none' },
    ], 0, total, 'linear');
    letters.forEach((l, i) => run(l, [{ opacity: 0, transform: 'translateX(-.35em) scale(.4)', filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], 170 + i * TYPE, 340, POP));
    run(word, [{ transform: `translateX(${off}px)` }, { transform: 'none' }], 120, typing, 'cubic-bezier(.4,0,.2,1)');

    // The name flies to its place on the start page, or lifts away when there's an answer to show
    const fly = total - 60;
    const logo = document.querySelector<HTMLElement>('[data-logo]');
    const land = 620;
    if (logo) {
      // Lined up by the A, scaling about the middle of the screen
      const to = box(logo.querySelector('svg')!);
      const k = to.width / m.width;
      const o = box(splash);
      const shift = (a: 'left' | 'top', side: 'width' | 'height') => to[a] - (o[a] + o[side] / 2) - k * (m[a] - (o[a] + o[side] / 2));
      run(splash, [{ transform: 'none' }, { transform: `translate(${shift('left', 'width')}px, ${shift('top', 'height')}px) scale(${k})` }], fly, land, 'cubic-bezier(.6,0,.1,1)');
      run(splash, [{ opacity: 1 }, { opacity: 0 }], fly + land, 1);
      // It's put its feet down, so it can dress up (topics/season)
      void run(logo, [{ opacity: 0 }, { opacity: 1 }], fly + land, 1)?.finished.then(() => !over && root.classList.add('landed'), () => {});
    } else run(splash, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-22vh) scale(.6)', opacity: 0 }], fly, 480, 'cubic-bezier(.5,0,.6,1)');
    const wave = window.setTimeout(() => !over && burst(innerWidth / 2, innerHeight / 2), typing);

    // Then the rest, a piece at a time
    let at = fly + (logo ? 330 : 260);
    for (const el of document.querySelectorAll<HTMLElement>('[data-in]')) {
      const r = box(el);
      if (r.top > innerHeight || !r.width) continue;
      const kind = el.dataset.in;
      if (kind === 'word') {
        run(el, [{ opacity: 0, translate: '0 .7em', rotate: '7deg', filter: 'blur(8px)' }, { opacity: 1, translate: '0 0', rotate: '0deg', filter: 'blur(0)' }], at, 520);
        at += 55;
      } else if (kind === 'bar') {
        // Opens outwards from a cursor in the middle
        const glow = '0 0 34px 2px color-mix(in oklab, var(--cursor) 55%, transparent)';
        run(el, [
          { opacity: 0, clipPath: 'inset(32% 49.7% 32% 49.7% round 2rem)' },
          { opacity: 1, clipPath: 'inset(4% 49.5% 4% 49.5% round 2rem)', offset: 0.2, easing: 'cubic-bezier(.7,0,.1,1)' },
          { opacity: 1, clipPath: 'inset(0 0 0 0 round 1.5rem)', offset: 0.75 },
          { opacity: 1, clipPath: 'inset(-40px -40px -40px -40px round 3rem)' },
        ], at, 760, 'linear');
        run(el.firstElementChild?.firstElementChild ?? null, [{ borderColor: 'var(--cursor)', boxShadow: glow }, { borderColor: 'var(--cursor)', boxShadow: glow, offset: 0.55 }, {}], at, 1300, 'ease-out');
        at += 420;
      } else if (kind === 'tab') {
        run(el, [{ opacity: 0, translate: '0 -10px', scale: '.7' }, { opacity: 1, translate: '0 0', scale: '1' }], at, 420, POP);
        at += 32;
      } else if (kind === 'chips') {
        const dealt = at;
        run(el, [{ opacity: 0 }, { opacity: 1 }], dealt, 1);
        dealChips(performance.now() + dealt);
        at += 260;
      } else if (kind === 'tile') {
        run(el, [{ opacity: 0, translate: '0 46px', scale: '.72', filter: 'blur(10px)' }, { opacity: 1, translate: '0 0', scale: '1', filter: 'blur(0)' }], at, 640, 'cubic-bezier(.2,1.25,.35,1)');
        at += 85;
      } else {
        run(el, [{ opacity: 0, translate: '0 18px', scale: '.94' }, { opacity: 1, translate: '0 0', scale: '1' }], at, 480);
        at += 65;
      }
    }
    // Each piece now has its own animation holding it back
    root.classList.replace('intro', 'intro-on');
    await Promise.allSettled(all.map((a) => a.finished));
    clearTimeout(wave);
    await wait(1200); // the last chips
  } finally {
    finish();
  }
}
