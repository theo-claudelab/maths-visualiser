/** Small crosswords, a row to each "/" and # for a black square. Every word across and down has a clue below. */
export const GRIDS = `
##rug/#tone/fruit/aunt#/red##
cheer/h#i#u/angel/r#h#e/motor
##ate/#blue/pearl/earn#/arm##
arrow/n#o#a/giant/e#s#e/later
lip##/ale##/blade/##rug/##leg
anger/l#h#a/avoid/r#s#a/motor
hat##/ego##/roast/##sea/##ten
scale/o#n#n/light/a#e#e/ruler
red##/oar##/dream/##spa/##set
scale/p#c#a/otter/o#o#t/north
tap##/owl##/yeast/##tea/##ear
beach/r#c#o/otter/w#o#s/nerve
fan##/ego##/world/##tie/##hen
coast/r#p#o/error/a#o#c/month
lot##/air##/plate/##ion/##nod
chair/o#r#u/moral/e#o#e/tower
web##/hard#/ocean/#hate/##dew
cheap/r#a#a/anger/n#e#t/early
##not/#hope/seven/keen#/ill##
charm/h#n#e/eight/s#l#a/shell
##ale/#away/crane/acre#/the##
grass/l#r#l/aside/s#s#e/sheep
##try/#tree/coast/unit#/pen##
enter/r#r#a/round/o#s#i/ratio
gem##/are##/salad/##owe/##new
cream/h#a#o/eager/s#l#a/steel
##gas/#true/crane/rest#/yes##
charm/a#g#o/roast/g#i#o/owner
hip##/ace##/metal/##age/##lot
prize/l#m#v/aware/n#g#n/treat
##sea/#star/ghost/airy#/spy##
chess/h#v#h/arena/r#n#p/title
log##/air##/plate/##shy/##see
beach/a#w#e/drama/g#r#r/event
yes##/eat##/treat/##era/##leg
video/i#r#c/stage/i#m#a/train
too##/ant##/petal/##ego/##row
dream/r#a#e/eight/s#l#a/steel
job##/ear##/trust/##sea/##her
grape/h#u#a/order/s#i#t/tooth
scale/t#v#n/about/i#i#e/radar
plane/i#b#x/about/n#v#r/opera
panda/i#o#r/aside/n#s#n/opera
blood/r#c#i/opera/o#a#r/money
stone/t#r#a/eager/a#a#l/money
force/r#a#a/under/i#i#t/tooth
apron/d#a#o/under/l#a#t/torch
magic/u#r#a/steam/i#e#e/canal
sheep/a#x#a/later/a#r#t/diary
stair/u#w#a/giant/a#r#i/radio
award/s#b#a/spoon/e#u#c/title
solar/a#a#e/until/c#e#a/early
coast/h#f#e/extra/s#e#c/torch
asset/w#i#o/arrow/r#e#e/diner
topic/o#l#o/alarm/s#n#e/treat
plane/r#u#r/order/o#i#o/floor
board/r#n#a/organ/w#e#c/nerve
topic/o#a#a/alien/s#n#o/title
music/a#t#l/glove/i#n#a/cheer
topic/e#a#a/alien/c#n#a/hotel
jeans/u#t#t/igloo/c#a#r/essay
music/a#h#h/grape/i#d#e/clear
beach/o#n#o/night/u#l#e/shell
beard/o#s#r/noise/u#d#a/steam
`.trim().split('\n');

