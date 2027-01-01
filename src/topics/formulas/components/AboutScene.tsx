import { useState } from 'react';
import { useAsk } from '@/core/ask';
import { say } from '@/core/region';
import { Tex } from '@/core/ui/Tex';
import { Button, Panel } from '@/core/ui/primitives';
import { fields, questionFrom } from '../logic/about';
import type { About } from '../logic/about';
import { QUANTITIES } from '../logic/equations';
import type { Equation } from '../logic/equations';
import { equationTex, inWords, nameIn, shownUnit } from '../logic/solve';

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
/** Every equation with this in it. Fill in all but one box and it's worked out. */
export function AboutScene({ problem: p }: { problem: About }) {
  return (
    <Panel title={capital(p.name)}>
      <p className="mb-4 text-sm text-muted">{say('Fill in what you know and leave one blank.')}</p>
      <ul className="trickle grid grid-cols-1 gap-3 md:grid-cols-2">
        {p.equations.map((e) => <Fill key={`${equationTex(e)}|${JSON.stringify(p.given)}`} e={e} given={p.given} />)}
      </ul>
    </Panel>
  );
}

function Fill({ e, given }: { e: Equation; given: Record<string, string> }) {
  const ask = useAsk();
  const [values, setValues] = useState<Record<string, string>>(given);
  const question = questionFrom(e, values);
  return (
    <li className="min-w-0">
      <form className="flex h-full flex-col rounded-2xl border border-line p-3 sm:p-4" onSubmit={(ev) => { ev.preventDefault(); if (question) ask(question); }}>
        <p className="text-center text-xl"><Tex math={equationTex(e)} /></p>
        <p className="mt-1 mb-3 text-center text-sm text-muted">{capital(say(inWords(e)))}</p>
        <div className="mb-3 space-y-2">
          {fields(e).map((k) => (
            <label key={k} className="flex items-center gap-3 text-sm">
              <span className="w-8 shrink-0 text-center">{!QUANTITIES[k].tex.includes('\\text') && <Tex math={QUANTITIES[k].tex} />}</span>
              <span className="min-w-0 flex-1">{capital(nameIn(e, k))}</span>
              <input value={values[k] ?? ''} onChange={(ev) => setValues({ ...values, [k]: ev.target.value })} placeholder="?" inputMode="text" autoComplete="off" className="h-9 w-20 sm:w-24 rounded-lg border border-line bg-surface px-2 text-right tabular-nums outline-none focus:border-accent" />
              <span className="w-14 shrink-0 text-muted">{QUANTITIES[k].unit && (k === 'sc' ? '1 : n' : <Tex math={shownUnit(k, QUANTITIES[k].unit)} />)}</span>
            </label>
          ))}
        </div>
        <Button type="submit" size="sm" variant={question ? 'primary' : 'secondary'} disabled={!question} className="mt-auto self-center">Work it out</Button>
      </form>
    </li>
  );
}
