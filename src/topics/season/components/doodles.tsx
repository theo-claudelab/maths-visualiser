import type { LookId } from '../logic/looks';

/**
 * The whole name, redrawn for the time of year. Everything's in hundredths of the letters' size: the s starts at 0,
 * the line they stand on is 0 and up is negative. Small letters are 56 tall. s is 4 to 51, y 53 to 109 (21 below
 * the line), o 111 to 164 and u 171 to 220. The o is swapped for a picture, drawn around its own middle, 28 each way.
 */
export interface Doodle {
  /** Colors for A, s, y and u. Without them, it's the color of the text. */
  ink?: [string, string, string, string];
  o: React.ReactNode;
  /** How the o moves on its own. */
  moves?: 'spin' | 'fast' | 'swing' | 'beat' | 'wobble' | 'bounce';
  /** Anything on or around the other letters. */
  more?: React.ReactNode;
}
const round = { strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const all = (c: string): Doodle['ink'] => [c, c, c, c];
const turn = (n: number, draw: (i: number) => React.ReactNode) => Array.from({ length: n }, (_, i) => <g key={i} transform={`rotate(${(i * 360) / n})`}>{draw(i)}</g>);
/** Something in its place, with room inside it to move. */
const At = ({ x, y, r = 0, s = 1, moves, late = 0, children }: { x: number; y: number; r?: number; s?: number; moves?: string; late?: number; children: React.ReactNode }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}><g className={moves && `d-${moves}`} style={late ? { animationDelay: `${-late}s` } : undefined}>{children}</g></g>
);
const points = (n: number, r: number, inner: number) => `M${Array.from({ length: n * 2 }, (_, i) => { const a = (i * Math.PI) / n - Math.PI / 2; const d = i % 2 ? r * inner : r; return `${(Math.cos(a) * d).toFixed(1)} ${(Math.sin(a) * d).toFixed(1)}`; }).join('L')}Z`;
const Star = ({ r = 10, c = '#fbbf24' }) => <path d={points(5, r, 0.45)} fill={c} stroke={c} strokeWidth={r * 0.18} {...round} />;
const Twinkle = ({ r = 9, c = '#fbbf24' }) => <path d={points(4, r, 0.28)} fill={c} />;
const Sky = ({ c = '#fbbf24', at }: { c?: string; at: [number, number, number][] }) => <>{at.map(([x, y, r], i) => <At key={i} x={x} y={y} moves="twinkle" late={i * 0.7}><Twinkle r={r} c={c} /></At>)}</>;
const Leaf = ({ c = '#22c55e', r = 9 }) => <path d={`M0 0C${-r * 0.7}-${r * 0.5} ${-r * 0.5}-${r * 1.3} 0-${r * 1.7} ${r * 0.5}-${r * 1.3} ${r * 0.7}-${r * 0.5} 0 0Z`} fill={c} />;
/** Snow lying on the tops of the letters. */
const Snow = () => (
  <g fill="#f4f9ff" stroke="#b9d0ea" strokeWidth="1.5" {...round}>
    <path d="M9-46q-3-12 10-13 9-5 18 0 11 1 11 11-3 5-7 1-4-5-8 0-4 6-9 0-4-3-7 1-4 5-8 0Z" />
    <path d="M51-51q-1-9 9-9 11-1 10 9-3 5-6 1-3-3-6 1-4 3-7-2ZM93-51q-1-9 9-9 11-1 10 9-3 5-6 1-3-3-6 1-4 3-7-2Z" />
    <path d="M169-51q-1-9 8-9 9-1 9 8-3 6-6 2-3-3-5 1-3 3-6-2ZM205-51q-1-9 8-9 10-1 10 8-3 6-6 2-3-3-6 1-3 3-6-2Z" />
  </g>
);
const FLAME = 'M0 0C-7-3-6-10 0-18 6-10 7-3 0 0Z';
const Flame = ({ s = 1 }) => <g transform={`scale(${s})`}><g className="d-flicker"><path d={FLAME} fill="#f97316" /><path d={FLAME} fill="#fde047" transform="scale(.55)" /></g></g>;
const Petals = ({ n = 6, c = '#f472b6', mid = '#fbbf24', r = 28 }) => <>{turn(n, () => <ellipse cy={-r * 0.62} rx={r * 0.34} ry={r * 0.42} fill={c} />)}<circle r={r * 0.34} fill={mid} /></>;
/** Little lights on a wire along the tops of the letters. */
const Lights = () => (
  <>
    <path d="M4-62Q30-36 56-62 84-34 112-62M166-60Q196-34 222-60" fill="none" stroke="#d99a06" strokeWidth="2.5" {...round} />
    {[[10, -57, '#fbbf24'], [30, -49, '#3b82f6'], [50, -57, '#ef4444'], [66, -55, '#22c55e'], [84, -48, '#fbbf24'], [102, -55, '#3b82f6'], [174, -54, '#fbbf24'], [194, -47, '#ef4444'], [214, -54, '#3b82f6']].map(([x, y, c], i) => (
      <At key={i} x={x as number} y={y as number} moves="blink" late={(i % 3) * 0.5}><path d="M0-1C-5 4-4 11 0 11S5 4 0-1Z" fill={c as string} /></At>
    ))}
  </>
);
const Ball = ({ c, children }: { c: string; children: React.ReactNode }) => <><circle r="28" fill={c} /><g fill="none" stroke="#1f1308" strokeWidth="3">{children}</g></>;
const Note = ({ c = '#a855f7' }) => <g fill={c}><ellipse cx="-4" cy="0" rx="5" ry="4" transform="rotate(-20)" /><path d="M-.8-2V-19q7 1 9 8" fill="none" stroke={c} strokeWidth="2.8" {...round} /></g>;
const GOLD = '#d99a06';