export const CLUES: Record<string, string> = {
  about: 'Roughly',
  above: 'Higher than',
  ace: 'Serve nobody can return',
  acre: 'Farm land measure',
  actor: 'One on a stage',
  adult: 'Grown-up',
  after: 'The opposite of before',
  again: 'One more time',
  age: 'How old you are',
  ago: 'In the past',
  air: 'What fills a balloon',
  airy: 'Like a room with open windows',
  alarm: 'It wakes you up',
  ale: 'Kind of beer',
  alien: 'Visitor from another planet',
  angel: 'It might top a Christmas tree',
  anger: 'Fury',
  angle: 'It\'s measured in degrees',
  ant: 'Insect that lives in a colony',
  ape: 'Gorilla or chimp',
  apron: 'Cook\'s cover-up',
  arch: 'Curved doorway',
  are: '"How ___ you?"',
  arena: 'Place for a big concert',
  arise: 'Get up',
  arm: 'It ends in a hand',
  arrow: 'It goes with a bow',
  art: 'Paintings and sculpture',
  aside: 'Actor\'s words to the audience',
  asset: 'Something worth having',
  ate: 'Had dinner',
  atlas: 'Book of maps',
  audio: 'Sound part of a video',
  aunt: 'Your cousin\'s mother',
  avoid: 'Stay away from',
  award: 'Oscar or Grammy',
  aware: 'In the know',
  away: 'Not here',
  awe: 'Feeling of wonder',
  badge: 'Sheriff\'s star',
  beach: 'Place for a sandcastle',
  bear: 'It sleeps through the winter',
  beard: 'Hair on the chin',
  blade: 'Part of a knife',
  blood: 'Your heart pumps it',
  blue: 'Color of the ocean',
  board: 'What a teacher writes on',
  bonus: 'Extra',
  bread: 'Sandwich need',
  broom: 'Witch\'s ride',
  brown: 'Color of chocolate',
  brush: 'Painter\'s tool',
  camel: 'Animal with a hump',
  canal: 'Venice has lots of them',
  canoe: 'You paddle it',
  cargo: 'What a ship carries',
  cat: 'Pet that purrs',
  chair: 'It has four legs and a back',
  charm: 'It hangs on a bracelet',
  chart: 'Bar or pie, for example',
  cheap: 'Not costing much',
  cheer: 'Shout for your team',
  chess: 'Game with knights and bishops',
  chest: 'Pirate\'s treasure is in it',
  clear: 'Like glass',
  coast: 'Where the land meets the sea',
  comet: 'It has a tail and orbits the sun',
  crane: 'Tall lifting machine',
  cream: 'It goes in coffee',
  cry: 'Shed tears',
  cup: 'Tea holder',
  dance: 'Waltz or tango',
  date: 'Today\'s is on your phone',
  den: 'Lion\'s home',
  dew: 'Morning wetness on grass',
  diary: 'Secrets are kept in it',
  diner: 'Place for burgers and shakes',
  drama: 'Kind of play',
  dream: 'It happens while you sleep',
  dress: 'Item in a bride\'s closet',
  due: 'When homework has to be in',
  each: 'Every one',
  eager: 'Keen',
  eagle: 'Bird on the US coat of arms',
  ear: 'You hear with it',
  early: 'Before time',
  earn: 'Get paid',
  earth: 'Third planet from the sun',
  easy: 'Not hard',
  eat: 'Have some food',
  eel: 'Long, slippery fish',
  egg: 'Breakfast from a hen',
  ego: 'Sense of your own importance',
  eight: 'Legs on a spider',
  end: 'Finish',
  enter: 'Go in',
  era: 'Long stretch of history',
  error: 'Mistake',
  essay: 'Piece of writing for English class',
  event: 'Something that happens',
  extra: 'More than you need',
  eye: 'It has a pupil',
  fan: 'It keeps you cool',
  far: 'A long way',
  few: 'Not many',
  floor: 'What you walk on indoors',
  force: 'Mass times acceleration',
  fruit: 'Apples and oranges',
  gas: 'Solid, liquid or ___',
  gem: 'Ruby or emerald',
  get: 'Receive',
  ghost: 'It says "Boo!"',
  giant: 'Jack met one up the beanstalk',
  glass: 'What windows are made of',
  glove: 'It keeps your hand warm',
  grape: 'Raisin, before it dried',
  grass: 'It gets mowed',
  green: 'What yellow and blue make',
  ham: 'Pink sandwich meat',
  hard: 'Like a rock',
  hat: 'Something for your head',
  hate: 'Really dislike',
  heart: 'It beats about 100,000 times a day',
  heel: 'Back of your foot',
  hen: 'Female chicken',
  her: 'Not him',
  hip: 'Joint at the top of the leg',
  hope: 'Feeling that things will work out',
  horse: 'Animal that gallops',
  hotel: 'Place to stay on a trip',
  ice: 'It floats in a cold drink',
  igloo: 'House made of snow',
  ill: 'Not well',
  image: 'Picture',
  ion: 'Atom with a charge',
  jeans: 'They\'re made of denim',
  jet: 'Fast plane',
  job: 'Work you\'re paid for',
  juice: 'It\'s squeezed from an orange',
  keen: 'Eager',
  lab: 'Where experiments happen',
  lane: 'One strip of a busy road',
  lap: 'Once around the track',
  later: '"See you ___, alligator"',
  leg: 'Part of a table or a person',
  let: 'Allow',
  lie: 'It isn\'t true',
  light: 'It travels faster than sound',
  lip: 'Edge of a cup, or of your mouth',
  log: 'Piece of a tree for the fire',
  lot: 'A great many',
  low: 'Not high',
  magic: 'Rabbit out of a hat, say',
  mat: 'Yoga need',
  melon: 'Big fruit for a summer picnic',
  metal: 'Iron or gold',
  money: 'It doesn\'t grow on trees',
  month: 'There are twelve in a year',
  moral: 'Lesson at the end of a fable',
  motor: 'Engine',
  music: 'Songs and symphonies',
  nerve: 'It carries signals to the brain',
  new: 'Never used',
  night: 'When stars come out',
  nod: 'Say yes without a word',
  noise: 'It keeps you awake',
  north: 'Where a compass points',
  not: '"___ me!"',
  novel: 'Long story in a book',
  oar: 'It moves a rowing boat',
  ocean: 'Pacific or Atlantic',
  oil: 'It sits on top of water',
  one: 'The first number you count',
  open: 'How stores are at midday',
  opera: 'Show where everyone sings',
  order: 'What you give a waiter',
  organ: 'Heart or lung',
  otter: 'River animal that floats on its back',
  owe: 'Have to pay back',
  owl: 'Bird that hoots',
  owner: 'One who has something',
  paint: 'It comes in a can with a brush',
  panda: 'Bear that eats bamboo',
  party: 'It has balloons and cake',
  pea: 'Small green ball on your plate',
  pearl: 'It grows in an oyster',
  pen: 'It might run out of ink',
  petal: 'Part of a flower',
  piano: 'It has 88 keys',
  plane: 'It lands at an airport',
  plant: 'It grows in soil',
  plate: 'Dinner goes on it',
  prize: 'What a winner gets',
  proof: 'What a mathematician wants',
  radar: 'It finds planes in the sky',
  radio: 'You listen to it in the car',
  ratio: '3:2, for example',
  red: 'Color of a stop sign',
  relay: 'Race with a baton',
  rest: 'Take a break',
  roast: 'Cook in the oven',
  rod: 'Fishing need',
  round: 'Like a ball',
  row: 'Line of seats',
  rug: 'Floor covering',
  ruler: 'It has twelve inches',
  salad: 'Lettuce dish',
  sauce: 'It goes on spaghetti',
  scale: 'You weigh things on it',
  sea: 'Salty water',
  see: 'What eyes do',
  set: 'Group of tennis games',
  seven: 'Colors in a rainbow',
  shade: 'Cool spot under a tree',
  shape: 'Circle or square',
  sheep: 'What you count to fall asleep',
  shell: 'A snail carries one',
  ship: 'It crosses the ocean',
  shy: 'Not outgoing',
  siren: 'It\'s loud on a fire truck',
  ski: 'Go down a snowy hill',
  sleep: 'What you do at night',
  solar: 'Powered by the sun',
  spa: 'Place for a massage',
  spoon: 'You eat soup with it',
  spy: 'Secret agent',
  stage: 'Actors stand on it',
  stair: 'One step between floors',
  star: 'It twinkles',
  steam: 'What boiling water makes',
  steel: 'What skyscrapers are made of',
  stone: 'What Medusa turned people to',
  story: 'It has a beginning, a middle and an end',
  sugar: 'It makes things sweet',
  tag: 'Playground chasing game',
  tan: 'What the sun might give you',
  tap: 'Kind of dancing',
  tar: 'Black stuff on roads',
  tea: 'Drink made with leaves',
  teach: 'Give a lesson',
  ten: 'Fingers most people have',
  the: 'Most common word in English',
  tie: 'Finish level',
  title: 'Name of a book',
  toast: 'Bread that popped up',
  tone: '"Don\'t take that ___ with me!"',
  too: 'As well',
  tooth: 'A dentist looks after it',
  topic: 'What an essay is about',
  torch: 'Olympic flame carrier',
  tower: 'The Eiffel, for one',
  toy: 'It\'s for playing with',
  train: 'It runs on tracks',
  treat: 'Trick\'s partner',
  tree: 'It has a trunk and branches',
  true: 'Not false',
  trust: 'Believe in',
  try: 'Have a go',
  turn: 'Go left or right',
  under: 'Below',
  unit: 'Meter or gram',
  until: 'Up to the time that',
  video: 'Something to watch online',
  visit: 'Go to see',
  water: 'H2O',
  web: 'Spider\'s work',
  who: 'Question word for people',
  world: 'Everyone and everywhere',
  yeast: 'It makes bread rise',
  yes: 'The opposite of no',
  yet: '"Are we there ___?"',
};
