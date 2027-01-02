import { describe, expect, it } from 'vitest';
import { topics } from '@/topics';
import { route } from '../router';
import { understand } from '.';
import { digits, plain } from './words';
import { slips } from './spelling';

const read = (q: string, before: string | null = null) => {
  const q2 = understand(q, before, topics)?.question ?? q;
  const r = route(q2, topics);
  return `${r.kind === 'match' ? r.module.id : r.kind}: ${q2}`;
};

describe('messy questions', () => {
  it.each([
    ['whats 15% tip on 48 split 3 ways', /^bill: .*15% tip on \$?48/],
    ['how much should i tip on a $60 bill', /^bill: 20% tip on \$60$/],
    ['how much is 20 bucks in mexico', /^currency: 20 dollars to MXN$/],
    ['hey can u tell me the weather in boston pls', /^weather: .*weather in boston/],
    ['is it gonna rain tmrw in boston', /^weather: weather in boston tomorrow$/],
    ['do i need an umbrella tomorrow in seattle', /^wear: do i need an umbrella tomorrow in seattle$/],
    ['how hot is it in phoenix', /^weather: weather in phoenix$/],
    ['how many sleeps til christmas', /^dates: /],
    ['what time is it in tokyo rn', /^time: .*tokyo/],
    ['whats seven times eight', /^calculator: .*7 (?:×|times) 8$/],
    ['how many ounces in a pound', /^units: /],
    ['what does serendipity mean', /^define: /],
    ['set a timer for ten minutes', /^timer: .*10 minutes$/],
    ['find x if 3x - 5 = 10', /^linear: 3x - 5 = 10$/],
    ['wether in paris', /^weather: weather in paris$/i],
    ['derivitive of x^2', /^derivatives: derivative of x\^2$/],
    ['square root of 144', /^(?:surds|calculator): √144$/],
    ['who won the 1966 world cup', /^lookup: search for/],
    ['split 120 bucks 4 ways', /^bill: /],
    ['20 percent off 60 dollars', /^percentages: /],
  ])('%s', (q, want) => expect(read(q)).toMatch(want));

  it.each([
    ['ny day', 'my day'],
    ['my dsy', 'my day'],
    ['myday', 'my day'],
    ['mt day', 'my day'],
    ['qeather in paris', 'weather in Paris'],
    ['timein tokyo', 'time in Tokyo'],
    ['tiem in tokyo', 'time in Tokyo'],
    ['time i Tokyo', 'time in Tokyo'],
    ['flagquiz', 'flag quiz'],
    ['next full koon', 'next full moon'],
    ['gitcoin price', 'bitcoin price'],
    ['45 in ninary', '45 in binary'],
  ])('puts right %s', (q, want) => expect(understand(q, null, topics)?.question.toLowerCase()).toBe(want.toLowerCase()));
  it('leaves things to look up alone', () => {
    for (const q of ['Beethoven', 'battle of hastings', 'who is ada lovelace', 'the great gatsby', 'red panda', 'mount everest', 'taylor swift', 'harry potter', 'black holes', 'may day', 'notre dame fighting irish football', 'dune: part three', 'list of james bond films', 'catherine the great', 'king lear', 'my neighbor totoro', 'ray charles', 'the moon landing']) expect(understand(q, null, topics), q).toBeNull();
  });
  it('leaves every example alone', () => {
    for (const t of topics) for (const e of t.examples) expect(understand(e.input, 'weather in Paris', topics), e.input).toBeNull();
  });
});

describe('follow-ups', () => {
  it.each([
    ['weather in Paris', 'what about tomorrow?', 'weather in Paris tomorrow'],
    ['weather in Paris tomorrow', 'and london', 'weather in london tomorrow'],
    ['weather in Paris tomorrow', 'what about friday', 'weather in Paris friday'],
    ['time in Tokyo', 'what about Sydney', 'time in Sydney'],
    ['$50 to euros', 'how about in yen', '$50 in yen'],
    ['$50 to euros', 'what about $100', '$100 to euros'],
    ['20% tip on $42.50', 'what about 25%', '25% tip on $42.50'],
    ['days until Christmas', 'and easter', 'days until easter'],
    ['define serendipity', 'what about ephemeral', 'define ephemeral'],
    ['capital of France', 'what about Spain', 'capital of Spain'],
    ['derivative of x^2', 'what about x^3', 'derivative of x^3'],
    ['5 miles in km', 'what about 10 miles', '10 miles in km'],
    ['5 miles in km', 'and in feet', '5 miles in feet'],
    ['who is Ada Lovelace', 'what about Alan Turing', 'who is Alan Turing'],
  ])('%s, %s', (before, q, want) => expect(understand(q, before, topics)).toEqual({ question: want, followUp: true }));
  it('stands on its own when it has nothing to do with the last question', () => {
    expect(read('what about the moon phase', 'time in Tokyo')).toMatch(/^moon/);
  });
});

it('takes the chat out', () => {
  expect(plain('Hey, can you tell me whats 15 percent of 80 please??')).toBe("what's 15% of 80");
  expect(digits('twenty five plus three hundred and two')).toBe('25 plus 300 and 2');
  expect(slips('wether', 'weather')).toBe(1);
  expect(slips('pairs', 'paris')).toBe(1);
});
