/**
 * The app's springs. Each overshoots a touch and settles quickly, so movement feels alive
 * rather than mechanical, without wobbling. (Damping ratio about 0.6–0.7.)
 */

/** The default for anything that moves: tokens, cards, panels, layout changes. */
export const SPRING = { type: 'spring', stiffness: 340, damping: 24, mass: 0.9 } as const;
/** Bigger, slower moves, like the whole page re-laying out. */
export const SPRING_SOFT = { type: 'spring', stiffness: 220, damping: 19 } as const;
/** Small, quick things: toggles, chips, keys, progress bars. */
export const SPRING_SNAPPY = { type: 'spring', stiffness: 520, damping: 27 } as const;
