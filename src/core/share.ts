/**
 * Share links: ?q=<question>&step=<n> opens straight onto a question, at a step. The address bar keeps
 * ?q= up to date as you work, so copying it from there works too.
 */

const params = typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search);

/** The question in the link the page was opened with, if any. */
export const sharedQuestion = params.get('q');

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
  if (question) url.searchParams.set('q', question);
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
