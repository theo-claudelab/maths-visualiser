import { useState } from 'react';
import { canLocate, forgetHere, locate, useHere } from '@/core/live/here';
import { by } from '@/core/region';
import { Button } from '@/core/ui/primitives';
import { homeCity } from '../logic/weather';

/** Says where an answer is going by, and offers to use where you really are. */
export function Whereabouts({ like = 'weather' }: { like?: string }) {
  const here = useHere();
  const [asking, setAsking] = useState<'no' | 'yes' | 'refused'>('no');
  if (!canLocate()) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 text-sm text-muted">
      {here ? (here.name ? `Going by ${here.name}.` : 'Going by your location, to the nearest kilometer or so.') : asking === 'refused' ? `Couldn't get your location. Type a place instead, like “${like} in ${by('Boston', 'Leeds')}”.` : `Going by your time zone (${homeCity()}).`}
      {here ? <Button size="sm" onClick={forgetHere}>Forget it</Button> : asking !== 'refused' && <Button size="sm" disabled={asking === 'yes'} onClick={() => (setAsking('yes'), void locate().then((got) => setAsking(got ? 'no' : 'refused')))}>Use my location</Button>}
    </div>
  );
}
