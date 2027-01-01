export type Effect = 'roll' | 'askew' | 'flip' | 'snow' | 'matrix' | 'party' | 'shake' | 'invert' | 'zoom';
export interface Egg {
  id: string;
  /** What it's called in the list once it has been found, and a nudge before then. */
  name: string;
  hint: string;
  says: RegExp;
  line: string;
  note?: string;
  effect?: Effect;
}
const e = (id: string, name: string, hint: string, says: RegExp, line: string, note?: string, effect?: Effect): Egg => ({ id, name, hint, says, line, note, effect });
export const EGGS: Egg[] = [
  e('42', 'Life, the universe and everything', 'The biggest question of all', /^42$|^(?:what(?:'s| is) )?(?:the )?(?:answer to (?:the ultimate question of )?(?:life,? (?:the )?universe,? and everything|everything)|meaning of (?:life|life,? the universe,? and everything))$/, '42', 'It took a computer 7.5 million years. This took rather less.'),
  e('roll', 'Barrel roll', 'Advice from a rabbit in a space fighter', /^(?:do (?:a|an) )?(?:barrel|aileron) roll$/, 'Wheee!', 'Strictly speaking, that was an aileron roll.', 'roll'),
  e('askew', 'Askew', 'A word for not quite straight', /^(?:askew|wonky)$/, 'Does something look off to you?', undefined, 'askew'),
  e('flip', 'Table flip', 'For when the homework wins', /^(?:flip (?:a |the )?table|table ?flip|\(╯°□°\)?[)）]?╯︵ ┻━┻|rage ?quit)$/, '(╯°□°)╯︵ ┻━┻', '┬─┬ノ( º _ ºノ) There. Put it back. Try “practice” instead.', 'flip'),
  e('hello', 'Hello there', 'How a Jedi says hi', /^hello there$/, 'General Kenobi!', 'You are a bold one.'),
  e('force', 'The Force', 'What might be with you', /^may the (?:force|4th|fourth) be with you$/, 'And also with you.', 'Always.'),
  e('doors', 'Pod bay doors', 'Ask HAL for a small favor', /^open the pod ?bay doors?(?:,? (?:please )?hal)?$/, "I'm sorry, Dave.", "I'm afraid I can't do that.", 'shake'),
  e('winter', 'Winter', 'What the Starks keep saying', /^winter is coming$/, 'So it is.', 'Brace yourself.', 'snow'),
  e('snow', 'Let it snow', 'A weather request, sung', /^(?:let it snow|make it snow|do you want(?: to|na) build a snowman)$/, 'Let it snow, let it snow.', 'The cold never bothered this website anyway.', 'snow'),
  e('matrix', 'The Matrix', 'Red pill or blue pill?', /^(?:(?:enter )?the matrix|red pill|take the red pill|follow the white rabbit|there is no spoon)$/, 'Wake up, Neo.', 'There is no search box.', 'matrix'),
  e('bluepill', 'The blue pill', 'The other pill', /^(?:take the )?blue pill$/, 'The story ends.', 'You wake up in your bed, and believe whatever you want to believe. Your homework is still due.'),
  e('sudo', 'Sudo', 'The polite way to order lunch', /^sudo make me a sandwich$/, 'Okay.', '🥪'),
  e('sandwich', 'Make me a sandwich', 'The rude way to order lunch', /^make me a sandwich$/, 'What? Make it yourself.', 'Unless you have permission.'),
  e('789', 'Six and seven', 'Something is wrong with 6', /^why (?:is|was) (?:6|six) (?:afraid|scared) of (?:7|seven)$/, 'Because 7 8 9.', 'And 10 was in the middle.'),
  e('67', 'Six seven', 'Two numbers nobody can explain', /^(?:6[ -]?7|six[ -]?seven)[!.]*$/, '6… 7.', 'We looked it up. It doesn’t mean anything. (It is prime, though.)', 'shake'),
  e('love', 'What is love', 'A question from 1993', /^what is love$/, "Baby, don't hurt me.", 'Don’t hurt me. No more.'),
  e('wish', 'As you wish', 'What Westley really meant', /^as you wish$/, 'What he meant was: “I love you.”', 'It’s where the name of this site comes from. Or it should be.'),
  e('inigo', 'Inigo Montoya', 'You killed his father', /^(?:hello,? )?my name is inigo montoya$/, 'Prepare to die.', 'Now offer me anything I ask for. A snack, for example.'),
  e('inconceivable', 'Inconceivable', 'He keeps using that word', /^inconceivable$/, 'You keep using that word.', 'I do not think it means what you think it means.'),
  e('swallow', 'The swallow', 'A bridge keeper’s third question', /^what(?:'s| is) the (?:airspeed|air speed|air-speed) velocity of an unladen swallow$/, 'African or European?', 'About 24 miles an hour, if it’s European. Somebody really did work it out.'),
  e('over', 'Over 9000', 'Vegeta, what does the scouter say?', /^(?:it'?s )?over (?:9,?000|nine thousand)$/, 'What? NINE THOUSAND?!', 'There’s no way that can be right.', 'shake'),
  e('cake', 'The cake', 'GLaDOS promised you some', /^(?:the )?cake is a lie$/, 'This was a triumph.', 'I’m making a note here: huge success.'),
  e('dark', 'The dark side', 'They have cookies', /^(?:come to |join )?the dark side$/, 'We have cookies.', 'Well, a dark mode. It’s in the corner.'),
  e('fight', 'Fight club', 'The first rule is easy to forget', /^(?:what(?:'s| is) )?the first rule of fight club$/, 'We don’t talk about it.'),
  e('pass', 'You shall not pass', 'A wizard, on a bridge', /^you shall not pass$/, 'Fly, you fools!', 'Not helpful, the night before an exam.', 'shake'),
  e('precious', 'My precious', 'What has it got in its pocketses?', /^my precious$/, 'Gollum. Gollum.', 'What has it got in its pocketses? String, or nothing.'),
  e('beam', 'Beam me up', 'One to go, Scotty', /^beam me up,? scotty$/, 'Aye, Captain.', 'Nobody ever says those exact words on the show.', 'zoom'),
  e('logs', 'Turtles', 'What is holding the world up?', /^(?:it'?s )?turtles all the way down$/, '🐢', '🐢 🐢 🐢 🐢 🐢 🐢 🐢 🐢'),
  e('recursion', 'Recursion', 'To understand it, you must first understand it', /^(?:did you mean:? )?recursion$/, 'Did you mean: recursion?', 'Keep going. You’ll get it.'),
  e('who', 'Who are you?', 'Ask the box about itself', /^(?:who|what) are you$/, 'A box that knows things.', 'Mostly math. Lately, rather more.'),
  e('siri', 'Wrong number', 'Call it by someone else’s name', /^(?:hey |ok(?:ay)? )(?:siri|google|alexa|cortana)$/, 'Awkward.', 'We’ve both moved on.'),
  e('meow', 'Here, kitty', 'Speak cat', /^(?:meow|miaow|here,? kitty(?:,? kitty)*)$/, '🐈', 'It heard you. It just doesn’t care.'),
  e('party', 'Party', 'Any excuse', /^(?:party|let'?s party|party time|confetti|celebrate|woo+)$/, '🎉', 'You’ve earned it.', 'party'),
  e('birthday', 'Happy birthday', 'Once a year', /^(?:(?:it'?s my|happy) birthday)$/, 'Happy birthday! 🎂', 'Type “days until” and the date, to see how long you have to wait for the next one.', 'party'),
  e('bored', 'Bored', 'Admit it', /^i(?:'| a)?m (?:so )?bored$/, 'Hi, Bored. I’m Asyou.', 'Try “games”.'),
  e('homework', 'Do my homework', 'It was worth a try', /^(?:do|write) my homework(?: for me)?$/, 'Nice try.', 'I’ll show you how, though. Every step.'),
  e('dog', 'The dog ate it', 'The oldest excuse', /^(?:the|my) dog ate my homework$/, '🐕', 'It was delicious.'),
  e('thanks', 'Thank you', 'Be nice to it', /^(?:thanks?(?: you)?(?: (?:so much|a lot))?|tysm|cheers)$/, 'You’re welcome.', 'Any time. Really: I don’t sleep.'),
  e('good', 'Good bot', 'Be very nice to it', /^good (?:bot|website|computer|job)$/, '☺️', 'That means a lot.'),
  e('sing', 'Daisy Bell', 'Ask for a song', /^sing(?: me)?(?: a song| daisy(?: bell)?| something)$/, '♪ Daisy, Daisy, give me your answer, do ♪', 'In 1961 it was the first song a computer ever sang.'),
  e('upside', 'The Upside Down', 'Where Will went', /^(?:the )?upside down$|^stranger things$/, 'Will? Is that you?', undefined, 'invert'),
  e('konami', 'The Konami code', '↑ ↑ and a few more', /^(?:(?:the )?konami code|up up down down left right left right b a(?: start)?)$/, '+30 lives', 'With a keyboard, you can do it for real on the start page.', 'party'),
];
const JOKES: [string, string][] = [
  ['Why was the equals sign so humble?', 'It knew it wasn’t less than or greater than anyone else.'],
  ['Why did the student eat their homework?', 'The teacher said it was a piece of cake.'],
  ['What do you call a dinosaur that is sleeping?', 'A dino-snore.'],
  ['Why don’t scientists trust atoms?', 'They make up everything.'],
  ['What is a math teacher’s favorite time of year?', 'Sum-mer.'],
  ['Parallel lines have so much in common.', 'It’s a shame they’ll never meet.'],
  ['Why was the math book sad?', 'It had too many problems.'],
  ['There are 10 kinds of people in the world.', 'Those who understand binary, and those who don’t.'],
  ['What did the 0 say to the 8?', 'Nice belt.'],
  ['Why should you never talk to pi?', 'It goes on forever.'],
  ['I would tell you a chemistry joke.', 'But all the good ones argon.'],
  ['What did the ocean say to the beach?', 'Nothing. It just waved.'],
  ['Why did the bicycle fall over?', 'It was two-tired.'],
  ['What do you get when you cross a snowman with a vampire?', 'Frostbite.'],
  ['Did you hear about the claustrophobic astronaut?', 'They just needed a little space.'],
  ['Why did Shakespeare always write in pen?', 'Pencils confused him. 2B, or not 2B?'],
  ['How do you organize a space party?', 'You planet.'],
  ['What did the pirate say on his 80th birthday?', 'Aye, matey.'],
  ['A photon checks into a hotel. “Any luggage?”', '“No, I’m traveling light.”'],
  ['Why do programmers mix up Halloween and Christmas?', 'Because Oct 31 = Dec 25. (Really. Octal 31 is decimal 25.)'],
  ['What is the best thing about Switzerland?', 'I don’t know, but the flag is a big plus.'],
  ['Why does 2027 look so smug?', 'It’s prime. It knows it.'],
  ['Knock, knock. Who’s there? Interrupting cow. Interrupting c—', 'MOO!'],
  ['Time flies like an arrow.', 'Fruit flies like a banana.'],
];
export type EggQuery = { kind: 'egg'; egg: Egg } | { kind: 'joke'; joke: [string, string]; n: number } | { kind: 'list' };
export const JOKE_COUNT = JOKES.length;
export function readEgg(input: string): EggQuery | null {
  const s = input.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').replace(/(?<=\w)[?.!]+$/, '').replace(/,$/, '');
  if (/^(?:easter ?eggs?|secrets|what (?:easter eggs|secrets) (?:have i found|are there))$/.test(s)) return { kind: 'list' };
  const joke = /^(?:(?:tell|give) me (?:a|another) (?:joke|math joke|dad joke)|joke|jokes|dad joke|math joke|make me laugh)(?: #?(\d+))?$/.exec(s);
  // A different one to start with each day
  if (joke) { const n = joke[1] ? (Number(joke[1]) + JOKES.length - 1) % JOKES.length : Math.floor(Date.now() / 864e5) % JOKES.length; return { kind: 'joke', joke: JOKES[n], n: n + 1 }; }
  const egg = EGGS.find((x) => x.says.test(s));
  return egg ? { kind: 'egg', egg } : null;
}

/** A few words under an answer that deserves them. */
const WINKS: [RegExp, string][] = [
  [/^42$/, 'The answer to life, the universe and everything.'],
  [/^(?:3\.14\d*)$/, 'Mmm. Pi.'],
  [/^404$/, 'Answer not found. Oh, wait, there it is.'],
  [/^418$/, 'I’m a teapot.'],
  [/^1337$/, 'Leet.'],
  [/^1701$/, 'To boldly go.'],
  [/^9001$/, 'It’s over 9000!'],
  [/^1729$/, 'Not a dull number at all: the smallest that’s the sum of two cubes in two different ways.'],
  [/^101$/, 'Dalmatians.'],
  [/^24601$/, 'And my time is up?'],
  [/^8675309$/, 'Jenny?'],
  [/^80085$|^5318008$/, 'Very mature.'],
  [/^88$/, 'Great Scott!'],
  [/^300$/, 'This. Is. Sparta.'],
  [/^451$/, 'The temperature at which books burn.'],
  [/^1984$/, 'Big Brother saw you work that out.'],
  [/^2001$/, 'My God, it’s full of stars.'],
  [/^12345(?:6789?)?$/, 'Amazing! That’s the combination on my luggage.'],
];
export function winkFor(topic: string, question: string, problem: unknown): string | null {
  const q = question.trim().toLowerCase();
  if (topic === 'calculator') {
    const sum = (problem as { sum?: { value: number } | null }).sum;
    // Only for something worked out, or typing 4 on the way to 42 would set it off
    const v = sum && /\d\D+\d/.test(q) ? String(Math.round(sum.value * 1e9) / 1e9) : q;
    return WINKS.find(([re]) => re.test(v))?.[1] ?? null;
  }
  if (topic === 'units' && /^88 ?(?:mph|miles (?:per|an) hour)\b/.test(q)) return 'Great Scott! Watch out for 1955.';
  if (topic === 'weather' && /\bmordor\b/.test(q)) return 'One does not simply walk there.';
  if (topic === 'timer' && /^(?:timer )?(?:for )?4 ?(?:min|minutes)(?: 33 ?(?:s|sec|seconds))$/.test(q)) return 'John Cage would like you to listen.';
  if (topic === 'countries' && /\baustralia\b/.test(q)) return '˙ǝʇɐɯ ʎɐp,פ';
  if (topic === 'moon') return 'That’s no space station.';
  if (topic === 'roman' && /\bxlii\b|\b42\b/.test(q)) return 'The answer to life, the universe and everything. In a toga.';
  return null;
}
