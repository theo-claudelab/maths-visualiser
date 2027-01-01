import { describe, expect, it } from 'vitest';
import { inAmerican, pieces, rank, readMeal, readRecipes, scale, splitSteps } from './recipes';

describe('reading', () => {
  it.each([['chicken pasta recipe', 'chicken pasta'], ['recipe for lasagna', 'lasagna'], ['easy pancakes recipe', 'pancakes'], ['how to bake a cake', 'cake']])('%s', (q, text) => expect(readRecipes(q)).toEqual({ kind: 'find', text }));
  it('with what you have', () => expect(readRecipes('what can I make with chicken and rice')).toEqual({ kind: 'with', text: 'chicken and rice' }));
  it.each(['recipe for success', 'how to cook the books now please and then', 'receipt'])('not %s', (q) => expect(readRecipes(q)?.kind === 'find' && readRecipes(q)).not.toMatchObject({ text: 'success' }));
});
describe('amounts', () => {
  it.each([['1 cup', 2, '2 cup'], ['1/2 tsp', 2, '1 tsp'], ['1 1/2 cups', 2, '3 cups'], ['¼ cup', 3, '¾ cup'], ['200g', 1.5, '300g'], ['1', 0.5, '½'], ['2-3 cloves', 2, '4-6 cloves'], ['1 (14 oz) can', 2, '2 (14 oz) can'], ['Pinch', 4, 'Pinch'], ['To taste', 2, 'To taste'], ['1½ tbsp', 2, '3 tbsp']] as const)('%s × %s', (a, by, out) => expect(scale(a, by)).toBe(out));
  it.each([['100g', '3½ oz'], ['500g', '1 lb'], ['1 kg', '2¼ lb'], ['250ml', '1 cup'], ['500 ml', '2 cups'], ['5ml', '1 tsp'], ['2 tbsp', null], ['3', null]])('%s in American', (a, out) => expect(inAmerican(a)).toBe(out));
});
describe('steps', () => {
  it('takes the numbers and headings off', () => expect(splitSteps('STEP 1\r\n1. Boil the pasta.\r\n\r\n2) Add sauce.\r\n\u25a2 Serve')).toEqual(['Boil the pasta.', 'Add sauce.', 'Serve']));
  it('keeps amounts at the start of a line', () => expect(splitSteps('200g of flour goes in first')).toEqual(['200g of flour goes in first']));
  it('cuts up a long paragraph', () => expect(splitSteps(Array.from({ length: 12 }, () => 'Stir the sauce until it is nice and thick.').join(' ')).length).toBeGreaterThan(2));
  it('finds times and heats', () => {
    expect(pieces('Bake at 180C for 25-30 minutes', true)).toEqual([{ text: 'Bake at ' }, { text: '180C', also: '355°F' }, { text: ' for ' }, { text: '25-30 minutes', seconds: 1500 }]);
    expect(pieces('Simmer for 1 hour and 15 minutes', true).at(-1)).toMatchObject({ seconds: 4500 });
    expect(pieces('Heat to 350F (180C)', true).some((p) => 'also' in p)).toBe(false);
    expect(pieces('Wait a second', true)).toHaveLength(1);
  });
});
const m = (name: string, text = '') => ({ meal: { id: name, name, picture: '' }, text });
const names = (r: { list: { name: string }[] }) => r.list.map((x) => x.name);
it('puts what was asked for first', () => {
  const r = rank([m('Chicken Alfredo Primavera', 'pasta'), m('Chicken Handi'), m('Chicken & chorizo pasta')], 'chicken pasta');
  expect(names(r)).toEqual(['Chicken & chorizo pasta', 'Chicken Alfredo Primavera']);
  expect(names(rank([m('Pancakes'), m('Dundee cake'), m('Carrot Cake')], 'cake'))[2]).toBe('Pancakes');
  expect(names(rank([m('Choc Chip Cookies'), m('Hot Chocolate Fudge')], 'chocolate chip cookies'))).toEqual(['Choc Chip Cookies']);
});
it('says when nothing is quite it, with the dish counting most', () => {
  const r = rank([m('Beef pho'), m('Baked Tacos')], 'beef tacos');
  expect(r.sure).toBe(false);
  expect(names(r)[0]).toBe('Baked Tacos');
});
it('reads what comes back, and no odd links', () => {
  const r = readMeal({ idMeal: '1', strMeal: 'X', strMealThumb: 'javascript:alert(1)', strArea: 'Unknown', strIngredient1: 'Egg', strMeasure1: ' 2  ', strIngredient2: '', strInstructions: 'Cook.', strYoutube: '', strSource: null });
  expect(r).toMatchObject({ picture: '', from: '', ingredients: [{ what: 'Egg', amount: '2' }], video: null, source: null });
});
