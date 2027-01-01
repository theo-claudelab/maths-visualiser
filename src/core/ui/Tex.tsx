import { say, sayTex } from '@/core/region';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { memo, useMemo } from 'react';

/** Render a LaTeX string with KaTeX. Bad input shows in red instead of throwing. \htmlClass{…}{…} is allowed so solvers can colour parts. */
export const Tex = memo(function Tex({ math, display = false, className }: { math: string; display?: boolean; className?: string }) {
  const html = useMemo(
    () => katex.renderToString(sayTex(math), { displayMode: display, throwOnError: false, strict: 'ignore', trust: (ctx) => ctx.command === '\\htmlClass' }),
    [math, display],
  );
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
});

/** Plain text with inline maths in $...$ (a \\$ inside is a dollar sign) and **bold**. */
export function RichText({ text, className }: { text: string; className?: string }) {
  const parts = say(text).split(/(\$(?:\\.|[^$\\])+\$|\*\*[^*]+\*\*|(?<![\w*])\*[a-zà-ÿ¿¡][^*\n]*\*(?![\w*]))/gi).filter(Boolean);
  return (
    <span className={className}>
      {parts.map((p, i) =>
        p.startsWith('$') ? (
          <Tex key={i} math={p.slice(1, -1)} />
        ) : p.startsWith('**') ? (
          <strong key={i} className="font-semibold text-fg">
            {p.slice(2, -2)}
          </strong>
        ) : /^\*[^*]+\*$/.test(p) ? (
          <em key={i}>{p.slice(1, -1)}</em>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </span>
  );
}
