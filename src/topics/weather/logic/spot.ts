import { useHere } from '@/core/live/here';
import { homeCity } from './weather';
import type { Spot } from './weather';

/** Somewhere that was named, or else wherever you are: where you've said, or your time zone's city until then. */
export function useSpot(place: string | null = null, guess?: string): { spot: Spot; key: string; guessed: boolean } {
  const here = useHere();
  const spot: Spot = place ? { place, guess } : (here ?? { place: homeCity() });
  return { spot, key: 'place' in spot ? spot.place.toLowerCase() : `${spot.latitude},${spot.longitude}`, guessed: !place && !here };
}
