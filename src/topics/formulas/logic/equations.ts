import { by } from '@/core/region';
/** Letters American classes use where British ones have something else. Both are understood when typed. */
const AMERICAN: Record<string, string> = { s: 'd', u: 'v_0', e: 'x', M: '\\tau', dT: '\\Delta T', Ek: '\\text{KE}', Ep: '\\text{PE}', Ee: '\\text{PE}_s' };

/** Everything the equations use: symbol (as LaTeX), what it's called (first one shown), and the unit to work in. */
const ROWS = `
F|F|force,resultant force|N
W|W|weight|N
m|m|mass|kg
a|a|acceleration,deceleration|m/s²
g|g|${by('acceleration due to gravity,gravitational field strength', 'gravitational field strength,acceleration due to gravity')},gravity|N/kg
s|s|distance,distance traveled,distance travelled,displacement,how far|m
h|h|height,depth|m
v|v|speed,velocity,final speed,final velocity,wave speed,average speed,how fast|m/s
u|u|initial speed,initial velocity,starting speed,starting velocity|m/s
t|t|time,time taken,how long|s
Wd|W|work done|J
E|E|energy,energy transferred,thermal energy,how much energy|J
Ek|E_k|kinetic energy|J
Ep|E_p|gravitational potential energy,gpe,potential energy|J
Ee|E_e|elastic potential energy,elastic energy|J
k|k|spring constant|N/m
e|e|extension,compression|m
M|M|torque,moment,turning effect|Nm
d|d|distance from the pivot,distance from pivot,perpendicular distance|m
p|p|pressure|Pa
A|A|area|m²
rho|\\rho|density|kg/m³
Vol|V|volume|m³
mom|p|momentum|kg m/s
P|P|power|W
I|I|current|A
V|V|voltage,potential difference,pd,p.d.|V
R|R|resistance|Ω
Q|Q|charge,charge flow|C
f|f|frequency|Hz
lam|\\lambda|wavelength|m
T|T|period,time period|s
c|c|specific heat capacity|J/kg°C
dT|\\Delta\\theta|temperature change,temperature rise,temperature increase,change in temperature|°C
L|L|specific latent heat,latent heat|J/kg
B|B|magnetic flux density,flux density|T
l|l|length,length of wire,length of the wire|m
eff|\\text{efficiency}|efficiency|
useful|\\text{useful}|useful energy,useful output,useful energy output,useful power|J
total|\\text{total}|total energy,total input,total energy input,energy input,total power|J
conc|c|concentration|g/L
mg|m|mass of solute,mass,mass dissolved|g
Vdm|V|volume,volume of solution|L
yield|\\text{yield}|percentage yield|%
actualY|\\text{actual}|actual yield,mass made,actual mass|g
theoryY|\\text{theoretical}|theoretical yield,maximum mass,theoretical mass,maximum theoretical mass|g
Rf|R_f|Rf value,rf|
spot|a|distance moved by spot,distance moved by the spot,spot distance,spot moved|cm
front|b|distance moved by solvent,distance moved by the solvent,solvent distance,solvent moved|cm
Mag|M|magnification|
img|I|image size,image length,image width,size of image,size of the image,image|µm
act|A|actual size,real size,actual length,actual width,real length|µm
CO|\\text{cardiac output}|cardiac output|cm³
HR|\\text{heart rate}|heart rate|beats/min
SV|\\text{stroke volume}|stroke volume|cm³
D|D|population density|people/km²
pop|P|population,number of people|people
land|A|area,land area|km²
real|\\text{real distance}|real distance,distance on the ground,actual distance,distance in real life|cm
map|\\text{map distance}|map distance,distance on the map,distance on a map|cm
sc|\\text{scale}|scale|1:
size|\\text{file size}|image file size,file size|bit
wide|w|width,image width|px
high|h|height,image height|px
depth|\\text{color depth}|color depth,colour depth,bit depth|bit
sound|\\text{file size}|sound file size,audio file size|bit
rate|\\text{sample rate}|sample rate,sampling rate|Hz
res|\\text{bit depth}|bit depth,sample resolution,bit rate|bit
dur|t|duration,time,length|s`;

