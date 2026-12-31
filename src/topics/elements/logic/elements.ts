export type Kind = 'n' | 'g' | 'a' | 'e' | 'm' | 'h' | 'p' | 't' | 'l' | 'c';
export const KINDS: Record<Kind, string> = { a: 'Alkali metal', e: 'Alkaline earth metal', t: 'Transition metal', p: 'Other metal', m: 'Metalloid', n: 'Non-metal', h: 'Halogen', g: 'Noble gas', l: 'Lanthanide', c: 'Actinide' };
export interface Element {
  number: number;
  symbol: string;
  name: string;
  /** Relative atomic mass, or in brackets the mass number of the longest-lived form if none are stable. */
  mass: string;
  kind: Kind;
  /** At room temperature; ? if nobody has made enough to tell. */
  state: 'g' | 'l' | 's' | '?';
  /** Groups 1 to 18; null for the two rows underneath. */
  group: number | null;
  period: number;
  /** How many electrons in each shell. */
  shells: number[];
}

// symbol, name, mass, kind, state: in order of atomic number
const DATA =
  'H,Hydrogen,1.008,n,g;He,Helium,4.003,g,g;Li,Lithium,6.94,a,s;Be,Beryllium,9.012,e,s;B,Boron,10.81,m,s;C,Carbon,12.011,n,s;N,Nitrogen,14.007,n,g;' +
  'O,Oxygen,15.999,n,g;F,Fluorine,18.998,h,g;Ne,Neon,20.18,g,g;Na,Sodium,22.99,a,s;Mg,Magnesium,24.305,e,s;Al,Aluminium,26.982,p,s;Si,Silicon,28.085,m,s;' +
  'P,Phosphorus,30.974,n,s;S,Sulfur,32.06,n,s;Cl,Chlorine,35.45,h,g;Ar,Argon,39.95,g,g;K,Potassium,39.098,a,s;Ca,Calcium,40.078,e,s;' +
  'Sc,Scandium,44.956,t,s;Ti,Titanium,47.867,t,s;V,Vanadium,50.942,t,s;Cr,Chromium,51.996,t,s;Mn,Manganese,54.938,t,s;Fe,Iron,55.845,t,s;' +
  'Co,Cobalt,58.933,t,s;Ni,Nickel,58.693,t,s;Cu,Copper,63.546,t,s;Zn,Zinc,65.38,t,s;Ga,Gallium,69.723,p,s;Ge,Germanium,72.63,m,s;As,Arsenic,74.922,m,s;' +
  'Se,Selenium,78.971,n,s;Br,Bromine,79.904,h,l;Kr,Krypton,83.798,g,g;Rb,Rubidium,85.468,a,s;Sr,Strontium,87.62,e,s;Y,Yttrium,88.906,t,s;' +
  'Zr,Zirconium,91.224,t,s;Nb,Niobium,92.906,t,s;Mo,Molybdenum,95.95,t,s;Tc,Technetium,[98],t,s;Ru,Ruthenium,101.07,t,s;Rh,Rhodium,102.906,t,s;' +
  'Pd,Palladium,106.42,t,s;Ag,Silver,107.868,t,s;Cd,Cadmium,112.414,t,s;In,Indium,114.818,p,s;Sn,Tin,118.71,p,s;Sb,Antimony,121.76,m,s;' +
  'Te,Tellurium,127.6,m,s;I,Iodine,126.904,h,s;Xe,Xenon,131.293,g,g;Cs,Caesium,132.905,a,s;Ba,Barium,137.327,e,s;La,Lanthanum,138.905,l,s;' +
  'Ce,Cerium,140.116,l,s;Pr,Praseodymium,140.908,l,s;Nd,Neodymium,144.242,l,s;Pm,Promethium,[145],l,s;Sm,Samarium,150.36,l,s;Eu,Europium,151.964,l,s;' +
  'Gd,Gadolinium,157.25,l,s;Tb,Terbium,158.925,l,s;Dy,Dysprosium,162.5,l,s;Ho,Holmium,164.93,l,s;Er,Erbium,167.259,l,s;Tm,Thulium,168.934,l,s;' +
  'Yb,Ytterbium,173.045,l,s;Lu,Lutetium,174.967,l,s;Hf,Hafnium,178.486,t,s;Ta,Tantalum,180.948,t,s;W,Tungsten,183.84,t,s;Re,Rhenium,186.207,t,s;' +
  'Os,Osmium,190.23,t,s;Ir,Iridium,192.217,t,s;Pt,Platinum,195.084,t,s;Au,Gold,196.967,t,s;Hg,Mercury,200.59,t,l;Tl,Thallium,204.38,p,s;Pb,Lead,207.2,p,s;' +
  'Bi,Bismuth,208.98,p,s;Po,Polonium,[209],p,s;At,Astatine,[210],h,s;Rn,Radon,[222],g,g;Fr,Francium,[223],a,s;Ra,Radium,[226],e,s;Ac,Actinium,[227],c,s;' +
  'Th,Thorium,232.038,c,s;Pa,Protactinium,231.036,c,s;U,Uranium,238.029,c,s;Np,Neptunium,[237],c,s;Pu,Plutonium,[244],c,s;Am,Americium,[243],c,s;' +
  'Cm,Curium,[247],c,s;Bk,Berkelium,[247],c,s;Cf,Californium,[251],c,s;Es,Einsteinium,[252],c,s;Fm,Fermium,[257],c,?;Md,Mendelevium,[258],c,?;' +
  'No,Nobelium,[259],c,?;Lr,Lawrencium,[266],c,?;Rf,Rutherfordium,[267],t,?;Db,Dubnium,[268],t,?;Sg,Seaborgium,[269],t,?;Bh,Bohrium,[270],t,?;' +
  'Hs,Hassium,[269],t,?;Mt,Meitnerium,[278],t,?;Ds,Darmstadtium,[281],t,?;Rg,Roentgenium,[282],t,?;Cn,Copernicium,[285],t,?;Nh,Nihonium,[286],p,?;' +
  'Fl,Flerovium,[289],p,?;Mc,Moscovium,[290],p,?;Lv,Livermorium,[293],p,?;Ts,Tennessine,[294],h,?;Og,Oganesson,[294],g,?';

