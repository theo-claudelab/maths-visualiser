import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readRecipes } from './logic/recipes';
import type { RecipeQuery } from './logic/recipes';

/** Recipes, with amounts for however many you're feeding and timers in the steps. */
export const recipes: TopicModule<RecipeQuery> = {
  id: 'recipes',
  name: 'Recipes',
  live: true,
  examples: [{ input: 'pancakes recipe' }, { input: 'recipe for lasagna' }, { input: 'what can I make with chicken' }, { input: 'what should I cook' }],
  recognise(input) {
    const problem = readRecipes(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/RecipesScene'), 'RecipesScene'),
};
