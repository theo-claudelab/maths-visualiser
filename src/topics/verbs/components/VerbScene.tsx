import { useAsk } from '@/core/ask';
import { WorkedScene } from '@/core/steps/WorkedScene';
import { Chip, Panel, cx } from '@/core/ui/primitives';
import { PEOPLE, TENSES } from '../logic/data';
import type { Tense } from '../logic/data';
import { NAMES, tenseName } from '../logic/verbs';
import type { VerbProblem } from '../logic/verbs';

export function VerbScene({ problem }: { problem: VerbProblem }) {
  const ask = useAsk();
  const { lang, verb, tense, person, forms, endings } = problem;
  return (
    <WorkedScene
      problem={problem}
      side={(stepper) => {
        const shown = stepper.index >= problem.steps.length - 1;
        return (
          <>
            <Panel title={`${verb.verb} · ${verb.means}`}>
              <table className="w-full">
                <caption className="sr-only">{verb.verb} in the {tenseName(lang, tense)}</caption>
                <tbody className="trickle">
                  {forms.map((form, i) => {
                    const cut = endings[i] && form.endsWith(endings[i]) ? form.length - endings[i].length : form.length;
                    return (
                      <tr key={i} className={cx('border-t border-line first:border-0', person === i && 'text-accent')}>
                        <th scope="row" className="py-2 pr-3 text-left text-sm font-normal text-muted">{PEOPLE[lang][i]}</th>
                        <td className="py-2 font-medium">{shown ? <>{form.slice(0, cut)}<span className="text-accent">{form.slice(cut)}</span></> : <span className="text-muted">…</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Panel>
            <Panel title="Other tenses">
              <div className="trickle flex flex-wrap gap-2">
                {(Object.keys(TENSES[lang]) as Tense[]).filter((t) => t !== tense).map((t) => (
                  <Chip key={t} onClick={() => ask(`conjugate ${verb.verb} in the ${tenseName(lang, t)} in ${NAMES[lang]}`)}>{tenseName(lang, t)}</Chip>
                ))}
              </div>
            </Panel>
          </>
        );
      }}
    />
  );
}