const NOBLE = [0, 2, 10, 18, 36, 54, 86, 118];
/** Where shells fill out of turn: how many electrons really sit in the outer ones. */
const ODD: Record<string, string> = { Cr: '2,8,13,1', Cu: '2,8,18,1', Nb: '2,8,18,12,1', Mo: '2,8,18,13,1', Ru: '2,8,18,15,1', Rh: '2,8,18,16,1', Pd: '2,8,18,18', Ag: '2,8,18,18,1', La: '2,8,18,18,9,2', Ce: '2,8,18,19,9,2', Gd: '2,8,18,25,9,2', Pt: '2,8,18,32,17,1', Au: '2,8,18,32,18,1', Ac: '2,8,18,32,18,9,2', Th: '2,8,18,32,18,10,2', Pa: '2,8,18,32,20,9,2', U: '2,8,18,32,21,9,2', Np: '2,8,18,32,22,9,2', Cm: '2,8,18,32,25,9,2', Lr: '2,8,18,32,32,8,3' };
/** Electrons go in the lowest place free: 1s 2s 2p 3s 3p 4s 3d 4p 5s 4d… */
const ORDER: [shell: number, room: number][] = [[1, 2], [2, 2], [2, 6], [3, 2], [3, 6], [4, 2], [3, 10], [4, 6], [5, 2], [4, 10], [5, 6], [6, 2], [4, 14], [5, 10], [6, 6], [7, 2], [5, 14], [6, 10], [7, 6]];
function shells(n: number, symbol: string): number[] {
  if (ODD[symbol]) return ODD[symbol].split(',').map(Number);
  const out: number[] = [];
  for (const [shell, room] of ORDER) {
    if (n <= 0) break;
    out[shell - 1] = (out[shell - 1] ?? 0) + Math.min(n, room);
    n -= room;
  }
  return out;
}

export const ELEMENTS: Element[] = DATA.split(';').map((row, i) => {
  const [symbol, name, mass, kind, state] = row.split(',');
  const number = i + 1;
  const period = NOBLE.findIndex((n) => n >= number);
  const at = number - NOBLE[period - 1];
  const width = NOBLE[period] - NOBLE[period - 1];
  // Short rows skip the middle; long ones have 14 elements that sit underneath instead
  let group: number | null;
  if (width === 2) group = at === 1 ? 1 : 18;
  else if (width === 8) group = at <= 2 ? at : at + 10;
  else if (width === 18) group = at;
  else group = at <= 2 ? at : at <= 17 ? null : at - 14;
  return { number, symbol, name, mass, kind: kind as Kind, state: state as Element['state'], group, period, shells: shells(number, symbol) };
});

export interface ElementQuery {
  element: Element | null;
}
const OTHER: Record<string, string> = { aluminum: 'Al', cesium: 'Cs', sulphur: 'S' };
export function findElement(text: string): Element | null {
  const s = text.trim().toLowerCase();
  if (/^\d+$/.test(s)) return ELEMENTS[Number(s) - 1] ?? null;
  const exact = ELEMENTS.find((e) => e.name.toLowerCase() === s || e.symbol === OTHER[s]) ?? ELEMENTS.find((e) => e.symbol.toLowerCase() === s);
  return exact ?? (s.length > 2 ? (ELEMENTS.find((e) => e.name.toLowerCase().startsWith(s)) ?? null) : null);
}

export function readElement(input: string): ElementQuery | null {
  const s = input.trim().replace(/[?!.]+$/, '').replace(/\s+/g, ' ').replace(/^(?:what(?:'s| is) |show me )/i, '').replace(/^the /i, '');
  if (/^(?:periodic table(?: of(?: the)? elements)?|(?:chemical )?elements?)$/i.test(s)) return { element: null };
  const m =
    /^(?:chemical )?element (?:number |called |with symbol )?(.+)$/i.exec(s) ??
    /^(?:which|what|chemical) element (?:is |has (?:the )?(?:symbol|atomic number) )(.+)$/i.exec(s) ??
    /^periodic table (.+)$/i.exec(s) ??
    /^(?:chemical )?symbol (?:for|of) (.+)$/i.exec(s) ??
    /^(?:relative )?atomic (?:number|mass|weight) (?:for|of) (.+)$/i.exec(s) ??
    /^(?:atomic number) (\d+)$/i.exec(s) ??
    /^electron(?:ic)? (?:configuration|arrangement|structure) (?:for|of) (.+)$/i.exec(s) ??
    /^(.+) (?:chemical )?element$/i.exec(s);
  const element = m && findElement(m[1]);
  return element ? { element } : null;
}
export const elementQuestion = (e: Element) => `element ${e.name}`;
