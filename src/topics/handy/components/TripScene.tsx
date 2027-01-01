import { useAsk } from '@/core/ask';
import { LOCALE, uk } from '@/core/region';
import { AnswerLayout, Facts, Headline } from '@/core/ui/Answer';
import { NumberField, Slider } from '@/core/ui/fields';
import { Panel, Segmented } from '@/core/ui/primitives';
import { costOf, tripQuestion } from '../logic/trip';
import type { Trip } from '../logic/trip';

export function TripScene({ problem: t }: { problem: Trip }) {
  const ask = useAsk();
  const set = (x: Partial<Trip>) => ask(tripQuestion({ ...t, ...x }, uk));
  const r = costOf(t, uk);
  const cash = (v: number) => `${t.sign}${v.toLocaleString(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const km = t.unit === 'km';
  const litres = km || uk;
  return (
    <AnswerLayout>
      <Headline label={t.people > 1 ? 'Each person pays' : uk ? 'Petrol for the trip' : 'Gas for the trip'} value={cash(r.each)} note={`There and back: ${cash(r.each * 2)}`} />
      <Panel>
        <div className="space-y-6">
          <div className="grid grid-cols-2 items-center gap-3"><NumberField label="Distance" value={t.distance} min={0} max={1e6} onChange={(distance) => set({ distance })} /><Segmented label="Unit" value={t.unit} onChange={(unit) => unit !== t.unit && set(unit === 'km' ? { unit, distance: Math.round(t.distance * 1.609), use: 7, price: uk ? t.price : Math.round((t.price / 3.785) * 100) / 100 } : { unit, distance: Math.round(t.distance / 1.609), use: uk ? 40 : 28, price: uk ? t.price : Math.round(t.price * 3.785 * 100) / 100 })} options={[{ value: 'miles', label: 'Miles' }, { value: 'km', label: 'km' }]} /></div>
          {km ? <Slider label="What the car uses" value={t.use} min={3} max={20} step={0.1} show={`${t.use} L per 100 km`} onChange={(use) => set({ use })} /> : <Slider label="Miles per gallon" value={t.use} min={8} max={80} show={`${t.use} mpg`} onChange={(use) => set({ use })} />}
          <Slider label={litres ? 'Price of a liter' : 'Price of a gallon'} value={t.price} min={litres ? 0.5 : 1.5} max={litres ? 3 : 8} step={0.01} show={cash(t.price)} onChange={(price) => set({ price })} />
          <Slider label="People sharing" value={t.people} min={1} max={8} onChange={(people) => set({ people })} />
        </div>
      </Panel>
      <Facts items={[{ label: 'Altogether', value: cash(r.cost) }, { label: 'Fuel', value: `${r.fuel.toFixed(1)} ${litres ? 'L' : 'gallons'}` }, { label: 'CO₂', value: uk || km ? `${Math.round(r.co2)} kg` : `${Math.round(r.co2 * 2.2046)} lb` }]} />
    </AnswerLayout>
  );
}
