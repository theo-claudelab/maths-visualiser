import { useEffect } from 'react';

/**
 * Bends a horizontal strip of chips as if it were printed on a drum: the middle faces you, and towards
 * each end it curls smoothly away, getting narrower, a little shorter and fainter. Every column of
 * pixels is placed separately, so text and edges bend instead of turning into flat facets.
 *
 * How: the real chips stay where they are (invisible, so tapping, scrolling and focus all still work),
 * and a canvas on top redraws them each frame, one thin vertical slice at a time, each slice moved to
 * where it would sit on the drum. (An SVG displacement filter would be neater, but Safari ignores it.)
 */

/** How far round the drum the edges of the view are (radians). */
const EDGE = 1.12;

/** For a column x across the view (seen pixels wide, inside a strip w wide), the drum's geometry there. */
function drum(w: number, seen: number) {
  const cx = w / 2;
  const R = seen / 2 / Math.sin(EDGE);
  const angleAt = (x: number) => Math.asin(Math.max(-1, Math.min(1, (x - cx) / R)));
  return {
    /** Where in the flat strip the column at x comes from. */
    source: (x: number) => cx + R * angleAt(x),
    /** Things further round look shorter… */
    squash: (x: number) => 0.8 + 0.2 * Math.cos(angleAt(x)),
    /** …and fade out as they turn side-on. */
    alpha: (x: number) => {
      const a = Math.max(0, Math.min(1, (Math.cos(angleAt(x)) - 0.42) / 0.4));
      return a * a * (3 - 2 * a);
    },
  };
}

/**
 * Where each chip is, measured from the strip's own box (so scrolling and the strip's offset in its
 * frame are already taken into account). The drawing and the tap-matching both use this, so they agree.
 */
function chipBoxes(strip: HTMLElement) {
  const s = strip.getBoundingClientRect();
  return [...strip.querySelectorAll<HTMLElement>('[data-topic]')].map((chip) => {
    const r = chip.getBoundingClientRect();
    return { chip, x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height };
  });
}

/** When the opening animation deals the chips out, one after another from the left. */
let deal: number | null = null;
let redraw = () => {};
export function dealChips(at: number | null) {
  deal = at;
  redraw();
}
/** How far through arriving the nth chip in view is. */
const dealt = (n: number, now: number) => (deal === null ? 1 : 1 - (1 - Math.max(0, Math.min(1, (now - deal - n * 60) / 480))) ** 4);

/** Draw the chips as they are now (colours, borders, text and glow from their live styles) onto a flat canvas. */
function paintFlat(strip: HTMLElement, ctx: CanvasRenderingContext2D, dpr: number) {
  const { width, height } = ctx.canvas;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  let n = 0;
  for (const { chip, x, y, w, h } of chipBoxes(strip)) {
    if (x + w < -40 || x > width / dpr + 40) continue;
    const css = getComputedStyle(chip);
    ctx.save();
    const p = dealt(n++, performance.now());
    if (p < 1) {
      // Slides in from further along, growing as it comes
      ctx.globalAlpha = p;
      ctx.translate(x + w / 2 + (1 - p) * 130, y + h / 2);
      ctx.scale(0.5 + p / 2, 0.5 + p / 2);
      ctx.translate(-x - w / 2, -y - h / 2);
    }
    ctx.beginPath();
    ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, h / 2);
    // The selected chip's soft purple glow
    if (css.boxShadow && css.boxShadow !== 'none') {
      // Tailwind puts invisible shadows first; use the first colour you can actually see
      const glow = [...css.boxShadow.matchAll(/rgba?\([^)]+\)|oklab\([^)]+\)|oklch\([^)]+\)|color\([^)]+\)|#[0-9a-f]+/gi)]
        .map((m) => m[0])
        .find((c) => !/[,/]\s*0\s*\)$/.test(c));
      if (glow) {
        // Canvas blur is in device pixels and ignores the scale, so size it for the screen; two passes for strength
        ctx.shadowColor = glow;
        ctx.shadowBlur = 14 * dpr;
        ctx.fillStyle = css.backgroundColor;
        ctx.fill();
      }
    }
    ctx.fillStyle = css.backgroundColor;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1;
    ctx.strokeStyle = css.borderTopColor;
    ctx.stroke();
    ctx.fillStyle = css.color;
    ctx.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(chip.textContent ?? '', x + w / 2, y + h / 2 + 0.5);
    ctx.restore();
  }
}