export interface Quantity {
  key: string;
  tex: string;
  /** Every letter for it, whichever is being shown. */
  typed: string[];
  names: string[];
  unit: string;
}
export const QUANTITIES: Record<string, Quantity> = Object.fromEntries(
  ROWS.trim()
    .split('\n')
    .map((r) => {
      const [key, tex, names, unit] = r.split('|');
      return [key, { key, tex: by(AMERICAN[key] ?? tex, tex), typed: [tex, AMERICAN[key] ?? tex], names: names.split(','), unit }];
    }),
);

export type SubjectId = 'physics' | 'chemistry' | 'biology' | 'geography' | 'computing';
export interface Equation {
  subject: SubjectId;
  /** The quantity on the left, and what's on the right: a number times each to a power. */
  left: string;
  right: [key: string, power: number][];
  number: [top: number, bottom: number];
  /** For the two that aren't just multiplying. */
  special?: 'suvat' | 'acceleration';
  /** Said when it's chosen. */
  note?: string;
  examples: string[];
}
/** "F = m a", "Ek = 1/2 m v^2", "p = F / A" */
function eq(subject: SubjectId, text: string, examples: string[], extra: Partial<Equation> = {}): Equation {
  const [left, right] = text.split(' = ');
  const number: [number, number] = [1, 1];
  const parts: Equation['right'] = [];
  let way = 1;
  for (const w of right.split(' ')) {
    if (w === '/') way = -1;
    else if (/^\d+$/.test(w)) number[way > 0 ? 0 : 1] = Number(w);
    else if (/^\d+\/\d+$/.test(w)) [number[0], number[1]] = w.split('/').map(Number);
    else {
      const [k, p = '1'] = w.split('^');
      parts.push([k, way * Number(p)]);
    }
  }
  return { subject, left, right: parts, number, examples, ...extra };
}

