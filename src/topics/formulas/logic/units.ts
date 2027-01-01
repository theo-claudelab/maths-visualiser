/** Units by what they measure: name as shown, how many of the first one it is, and other ways of typing it. */
const TABLE: Record<string, string> = {
  force: 'N|1|newton,newtons;kN|1000|kilonewton,kilonewtons',
  mass: 'kg|1|kilogram,kilograms,kilo,kilos;g|0.001|gram,grams;mg|0.000001|milligram,milligrams;t|1000|tonne,tonnes',
  length: 'm|1|metre,metres,meter,meters;km|1000|kilometre,kilometres,kilometer,kilometers;cm|0.01|centimetre,centimetres;mm|0.001|millimetre,millimetres;µm|0.000001|μm,um,micrometre,micrometres,micron,microns;nm|0.000000001|nanometre,nanometres;miles|1609.344|mile',
  time: 's|1|sec,secs,second,seconds;ms|0.001|milliseconds;min|60|mins,minute,minutes;h|3600|hr,hrs,hour,hours',
  speed: 'm/s|1|ms^-1,ms⁻¹,metres per second,meters per second;km/h|0.2777777777777778|kmh,kph,kilometres per hour;km/s|1000;mph|0.44704|miles per hour',
  acceleration: 'm/s²|1|m/s^2,m/s2,m/s/s,ms^-2,ms⁻²,metres per second squared,meters per second squared',
  field: 'N/kg|1|newtons per kilogram',
  energy: 'J|1|joule,joules;kJ|1000|kilojoule,kilojoules;MJ|1000000|megajoules',
  power: 'W|1|watt,watts;kW|1000|kilowatt,kilowatts;MW|1000000|megawatts',
  voltage: 'V|1|volt,volts;kV|1000|kilovolts;mV|0.001|millivolts',
  current: 'A|1|amp,amps,ampere,amperes;mA|0.001|milliamps',
  resistance: 'Ω|1|Ω,ohm,ohms;kΩ|1000|kΩ,kilohms,kilohm',
  charge: 'C|1|coulomb,coulombs',
  frequency: 'Hz|1|hertz;kHz|1000|kilohertz;MHz|1000000|megahertz;GHz|1000000000',
  area: 'm²|1|m^2,m2,square metres;cm²|0.0001|cm^2,cm2,square centimetres;km²|1000000|km^2,km2,square kilometres,sq km;mm²|0.000001|mm^2,mm2',
  volume: 'm³|1|m^3,m3,cubic metres;cm³|0.000001|cm^3,cm3,cubic centimetres,cubic centimeters;mL|0.000001|ml,milliliter,milliliters,millilitres;L|0.001|liter,liters,litre,litres,l,dm³,dm^3,dm3',
  pressure: 'Pa|1|pascal,pascals;kPa|1000|kilopascals',
  stiffness: 'N/m|1|newtons per meter,newtons per metre',
  density: 'kg/m³|1|kg/m^3,kg/m3;g/cm³|1000|g/cm^3,g/cm3',
  heatCapacity: 'J/kg°C|1|J/kg °C,J/kgC,J/(kg°C)',
  latentHeat: 'J/kg|1;kJ/kg|1000',
  temperature: '°C|1|degrees C,degrees,°',
  moment: 'Nm|1|N m,newton meters,newton metres',
  momentum: 'kg m/s|1|kgm/s',
  flux: 'T|1|tesla',
  percent: '%|1|percent,per cent',
  concentration: 'g/L|1|g/l,g/dm³,g/dm^3,g/dm3,grams per liter',
  grav: 'N m²/kg²|1',
  coulombs: 'N m²/C²|1',
  planck: 'J s|1',
  gas: 'L kPa/(mol K)|1',
  impulse: 'N s|1|Ns,newton seconds',
  capacitance: 'F|1|farad,farads;mF|0.001|millifarads;µF|0.000001|μF,uF,microfarads;nF|0.000000001|nanofarads;pF|0.000000000001|picofarads',
  amount: 'mol|1|moles,mole;mmol|0.001|millimoles',
  molarity: 'mol/L|1|mol/l,mol/dm³,mol/dm^3,mol/dm3,M,molar;mmol/L|0.001|mM',
  kelvin: 'K|1|kelvin,kelvins',
  turns: 'turns|1|turn,coils',
  animals: 'animals|1|animal',
  flow: 'm³/s|1|m^3/s,m3/s,cumecs',
  dollars: '$|1|dollars,£,€',
  sold: 'units|1|unit,items',
  datarate: 'bit/s|1|bps,bits/s;kbit/s|1000|kbps;Mbit/s|1000000|Mbps,megabits per second;Gbit/s|1000000000|Gbps,gigabits per second',
  beats: 'beats/min|1|bpm,beats per minute,beats a minute',
  people: 'people|1|inhabitants,residents,persons',
  crowding: 'people/km²|1|people per km²,people per square kilometre,people per sq km',
  pixels: 'px|1|pixel,pixels',
  bits: 'bit|1|bits,-bit;kB|8000|KB,kilobytes;MB|8000000|megabytes,megabyte;GB|8000000000|gigabytes,gigabyte;TB|8000000000000|terabytes,terabyte',
  scale: '1:|1',
  plain: '|1',
};

export interface Unit {
  id: string;
  kind: string;
  factor: number;
}
export const UNITS: Unit[] = [];
const NAMES = new Map<string, Unit>();
for (const [kind, row] of Object.entries(TABLE))
  for (const u of row.split(';')) {
    const [id, factor, others = ''] = u.split('|');
    const unit = { id, kind, factor: Number(factor) };
    UNITS.push(unit);
    for (const n of [id, ...others.split(',')]) if (n && n !== '1:') NAMES.set(n, unit);
  }

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const LONGEST = [...NAMES.keys()].sort((a, b) => b.length - a.length);
const EXACT = new RegExp(`^ ?(${LONGEST.map(escape).join('|')})(?![a-zµ²³/^\\d])`, '');
const LOOSE = new RegExp(EXACT.source, 'i');
/** The unit some text starts with. Capitals count (mW isn't MW), but a slip is forgiven when nothing else fits. */
export function unitAt(s: string): { unit: Unit; length: number } | null {
  const m = EXACT.exec(s) ?? LOOSE.exec(s);
  if (!m) return null;
  const unit = NAMES.get(m[1]) ?? NAMES.get(LONGEST.find((n) => n.toLowerCase() === m[1].toLowerCase())!);
  return unit ? { unit, length: m[0].length } : null;
}
export const unitOf = (id: string) => UNITS.find((u) => u.id === id)!;

/** As LaTeX, with a gap before it. */
export function unitTex(id: string): string {
  if (!id) return '';
  if (id === '%') return '\\%';
  if (id === '$') return '\\text{ \\$}';
  const parts = id.replace('°C', '§').replace('µ', '¶').replace('Ω', '¤');
  return `\\text{ ${parts.replace('%', '\\%')}}`
    .replace('²', '}^2\\text{')
    .replace('³', '}^3\\text{')
    .replace('§', '}^\\circ\\text{C')
    .replace('¶', '}\\mu\\text{')
    .replace('¤', '}\\Omega\\text{')
    .replace(/\\text\{\}/g, '')
    .replace(/\\text\{ \}/g, '\\ ');
}
