import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import type { Lang } from './logic/data';
import { NAMES, VerbError, readVerb, similarVerb, tenseName } from './logic/verbs';
import type { VerbProblem } from './logic/verbs';

const VerbScene = lazyScene(() => import('./components/VerbScene'), 'VerbScene');

const verbs = (lang: Lang, examples: string[]): TopicModule<VerbProblem> => ({
  id: lang,
  name: `${NAMES[lang]} verbs`,
  examples: examples.map((input) => ({ input })),
  recognise(input) {
    try {
      const problem = readVerb(input, lang);
      return problem && { problem, badge: `${NAMES[lang]} · ${tenseName(lang, problem.tense)}` };
    } catch (e) {
      if (e instanceof VerbError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: VerbScene,
  similar: (problem, _input, rand) => similarVerb(problem, rand),
});

export const spanish = verbs('spanish', ['conjugate hablar in the present', 'yo form of tener in the present', 'conjugate dormir in the preterite', 'ellos form of comer in the imperfect', 'nosotros form of vivir in the future', 'conjugate hacer in the present perfect', 'conjugate hablar in the subjunctive', 'conjugate estudiar in the present progressive']);
export const french = verbs('french', ['conjugate parler in the present', 'nous form of finir in the present', 'conjugate aller in the passé composé', 'tu form of avoir in the future', 'ils form of faire in the imparfait', 'conjugate vouloir in the conditional', 'conjugate finir in the subjunctive']);
export const german = verbs('german', ['conjugate spielen in the present', 'du form of sprechen in the present', 'conjugate gehen in the perfect', 'wir form of machen in the perfect', 'er form of lernen in the future', 'conjugate gehen in the simple past', 'ich form of spielen in the conditional']);
