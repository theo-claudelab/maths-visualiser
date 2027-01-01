/**
 * Share links: ?q=<question>&step=<n> opens straight onto a question, at a step. The address bar keeps
 * ?q= up to date as you work, so copying it from there works too.
 */

const params = typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search);

/**
 * Boards and add-ons are shared after a #, which browsers never send anywhere. Read once, then taken out of the address,
 * so a board's code isn't left lying around in it.
 */
const after = typeof window === 'undefined' ? null : /^#(board|addon)=([\w-]+)$/.exec(window.location.hash);
if (after) window.history.replaceState(null, '', window.location.pathname);
if (typeof window !== 'undefined') window.addEventListener('hashchange', () => /^#(?:board|addon)=/.test(window.location.hash) && window.location.reload());
/** An add-on that was in the link, packed up. */
export const sharedAddOn = after?.[1] === 'addon' ? after[2] : null;
/** The question in the link the page was opened with, if any. */
export const sharedQuestion = after ? (after[1] === 'board' ? `board ${after[2]}` : 'add-ons') : params.get('q');
const PRIVATE = /^(?:join )?(?:shared )?board:? [\w -]{20,26}$/i;

let sharedStep: number | null = Number.isInteger(Number(params.get('step'))) && params.get('step') !== null ? Number(params.get('step')) : null;

/** The step to open at, once only (for the first walkthrough shown), and only if the walkthrough has it. */
export function takeSharedStep(count: number): number | null {
  const s = sharedStep;
  sharedStep = null;
  return s !== null && s >= 0 && s < count ? s : null;
}

/** Keep ?q= in the address bar in step with the question on screen (without adding history entries). */
export function syncAddress(question: string | null) {
  const url = new URL(window.location.href);
  // A board's code is what lets you in, so it doesn't go in the address
  if (question && !PRIVATE.test(question.trim())) url.searchParams.set('q', question);
  else url.searchParams.delete('q');
  url.searchParams.delete('step');
  if (url.href !== window.location.href) window.history.replaceState(null, '', url);
}

/** A link to the current question, opened at this step. */
export function shareLink(step: number): string {
  const url = new URL(window.location.href);
  if (step >= 0) url.searchParams.set('step', String(step));
  else url.searchParams.delete('step');
  return url.href;
}
