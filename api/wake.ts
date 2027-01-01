import { queue, wake } from './alerts.js';

/** Where the queue's messages arrive (see api/alerts.ts). Only Vercel can call this. */
export const POST = queue.handleCallback<{ soon?: boolean }>(async (m) => void (await wake(m?.soon === true)), { retry: () => ({ afterSeconds: 60 }) });