export const DOODLES: Record<LookId, Doodle> = {
  winter: {
    ink: ['#3b9ae8', '#3b9ae8', '#3b9ae8', '#3b9ae8'],
    moves: 'wobble',
    o: <><circle cy="2" r="26" fill="#f4f9ff" stroke="#b9d0ea" strokeWidth="2" /><circle cy="-36" r="17" fill="#f4f9ff" stroke="#b9d0ea" strokeWidth="2" /><path d="M-14-50h28M-9-51v-16H9v16" fill="#1e293b" stroke="#1e293b" strokeWidth="4" {...round} /><path d="M-9-56H9" stroke="#ef4444" strokeWidth="4" /><circle cx="-6" cy="-39" r="2.3" fill="#1e293b" /><circle cx="6" cy="-39" r="2.3" fill="#1e293b" /><path d="M0-35 15-31 0-30Z" fill="#f97316" /><path d="M-15-22Q0-14 15-22M10-20l5 15" fill="none" stroke="#ef4444" strokeWidth="6.5" {...round} /><circle cy="0" r="2.6" fill="#1e293b" /><circle cy="12" r="2.6" fill="#1e293b" /></>,
    more: <Snow />,
  },
  spring: {
    ink: ['#16a34a', '#e0559b', '#16a34a', '#e0559b'],
    moves: 'spin',
    o: <Petals n={7} />,
    more: <><path d="M-6 6Q30 0 52 6T108 5 166 6 226 2" fill="none" stroke="#22a35a" strokeWidth="3.5" {...round} />{[[10, 3, -30], [40, 3, 25], [122, 5, -25], [152, 5, 30], [185, 5, -20], [214, 3, 30]].map(([x, y, r]) => <At key={x} x={x} y={y} r={r} s={0.8}><Leaf /></At>)}<At x={60} y={-58} s={0.42} moves="sway"><Petals n={5} c="#c084fc" /></At><At x={228} y={-72} moves="flap"><path d="M0 0C-16-16-20-2-8 2-16 10-5 13 0 3 5 13 16 10 8 2 20-2 16-16 0 0Z" fill="#fb923c" /><path d="M0-4V8" stroke="#3f2a14" strokeWidth="2.5" {...round} /></At></>,
  },
  summer: {
    ink: ['#0e9fc2', '#0e9fc2', '#0e9fc2', '#0e9fc2'],
    o: <><g className="d-spin">{turn(10, () => <path d="M-5-27 0-39 5-27Z" fill="#f59e0b" />)}</g><circle r="25" fill="#fbbf24" /><path d="M-19-7h38" stroke="#1e293b" strokeWidth="3" /><path d="M-18-7h15q0 12-8 12t-7-12ZM3-7h15q0 12-7 12t-8-12Z" fill="#1e293b" /><path d="M-9 11q9 8 18 0" fill="none" stroke="#b45309" strokeWidth="3" {...round} /></>,
    more: <><g className="d-wave"><path d="M-96 12q10-8 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0" fill="none" stroke="#38bdf8" strokeWidth="5" {...round} /></g><At x={196} y={-50} moves="bob"><path d="M-17 4a17 17 0 0 1 34 0Z" fill="#ef4444" /><path d="M-6 4Q-6-10 0-13 6-10 6 4Z" fill="#fef3c7" /><path d="M0-13V24" stroke="#92400e" strokeWidth="3" {...round} /></At></>,
  },
  fall: {
    ink: ['#c2410c', '#d97706', '#c2410c', '#d97706'],
    moves: 'swing',
    o: <><path d="M-22-6Q-22 22 0 30 22 22 22-6Z" fill="#c27a2c" /><path d="M-12 2Q-11 14-5 20" fill="none" stroke="#e7b36c" strokeWidth="4" {...round} /><path d="M-27-5Q-25-26 0-27 25-26 27-5Q0 2-27-5Z" fill="#7c4a1e" /><path d="M-18-10q5-5 9 0 5-5 9 0 5-5 9 0 5-5 9 0M-11-19q5-5 9 0 5-5 11 0" fill="none" stroke="#a8713a" strokeWidth="2.5" {...round} /><path d="M0-27q0-8 7-11" fill="none" stroke="#7c4a1e" strokeWidth="5" {...round} /></>,
    more: <>{[[22, -64, 24, '#ef4444'], [72, 20, 130, '#f59e0b'], [100, -60, -24, '#ea580c'], [180, -58, 12, '#ca8a04'], [228, 2, 74, '#dc2626'], [4, 4, -70, '#ca8a04']].map(([x, y, r, c], i) => <At key={i} x={x as number} y={y as number} r={r as number} moves="sway" late={i * 0.6}><Leaf c={c as string} r={9} /></At>)}</>,
  },
  newyear: {
    ink: all(GOLD),
    o: <><circle r="27" fill="#fffbeb" stroke="#d99a06" strokeWidth="5" />{turn(12, (i) => <path d={`M0-22v${i % 3 ? 2 : 5}`} stroke="#78350f" strokeWidth="2.5" />)}<g className="d-minute"><path d="M0 3V-19" stroke="#1e293b" strokeWidth="3.5" {...round} /></g><g className="d-hour"><path d="M0 3V-12" stroke="#1e293b" strokeWidth="4.5" {...round} /></g><circle r="3.2" fill="#ef4444" /></>,
    more: <><Sky at={[[30, -72, 10], [84, -64, 7], [176, -74, 11], [232, -48, 8], [58, 14, 7], [204, 14, 6]]} /><path d="M116-56q-6-10-16-8M160-56q5-13 15-14M138-60q-4-10 3-18" fill="none" stroke="#a78bfa" strokeWidth="3.5" {...round} /></>,
  },
  lunar: {
    ink: ['#dc2626', '#dc2626', '#d99a06', '#dc2626'],
    moves: 'swing',
    o: <><path d="M0-48v18M0 24v14" stroke="#d99a06" strokeWidth="3" /><path d="M-6 38 -4 24h8l2 14M0 38V26" fill="none" stroke="#ef4444" strokeWidth="3" {...round} /><ellipse rx="29" ry="23" fill="#ef4444" /><path d="M-13-20q-9 20 0 40M13-20q9 20 0 40M0-23v46" fill="none" stroke="#fbbf24" strokeWidth="2.2" /><path d="M-12-24h24M-12 24h24" stroke="#fbbf24" strokeWidth="6" {...round} /></>,
    more: <><Sky at={[[28, -70, 9], [82, -66, 7], [226, -66, 9]]} />{[176, 214].map((x, i) => <At key={x} x={x} y={-58} moves="sway" late={i}><path d="M0 2V-10" stroke="#7c4a1e" strokeWidth="2.5" />{[0, 1].map((k) => <At key={k} x={k ? 5 : -4} y={k ? -12 : -7} s={0.22}><Petals n={5} c="#f9a8d4" mid="#e11d48" /></At>)}</At>)}</>,
  },
  valentine: {
    ink: ['#e11d67', '#f0568f', '#e11d67', '#f0568f'],
    moves: 'beat',
    o: <><path d="M0 29C-41 4-35-27-15-27-6-27-1-21 0-15 1-21 6-27 15-27 35-27 41 4 0 29Z" fill="#f43f5e" /><path d="M-20-12q1-8 8-8" fill="none" stroke="#fecdd3" strokeWidth="4.5" {...round} /></>,
    more: <><path d="M104 1 172-52M165-54l8 1-1 9M104 1l-1-9M104 1l9 1M110-4l-1-8M110-4l8 1" fill="none" stroke="#d99a06" strokeWidth="3.5" {...round} />{[[30, -66, 0.3], [84, -60, 0.24], [204, -66, 0.34], [232, -36, 0.22]].map(([x, y, s], i) => <At key={x} x={x} y={y} s={s} moves="bob" late={i * 0.8}><path d="M0 29C-41 4-35-27-15-27-6-27-1-21 0-15 1-21 6-27 15-27 35-27 41 4 0 29Z" fill="#fb7185" /></At>)}</>,
  },
  patrick: {
    ink: all('#16a34a'),
    moves: 'wobble',
    o: <><path d="M2 4q8 16 2 30" fill="none" stroke="#15803d" strokeWidth="5" {...round} />{turn(4, () => <path d="M0-1C-20-8-17-30-7-30-2-30 0-26 0-23 0-26 2-30 7-30 17-30 20-8 0-1Z" fill="#22c55e" stroke="#15803d" strokeWidth="1.5" />)}</>,
    more: <><At x={196} y={-44}><path d="M-15 0h30" stroke="#1e293b" strokeWidth="6" {...round} />{[[-9, -5], [0, -8], [9, -5], [4, -13], [-5, -13]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="5.5" fill="#fbbf24" stroke="#d99a06" strokeWidth="1.5" />)}</At><Sky at={[[184, -74, 7], [214, -72, 6], [28, -70, 8]]} /></>,
  },
  easter: {
    ink: ['#8b6fe0', '#e0559b', '#1a9fb0', '#8b6fe0'],
    moves: 'wobble',
    o: <><path d="M0-34C17-34 27-8 27 4A27 26 0 0 1-27 4C-27-8-17-34 0-34Z" fill="#fde68a" /><path d="m-23-9 8-7 8 7 7-7 8 7 7-7 8 7" fill="none" stroke="#f472b6" strokeWidth="4.5" {...round} /><path d="M-27 4h54" stroke="#38bdf8" strokeWidth="5" />{[-15, 0, 15].map((x) => <circle key={x} cx={x} cy="15" r="3.8" fill="#a78bfa" />)}</>,
    more: <><At x={196} y={-52}>{[-10, 10].map((x) => <At key={x} x={x * 1.9} y={0} r={x} moves="sway"><path d="M0 2C-10-4-9-32 0-36 9-32 10-4 0 2Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" /><path d="M0-4C-4-9-4-24 0-28 4-24 4-9 0-4Z" fill="#f9a8d4" /></At>)}</At><path d="M-8 4l5-11 4 11 4-9 4 9M60 24l5-11 4 11 5-9 3 9M222 4l4-11 4 11 4-8 3 8" fill="none" stroke="#22c55e" strokeWidth="3.5" {...round} /></>,
  },
  eid: {
    ink: ['#0d9488', '#0d9488', GOLD, '#0d9488'],
    moves: 'swing',
    o: <><path d="M13-25A28 28 0 1 0 25 14 23 23 0 1 1 13-25Z" fill="#fbbf24" /><g transform="translate(13 -5)"><Star r={10} /></g></>,
    more: <>{[[62, 14], [214, 4]].map(([x, y], i) => <At key={x} x={x} y={y - 76} moves="swing" late={i}><path d="M0-10V3" stroke="#d99a06" strokeWidth="2.5" /><path d="M-8 9 0 2 8 9 6 22H-6Z" fill="#14b8a6" stroke="#d99a06" strokeWidth="2" {...round} /><circle cy="14" r="3.5" fill="#fde68a" className="d-blink" /></At>)}<Sky at={[[26, -72, 9], [100, -66, 6], [172, -72, 7]]} /></>,
  },
  fourth: {
    ink: ['#dc2f3c', '#dc2f3c', '#7c8db0', '#2f6fe0'],
    moves: 'wobble',
    o: <>{turn(12, (i) => <circle cy="-23" r="7.5" fill={i % 2 ? '#f8fafc' : '#dc2f3c'} />)}<circle r="21" fill="#f8fafc" /><circle r="14.5" fill="#2f6fe0" /><g><Star r={12} c="#f8fafc" /></g></>,
    more: <>{[[28, -76, '#ef4444'], [82, -74, '#3b82f6'], [204, -80, '#ef4444']].map(([x, y, c], i) => <At key={i} x={x as number} y={y as number} moves="pop" late={i * 0.8}>{turn(8, () => <path d="M0-5V-15" stroke={c as string} strokeWidth="3.2" {...round} />)}</At>)}</>,
  },
  school: {
    ink: ['#2f6fe0', '#dc2f3c', '#16a34a', '#2f6fe0'],
    moves: 'wobble',
    o: <><path d="M0-17C-9-25-29-23-28 0-27 20-12 31 0 26 12 31 27 20 28 0 29-23 9-25 0-17Z" fill="#e5383b" /><path d="M-19-3q0-9 7-11" fill="none" stroke="#fecaca" strokeWidth="4.5" {...round} /><path d="M0-17q-1-10 4-16" fill="none" stroke="#7c4a1e" strokeWidth="4.5" {...round} /><g transform="translate(4 -25) rotate(60)"><Leaf r={10} /></g></>,
    more: <><path d="M-78 16Q60 8 200 15" pathLength="1" className="d-draw" fill="none" stroke="#f59e0b" strokeWidth="4.5" {...round} /><At x={206} y={13} r={38}><path d="M-5-8h10v-36H-5Z" fill="#fbbf24" /><path d="M-5-8 0 3 5-8Z" fill="#fde7c2" /><path d="M-1.7-.7 0 3 1.7-.7Z" fill="#1e293b" /><path d="M-5-44h10v-7q-5-4-10 0Z" fill="#f472b6" /></At></>,
  },
  halloween: {
    ink: ['#7c3aed', '#7c3aed', '#ea6a10', '#7c3aed'],
    moves: 'wobble',
    o: <><path d="M0-22q-1-10 7-14" fill="none" stroke="#4d7c0f" strokeWidth="6.5" {...round} /><ellipse cx="-13" cy="3" rx="17" ry="24" fill="#ea6a10" /><ellipse cx="13" cy="3" rx="17" ry="24" fill="#ea6a10" /><ellipse cy="3" rx="14" ry="26" fill="#fb8b24" /><g className="d-flicker" fill="#fff3a3"><path d="M-17-3-9-13-4-2ZM17-3 9-13 4-2Z" /><path d="M-19 8q5 2 8 1l3 4 4-3h8l4 3 3-4q3 1 8-1-5 15-19 15T-19 8Z" /></g></>,
    more: <><At x={65} y={-52} moves="dangle"><path d="M0-34V4" stroke="#94a3b8" strokeWidth="1.8" /><path d="M-5 6-13 1M-5 9-14 10M-5 12-12 18M5 6l8-5M5 9l9 1M5 12l7 6" stroke="#1e1b2e" strokeWidth="2.4" {...round} /><circle cy="9" r="6.5" fill="#3b2f55" /><circle cx="-2.3" cy="10" r="1.5" fill="#fff" /><circle cx="2.3" cy="10" r="1.5" fill="#fff" /></At><At x={196} y={-46} moves="peek"><path d="M-13 14V-6a13 13 0 0 1 26 0v20q-4 5-7 0-3-5-6 0-4 5-7 0-3-5-6 0Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" /><ellipse cx="-4.5" cy="-6" rx="2.2" ry="3.2" fill="#1e1b2e" /><ellipse cx="4.5" cy="-6" rx="2.2" ry="3.2" fill="#1e1b2e" /><ellipse cy="2" rx="2.4" ry="3" fill="#1e1b2e" /></At></>,
  },
  diwali: {
    ink: ['#c026d3', '#ea580c', '#c026d3', '#ea580c'],
    moves: 'spin',
    o: <>{turn(8, (i) => <path d="M0-12C-9-17-7-25 0-30 7-25 9-17 0-12Z" fill={i % 2 ? '#f59e0b' : '#db2777'} />)}<circle r="15" fill="#7e22ce" />{turn(8, () => <circle cy="-10.5" r="2.4" fill="#fde68a" />)}<circle r="5.5" fill="#fbbf24" /></>,
    more: <>{[[27, -60], [196, -56]].map(([x, y]) => <At key={x} x={x} y={y}><path d="M-15-4Q0 2 15-4 13 9 0 9T-15-4Z" fill="#b45309" /><path d="M-9 3q9 4 18 0" fill="none" stroke="#fbbf24" strokeWidth="2.2" {...round} /><g transform="translate(0 -2)"><Flame /></g></At>)}<Sky at={[[86, -66, 8], [232, -40, 7], [60, 16, 6]]} /></>,
  },
  bonfire: {
    ink: ['#ea580c', '#ea580c', GOLD, '#ea580c'],
    moves: 'fast',
    o: <>{turn(6, (i) => <path d="M0 0Q-16-10-5-28" fill="none" stroke={['#fbbf24', '#f97316', '#a78bfa'][i % 3]} strokeWidth="6" {...round} />)}<circle r="6.5" fill="#fde68a" /></>,
    more: <><At x={196} y={-2}>{[[-8, 1.3], [8, 1.3], [0, 1.9]].map(([x, s]) => <g key={x} transform={`translate(${x} -8)`}><Flame s={s} /></g>)}<path d="M-13-4 13-11M13-4-13-11" stroke="#7c4a1e" strokeWidth="5" {...round} /></At><Sky at={[[28, -72, 9], [82, -66, 7], [210, -70, 8]]} /></>,
  },
  thanksgiving: {
    ink: ['#b45309', '#c2410c', '#b45309', '#c2410c'],
    moves: 'wobble',
    o: <g transform="translate(0 2) scale(.86)"><g>{[-75, -50, -25, 0, 25, 50, 75].map((a, i) => <ellipse key={a} cy="-26" rx="9" ry="18" fill={['#dc2626', '#f59e0b', '#ea580c'][i % 3]} stroke="#7c2d12" strokeWidth="1.5" transform={`rotate(${a})`} />)}</g><circle cy="5" r="22" fill="#92500f" /><circle cy="-12" r="12" fill="#a8621f" /><circle cx="-4.5" cy="-14" r="2.2" fill="#1e1308" /><circle cx="4.5" cy="-14" r="2.2" fill="#1e1308" /><path d="M-4-10h8L0-4Z" fill="#fbbf24" /><path d="M1-6q5 3 2 9" fill="none" stroke="#ef4444" strokeWidth="3.5" {...round} /><path d="M-8 26v5M8 26v5" stroke="#f59e0b" strokeWidth="3.5" {...round} /></g>,
    more: <>{[[20, -62, -30, '#ca8a04'], [34, -62, 30, '#ea580c'], [180, -56, -12, '#dc2626'], [212, -56, 14, '#ca8a04']].map(([x, y, r, c], i) => <At key={i} x={x as number} y={y as number} r={r as number} moves="sway" late={i * 0.5}><Leaf c={c as string} r={9} /></At>)}</>,
  },
  hanukkah: {
    ink: ['#2f6fe0', '#5b9bf0', '#2f6fe0', '#5b9bf0'],
    moves: 'swing',
    o: <><path d="M0-42V-22" stroke="#d99a06" strokeWidth="6.5" {...round} /><path d="M-20-22h40V8L0 30-20 8Z" fill="#3b82f6" /><path d="M8-22h12V8L0 30 8 8Z" fill="#1d4ed8" /><path d="M-13-12H1V5M-9-3V5" fill="none" stroke="#fde68a" strokeWidth="3.5" {...round} /></>,
    more: <>{[[14, -62], [39, -62], [177, -56], [214, -56]].map(([x, y], i) => <At key={i} x={x} y={y}><path d="M0 4V-9" stroke={i % 2 ? '#93c5fd' : '#fde68a'} strokeWidth="5" {...round} /><g transform="translate(0 -12)"><Flame s={0.75} /></g></At>)}<Sky c="#93c5fd" at={[[82, -60, 8], [236, -30, 7]]} /></>,
  },
  christmas: {
    ink: ['#16a34a', '#dc2f3c', '#16a34a', '#16a34a'],
    moves: 'swing',
    o: <><path d="M0-41v9" stroke="#94a3b8" strokeWidth="2.5" /><path d="M-7-33H7v8H-7Z" fill="#fbbf24" /><circle r="27" cy="1" fill="#dc2f3c" /><path d="M-26 3q8.5-9 17 0t17 0 18 0" fill="none" stroke="#f8fafc" strokeWidth="4.5" /><path d="M-22 15q8-6 15 0t15 0 14 0" fill="none" stroke="#fbbf24" strokeWidth="3.5" /><path d="M-16-11q3-7 10-8" fill="none" stroke="#fecaca" strokeWidth="4.5" {...round} /></>,
    more: <Lights />,
  },
  football: {
    ink: ['#16a34a', '#16a34a', '#16a34a', '#eab308'],
    moves: 'wobble',
    o: <g transform="rotate(-32)"><path d="M-35 0Q0-37 35 0 0 37-35 0Z" fill="#8a4b20" /><path d="M-24-9Q-20 0-24 9M24-9Q20 0 24 9" fill="none" stroke="#f8fafc" strokeWidth="4" /><path d="M-12 0h24M-8-5V5M0-5V5M8-5V5" stroke="#f8fafc" strokeWidth="3.2" {...round} /></g>,
    more: <><path d="M177-50V-82M214-50V-82" stroke="#eab308" strokeWidth="7" {...round} /><path d="M177-82l8 3M214-82l8 3" stroke="#ef4444" strokeWidth="4" {...round} /><path d="M-80 12H50M114 12H226M-60 7v10M-30 7v10M0 7v10M30 7v10M130 7v10M160 7v10M190 7v10" stroke="#94a3b8" strokeWidth="2.5" opacity=".7" {...round} /></>,
  },
  basketball: {
    ink: ['#7c3aed', '#7c3aed', '#7c3aed', '#7c3aed'],
    moves: 'bounce',
    o: <Ball c="#f0822a"><path d="M0-28V28M-28 0H28M-19-20Q-5 0-19 20M19-20Q5 0 19 20" /></Ball>,
    more: <><path d="M112 6h52" stroke="#94a3b8" strokeWidth="4" {...round} opacity=".5" /><path d="M170-57h52" stroke="#ea580c" strokeWidth="6" {...round} /><path d="M181-54l6 24M211-54l-6 24M181-54l20 24M211-54l-20 24M184-42h24" fill="none" stroke="#cbd5e1" strokeWidth="2.2" {...round} /></>,
  },
  games: {
    ink: ['#2f6fe0', '#e0a106', '#5b6478', '#dc2f3c'],
    moves: 'swing',
    o: <><path d="M-17-50-5-24M17-50 5-24" stroke="#2f6fe0" strokeWidth="9" /><path d="M17-50 5-24" stroke="#dc2f3c" strokeWidth="9" /><circle r="27" cy="1" fill="#fbbf24" stroke="#d99a06" strokeWidth="4" /><g transform="translate(0 2)"><Star r={15} c="#fff7d6" /></g></>,
    more: <>{[[24, -68, '#16a34a', 20], [48, -62, '#ef4444', -30], [84, -62, '#3b82f6', 50], [186, -68, '#f59e0b', 10], [212, -66, '#16a34a', -40], [234, -40, '#ef4444', 30]].map(([x, y, c, r], i) => <At key={i} x={x as number} y={y as number} r={r as number} moves="sway" late={i * 0.5}><path d="M-5-2.5h10v5h-10Z" fill={c as string} /></At>)}</>,
  },
  awards: {
    ink: all(GOLD),
    moves: 'beat',
    o: <><path d="M-17-24h34q0 27-13 33v8h9v9h-26v-9h9v-8q-13-6-13-33Z" fill="#fbbf24" stroke="#d99a06" strokeWidth="2" {...round} /><path d="M-17-19q-13-2-12 8 2 10 15 10M17-19q13-2 12 8-2 10-15 10" fill="none" stroke="#d99a06" strokeWidth="4.5" {...round} /><g transform="translate(0 -9)"><Star r={8} c="#fff7d6" /></g></>,
    more: <><defs><linearGradient id="beam" x1="0" y1="1" x2="0" y2="0"><stop stopColor="#fbbf24" stopOpacity=".55" /><stop offset="1" stopColor="#fbbf24" stopOpacity="0" /></linearGradient></defs><g fill="url(#beam)"><g className="d-beam"><path d="M4 0-20-96H24Z" /></g><g className="d-beam" style={{ animationDelay: '-2.5s' }}><path d="M216 0 196-96h44Z" /></g></g><path d="M-80 14H222" stroke="#b91c1c" strokeWidth="7" {...round} /><Sky at={[[28, -74, 10], [82, -66, 7], [196, -72, 9]]} /></>,
  },
  movies: {
    ink: ['#dc2f3c', '#dc2f3c', '#dc2f3c', '#dc2f3c'],
    moves: 'spin',
    o: <><circle r="28" fill="#475569" />{turn(5, () => <circle cy="-16" r="6.8" fill="#e2e8f0" />)}<circle r="5" fill="#e2e8f0" /></>,
    more: <><path d="M137 1Q150 18 176 13T228 17" fill="none" stroke="#475569" strokeWidth="6" strokeDasharray="5 3" /><At x={196} y={-52}>{[[-14, 0, 8], [-5, -7, 9], [7, -5, 9], [15, 1, 7], [1, -15, 7]].map(([x, y, r], i) => <g key={x} transform={`translate(${x} ${y})`}><g className="d-bob" style={{ animationDelay: `${-i * 0.5}s` }}><circle r={r} fill="#fef3c7" stroke="#f5c542" strokeWidth="1.8" /></g></g>)}</At><At x={194} y={-26}>{[-10, -3, 4, 11].map((x, i) => <path key={x} d={`M${x}-20v40`} stroke={i % 2 ? '#f8fafc' : '#fca5a5'} strokeWidth="3" />)}</At></>,
  },
  music: {
    ink: ['#9333ea', '#db2777', '#9333ea', '#db2777'],
    moves: 'fast',
    o: <><circle r="28" fill="#1c1b26" stroke="#4b4860" strokeWidth="1.5" /><path d="M-22 0A22 22 0 0 1 0-22M22 0A22 22 0 0 1 0 22M-16 0A16 16 0 0 1 0-16M16 0A16 16 0 0 1 0 16" fill="none" stroke="#6b6785" strokeWidth="2" /><circle r="10" fill="#f472b6" /><path d="M-5-4h10" stroke="#fff" strokeWidth="2" /><circle r="2.5" fill="#1c1b26" /></>,
    more: <>{[[24, -62, '#db2777'], [84, -58, '#9333ea'], [188, -62, '#9333ea'], [222, -66, '#db2777']].map(([x, y, c], i) => <At key={i} x={x as number} y={y as number} moves="bob" late={i * 0.7}><Note c={c as string} /></At>)}</>,
  },
};
