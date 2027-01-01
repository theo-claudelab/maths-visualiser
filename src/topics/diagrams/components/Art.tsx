import type { ReactNode } from 'react';
import type { DiagramId } from '../logic/diagrams';

/** The drawings, on a 400 × 300 board. Flat shapes, in colors that work on light and dark. */
const mito = (x: number, y: number, a = 0) => <g transform={`translate(${x} ${y}) rotate(${a})`}><g className="art-sway" style={{ animationDelay: `${-x / 40}s` }}><ellipse rx={24} ry={12} fill="#f97316" opacity={0.85} /><path d="M-17 0q4-9 8 0t8 0 8 0 8 0" fill="none" stroke="#fed7aa" strokeWidth={2.4} strokeLinecap="round" /></g></g>;
const chloro = (x: number, y: number, a = 0) => <g transform={`translate(${x} ${y}) rotate(${a})`}><g className="art-sway" style={{ animationDelay: `${-y / 40}s` }}><ellipse rx={23} ry={12} fill="#22a34a" />{[-10, 0, 10].map((i) => <ellipse key={i} cx={i} rx={3.4} ry={7} fill="#86efac" />)}</g></g>;
const nucleus = (x: number, y: number, r: number) => <g className="art-pulse"><circle cx={x} cy={y} r={r} fill="#8b5cf6" opacity={0.85} /><circle cx={x - r * 0.28} cy={y + r * 0.2} r={r * 0.3} fill="#4c1d95" /></g>;
const dots = (n: number, x: number, y: number, w: number, h: number) => Array.from({ length: n }, (_, i) => <circle key={i} cx={x + ((i * 37) % 100) * (w / 100)} cy={y + ((i * 61) % 100) * (h / 100)} r={2.4} fill="#ec4899" />);
const arrow = (d: string, c = 'var(--muted)') => <path d={d} fill="none" stroke={c} strokeWidth={3} strokeLinecap="round" markerEnd="url(#dg-tip)" className="art-flow" />;
const TIP = <defs><marker id="dg-tip" viewBox="0 0 10 10" refX={7} refY={5} markerWidth={4.5} markerHeight={4.5} orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="context-stroke" /></marker></defs>;

/** One chromosome: an X, or a V once it has been pulled apart. */
const chrom = (x: number, y: number, c: string, kind: 'x' | 'up' | 'down' | 'thread') => <path key={`${x}${y}${c}${kind}`} transform={`translate(${x} ${y})`} d={kind === 'x' ? 'M-5-9Q0 0-5 9M5-9Q0 0 5 9' : kind === 'up' ? 'M-6 6 0-5 6 6' : kind === 'down' ? 'M-6-6 0 5 6-6' : 'M-12 0q4-9 8 0t8 0 8-3'} fill="none" stroke={c} strokeWidth={kind === 'thread' ? 1.8 : 3.8} strokeLinecap="round" strokeLinejoin="round" />;
const [RED, BLUE] = ['#ef4444', '#3b82f6'];
function Mitosis() {
  const cell = (x: number, y: number, kids: ReactNode, rx = 52, ry = 48) => <g transform={`translate(${x} ${y})`}><ellipse rx={rx} ry={ry} fill="#38bdf8" opacity={0.16} /><ellipse rx={rx} ry={ry} fill="none" stroke="#38bdf8" strokeWidth={2} />{kids}</g>;
  const ring = (x = 0, y = 0, r = 26, dash?: string) => <circle cx={x} cy={y} r={r} fill="#8b5cf6" fillOpacity={0.15} stroke="#8b5cf6" strokeWidth={2} strokeDasharray={dash} />;
  const pull = <g stroke="var(--muted)" strokeWidth={0.9} opacity={0.7}>{[-22, -8, 8, 22].map((x) => <path key={x} d={`M0-44 ${x} 0 0 44`} fill="none" />)}</g>;
  const two = [-16, -5, 6, 17].map((x, i) => [x, i % 2 ? BLUE : RED] as const);
  return (
    <>
      {cell(70, 80, <>{ring()}{chrom(-4, -8, RED, 'thread')}{chrom(2, 2, BLUE, 'thread')}{chrom(-2, 12, RED, 'thread')}</>)}
      {cell(200, 80, <>{ring(0, 0, 30, '5 5')}{chrom(-12, -9, RED, 'x')}{chrom(11, -7, BLUE, 'x')}{chrom(-8, 13, BLUE, 'x')}{chrom(12, 14, RED, 'x')}</>)}
      {cell(330, 80, <>{pull}{[-24, -8, 8, 24].map((x, i) => chrom(x, 0, i % 2 ? BLUE : RED, 'x'))}</>)}
      {cell(70, 215, <>{pull}{two.map(([x, c]) => <g key={x}>{chrom(x, -22, c, 'up')}{chrom(x, 22, c, 'down')}</g>)}</>, 46, 54)}
      {cell(200, 215, <>{[-28, 28].map((y) => <g key={y}>{ring(0, y, 19)}{two.map(([x, c]) => chrom(x * 0.62, y, c, 'up'))}</g>)}</>, 42, 58)}
      <g transform="translate(330 215)">{[-30, 30].map((y) => <g key={y}><ellipse cy={y} rx={42} ry={29} fill="#38bdf8" fillOpacity={0.16} stroke="#38bdf8" strokeWidth={2} />{ring(0, y, 18)}{chrom(-3, y - 4, RED, 'thread')}{chrom(1, y + 6, BLUE, 'thread')}</g>)}</g>
      <g fill="none" stroke="var(--muted)" strokeWidth={2.5}>{[[128, 80, 142, 80], [258, 80, 272, 80], [122, 215, 150, 215], [248, 215, 280, 215]].map((q) => <path key={q.join()} d={`M${q[0]} ${q[1]}H${q[2]}`} markerEnd="url(#dg-tip)" />)}</g>
    </>
  );
}

