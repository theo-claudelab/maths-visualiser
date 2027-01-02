# Asyou

One box for math, homework and everyday questions, answered as you type.

**Math:** type an inequality, equation, quadratic, cubic, straight line, triangle, graph inequalities or a frequency tree question, and the working plays out step by step: terms slide across the sign, cancel, merge and flip.

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests for all the math
npm run build    # typecheck + production build into dist/
```

**Other subjects:** physics, chemistry, biology, economics, computer science and languages get worked steps in the same way. There are diagrams to explore, algorithms to watch, timelines, book guides, vocabulary read aloud, every country and its flag, and key terms in eleven subjects to look up and be quizzed on.

**Everything else:** the time anywhere, weather, dates, units, currency, sums, graphs, translations, definitions, games, or just a person, place or thing to look up.

## What you can type

One box for everything. Under it, a scrollable topic bar: tap a topic for its examples, or swipe down on the bar (or click under it) for every example. The names above it jump to a group, and follow along as the bar slides (drag, flick, scroll or use the arrows). **US / UK** in the corner switches units, spelling, dates, money, symbols and what things are called in class (it follows the device's language to begin with); either kind of wording is understood whichever is chosen. ↑ in the box brings back earlier questions.

### Everyday

These update on every keystroke, and most are tools as well as answers: change a number, drag a slider or pick from a list and the question in the box is rewritten to match. Half-typed questions get suggestions for how to finish them.

| Topic | Try typing |
| --- | --- |
| Time | `time`, `time in Tokyo`, `3pm London in New York`, `time difference between London and Dubai` |
| Weather | `weather`, `weather in Paris`, `sunset in Sydney`, or just a city |
| Dates | `today`, `days until Christmas`, `what day was 20 July 1969`, `90 days from now`, `born 4 May 2008` |
| Calculator | `calculator` for a keypad with recent sums, `12 * 7 + 3`, `(2 + 3) × 4²`, `6!` |
| Graph plotter | `graph x^3 - 3x`, `y = sin x`, `graph x^2, 2x + 3` (drag, zoom, trace, key points) |
| Translate | `translate good morning to French`, `thank you in Japanese`, `Spanish to English: hola` |
| Units | `unit converter`, `5 miles in km`, `72 F to C`, `5 ft 11 in cm`, `250 grams` |
| Currency | `currency converter`, `$50 in euros`, `USD to MXN`, `€100` |
| Look it up | `who is Ada Lovelace`, `what is a black hole`, `Eiffel Tower`, `wiki red panda` |
| Dictionary | `define serendipity`, `what does ephemeral mean` |
| Timer | `timer 10 min for eggs`, `pomodoro`, `stopwatch` (Enter or Space starts and pauses; several can run at once, and keep going while you look at other things) |
| Colors | `color picker`, `#8b8cf8`, `rgb(45, 212, 191)`, `turquoise` |
| Tips & bills | `tip calculator`, `20% tip on $42.50`, `split $90 between 4` |
| Loans | `mortgage calculator`, `loan $8000 at 6% over 3 years` |
| Random | `spin the wheel`, `password generator`, `flip a coin`, `roll 3d6`, `random number 1 to 100`, `pick pizza, tacos or sushi` |
| Practice | `practice`, `practice quadratics`, `practice mixed` (ten questions, marked, then more like the ones you missed), `practice my weakest topics` |
| Flashcards | `flashcards` (type or paste your own list, then flip or type the answers), `daily review` (the cards you're about to forget) |
| My day | `my day`, `good morning` (the forecast, classes, tests, habits, games, stocks and spending on one page) |
| My week | `my week` (streaks, study time, spending and your teams, with a picture to share; offered on Sundays) |
| Homework | `math worksheet due Friday`, `my homework` (goes with the class it's for) |
| Essay helper | `essay helper`, `500 word essay` (reading level, long sentences, overused words and a word goal, all on the device) |
| Class schedule | `class schedule`, `what's next`, `when does school end` (with A/B days, breaks and a countdown to the bell) |
| What to wear | `what should I wear`, `do I need an umbrella` |
| Recipes | `chicken pasta recipe`, `what can I make with eggs and potatoes` |
| Tuner | `guitar tuner`, `tune my ukulele` (listens on the device; nothing's recorded) |
| Piano and chords | `piano`, `Am7 chord`, `what chord is A C E`, `D major scale` |
| Live quiz | `live quiz on biology`, or *Play it with friends* on any set of flashcards |
| Air and sun | `air quality`, `UV index in Miami` |
| Night sky | `what planets can I see tonight`, `when can I see the space station` |
| Earthquakes and warnings | `recent earthquakes`, `weather warnings` |
| Progress | `my progress` (days in a row, the last two weeks, and what to work on; kept on the device) |
| Citations | `cite a website`, `cite a book in MLA`, `cite a journal article in APA` |
| Games | `daily number puzzle`, `wordle` (a new five-letter word every day), `crossword` and `sudoku` (a new one every day), `2048`, `minesweeper`, `tic tac toe`, `snake` (a small one with the look of [Snake Plus](https://github.com/theo-claudelab/snake)) |
| Holidays | `next holiday`, `federal holidays 2027` |
| Clocks change | `when do the clocks change`, `clocks change in New York` |
| Periodic table | `periodic table`, `element iron`, `symbol for gold` |
| QR code | `qr code for bbc.co.uk` |
| Word count | `word count: …`, `how many letters in banana` |
| Roman numerals | `2027 in roman numerals`, `MCMLXVI` |
| History | hold down on the box, or `history` (kept on the device; can be searched, cleared or turned off) |
| Metronome | `metronome 120 bpm`, `90 bpm 3/4` |
| Breathing | `breathing exercise`, `box breathing`, `4-7-8 breathing` |
| Moon | `moon phase`, `next full moon` |
| Kitchen | `2 cups of flour in grams`, `1/2 cup butter in tablespoons` |
| Trip cost | `gas cost for 300 miles at 28 mpg` |
| Sleep | `wake up at 6:30 am`, `sleep calculator` |
| Grades | `what do I need on my final`, `GPA calculator`, `what grade is 43/50` |
| Coming up | `what's coming up`, `upcoming movies`, `seasonal looks` |
| What if | `if I'd put $500 in Apple in 2020`, `$50 a month in S&P 500 since 2015`, `how many hours at $18 an hour to buy a PS5`, `how long to save $2000 at $50 a week`, `2 bitcoin in euros`, `what time is the Lakers game in London` |
| Compare | `Apple vs Tesla`, `Texas vs California`, `iron vs gold`, `Earth vs Mars`, `weather in Paris vs Rome` (two or three at once) |

**Seasonal looks** (`src/topics/season`): the background and the line on the start page change with the seasons, holidays and big nights. For special days (and up to a week before a holiday) the whole logo is redrawn too, in `components/doodles.tsx`; the rest of the time it's the usual one. `seasonal looks` has a preview of each. Days that follow a rule are worked out (`logic/looks.ts`). Movies, TV and events are a list of announced dates in `logic/calendar.ts`, which needs topping up now and then, as do the ones that go by the moon (to 2030).

**Start page** (`src/start`): up to two tiles come and go with the time of day, such as the next class in the morning or tonight's game, ahead of the pinned ones. They can be turned off where the tiles are edited.

### Yours

| Topic | Try typing |
| --- | --- |
| Alerts | `tell me when Apple hits $400`, `tell me when the Lakers game starts`, `tell me if it'll rain tomorrow`, `my alerts` |
| Sheets | `sheets`, `sheet Monthly budget` (lines of sums that use each other by name, with live prices) |
| Habits | `habit read every day`, `my habits` |
| Reminders | `my reminders` (homework, habits, classes, flashcards and tests) |
| Set up | `set up my day` (town, teams, classes and habits; every step can be skipped) |
| Spending | `spent $12 on lunch`, `my spending`, `spending limit $50 a week` |
| Notes and your own stuff | `note bring the blue folder`, `my notes`, `find biology in my notes`, `search my stuff` |
| Shortcuts | `shortcut gym = 45 minute timer + news`, then just `gym` |
| Shared boards | `shared boards`, `family board` (lists, countdowns, scores and polls, live for everyone with the link), `split costs with friends`, `nfl picks`, `study with friends` |
| Integrations | `integrations` (what's on and off) |
| Add-ons | `add-ons` ([how to write one](public/add-ons.txt)) |

**Alerts** are checked by `api/alerts.ts`, which has to be asked to look. It leaves itself a message on a Vercel Queue for the next time there's something to do, and `api/wake.ts` picks that up and asks the live site to look. In case that chain is ever broken, `.github/workflows/alerts.yml` also asks every 10 minutes when GitHub runs it (often late, sometimes not at all), anyone with alerts asks while they have the site open, and Vercel asks once a day. **Reminders** are worked out on the device, which sends only the times: the words stay in the browser, and `src/sw.js` looks them up when a notification arrives. The keys for sending notifications are made the first time and kept in the same Redis database as everything else. **Boards** go through `api/board.ts`, locked in the browser with a key that's only in the link, as sync is.

Most of this is worked out in the browser. These topics ask a free service that needs no key, straight from the browser: weather and place names ([Open-Meteo](https://open-meteo.com/), free for non-commercial use), currency ([Frankfurter](https://frankfurter.dev/), daily European Central Bank rates), definitions ([Free Dictionary](https://dictionaryapi.dev/)), translations ([MyMemory](https://mymemory.translated.net/), with a daily limit for each visitor) and look-ups (Wikipedia). News headlines ([BBC feeds](https://www.bbc.co.uk/news/10628494)) and share prices (Yahoo Finance, which has no official service for this) come through the small functions in `api/`, since those don't answer browsers. Scores come from [TheSportsDB](https://www.thesportsdb.com/)'s free service, which only gives some games for some leagues; crypto from [CoinGecko](https://www.coingecko.com/); TV from [TVmaze](https://www.tvmaze.com/api); artists from [MusicBrainz](https://musicbrainz.org/); movies, songs and sights from Wikipedia; recipes from [TheMealDB](https://www.themealdb.com/); earthquakes from the [USGS](https://earthquake.usgs.gov/) and weather warnings from the [National Weather Service](https://www.weather.gov/); the space station's orbit from [Where the ISS at](https://wheretheiss.at/), with the passes worked out in the browser; maps and routes from [OpenStreetMap](https://www.openstreetmap.org/) and its [OSRM server](https://routing.openstreetmap.de/). They're only sent text that has been recognised as a question for them. `src/typing.test.ts` types every example a letter at a time to check that half-typed maths isn't.

### Math

| Topic | Try typing |
| --- | --- |
| Inequalities & equations | `3x - 5 < 10`, `-3 < 2x + 1 ≤ 7`, `3(x - 2) = x + 4` |
| Algebra | `3a + 2b - a + 5b`, `expand 4(a + 2b) - 3(a - b)`, `factor 6x² - 9x`, `3a + 2b when a = 4 and b = -1`, `solve y = 3x + 2 for x`, `simplify 12a³b² ÷ 4ab`, `simplify x² ÷ x⁵`, `simplify (x + 1)⁻²`, `simplify (x² + 5x + 6)/(x + 2)` |
| Quadratics | `x² + 5x + 6 = 0`, `2x² + 3x - 2 = 0`, `x² + 4x + 1 = 0`, `factor x² - 25`, `(x + 3)(x - 2)`, `complete the square 2x² - 8x + 3`, `x² + 4x - 3 = 0 by completing the square`, `turning point of y = x² - 2x - 8` |
| Straight lines | `y = 2x + 1`, `2y + 4x = 8`, `(1, 3) and (4, 9)`, `slope 3 through (2, 5)`, `parallel to y = 2x - 3 through (1, 6)`, `perpendicular to y = 2x + 1 through (4, 1)` |
| Fractions | `2/3 + 1/4`, `2 3/4 - 1 2/3`, `3/4 × 2/5`, `3/4 ÷ 2/5`, `simplify 18/24`, `17/5 as a mixed number`, `3/5 of 40`, `3/8 as a decimal` |
| Ratio & proportion | `share $60 between Amy and Ben in the ratio 2:3`, `simplify 12:18`, `the ratio of boys to girls is 3:5. there are 24 boys. how many girls?`, `write 4:10 in the form 1:n`, `3 pens cost $4.20, how much do 7 cost?`, `4 workers take 6 days… how long would 3 workers take?` |
| Radicals | `simplify √72`, `√12 + √27`, `2√3 × 5√6`, `(2 + √3)(1 − √3)`, `(3 + √5)²`, `rationalize 5/√2`, `6/(3 + √2)` |
| Area & volume | `area of a circle with radius 5 cm`, `area of a trapezoid parallel sides 3 and 5 height 4`, `sector radius 6 cm angle 60°`, `volume of a cylinder radius 3 height 10`, `surface area of a cone r = 3, h = 4`, `volume of a sphere radius 6 in terms of π` |
| Rearranging formulas | `solve y = mx + c for x`, `solve V = πr²h for r`, `solve A = ½(a + b)h for h`, `solve T = 2π√(l/g) for l`, `solve y = (x + 1)/(x - 2) for x` |
| Sequences | `nth term of 3, 7, 11, 15`, `nth term of 2, 6, 12, 20, 30`, `next two terms of 3, 6, 12, 24`, `20th term of 3, 7, 11, 15`, `is 151 in the sequence 3, 7, 11, 15?`, `first 5 terms of n² + 3` |
| Averages | `mean, median, mode and range of 4, 7, 7, 9, 12`, `median of 12, 5, 9, 3`, `mode of 2, 3, 3, 5, 5, 6`, `mean of 6, 7, 9, 10 and x is 8` |
| Rounding | `round 3.14159 to 2 decimal places`, `round 45678 to 3 significant figures`, `0.004567 to 2 sf`, `round 3456 to the nearest 100`, `estimate 4.87 × 21.3 ÷ 0.48`, `error interval for 7.4 rounded to 1 dp` |
| Factors & primes | `prime factors of 360`, `GCF of 84 and 120`, `LCM of 12 and 18`, `GCF and LCM of 24 and 36`, `factors of 36`, `is 91 prime?` |
| Scientific notation | `45000 in scientific notation`, `0.00032 in scientific notation`, `3.2 × 10⁻³ in standard notation`, `(6 × 10⁵) × (4 × 10³)`, `(8 × 10⁶) ÷ (2 × 10²)`, `(3 × 10⁴) + (5 × 10³)` |
| Pythagorean theorem | `pythagorean theorem 3 and 4`, `a = 5, b = 7, find c`, `hypotenuse 13, side 5`, `distance between (1, 2) and (7, 10)`, `is 5, 12, 13 a right triangle?` |
| Trigonometry | `opposite 5, hypotenuse 10, find the angle`, `angle 40, adjacent 8, find the opposite`, `opposite 3, adjacent 4, find the hypotenuse`, `a = 7, b = 8, C = 60, find c`, `a = 5, b = 6, C = 30, find the area`, `sin 30`, `sin x = 0.5` |
| Cubics & beyond | `x³ - 6x² + 11x - 6 = 0`, `x³ = 27`, `x⁴ - 5x² + 4 = 0`, `x³ - 2x - 5 = 0` (trial and improvement), `factor x³ - 7x - 6` |
| Systems of equations | `2x + 3y = 13, x - y = 4`, `y = 2x + 1, 3x + y = 11` |
| Graphs | `y > 1, x ≥ 0, x + y ≤ 4` |
| Number lines | `number line` |
| Frequency tables | `x: 0, 1, 2, 3 f: 3, 7, 5, 4`, `0<x≤10: 4, 10<x≤20: 9`, `3, 5, 2, 5, 7, 3`, `frequency table` |
| Frequency trees | `frequency tree`, or paste a question |
| Probability | `red 0.2, blue 0.35, green x, yellow 2x`, `3 red and 5 blue, two picked without replacement`, `two dice, total of 7` |
| Percentages | `increase $80 by 15%`, `percentage change from 40 to 50`, `after a 20% increase it costs $60`, `$2000 at 3% compound interest for 5 years` |
| Derivatives | `derivative of x^3 - 5x`, `derivative of x^2 sin(x)` |
| Integrals | `integral of x^2`, `integral from 0 to 2 of x^2` |
| Limits | `limit of sin(x)/x as x -> 0` |
| Logs and exponentials | `log base 2 of 8`, `3^x = 20`, `log(x) + log(x - 3) = 1`, `condense 2log(x) + log(y)` |
| Statistics | `standard deviation of 4, 7, 7, 9, 13`, `z-score of 85 with mean 70 and standard deviation 10`, `box plot of 3, 5, 7, 8, 9, 12, 30`, `line of best fit for (1, 2), (2, 4), (3, 5)` |

### Other subjects

| Topic | Try typing | Working? |
| --- | --- | --- |
| Physics | `force` or `density formula` (the equations, with boxes to fill in), `mass 1200 kg, acceleration 3 m/s², find the force`, `speed 60 mph, time 2 h, find the distance`, `voltage 12 V, current 2 A, find the resistance` | Steps |
| Chemistry | `balance CH4 + O2 -> CO2 + H2O`, `formula of aluminum sulfate`, `molar mass of Ca(OH)2`, `moles in 22 g of CO2`, `actual yield 12 g, theoretical yield 16 g, find the percentage yield` | Steps |
| Biology | `Bb x Bb`, `AaBb x AaBb`, `mRNA from TACGGATTC`, `amino acids for AUGGCUUAA`, `image size 40 mm, actual size 20 µm, find the magnification` | Steps |
| Computer science | `45 in binary`, `2F in decimal`, `1011 + 110 in binary`, `truth table for A and not B`, `image 800 × 600 pixels, color depth 24 bits, find the file size` | Steps |
| Spanish, French, German | `conjugate hablar in the present`, `nous form of finir in the present`, `du form of sprechen in the present` | Steps |
| Geography | `population 9000000 people, area 1500 km², find the population density`, `map distance 4 cm, scale 1:50000, find the real distance` | Steps |
| More physics | `4, 6 and 12 ohm resistors in parallel`, `projectile 20 m/s at 30 degrees`, `half-life 5 days, 80 g, after 20 days` | Steps and a picture |
| More chemistry | `electron configuration of iron`, `pH of 0.01 M HCl`, `empirical formula of 40% C, 6.7% H, 53.3% O` | Steps and a picture |
| Hardy-Weinberg | `hardy weinberg q² = 0.16` | Steps and a picture |
| Economics | `demand 100 - 2P, supply 20 + 2P`, `GDP per person`, `price elasticity of demand` | Steps |
| Diagrams | `animal cell diagram`, `stages of mitosis`, `water cycle diagram`, `solar system` (11 of them, each with a quiz) | Explore |
| Sorting and searching | `bubble sort`, `quick sort 9, 4, 7, 1, 8`, `binary search for 42` | Played back |
| Codes and ciphers | `SOS in morse code`, `decode caesar cipher 3 khoor`, `hello in braille` | Quick answer |
| Grammar and writing | `affect vs effect`, `past tense of swim`, `plural of octopus`, `haiku checker`, `reading level` | Quick answer |
| Books | `themes in The Great Gatsby`, `summary of Macbeth`, `1984 quotes` (32 set books) | Quick answer |
| Vocabulary | `numbers in Spanish`, `ser vs estar`, `1999 in French` (Spanish, French, German, Italian) | Read aloud |
| Timelines | `world war 2 timeline`, `16th president`, `kings and queens of England` | Quick answer |
| Countries | `Japan`, `flag of Kenya`, `flag quiz` | Quick answer |
| Key facts | `what is osmosis`, `what is a metaphor`, `when did the civil war begin`, `capital of Texas`, `opportunity cost`, `first amendment`, `who painted the starry night` | Quick answer |

All of them can be practiced (`practice physics`, `practice Spanish`, `practice mixed science`). Equations live in `topics/formulas/logic/equations.ts`, facts in `topics/facts/logic/data.ts` and verbs in `topics/verbs/logic/data.ts`: adding a line there is enough.

There are also 42 Easter eggs, which aren't in any list. `easter eggs` gives clues. Flags are from [country-flag-icons](https://gitlab.com/catamphetamine/country-flag-icons) (MIT).

## Around the box

- **Start page** (`src/start/`): any question can be pinned as a tile that shows its answer in small and stays up to date. *Edit tiles* renames, moves, adds and removes them. Pins, history, timers, scores and the light or dark setting are kept in the browser's local storage.
- **Installing**: the manifest and `src/sw.js` make it installable and let everything that doesn't need fresh data work with no connection. `vite.config.ts` fills in the list of files at build time; `src/core/install.ts` registers it.
- **Live rooms** (`src/topics/rooms`, `api/room.ts`): everyone in a room has a slot only they write to, in Vercel's runtime cache, and asks for everybody else's every second or two. Nothing is kept for more than a couple of hours.
- **Your own stocks** (`src/topics/stocks/tape`, `api/tape.ts`): optionally, what you own comes out of TAPE and into the stocks pages and tiles. Asyou joins TAPE's encrypted sync as one more device, and only reads: the function passes on joining, reading, naming and leaving, and nothing that could change what's saved. Portfolios are unlocked in the browser, and the link stays on that device: it's left out of `merge.ts` on purpose.
- **Integrations** (`src/core/features.ts`, `src/active.ts`, `src/topics/integrations`): switches for everything that comes from elsewhere. `useActive()` gives the topics that are on; use it rather than `topics` for anything a person sees.
- **TheoWeb** (`src/topics/theoweb`): anything ending in `.theo` takes you to TheoWeb. It's not in the topic bar, since picking it there would leave the page.
- **Sync** (`src/core/sync`, `api/sync.ts`): tiles, history, flashcards and the rest are encrypted in the browser with a key made from a 20-letter code, and kept in a Redis database (Upstash, connected to the Vercel project; `api/_store.ts`) under a name made from the same code. The code never reaches the server. Changes from two devices are put together item by item, going by what both had last time. A new thing to keep in step goes in `merge.ts`.
- **Link previews**: `middleware.ts` puts the question in the page's title and preview tags when a link has `?q=`, and `api/og.ts` draws the picture. Both only run on Vercel.
- **Loading**: each topic's recogniser is in the main bundle, since every keystroke goes through them all, but its Scene is downloaded the first time it's needed (`lazyScene`).

## Structure

```
src/
  App.tsx            the single screen: CommandBar + whichever Scene matched
  start/             the start page: pins and their tiles
  topics.ts          the topic modules: routing order, and display order for the topic bar
  core/
    math/            Fraction (exact bigint), parser, LaTeX printer, single- and multi-letter expansion   ← pure, tested
    algebra/         Workspace: a line of working where every term keeps an id across steps          ← pure, tested
    steps/           Step/Token types, useStepper, Stage (the animated working), MathLine
    ui/              CommandBar, TopicBar, CheckBar, primitives, hooks
    viz/             NumberLine, Plot, Chart
    live/            a ticking clock, places and time zones, data from the internet that keeps up with typing
    router.ts        asks each topic whether it recognises the input
  topics/<topic>/
    logic/           pure solvers returning Step[] with animation frames (+ *.test.ts)
    components/      the Scene for that topic
    index.ts         exports a TopicModule
```

### How the animation works

Solvers don't output strings: they mutate a `Workspace` whose terms have stable ids. Each operation (`addToAll`, `divideAll`, `collect`, `expand`, `reverse`, …) returns a few frames. For example: "+5 appears on both sides", then "−5 and +5 cancel", then "10 + 5 becomes 15", with the token that started as `10` keeping its id. `MathLine` renders tokens with motion layout animations keyed by id, so tokens move instead of being redrawn.

### Adding a topic

1. Write pure logic in `src/topics/<id>/logic/` returning `Step[]`. Use `Workspace` for algebra so you get frames for free. Add tests next to it.
2. Write a `Scene` component (loaded with `lazyScene` in `index.ts`) using `useStepper`, `Stage`, `CheckBar` and the `core/viz` pieces.
   For working that doesn't need its own drawing, return a `Worked` (`core/worked.ts`) and render it with `WorkedScene`.
3. Export a `TopicModule` (with `recognise()` and examples) from `index.ts` and add it to `src/topics.ts`.
4. For a quick answer rather than a worked solution, skip the steps and set `live: true`: the Scene then updates in place on every keystroke (`Answer.tsx` has the building blocks, `useRemote` fetches data).
5. `src/topics.test.ts` checks that every example routes to its own topic, and `src/frames.test.ts` checks every animation frame. Both pick up new topics automatically. To include it in practice, add it to `SKILLS` and `BANK` in `src/topics/practice/logic/`.

## Deploying

The live site is **https://asyou.vercel.app**. The older sparx-visualizer.vercel.app and maths-visualiser-seven.vercel.app addresses forward there (`vercel.json`), so links already shared keep working. Vercel isn't connected to this repository's pushes, so a deployment of `main` has to be started by hand, from the dashboard or its API.

## Practising and sharing

- **Try one like this** (under the progress bar) swaps in a new question of the same kind with different numbers. Numbers are nudged consistently, fractions and ratios keep their form, and a new question only counts if it's recognised by the same topic and its answer has the same shape. Topics can supply their own generator with `similar()` (sequences, cubics and rearranging do).
- **Share** copies a link like `?q=nth+term+of+3,+7,+11,+15&step=2` that opens straight onto that question and step. The address bar keeps `?q=` up to date as you go.