const ON_EARTH = `On Earth, $g = 9.8${by('\\text{ m/s}^2', '\\text{ N/kg}')}$.`;
/** In the order they're tried, so the everyday reading of a question comes first. */
export const EQUATIONS: Equation[] = [
  eq('physics', 'F = m a', ['mass 1200 kg, acceleration 3 m/s², find the force', '60 N force acts on a 12 kg mass. find the acceleration']),
  eq('physics', 's = v t', ['distance 100 m, time 12.5 s, find the speed', 'speed 30 m/s, time 2 min, find the distance']),
  eq('physics', 'a = v u t', ['speeds up from 10 m/s to 30 m/s in 5 s. find the acceleration'], { special: 'acceleration' }),
  eq('physics', 'v = u a s', ['initial speed 5 m/s, acceleration 2 m/s², distance 36 m, find the final speed'], { special: 'suvat' }),
  eq('physics', 'W = m g', ['find the weight of a 70 kg person'], { note: `${ON_EARTH} (Some exams use 10: they'll say.)` }),
  eq('physics', 'Wd = F s', ['force 50 N, distance 4 m, find the work done']),
  eq('physics', 'Ek = 1/2 m v^2', ['mass 2 kg, speed 10 m/s, find the kinetic energy', 'kinetic energy 400 J, mass 8 kg, find the speed']),
  eq('physics', 'Ep = m g h', ['mass 5 kg, height 20 m, find the gravitational potential energy'], { note: ON_EARTH }),
  eq('physics', 'mom = m v', ['mass 1500 kg, velocity 20 m/s, find the momentum']),
  eq('physics', 'F = k e', ['spring constant 40 N/m, extension 15 cm, find the force']),
  eq('physics', 'Ee = 1/2 k e^2', ['spring constant 200 N/m, extension 0.1 m, find the elastic potential energy']),
  eq('physics', 'M = F d', ['force 20 N, distance from the pivot 0.5 m, find the torque']),
  eq('physics', 'p = F / A', ['force 600 N, area 0.03 m², find the pressure']),
  eq('physics', 'p = h rho g', ['depth 10 m, density 1000 kg/m³, find the pressure'], { note: `This is the pressure from the liquid alone. ${ON_EARTH}` }),
  eq('physics', 'rho = m / Vol', ['mass 5400 kg, volume 2 m³, find the density']),
  eq('physics', 'V = I R', ['voltage 12 V, current 2 A, find the resistance', 'current 0.5 A, resistance 24 Ω, find the voltage']),
  eq('physics', 'P = V I', ['voltage 120 V, current 10 A, find the power']),
  eq('physics', 'P = I^2 R', ['current 3 A, resistance 10 Ω, find the power']),
  eq('physics', 'Q = I t', ['current 2 A, time 5 min, find the charge']),
  eq('physics', 'E = P t', ['power 2 kW, time 3 min, find the energy']),
  eq('physics', 'P = Wd / t', ['work done 600 J, time 20 s, find the power']),
  eq('physics', 'E = Q V', ['charge 20 C, voltage 6 V, find the energy']),
  eq('physics', 'E = m c dT', ['mass 2 kg, specific heat capacity 4200 J/kg°C, temperature change 30 °C, find the energy']),
  eq('physics', 'E = m L', ['mass 0.5 kg, specific latent heat 334000 J/kg, find the energy']),
  eq('physics', 'v = f lam', ['frequency 50 Hz, wavelength 6.8 m, find the wave speed', 'wave speed 330 m/s, frequency 660 Hz, find the wavelength']),
  eq('physics', 'T = 1 / f', ['frequency 50 Hz, find the period']),
  eq('physics', 'F = B I l', ['flux density 0.2 T, current 3 A, length 0.5 m, find the force'], { note: 'This works when the wire is at right angles to the field.' }),
  eq('physics', 'eff = useful / total', ['useful energy 60 J, total energy 80 J, find the efficiency'], { note: 'Multiply by 100 if you want it as a percentage. It can never be more than 1.' }),

  eq('chemistry', 'conc = mg / Vdm', ['mass 10 g, volume 250 mL, find the concentration', 'concentration 40 g/L, volume 0.5 L, find the mass']),
  eq('chemistry', 'yield = 100 actualY / theoryY', ['actual yield 12 g, theoretical yield 16 g, find the percentage yield']),
  eq('chemistry', 'Rf = spot / front', ['spot moved 6 cm, solvent moved 8 cm, find the Rf value'], { note: 'Measure both from the pencil line. $R_f$ is always between 0 and 1, and has no unit.' }),

  eq('biology', 'Mag = img / act', ['image size 40 mm, actual size 20 µm, find the magnification', 'image size 5 cm, magnification 400, find the actual size'], { note: 'Both sizes have to be in the same unit first. Magnification has no unit.' }),
  eq('biology', 'CO = HR SV', ['heart rate 70 beats/min, stroke volume 75 cm³, find the cardiac output'], { note: 'The answer is how much blood the heart pumps each minute.' }),

  eq('geography', 'D = pop / land', ['population 9000000 people, area 1500 km², find the population density']),
  eq('geography', 'real = map sc', ['map distance 4 cm, scale 1:50000, find the real distance', 'map distance 6 cm, scale 1:25000, find the real distance'], { note: '$1:50{,}000$ means 1 cm on the map is 50,000 cm in real life.' }),

  eq('computing', 'size = wide high depth', ['image 800 × 600 pixels, color depth 24 bits, find the file size', 'width 1920 px, height 1080 px, color depth 24 bits, find the image file size']),
  eq('computing', 'sound = rate res dur', ['sample rate 44100 Hz, bit depth 16 bits, duration 10 s, find the sound file size']),
];
export const EARTH = 9.8;