const PLANETS: [number, number, string][] = [[88, 5, '#a8a29e'], [116, 9, '#eab676'], [148, 10, '#3b82f6'], [178, 7, '#dc5b35'], [222, 26, '#d9a066'], [280, 21, '#e5c07b'], [334, 14, '#7dd3fc'], [374, 13, '#4f6df5']];
const BANDS = ['#7c3aed', '#6366f1', '#dc2626', '', '#8b5cf6', '#64748b', '#0f766e'];

const ART: Record<DiagramId, () => ReactNode> = {
  animal: () => (
    <>
      <path d="M52 120C60 40 150 22 220 26S362 60 362 150 300 278 205 274 44 210 52 120Z" fill="#f9a8d4" fillOpacity={0.25} stroke="#ec4899" strokeWidth={4} />
      <g fill="none" stroke="#a78bfa" strokeWidth={4} strokeLinecap="round"><path d="M150 192q28 18 56 8t56 4" /><path d="M152 206q28 18 56 8t52 5" /><path d="M160 221q24 15 48 8t44 5" /></g>
      {nucleus(205, 135, 44)}
      <g fill="none" stroke="#14b8a6" strokeWidth={5} strokeLinecap="round"><path d="M104 82q26-18 50 2" /><path d="M108 93q22-15 42 1" /><path d="M113 104q17-11 32 1" /></g><circle cx={158} cy={104} r={5} fill="#14b8a6" /><circle cx={98} cy={98} r={4} fill="#14b8a6" />
      {mito(300, 190, -25)}{mito(112, 165, 30)}{mito(258, 62, 12)}{mito(190, 250, 4)}
      {dots(16, 262, 78, 76, 62)}{dots(6, 88, 190, 50, 42)}
    </>
  ),
  plant: () => (
    <>
      <rect x={18} y={16} width={364} height={268} rx={18} fill="#65a30d" fillOpacity={0.35} stroke="#4d7c0f" strokeWidth={5} />
      <rect x={30} y={28} width={340} height={244} rx={13} fill="#d9f99d" fillOpacity={0.3} stroke="#ca8a04" strokeWidth={2.5} />
      <path d="M165 90q60-30 110 4 30 30 18 82-22 52-88 44-62-10-62-66 0-46 22-64Z" fill="#38bdf8" fillOpacity={0.35} stroke="#0ea5e9" strokeWidth={2.5} />
      {nucleus(110, 105, 32)}{chloro(330, 95, 60)}{chloro(230, 50, 4)}{chloro(145, 250, -6)}{chloro(345, 175, 85)}{chloro(62, 165, 82)}{chloro(75, 52, -18)}{mito(85, 215, 20)}{mito(290, 56, -15)}{mito(232, 252, 5)}
    </>
  ),
  earth: () => (
    <>
      <circle cx={200} cy={150} r={132} fill="#78553a" /><circle cx={200} cy={150} r={125} fill="#dc4a26" /><circle cx={200} cy={150} r={74} fill="#f59e0b" /><circle cx={200} cy={150} r={34} fill="#fef3c7" className="art-pulse" />
      <path d="M200 18A132 132 0 0 0 76 195Q112 176 126 150T158 100 200 18Z" fill="#2563eb" /><path d="M120 48q22 2 24 22t-20 26-36 6q8-34 32-54ZM82 128q22-4 24 14t-20 40q-14-28-4-54Z" fill="#22a34a" />
    </>
  ),
  atmosphere: () => (
    <>
      {[['#0b1030', 0, 56], ['#1e1b6b', 56, 66], ['#3730a3', 122, 62], ['#3b82c4', 184, 60], ['#8ccbf2', 244, 56]].map(([c, y, h]) => <rect key={y} y={Number(y)} width={400} height={Number(h)} fill={String(c)} />)}
      <path d="M0 300V286q60-14 120-4t130-4 150 4v18Z" fill="#3f8f3f" />
      <g fill="#fff">{Array.from({ length: 26 }, (_, i) => <circle key={i} cx={(i * 83) % 400} cy={(i * 29) % 112} r={i % 3 ? 0.8 : 1.5} className="art-twinkle" style={{ animationDelay: `${-i * 0.7}s` }} />)}<path d="M60 268a9 9 0 0 1 17-4 8 8 0 0 1 14 5H60Z" opacity={0.95} /><path className="art-drift" d="M150 236l34-3 7-8 4 1-3 7 12 3-12 2 2 6-4 1-7-6-33 1Z" /></g>
      <g className="art-meteor"><path d="M52 124l44 38" stroke="#fde68a" strokeWidth={3} strokeLinecap="round" /><circle cx={97} cy={163} r={4} fill="#fff7cd" /></g>
      <path d="M20 108q30-34 62-12t64-14" fill="none" stroke="#4ade80" strokeWidth={9} strokeOpacity={0.5} strokeLinecap="round" className="art-twinkle" />
      <g transform="translate(200 84) rotate(-14)"><rect x={-5} y={-4} width={10} height={8} fill="#e5e7eb" /><path d="M-24-5h15v10h-15ZM9-5h15v10H9Z" fill="#60a5fa" stroke="#dbeafe" /></g>
      <g fill="#fff" fontSize={10} opacity={0.85}><text x={8} y={242}>12 km</text><text x={8} y={182}>50 km</text><text x={8} y={120}>85 km</text><text x={8} y={54}>600 km</text></g>
    </>
  ),
  water: () => (
    <>
      <rect width={400} height={300} rx={10} fill="#7cc4ee" fillOpacity={0.35} />
      <circle cx={352} cy={44} r={22} fill="#fbbf24" /><circle cx={352} cy={44} r={27} fill="#fbbf24" opacity={0.3} className="art-puff" />
      <path d="M0 300V168Q46 108 84 132T176 218L232 238V300Z" fill="#65a34a" /><path d="M0 300V238q60 8 122 22t110 4v36Z" fill="#9a7447" /><path d="M0 282q70-8 130 2t96 2" fill="none" stroke="#38bdf8" strokeWidth={7} opacity={0.8} />
      <path d="M400 300V216q-60-10-110 4t-76 20l-4 60Z" fill="#2178c4" /><path d="M128 176q30 30 62 52t40 12" fill="none" stroke="#38bdf8" strokeWidth={6} strokeLinecap="round" />
      <g fill="#fff" stroke="#94a3b8" className="art-drift"><path d="M210 78a22 22 0 0 1 24-28 30 30 0 0 1 56 4 20 20 0 0 1 8 38H220a14 14 0 0 1-10-14Z" /><path d="M58 76a19 19 0 0 1 22-24 27 27 0 0 1 50 4 18 18 0 0 1 8 34H68a13 13 0 0 1-10-14Z" fill="#cbd5e1" /></g>
      <g stroke="#2563eb" strokeWidth={2.5} strokeLinecap="round">{[72, 88, 104, 136, 120].map((x, i) => <path key={x} d={`M${x} ${100 + (i % 2) * 7}l-4 11`} className="art-fall" style={{ animationDelay: `${-i * 0.27}s` }} />)}</g>
      <g transform="translate(112 170)"><rect x={-3} y={10} width={6} height={18} fill="#78553a" /><circle r={14} fill="#15803d" /></g>
      {arrow('M318 206q16-44-6-82', '#f97316')}{arrow('M338 206q12-36-4-66', '#f97316')}{arrow('M128 158q22-26 54-60', '#22a34a')}{arrow('M206 62q-26-10-54 0')}
    </>
  ),
  mitosis: Mitosis,
  heart: () => (
    <g className="art-beat">
      <path d="M200 274C130 244 84 188 92 128 98 84 150 72 200 92 252 70 306 86 312 132 318 194 268 246 200 274Z" fill="#9f1239" fillOpacity={0.35} stroke="#9f1239" strokeWidth={5} />
      <path d="M98 20h40v66H98Z" fill={BLUE} /><path d="M100 104q30-24 88-6v40q-46 14-84 2Z" fill={BLUE} opacity={0.9} /><path d="M104 152q40 12 86-2l4 100q-74-28-90-98Z" fill={BLUE} opacity={0.75} />
      <path d="M212 98q50-22 90 8l-2 34q-44 14-88 0Z" fill={RED} opacity={0.9} /><path d="M212 152q46 12 80 0-6 62-78 98Z" fill={RED} opacity={0.75} /><path d="M298 86h62v24h-60Z" fill={RED} />
      <path d="M186 168V74Q186 52 160 52H152" fill="none" stroke={BLUE} strokeWidth={20} /><path d="M218 172V66Q218 30 252 30T288 66" fill="none" stroke={RED} strokeWidth={22} />
      <path d="M201 98v158" stroke="#4c0519" strokeWidth={7} strokeLinecap="round" /><g stroke="#fecdd3" strokeWidth={3} strokeLinecap="round"><path d="M116 146l26 6M172 146l-24 6M224 146l26 6M284 146l-26 6" /></g>
    </g>
  ),
  spectrum: () => {
    // One wave, squeezing up as it goes
    let d = 'M4 90';
    for (let x = 4, phase = 0; x < 396; x += 0.5) { phase += 0.045 * 1.0098 ** x * 0.5; d += `L${x} ${(90 - 30 * Math.sin(phase)).toFixed(1)}`; }
    return (
      <>
        <defs><linearGradient id="dg-rainbow">{['#dc2626', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#4f46e5', '#7c3aed'].map((c, i) => <stop key={c} offset={i / 6} stopColor={c} />)}</linearGradient></defs>
        <path d={d} fill="none" stroke="var(--fg)" strokeWidth={1.6} className="wipe" />
        {BANDS.map((c, i) => <rect key={i} x={4 + i * 56} y={130} width={56} height={40} fill={c || 'url(#dg-rainbow)'} />)}
        <g fontSize={11} fill="var(--muted)"><text x={4} y={200}>Long waves</text><text x={396} y={200} textAnchor="end">Short waves</text><text x={4} y={216}>Less energy</text><text x={396} y={216} textAnchor="end">More energy</text></g>
        {arrow('M90 204H300')}
      </>
    );
  },
  solar: () => (
    <>
      <rect width={400} height={300} rx={10} fill="#070816" /><g fill="#fff">{Array.from({ length: 50 }, (_, i) => <circle key={i} cx={(i * 97) % 400} cy={(i * 53) % 300} r={i % 4 ? 0.7 : 1.3} className="art-twinkle" style={{ animationDelay: `${-i * 0.6}s` }} />)}</g>
      <circle cx={-34} cy={150} r={98} fill="#fbbf24" /><circle cx={-34} cy={150} r={106} fill="#fbbf24" fillOpacity={0.25} className="art-pulse" />
      {PLANETS.map(([x]) => <circle key={x} cx={-34} cy={150} r={x + 34} fill="none" stroke="#fff" opacity={0.13} />)}
      {PLANETS.map(([x, r, c], i) => <g key={x}><circle cx={x} cy={150} r={r} fill={c} />{i === 4 && <><path d="M198 140h48M197 158h50" stroke="#a9713f" strokeWidth={4} /><ellipse cx={233} cy={163} rx={6} ry={4} fill="#c2410c" /></>}{i === 5 && <ellipse cx={x} cy={150} rx={33} ry={7} fill="none" stroke="#f5e1a9" strokeWidth={3} transform={`rotate(-16 ${x} 150)`} />}</g>)}
      <text x={392} y={288} textAnchor="end" fontSize={10} fill="#fff" opacity={0.6}>Sizes and distances not to scale</text>
    </>
  ),
  volcano: () => (
    <>
      <rect width={400} height={300} rx={10} fill="#7cc4ee" fillOpacity={0.25} /><path d="M0 248h400v52H0Z" fill="#6b4a30" />
      <path d="M20 250 168 92h64L380 250Z" fill="#7c5a43" />{[0, 1, 2, 3].map((i) => <path key={i} d={`M${48 + i * 34} 250 ${174 + i * 5} ${104 + i * 4}M${352 - i * 34} 250 ${226 - i * 5} ${104 + i * 4}`} stroke={i % 2 ? '#4b3626' : '#a78a72'} strokeWidth={6} />)}
      <ellipse cx={200} cy={270} rx={84} ry={25} fill="#ea4b1c" className="art-pulse" /><path d="M190 258 192 94h16l2 164Z" fill="#ea4b1c" /><path d="M204 210 268 158" stroke="#ea4b1c" strokeWidth={9} strokeLinecap="round" />
      <path d="M176 92q24 16 48 0l4 8q-28 14-56 0Z" fill="#fb923c" /><path d="M178 94Q150 124 138 160T84 226" fill="none" stroke="#f97316" strokeWidth={11} strokeLinecap="round" />
      <g fill="#64748b">{[[200, 62, 20], [176, 42, 22], [224, 40, 24], [200, 24, 22], [252, 28, 16], [150, 28, 15]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} className="art-puff" style={{ animationDelay: `${-i * 1.3}s` }} />)}</g>
    </>
  ),
  rocks: () => (
    <>
      <ellipse cx={200} cy={262} rx={80} ry={24} fill="#ea4b1c" /><path d="M150 262q12-10 25 0t25 0 25 0 25 0" fill="none" stroke="#fdba74" strokeWidth={3} />
      <path d="M44 208 52 168 88 156 120 176 114 212 78 222Z" fill="#6b7280" />{dots(10, 58, 172, 48, 36)}
      <g fill="#b08d57">{[[80, 66, 10], [102, 78, 7], [122, 62, 9], [138, 76, 6], [94, 52, 5], [116, 84, 5], [146, 58, 5]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>
      {['#d9a86c', '#b9824a', '#e2bd88', '#a8703c'].map((c, i) => <rect key={c} x={250} y={36 + i * 14} width={80} height={14} fill={c} />)}<path d="M282 56q9-7 16 0-7 7-16 0l-5-5v10Z" fill="#6b4a30" />
      <path d="M284 168h82v46h-82Z" fill="#94a3b8" /><path d="M284 178q20 14 41 0t41 0M284 192q20 14 41 0t41 0M284 205q20 12 41 0t41 0" fill="none" stroke="#475569" strokeWidth={4} />
      {arrow('M130 246q-30-6-42-18')}{arrow('M76 150q-6-34 6-58')}{arrow('M156 64h86')}{arrow('M318 98q16 30 10 62')}{arrow('M316 222q-14 22-34 30')}
      <g fontSize={10} fill="var(--muted)" textAnchor="middle"><text x={106} y={258}>cools</text><text x={48} y={124}>weathers</text><text x={198} y={54}>settles</text><text x={362} y={124}>heat and</text><text x={362} y={137}>pressure</text><text x={326} y={250}>melts</text></g>
    </>
  ),
};
export const Art = ({ id }: { id: DiagramId }) => <>{TIP}{ART[id]()}</>;
