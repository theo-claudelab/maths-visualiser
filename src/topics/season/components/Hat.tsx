import type { Hat as Kind } from '../logic/looks';

/** Something for the logo's A to wear. Drawn in the A's own space: its point is at 32, 12 and its bar at 32, 45. */
export function Hat({ kind }: { kind: Kind }) {
  return <g className="hat">{DRAWN[kind]}</g>;
}
const star = (x: number, y: number, r: number) => `M${Array.from({ length: 10 }, (_, i) => { const [a, s] = [(i * Math.PI) / 5 - Math.PI / 2, i % 2 ? r * 0.45 : r]; return `${(x + Math.cos(a) * s).toFixed(1)} ${(y + Math.sin(a) * s).toFixed(1)}`; }).join('L')}Z`;
const round = { strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const DRAWN: Record<Kind, React.ReactNode> = {
  snow: <path d="M22 27q-.5-3 2-6l4-7q4-5 8 0l4 7q2.5 3 2 6-2 2.5-4-.5-2-3-3.5 0-2 3-4.5.5-2-2.5-4 .5-2 2.5-4-.5Z" fill="#f1f7ff" stroke="#bcd3ee" strokeWidth=".8" {...round} />,
  flower: <g transform="translate(13 48)">{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cy="-5" rx="3.6" ry="4.6" fill="#f9a8d4" stroke="#ec4899" strokeWidth=".5" transform={`rotate(${a})`} />)}<circle r="3" fill="#fbbf24" /></g>,
  sun: <g transform="translate(47 13)"><circle r="6.5" fill="#fbbf24" />{Array.from({ length: 8 }, (_, i) => <path key={i} d="M0-9.500v-3" stroke="#fbbf24" strokeWidth="2.2" {...round} transform={`rotate(${i * 45})`} />)}</g>,
  leaf: <g transform="translate(37 11) rotate(28)"><path d="M0 4c-7-2-8-9-2-15 7 3 8 11 2 15Z" fill="#ea580c" /><path d="M0 7C0 1-.5-4-1.5-8" fill="none" stroke="#9a3412" strokeWidth="1.3" {...round} /></g>,
  santa: <g><path d="M22.5 19C24 8 33 0 45 5c3 1.5 4 5 3.5 8-3-3.5-6-4-8-2.5 1.5 3 1.5 6 1 8.500Z" fill="#dc2626" /><path d="M22 19.500h20.5" stroke="#f8fafc" strokeWidth="5.5" {...round} /><path d="M22 22.300h20.5" stroke="#cbd5e1" strokeWidth=".6" {...round} /><circle cx="48.5" cy="14" r="3.4" fill="#f8fafc" stroke="#cbd5e1" strokeWidth=".5" /></g>,
  party: <g transform="rotate(14 32 15)"><path d="M23.5 17 32-4l8.5 21q-8.5 3.5-17 0Z" fill="#a855f7" /><path d="m28.5 5 6.5 2M26 11.500l12.5 3.5" stroke="#fbbf24" strokeWidth="2.4" {...round} /><circle cx="32" cy="-4.5" r="3" fill="#f472b6" /></g>,
  heart: <path d="M32 52c-9-5-10.5-9.5-8.5-12.3 2-2.7 6.3-2.4 8.5 1.2 2.2-3.6 6.5-3.9 8.5-1.2 2 2.8.5 7.3-8.5 12.300Z" fill="#fb7185" />,
  clover: <g transform="translate(36 9) rotate(12)"><path d="M0 2q-.5 5-3 7" fill="none" stroke="#15803d" strokeWidth="1.8" {...round} />{[0, 120, 240].map((a) => <path key={a} d="M0 1C-7-3-6-10-2.5-10Q0-10 0-7.5 0-10 2.5-10C6-10 7-3 0 1Z" fill="#22c55e" transform={`rotate(${a})`} />)}</g>,
  witch: <g transform="rotate(-8 32 15)"><path d="M24 15C27 9 30 2 37-5c-1 3-.5 4 1 5.5-2 .5-1.5 8 2 14.500Z" fill="#6d28d9" /><path d="m25.5 11.5 13.5.3" stroke="#f97316" strokeWidth="3" /><ellipse cx="32" cy="16" rx="15" ry="3.3" fill="#6d28d9" /></g>,
  lantern: <g><g transform="translate(32 33)"><path d="M0-10v3" stroke="#f59e0b" strokeWidth="1.2" /><ellipse rx="6.5" ry="5.5" fill="#ef4444" /><path d="M-3-5q-2 5 0 10M3-5q2 5 0 10" fill="none" stroke="#fbbf24" strokeWidth=".8" /><path d="M-3-6h6M-3 6h6" stroke="#fbbf24" strokeWidth="1.6" {...round} /></g></g>,
  star: <path d={star(32, 7, 8.5)} fill="#fbbf24" stroke="#f59e0b" strokeWidth=".7" {...round} />,
  egg: <g transform="translate(12 46) rotate(-12)"><path d="M0-9c4 0 6.5 6 6.5 10a6.5 6.5 0 0 1-13 0C-6.5-3-4-9 0-9Z" fill="#a5f3fc" /><path d="m-6 0 3-2.200L0 0l3-2.200L6 0" fill="none" stroke="#f472b6" strokeWidth="1.6" {...round} /><path d="M-5 4h10" stroke="#facc15" strokeWidth="1.6" /></g>,
};
