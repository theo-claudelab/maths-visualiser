/** Relative atomic masses as given on GCSE periodic tables. */
const MASSES =
  'H1 He4 Li7 Be9 B11 C12 N14 O16 F19 Ne20 Na23 Mg24 Al27 Si28 P31 S32 Cl35.5 Ar40 K39 Ca40 Sc45 Ti48 V51 Cr52 Mn55 Fe56 Co59 Ni59 Cu63.5 Zn65 Ga70 Ge73 As75 Se79 Br80 Kr84 Rb85 Sr88 Ag108 Cd112 Sn119 Sb122 I127 Xe131 Cs133 Ba137 W184 Pt195 Au197 Hg201 Pb207';
export const AR: Record<string, number> = Object.fromEntries(MASSES.split(' ').map((s) => [/^[A-Za-z]+/.exec(s)![0], Number(/[\d.]+$/.exec(s)![0])]));

export type Atoms = Record<string, number>;
const SUB = '₀₁₂₃₄₅₆₇₈₉';
/** H₂O → H2O, and any state symbol dropped. */
export const plainFormula = (s: string) => s.replace(/[₀-₉]/g, (c) => String(SUB.indexOf(c))).replace(/\((?:s|l|g|aq)\)$/, '').trim();

/** How many of each atom: Ca(OH)2 → Ca 1, O 2, H 2. Null if it isn't a formula made of real elements. */
export function atomsIn(text: string): Atoms | null {
  const s = plainFormula(text);
  let i = 0;
  const read = (depth: number): Atoms | null => {
    const out: Atoms = {};
    while (i < s.length) {
      if (s[i] === '(') {
        i++;
        const inner = read(depth + 1);
        if (!inner || s[i] !== ')') return null;
        i++;
        const n = Number(/^\d*/.exec(s.slice(i))![0] || 1);
        i += /^\d*/.exec(s.slice(i))![0].length;
        for (const [k, v] of Object.entries(inner)) out[k] = (out[k] ?? 0) + v * n;
        continue;
      }
      if (s[i] === ')') return depth ? out : null;
      const m = /^([A-Z][a-z]?)(\d*)/.exec(s.slice(i));
      if (!m || !(m[1] in AR) || m[2] === '0') return null;
      out[m[1]] = (out[m[1]] ?? 0) + Number(m[2] || 1);
      i += m[0].length;
    }
    return depth ? null : out;
  };
  const atoms = s && read(0);
  return atoms && Object.keys(atoms).length ? atoms : null;
}
export const massOf = (atoms: Atoms) => Number(Object.entries(atoms).reduce((n, [k, v]) => n + AR[k] * v, 0).toFixed(1));
export const formulaTex = (s: string) => `\\mathrm{${plainFormula(s).replace(/(\d+)/g, '_{$1}')}}`;
/** H2O → H₂O, for ordinary text. */
export const pretty = (s: string) => plainFormula(s).replace(/\d/g, (d) => SUB[Number(d)]);

/** Things people ask for by name. */
export const COMPOUNDS: Record<string, string> = {
  water: 'H2O', 'carbon dioxide': 'CO2', 'carbon monoxide': 'CO', methane: 'CH4', ethane: 'C2H6', propane: 'C3H8', butane: 'C4H10', ethene: 'C2H4', ethanol: 'C2H5OH', methanol: 'CH3OH', 'ethanoic acid': 'CH3COOH', ammonia: 'NH3',
  glucose: 'C6H12O6', 'hydrochloric acid': 'HCl', 'sulfuric acid': 'H2SO4', 'sulphuric acid': 'H2SO4', 'nitric acid': 'HNO3', 'hydrogen peroxide': 'H2O2', 'sulfur dioxide': 'SO2', 'nitrogen dioxide': 'NO2', oxygen: 'O2', hydrogen: 'H2', nitrogen: 'N2', chlorine: 'Cl2', ozone: 'O3', 'silicon dioxide': 'SiO2',
};
