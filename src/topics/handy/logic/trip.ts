/** All in the units asked with: miles and mpg (American or British gallons), or km and liters per 100 km. */
export interface Trip { distance: number; unit: 'miles' | 'km'; use: number; price: number; people: number; sign: string }
export const mpgToLitres = (mpg: number, uk: boolean) => (uk ? 282.481 : 235.215) / mpg;
/** How much fuel (gallons, or liters) and what it costs. British prices are per liter even though cars are in mpg. */
export function costOf(t: Trip, uk: boolean) {
  const fuel = t.unit === 'km' ? (t.distance * t.use) / 100 : t.distance / t.use;
  const sold = t.unit === 'miles' && uk ? fuel * 4.54609 : fuel;
  const cost = sold * t.price;
  // 2.31 kg of CO2 from a liter of gasoline
  const litres = t.unit === 'km' ? fuel : fuel * (uk ? 4.54609 : 3.78541);
  return { fuel: sold, cost, each: cost / t.people, co2: litres * 2.31 };
}
export function readTrip(input: string, uk: boolean): Trip | null {
  const s = input.trim().toLowerCase().replace(/[?!]+$/, '').replace(/,(?=\d{3})/g, '').replace(/\s+/g, ' ');
  const start: Trip = uk ? { distance: 200, unit: 'miles', use: 40, price: 1.4, people: 1, sign: '£' } : { distance: 300, unit: 'miles', use: 28, price: 3.2, people: 1, sign: '$' };
  if (!/^(?:gas|petrol|fuel|road trip|trip)\b.*\b(?:cost|calculator|for)\b|^(?:cost|how much) .*\b(?:gas|petrol|fuel|drive)\b/.test(s)) return null;
  const km = /(\d+(?:\.\d+)?) ?(?:km|kilomet(?:er|re)s?)\b/.exec(s);
  const miles = /(\d+(?:\.\d+)?) ?(?:mi|miles?)\b/.exec(s);
  const mpg = /(\d+(?:\.\d+)?) ?mpg/.exec(s);
  const per = /(\d+(?:\.\d+)?) ?l(?:iters?|itres?)?(?:\/| per )100/.exec(s);
  const price = /([$£€]) ?(\d*\.?\d+)/.exec(s);
  const people = /(\d+) people/.exec(s);
  if (!km && !miles && !/^(?:gas|petrol|fuel|(?:road )?trip)(?: trip)?(?: cost)?(?: calculator)?$/.test(s)) return null;
  const unit = km ? 'km' : 'miles';
  const use = unit === 'km' ? (per ? Number(per[1]) : mpg ? Math.round(mpgToLitres(Number(mpg[1]), uk) * 10) / 10 : 7) : Number(mpg?.[1] ?? start.use);
  const distance = Number((km ?? miles)?.[1] ?? start.distance);
  return use > 0 ? { distance, unit, use, price: price ? Number(price[2]) : unit === 'km' && !uk ? 1.5 : start.price, people: Math.max(1, Number(people?.[1] ?? 1)), sign: price?.[1] ?? start.sign } : null;
}
export const tripQuestion = (t: Trip, uk: boolean) => `${uk ? 'petrol' : 'gas'} cost for ${t.distance} ${t.unit} at ${t.use} ${t.unit === 'km' ? 'l/100km' : 'mpg'}, ${t.sign}${t.price}${t.people > 1 ? `, ${t.people} people` : ''}`;
