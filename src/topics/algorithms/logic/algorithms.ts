export type SortId = 'bubble' | 'insertion' | 'selection' | 'merge' | 'quick';
export interface Frame {
  list: number[];
  /** Places being looked at, and places that are finished. */
  at: number[];
  done: number[];
  moved: boolean;
  say: string;
}
export type AlgorithmQuery = { kind: 'sort'; way: SortId; list: number[] | null } | { kind: 'search'; way: 'linear' | 'binary'; list: number[] | null; find: number | null };

export const SORTS: Record<SortId, { name: string; how: string; best: string; worst: string; code: string }> = {
  bubble: { name: 'Bubble sort', how: 'Look at each pair of neighbors, and swap them if they are the wrong way round. The biggest bubbles up to the end each time.', best: 'O(n)', worst: 'O(n²)', code: 'repeat\n  swapped ← false\n  for i ← 0 to n − 2\n    if list[i] > list[i + 1]\n      swap them\n      swapped ← true\nuntil not swapped' },
  insertion: { name: 'Insertion sort', how: 'Take the next item and slide it back to where it belongs, like sorting a hand of cards.', best: 'O(n)', worst: 'O(n²)', code: 'for i ← 1 to n − 1\n  j ← i\n  while j > 0 and list[j − 1] > list[j]\n    swap list[j − 1] and list[j]\n    j ← j − 1' },
  selection: { name: 'Selection sort', how: 'Find the smallest of what is left, and put it next.', best: 'O(n²)', worst: 'O(n²)', code: 'for i ← 0 to n − 2\n  least ← i\n  for j ← i + 1 to n − 1\n    if list[j] < list[least]\n      least ← j\n  swap list[i] and list[least]' },
  merge: { name: 'Merge sort', how: 'Split into halves until each piece is one item, then join the pieces back in order.', best: 'O(n log n)', worst: 'O(n log n)', code: 'function sort(list)\n  if list has 1 item, return it\n  left ← sort(first half)\n  right ← sort(second half)\n  return merge(left, right)' },
  quick: { name: 'Quick sort', how: 'Pick a pivot, put smaller items before it and bigger ones after, then do the same to each side.', best: 'O(n log n)', worst: 'O(n²)', code: 'function sort(list)\n  if list has 0 or 1 items, return\n  pivot ← last item\n  move smaller items before it\n  sort(items before pivot)\n  sort(items after pivot)' },
};