/** Curl the element (a horizontal scroller of [data-topic] chips), and send taps to what's drawn under the finger. */
export function useCurl(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    const frame = el?.parentElement;
    if (!el || !frame) return;
    const flat = document.createElement('canvas');
    const flatCtx = flat.getContext('2d');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!flatCtx || !ctx || !('roundRect' in flatCtx)) return;

    // Draw the strip wider than its frame, so there's real content to curl round the edges
    const saved = { margin: [el.style.marginLeft, el.style.marginRight], padding: [el.style.paddingLeft, el.style.paddingRight], frame: [frame.style.overflow, frame.style.position, frame.style.maskImage] };
    frame.style.overflow = 'hidden';
    // The drawing does its own fading at the ends
    frame.style.setProperty('mask-image', 'none');
    frame.style.setProperty('-webkit-mask-image', 'none');
    if (getComputedStyle(frame).position === 'static') frame.style.position = 'relative';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;';
    frame.append(canvas);
    // With reduced motion every change gets a tiny transition, and the new margins have to count straight away
    el.style.setProperty('transition', 'none', 'important');
    // The real chips stay put for tapping and focus, but the canvas does the drawing
    el.style.opacity = '0';

    let geometry = drum(1, 1);
    let spare = 0;
    let dpr = 1;
    let raf = 0;

    // Each frame: paint the chips flat, then copy them across one thin column at a time
    const draw = () => {
      raf = 0;
      paintFlat(el, flatCtx, dpr);
      const H = canvas.height;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, H);
      for (let px = 0; px < canvas.width; px++) {
        const x = px / dpr + spare; // in the strip's coordinates
        const a = geometry.alpha(x);
        if (a <= 0.003) continue;
        const k = geometry.squash(x);
        ctx.globalAlpha = a;
        ctx.drawImage(flat, geometry.source(x) * dpr, 0, 1, H, px, (H * (1 - k)) / 2, 1, H * k);
      }
      ctx.globalAlpha = 1;
    };
    // Chips fade their colours and glow in and out (CSS transitions). Keep redrawing every frame until
    // they've finished, otherwise the drawing would freeze on the first frame of the fade.
    let busyUntil = 0;
    const schedule = () => {
      raf ||= requestAnimationFrame(tick);
    };
    const tick = (now: number) => {
      draw();
      if (now < busyUntil || deal !== null) raf = requestAnimationFrame(tick);
    };
    const busy = (ms = 450) => {
      busyUntil = Math.max(busyUntil, performance.now() + ms);
      schedule();
    };

    redraw = schedule;

    const layout = () => {
      const seen = frame.clientWidth;
      spare = Math.ceil((seen / 2) * (EDGE / Math.sin(EDGE) - 1)) + 12;
      el.style.marginLeft = el.style.marginRight = `-${spare}px`;
      // Pad the ends so that, scrolled right to the start (or end), the first (or last) topic sits partly
      // round the curl: fading, but still easy to read. That's about 0.86 radians round the drum.
      const chips = el.querySelectorAll<HTMLElement>('[data-topic]');
      const at = (seen / 2 / Math.sin(EDGE)) * 0.86; // flat distance from the middle to that point
      const pad = (chip?: HTMLElement) => Math.max(8, Math.round(spare + seen / 2 - at - (chip?.offsetWidth ?? 0) / 2));
      el.style.paddingLeft = `${pad(chips[0])}px`;
      el.style.paddingRight = `${pad(chips[chips.length - 1])}px`;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const [w, h] = [el.clientWidth, el.clientHeight];
      flat.width = Math.round(w * dpr);
      flat.height = Math.round(h * dpr);
      canvas.width = Math.round(seen * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${seen}px`;
      canvas.style.height = `${h}px`;
      canvas.style.top = `${el.offsetTop}px`;
      geometry = drum(w, seen);
      draw();
    };

    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(frame);
    el.addEventListener('scroll', schedule, { passive: true });
    // Redraw when a chip changes (selected, opened, hovered)
    const mo = new MutationObserver(() => busy());
    mo.observe(el, { subtree: true, attributes: true, attributeFilter: ['class', 'aria-expanded', 'data-hover'], childList: true, characterData: true });
    const themes = new MutationObserver(() => busy());
    themes.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    // A transition starting anywhere in the strip (hover, select, open) keeps the drawing live until it ends
    const onTransition = (e: TransitionEvent) => busy(e.elapsedTime ? 100 : 500);
    el.addEventListener('transitionrun', onTransition);
    el.addEventListener('transitionend', onTransition);
    void document.fonts?.ready.then(schedule);

    // The drawing is bent but the real chips are not. Work out which chip is drawn under the pointer
    // (undo the bend, then look along the flat row) and send taps and hover there.
    const chipAt = (clientX: number, clientY: number) => {
      const s = el.getBoundingClientRect();
      if (clientY < s.top || clientY > s.bottom) return null;
      const x = geometry.source(clientX - s.left);
      return chipBoxes(el).find((c) => x >= c.x - 3 && x <= c.x + c.w + 3)?.chip ?? null;
    };
    let hovered: HTMLElement | null = null;
    const hover = (chip: HTMLElement | null) => {
      if (chip === hovered) return;
      hovered?.removeAttribute('data-hover');
      chip?.setAttribute('data-hover', '');
      hovered = chip;
    };
    const onMove = (e: PointerEvent) => hover(e.pointerType === 'mouse' ? chipAt(e.clientX, e.clientY) : null);
    const onLeave = () => hover(null);
    let redirecting = false;
    const onClick = (e: MouseEvent) => {
      if (redirecting || !e.isTrusted) return;
      // Keyboard "clicks" (Enter / Space on a focused chip) have no position: leave them alone
      if (e.detail === 0) return;
      const meant = chipAt(e.clientX, e.clientY);
      const hit = (e.target as HTMLElement).closest('[data-topic]');
      if (meant === hit) return;
      e.preventDefault();
      e.stopPropagation();
      if (!meant) return;
      redirecting = true;
      meant.click();
      redirecting = false;
    };
    el.addEventListener('click', onClick, true);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mo.disconnect();
      themes.disconnect();
      el.removeEventListener('scroll', schedule);
      el.removeEventListener('transitionrun', onTransition);
      el.removeEventListener('transitionend', onTransition);
      el.removeEventListener('click', onClick, true);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      hover(null);
      canvas.remove();
      el.style.opacity = '';
      [el.style.marginLeft, el.style.marginRight] = saved.margin;
      [el.style.paddingLeft, el.style.paddingRight] = saved.padding;
      [frame.style.overflow, frame.style.position] = saved.frame;
      frame.style.setProperty('mask-image', saved.frame[2]);
      frame.style.removeProperty('-webkit-mask-image');
    };
  }, [ref]);
}
