/** name | grams in an American cup (237 ml) | other names */
export const FOODS: { name: string; grams: number; names: string[] }[] = `flour|120|all purpose flour,all-purpose flour,plain flour,self rising flour
bread flour|120|strong flour
whole wheat flour|113|wholemeal flour
almond flour|96|ground almonds
sugar|200|white sugar,granulated sugar,caster sugar
brown sugar|213|
powdered sugar|114|icing sugar,confectioners sugar
butter|227|margarine
milk|240|whole milk,buttermilk
cream|235|heavy cream,double cream,whipping cream
yogurt|245|greek yogurt,yoghurt
sour cream|230|
oil|218|olive oil,vegetable oil
honey|340|
maple syrup|315|
cocoa powder|85|cocoa
oats|90|rolled oats,oatmeal
rice|185|uncooked rice,white rice
peanut butter|270|
chocolate chips|170|
cornstarch|120|cornflour
cheese|113|grated cheese,shredded cheese,cheddar
breadcrumbs|110|bread crumbs
chopped nuts|115|nuts,walnuts,pecans
raisins|150|
salt|290|table salt
baking powder|220|
water|237|`.split('\n').map((l) => { const [name, g, n] = l.split('|'); return { name, grams: Number(g), names: [name, ...n.split(',').filter(Boolean)] }; });

/** Each measure, in cups (or in grams). */
export const MEASURES = { cups: 1, tablespoons: 1 / 16, teaspoons: 1 / 48, sticks: 0.5, grams: null, ounces: null } as const;
export type Measure = keyof typeof MEASURES;
export interface Kitchen { amount: number; from: Measure; to: Measure; food: number }
const GRAMS = { grams: 1, ounces: 28.3495 } as Record<string, number>;
export function convertKitchen(k: Kitchen, to = k.to): number {
  const g = FOODS[k.food].grams;
  const grams = k.from in GRAMS ? k.amount * GRAMS[k.from] : k.amount * MEASURES[k.from]! * g;
  return to in GRAMS ? grams / GRAMS[to] : grams / (MEASURES[to]! * g);
}
const unitOf = (s: string): Measure | null => (/^cups?$/.test(s) ? 'cups' : /^(?:tbsps?|tablespoons?)$/.test(s) ? 'tablespoons' : /^(?:tsps?|teaspoons?)$/.test(s) ? 'teaspoons' : /^sticks?$/.test(s) ? 'sticks' : /^(?:g|grams?)$/.test(s) ? 'grams' : /^(?:oz|ounces?)$/.test(s) ? 'ounces' : null);
const UNIT = '(cups?|tbsps?|tablespoons?|tsps?|teaspoons?|sticks?|g|grams?|oz|ounces?)';
const VULGAR: Record<string, string> = { '½': '1/2', '¼': '1/4', '¾': '3/4', '⅓': '1/3', '⅔': '2/3' };
const number = (s: string) => { const t = s.trim(); if (/^an?$/.test(t)) return 1; return t.split(' ').reduce((n, p) => { const [a, b] = p.split('/').map(Number); return n + (b ? a / b : a); }, 0); };
const AMOUNT = '(an? |(?:\\d+(?:\\.\\d+)? )?\\d+\\/\\d+ ?|\\d+(?:\\.\\d+)? ?)';
export function readKitchen(input: string): Kitchen | null {
  const s = input.trim().toLowerCase().replace(/[½¼¾⅓⅔]/g, (c) => ` ${VULGAR[c]}`).replace(/[?.!]+$/, '').replace(/\s+/g, ' ').trim();
  if (/^(?:kitchen|cooking|baking) (?:converter|conversions?|measurements?)$|^cups to grams$/.test(s)) return { amount: 1, from: 'cups', to: 'grams', food: 0 };
  let m = new RegExp(`^(?:convert |what is )?${AMOUNT}?${UNIT} (?:of )?([a-z -]+?) (?:in|to|into) ${UNIT}$`).exec(s);
  let [amount, from, food, to] = m ? m.slice(1) : [];
  if (!m) { m = new RegExp(`^how many ${UNIT} (?:are )?(?:there )?(?:is |are )?(?:in )?${AMOUNT}${UNIT} (?:of )?([a-z -]+)$`).exec(s); if (m) [to, amount, from, food] = m.slice(1); }
  if (!m) { m = new RegExp(`^how (?:much|many grams) (?:does|do|is|are)(?: in)? ${AMOUNT}${UNIT} (?:of )?([a-z -]+?)(?: weigh)?$`).exec(s); if (m) { [amount, from, food] = m.slice(1); to = 'grams'; } }
  const i = FOODS.findIndex((f) => f.names.includes(food?.trim()));
  const [a, b] = [unitOf(from ?? ''), unitOf(to ?? '')];
  return i < 0 || !a || !b || a === b ? null : { amount: amount ? number(amount) : 1, from: a, to: b, food: i };
}
export const kitchenQuestion = (k: Kitchen) => `${Math.round(k.amount * 1000) / 1000} ${k.from} of ${FOODS[k.food].name} in ${k.to}`;
