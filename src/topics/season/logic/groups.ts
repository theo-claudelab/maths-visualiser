import { uk } from '@/core/region';
import type { LookId } from './looks';

/** Every look there is to try here, in the order the year has them. */
export const GROUPS: [string, LookId[]][] = [
  ['Holidays', ['newyear', 'lunar', 'valentine', 'patrick', 'eid', 'easter', ...(uk ? [] : ['fourth' as const]), 'school', 'halloween', 'diwali', ...(uk ? ['bonfire' as const] : ['thanksgiving' as const]), 'hanukkah', 'christmas']],
  ['Seasons', ['winter', 'spring', 'summer', 'fall']],
  ['Big nights', ['movies', 'awards', 'music', 'football', 'basketball', 'games']],
];