/** Every look and every move, to play back. */
export function sortFrames(way: SortId, start: number[]): Frame[] {
  const a = [...start];
  const n = a.length;
  const out: Frame[] = [];
  const done = new Set<number>();
  const show = (at: number[], say: string, moved = false) => out.push({ list: [...a], at, done: [...done], moved, say });
  const swap = (i: number, j: number) => { [a[i], a[j]] = [a[j], a[i]]; };
  show([], 'Ready.');
  if (way === 'bubble')
    for (let end = n - 1; end > 0; end--) {
      let swapped = false;
      for (let i = 0; i < end; i++) {
        show([i, i + 1], `Is ${a[i]} bigger than ${a[i + 1]}?`);
        if (a[i] > a[i + 1]) { swap(i, i + 1); swapped = true; show([i, i + 1], `Yes: swap them.`, true); }
      }
      done.add(end);
      if (!swapped) break;
    }
  else if (way === 'insertion')
    for (let i = 1; i < n; i++) {
      show([i], `Take ${a[i]}.`);
      let j = i;
      for (; j > 0 && a[j - 1] > a[j]; j--) { swap(j - 1, j); show([j - 1, j], `${a[j]} is bigger, so slide past it.`, true); }
    }
  else if (way === 'selection')
    for (let i = 0; i < n - 1; i++) {
      let least = i;
      for (let j = i + 1; j < n; j++) { show([least, j], `Smallest so far is ${a[least]}. Is ${a[j]} smaller?`); if (a[j] < a[least]) least = j; }
      swap(i, least);
      done.add(i);
      show([i, least], `Put ${a[i]} in place ${i + 1}.`, true);
    }
  else if (way === 'merge') {
    const go = (lo: number, hi: number) => {
      if (hi - lo < 2) return;
      const mid = Math.ceil((lo + hi) / 2);
      go(lo, mid);
      go(mid, hi);
      const [l, r] = [a.slice(lo, mid), a.slice(mid, hi)];
      const range = Array.from({ length: hi - lo }, (_, i) => lo + i);
      show(range, `Join ${l.join(', ')} with ${r.join(', ')}.`);
      const joined: number[] = [];
      let [i, j] = [0, 0];
      while (i < l.length || j < r.length) joined.push(j >= r.length || (i < l.length && l[i] <= r[j]) ? l[i++] : r[j++]);
      a.splice(lo, hi - lo, ...joined);
      show(range, `In order: ${joined.join(', ')}.`, true);
    };
    go(0, n);
  } else {
    const go = (lo: number, hi: number) => {
      if (lo > hi) return;
      if (lo === hi) { done.add(lo); return; }
      const pivot = a[hi];
      let store = lo;
      for (let i = lo; i < hi; i++) { show([i, hi], `Is ${a[i]} smaller than the pivot, ${pivot}?`); if (a[i] < pivot) { if (i !== store) { swap(i, store); show([i, store], 'Yes: move it to the front part.', true); } store++; } }
      swap(store, hi);
      done.add(store);
      show([store], `The pivot, ${pivot}, is in its final place.`, true);
      go(lo, store - 1);
      go(store + 1, hi);
    };
    go(0, n - 1);
  }
  for (let i = 0; i < n; i++) done.add(i);
  show([], 'Sorted!');
  return out;
}
export function searchFrames(way: 'linear' | 'binary', list: number[], find: number): Frame[] {
  const out: Frame[] = [];
  const all = list.map((_, i) => i);
  const show = (at: number[], done: number[], say: string, moved = false) => out.push({ list, at, done, moved, say });
  show([], [], `Looking for ${find}.`);
  if (way === 'linear') {
    for (let i = 0; i < list.length; i++) {
      if (list[i] === find) { show([i], all.slice(0, i), `Found it, after ${i + 1} look${i ? 's' : ''}.`, true); return out; }
      show([i], all.slice(0, i), `${list[i]}? No.`);
    }
  } else {
    let [lo, hi, looks] = [0, list.length - 1, 0];
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      const gone = all.filter((i) => i < lo || i > hi);
      looks++;
      if (list[mid] === find) { show([mid], gone, `Found it, after ${looks} look${looks > 1 ? 's' : ''}.`, true); return out; }
      show([mid], gone, `The middle is ${list[mid]}, which is too ${list[mid] < find ? 'small: throw away everything before it' : 'big: throw away everything after it'}.`);
      if (list[mid] < find) lo = mid + 1;
      else hi = mid - 1;
    }
  }
  show([], all, `${find} isn't in the list.`);
  return out;
}

const NAMES = 'bubble|insertion|selection|merge|quick';
export function readAlgorithm(input: string): AlgorithmQuery | null {
  const s = input.trim().toLowerCase().replace(/[?.!]+$/, '').replace(/\s+/g, ' ');
  const numbers = (t: string) => { const xs = (t.match(/\d+/g) ?? []).map(Number).filter((n) => n < 1000); return xs.length > 1 ? xs.slice(0, 16) : null; };
  let m = new RegExp(`^(?:show me |visuali[sz]e |how does )?(?:an? |the )?(${NAMES}) ?sort(?: (?:algorithm|work|visuali[sz]er|animation))?(?:(?: of| on| with|:)? ([\\d, ]+))?$`).exec(s);
  if (m) return { kind: 'sort', way: m[1] as SortId, list: m[2] ? numbers(m[2]) : null };
  if (/^(?:sorting(?: algorithms?)?|sorting visuali[sz]er|sort algorithms?)$/.test(s)) return { kind: 'sort', way: 'bubble', list: null };
  m = /^(?:show me |visuali[sz]e )(?:an? |the )?(linear|binary) search$/.exec(s) ?? /^(linear|binary) search(?: (?:algorithm|visuali[sz]er|animation|demo))$/.exec(s) ?? /^(linear|binary) search(?: for)? (\d+)(?: in ([\d, ]+))?$/.exec(s);
  return m ? { kind: 'search', way: m[1] as 'linear', find: m[2] ? Number(m[2]) : null, list: m[3] ? numbers(m[3]) : null } : null;
}
