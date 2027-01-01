/** Name, capital, year it joined, people (2020 census), square miles including water. */
const TABLE = `AL|Alabama|Montgomery|1819|5024279|52420
AK|Alaska|Juneau|1959|733391|665384
AZ|Arizona|Phoenix|1912|7151502|113990
AR|Arkansas|Little Rock|1836|3011524|53179
CA|California|Sacramento|1850|39538223|163695
CO|Colorado|Denver|1876|5773714|104094
CT|Connecticut|Hartford|1788|3605944|5543
DE|Delaware|Dover|1787|989948|2489
FL|Florida|Tallahassee|1845|21538187|65758
GA|Georgia|Atlanta|1788|10711908|59425
HI|Hawaii|Honolulu|1959|1455271|10932
ID|Idaho|Boise|1890|1839106|83569
IL|Illinois|Springfield|1818|12812508|57914
IN|Indiana|Indianapolis|1816|6785528|36420
IA|Iowa|Des Moines|1846|3190369|56273
KS|Kansas|Topeka|1861|2937880|82278
KY|Kentucky|Frankfort|1792|4505836|40408
LA|Louisiana|Baton Rouge|1812|4657757|52378
ME|Maine|Augusta|1820|1362359|35380
MD|Maryland|Annapolis|1788|6177224|12406
MA|Massachusetts|Boston|1788|7029917|10554
MI|Michigan|Lansing|1837|10077331|96714
MN|Minnesota|Saint Paul|1858|5706494|86936
MS|Mississippi|Jackson|1817|2961279|48432
MO|Missouri|Jefferson City|1821|6154913|69707
MT|Montana|Helena|1889|1084225|147040
NE|Nebraska|Lincoln|1867|1961504|77348
NV|Nevada|Carson City|1864|3104614|110572
NH|New Hampshire|Concord|1788|1377529|9349
NJ|New Jersey|Trenton|1787|9288994|8723
NM|New Mexico|Santa Fe|1912|2117522|121590
NY|New York|Albany|1788|20201249|54555
NC|North Carolina|Raleigh|1789|10439388|53819
ND|North Dakota|Bismarck|1889|779094|70698
OH|Ohio|Columbus|1803|11799448|44826
OK|Oklahoma|Oklahoma City|1907|3959353|69899
OR|Oregon|Salem|1859|4237256|98379
PA|Pennsylvania|Harrisburg|1787|13002700|46054
RI|Rhode Island|Providence|1790|1097379|1545
SC|South Carolina|Columbia|1788|5118425|32020
SD|South Dakota|Pierre|1889|886667|77116
TN|Tennessee|Nashville|1796|6910840|42144
TX|Texas|Austin|1845|29145505|268596
UT|Utah|Salt Lake City|1896|3271616|84897
VT|Vermont|Montpelier|1791|643077|9616
VA|Virginia|Richmond|1788|8631393|42775
WA|Washington|Olympia|1889|7705281|71298
WV|West Virginia|Charleston|1863|1793716|24230
WI|Wisconsin|Madison|1848|5893718|65496
WY|Wyoming|Cheyenne|1890|576851|97813`;
export interface State { code: string; name: string; capital: string; joined: number; people: number; miles: number }
export const STATES: State[] = TABLE.split('\n').map((l) => { const [code, name, capital, joined, people, miles] = l.split('|'); return { code, name, capital, joined: Number(joined), people: Number(people), miles: Number(miles) }; });

/** Across (km), gravity (m/s²), one turn (hours), year (days), from the Sun (million km), and moons where the count has stopped changing. */
export const PLANETS = [
  { name: 'Mercury', across: 4879, gravity: 3.7, day: 1407.6, year: 88, far: 57.9, moons: 0, kind: 'Rocky' },
  { name: 'Venus', across: 12104, gravity: 8.9, day: 5832.5, year: 224.7, far: 108.2, moons: 0, kind: 'Rocky' },
  { name: 'Earth', across: 12756, gravity: 9.8, day: 23.9, year: 365.2, far: 149.6, moons: 1, kind: 'Rocky' },
  { name: 'Mars', across: 6792, gravity: 3.7, day: 24.6, year: 687, far: 228, moons: 2, kind: 'Rocky' },
  { name: 'Jupiter', across: 142984, gravity: 23.1, day: 9.9, year: 4331, far: 778.5, moons: null, kind: 'Gas giant' },
  { name: 'Saturn', across: 120536, gravity: 9, day: 10.7, year: 10747, far: 1432, moons: null, kind: 'Gas giant' },
  { name: 'Uranus', across: 51118, gravity: 8.7, day: 17.2, year: 30589, far: 2867, moons: null, kind: 'Ice giant' },
  { name: 'Neptune', across: 49528, gravity: 11, day: 16.1, year: 59800, far: 4515, moons: null, kind: 'Ice giant' },
];
export type Planet = (typeof PLANETS)[number];
