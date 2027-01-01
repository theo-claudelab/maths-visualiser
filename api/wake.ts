import { handleCallback } from '@vercel/queue';
import { wake } from './alerts.js';

/** Where the queue's messages arrive (see api/alerts.ts). Only Vercel can call this. */
export const POST = handleCallback(async () => void (await wake()));
