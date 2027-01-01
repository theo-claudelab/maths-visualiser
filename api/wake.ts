import { handleCallback } from '@vercel/queue';
import { rouse } from './alerts.js';

/** Where the queue's messages arrive (see api/alerts.ts). Only Vercel can call this. */
export const POST = handleCallback<{ soon?: boolean }>((m) => rouse(m?.soon === true), { retry: (_, m) => (m.deliveryCount > 5 ? { acknowledge: true } : { afterSeconds: 120 }) });
