import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readQr } from './logic/qr';
import type { QrQuery } from './logic/qr';

const QrScene = lazyScene(() => import('./components/QrScene'), 'QrScene');

/** Makes QR codes, without sending anything anywhere. */
export const qr: TopicModule<QrQuery> = {
  id: 'qr',
  name: 'QR code',
  live: true,
  examples: [{ input: 'qr code' }, { input: 'qr code bbc.co.uk' }],
  recognise(input) {
    const problem = readQr(input);
    return problem && { problem };
  },
  Scene: QrScene,
};
