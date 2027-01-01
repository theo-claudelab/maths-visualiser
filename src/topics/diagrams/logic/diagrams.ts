export type DiagramId = 'animal' | 'plant' | 'earth' | 'atmosphere' | 'water' | 'mitosis' | 'heart' | 'spectrum' | 'solar' | 'volcano' | 'rocks';
export interface Part {
  name: string;
  /** Where its dot goes, on a 400 × 300 picture. */
  at: [number, number];
  says: string;
}
export interface Diagram {
  id: DiagramId;
  title: string;
  /** What people type for it. */
  names: RegExp;
  /** Parts that happen in order get "next" and numbers. */
  ordered?: boolean;
  /** What "look up" should open. */
  more: string;
  parts: Part[];
}
const p = (name: string, x: number, y: number, says: string): Part => ({ name, at: [x, y], says });

const CELL: Part[] = [
  p('Nucleus', 205, 135, 'Holds the DNA, and controls what the cell does.'),
  p('Cytoplasm', 120, 210, 'The jelly everything sits in, where most of the chemistry happens.'),
  p('Mitochondria', 300, 190, 'The powerhouse of the cell. (You were always going to remember that one.) They release energy from sugar.'),
  p('Ribosomes', 285, 95, 'Tiny, and build proteins from the instructions in mRNA.'),
];
export const DIAGRAMS: Diagram[] = [
  { id: 'plant', title: 'A plant cell', names: /^plant cell$/, more: 'plant cell', parts: [
    p('Nucleus', 110, 105, CELL[0].says), p('Cell wall', 200, 24, 'Stiff cellulose around the outside. It keeps the plant upright. Animal cells have none.'), p('Cell membrane', 372, 210, 'Just inside the wall, and controls what goes in and out.'), p('Vacuole', 225, 165, 'A big bag of watery sap that pushes outward and keeps the cell firm.'), p('Chloroplasts', 330, 95, 'Full of green chlorophyll. Photosynthesis happens here.'), p('Mitochondria', 85, 215, 'Plants have these too: they respire all day and all night.'), p('Cytoplasm', 300, 250, CELL[1].says) ] },
  { id: 'animal', title: 'An animal cell', names: /^(?:animal |human )?cell(?: structure| organelles)?$|^organelles$/, more: 'eukaryotic cell', parts: [...CELL, p('Cell membrane', 52, 120, 'A thin, flexible layer that controls what goes in and out.'), p('Golgi apparatus', 130, 95, 'The mail room: packs proteins and sends them where they are needed.'), p('Endoplasmic reticulum', 205, 210, 'Folded sheets that make and move proteins and fats.')] },
  { id: 'earth', title: 'Inside the Earth', names: /^(?:layers of (?:the )?earth|(?:the )?earth'?s layers|(?:the )?structure of (?:the )?earth|inside (?:of )?(?:the )?earth|earth layers)$/, more: 'internal structure of Earth', parts: [
    p('Crust', 200, 21, 'Solid rock, 5 to 70 km thick. Everything you have ever seen is on it.'), p('Mantle', 295, 90, 'About 2,900 km of hot rock that creeps slowly round, dragging the plates with it.'), p('Outer core', 258, 185, 'Liquid iron and nickel. Its swirling makes the magnetic field.'), p('Inner core', 200, 150, 'Solid iron and nickel, as hot as the surface of the sun: about 5,400 °C. The pressure stops it melting.') ] },
  { id: 'atmosphere', title: 'Layers of the atmosphere', names: /^(?:layers of (?:the )?atmosphere|atmosphere layers|(?:the )?atmosphere)$/, more: 'atmosphere of Earth', ordered: true, parts: [
    p('Troposphere', 320, 272, 'Up to about 12 km. All the weather, and nearly everyone who has ever lived. It gets colder as you climb.'), p('Stratosphere', 320, 215, '12 to 50 km. Jets cruise at the bottom, and the ozone layer here soaks up ultraviolet.'), p('Mesosphere', 320, 155, '50 to 85 km. Shooting stars burn up here. It is the coldest layer, at −90 °C.'), p('Thermosphere', 320, 90, '85 to 600 km. The Space Station and the northern lights.'), p('Exosphere', 320, 28, 'Above 600 km, thinning out into space.') ] },
  { id: 'water', title: 'The water cycle', names: /^(?:(?:the )?water|hydrologic(?:al)?) cycle$/, more: 'water cycle', ordered: true, parts: [
    p('Evaporation', 300, 190, 'The sun heats the sea, and water rises as an invisible gas.'), p('Transpiration', 112, 188, 'Plants breathe out water vapor through their leaves.'), p('Condensation', 262, 62, 'Higher up it is colder, so the vapor turns back into tiny drops: a cloud.'), p('Precipitation', 120, 112, 'The drops join up until they are too heavy, and fall as rain, snow, sleet or hail.'), p('Runoff', 172, 222, 'Water runs downhill in streams and rivers, back to the sea.'), p('Groundwater', 90, 274, 'Some soaks into the ground, and can stay there for thousands of years.') ] },
  { id: 'mitosis', title: 'Mitosis, stage by stage', names: /^(?:(?:stages|phases) of )?mitosis(?: (?:stages|phases))?$|^cell division$/, more: 'mitosis', ordered: true, parts: [
    p('Interphase', 70, 30, 'The cell grows and copies its DNA. It spends about 90% of its life here.'), p('Prophase', 200, 30, 'The chromosomes coil up tight enough to see, and the nucleus starts to break down.'), p('Metaphase', 330, 30, 'They line up along the **m**iddle.'), p('Anaphase', 70, 161, 'The two copies are pulled **a**part, to opposite ends.'), p('Telophase', 200, 157, 'A new nucleus forms round each set. **T**wo nuclei.'), p('Cytokinesis', 330, 156, 'The cell pinches in the middle and becomes two identical cells.') ] },
  { id: 'heart', title: 'The heart', names: /^(?:(?:the |human )*heart)(?: (?:structure|anatomy))?$|^(?:chambers|parts) of the heart$/, more: 'human heart', ordered: true, parts: [
    p('Vena cava', 118, 45, 'Brings used blood back from the body. Blue here only so you can tell.'), p('Right atrium', 130, 115, 'Collects that blood, and squeezes it down. (Left and right are the heart\'s own, so they look swapped.)'), p('Right ventricle', 160, 215, 'Pumps it out to the lungs.'), p('Pulmonary artery', 175, 62, 'The only artery with blood low in oxygen: it goes to the lungs to get more.'), p('Pulmonary vein', 312, 98, 'Brings fresh, oxygen-rich blood back from the lungs.'), p('Left atrium', 262, 118, 'Collects the fresh blood.'), p('Left ventricle', 250, 205, 'The strongest part, with the thickest wall: it pumps blood all the way round the body.'), p('Aorta', 232, 32, 'The biggest artery, about as wide as a garden hose.') ] },
  { id: 'spectrum', title: 'The electromagnetic spectrum', names: /^(?:the )?(?:electromagnetic|em|light) spectrum$|^(?:types of )?electromagnetic waves$/, more: 'electromagnetic spectrum', ordered: true, parts: [
    p('Radio waves', 32, 150, 'The longest: meters to kilometers. Radio, TV and phones.'), p('Microwaves', 88, 150, 'Centimeters. Wi-Fi, satellites and leftovers.'), p('Infrared', 144, 150, 'Heat. Remote controls and night-vision cameras.'), p('Visible light', 200, 150, 'The only part we can see: 400 to 700 nanometers.'), p('Ultraviolet', 256, 150, 'Sunburn, and security marks on money.'), p('X-rays', 312, 150, 'Go through skin but not bone.'), p('Gamma rays', 368, 150, 'The shortest, with the most energy. From radioactive atoms, and used to kill cancer.') ] },
  { id: 'solar', title: 'The solar system', names: /^(?:the )?(?:solar system|planets)(?: in order)?$|^order of (?:the )?planets$|^(?:the )?planets in (?:the )?solar system$/, more: 'Solar System', ordered: true, parts: [
    p('Mercury', 88, 172, 'The smallest and fastest. A year is 88 days.'), p('Venus', 116, 172, 'The hottest, at about 465 °C, and it spins backward. A day there is longer than its year.'), p('Earth', 148, 172, 'Home. The only one not named after a god. Mostly harmless.'), p('Mars', 178, 172, 'Has the tallest volcano in the solar system, and a population made entirely of robots.'), p('Jupiter', 222, 192, 'Bigger than all the others put together. Its red spot is a storm wider than Earth.'), p('Saturn', 280, 192, 'Its rings are mostly ice, and only about 10 meters thick in most places.'), p('Uranus', 334, 182, 'Rolls round the sun on its side.'), p('Neptune', 374, 182, 'The windiest, at over 2,000 km/h. Found with math before anyone saw it. (Pluto, we still love you.)') ] },
  { id: 'volcano', title: 'Inside a volcano', names: /^(?:(?:parts|structure) of a |inside a )?volcano(?: structure)?$/, more: 'volcano', parts: [
    p('Magma chamber', 200, 265, 'A huge pocket of molten rock under the ground.'), p('Main vent', 200, 180, 'The pipe magma takes to the surface.'), p('Crater', 200, 92, 'The bowl at the top.'), p('Side vent', 262, 170, 'A smaller way out, sometimes with a cone of its own.'), p('Lava flow', 118, 190, 'Magma that has reached the surface. Same rock, new name.'), p('Ash cloud', 200, 35, 'Gas, ash and bits of rock. It can ground planes a continent away.'), p('Layers of ash and lava', 300, 232, 'Every eruption adds one: that is how the mountain got there.') ] },
  { id: 'rocks', title: 'The rock cycle', names: /^(?:the )?rock cycle$|^types of rocks?$/, more: 'rock cycle', ordered: true, parts: [
    p('Magma', 200, 262, 'Melted rock, deep down.'), p('Igneous rock', 80, 190, 'Magma that has cooled and set, like granite and basalt.'), p('Sediment', 110, 62, 'Weather breaks rock into bits, and rivers carry them away.'), p('Sedimentary rock', 290, 62, 'The bits settle in layers and get pressed together, like sandstone. Fossils live here.'), p('Metamorphic rock', 325, 190, 'Heat and pressure change it without melting it: limestone becomes marble. Melt it, and round we go again.') ] },
];

export interface DiagramQuery {
  diagram: Diagram;
}
/** Ones that are also ordinary words or have a fact of their own, so they need "diagram" or similar. */
const NEEDS_ASKING = new Set(['volcano', 'the atmosphere', 'atmosphere', 'heart', 'the heart', 'human heart', 'the human heart', 'cell', 'cell division', 'mitosis', 'water cycle', 'the water cycle', 'planets', 'the planets', 'organelles']);
export function readDiagram(input: string): DiagramQuery | null {
  const s = input.trim().toLowerCase().replace(/[?.!]+$/, '').replace(/\s+/g, ' ');
  const t = s.replace(/^(?:show me |draw |label )?(?:a |an |the )?(?:labell?ed )?(?:diagram|picture|drawing) (?:of |for )(?:an? |the )?/, '').replace(/^(?:draw|label) (?:an? |the )?/, '').replace(/ (?:diagram|labell?ed|parts)$/, '');
  if (t === s && NEEDS_ASKING.has(s)) return null;
  const diagram = DIAGRAMS.find((d) => d.names.test(t));
  return diagram ? { diagram } : null;
}
