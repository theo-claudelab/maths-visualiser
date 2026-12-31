import { describe, expect, it } from 'vitest';
import { exchange, money, readMoney } from './currency/logic/currency';
import { randomInt, readChance } from './chance/logic/chance';
import { contrast, fromHsl, readColour, toHex, toHsl } from './colour/logic/colour';
import { readDefine, readEntry } from './define/logic/define';
import { readLookup, readPages } from './lookup/logic/lookup';
import { moonAt } from './moon/logic/moon';
import { clockText, readDuration, readTimer } from './timer/logic/timer';
import { readForecast, readWeather } from './weather/logic/weather';

describe('currency', () => {
  it.each([
    ['£50 in euros', 50, 'GBP', 'EUR'], ['$20 in pounds', 20, 'USD', 'GBP'], ['20 usd to gbp', 20, 'USD', 'GBP'], ['GBP to USD', 1, 'GBP', 'USD'], ['£1.5k in $', 1500, 'GBP', 'USD'],
    ['£1,250.50 in yen', 1250.5, 'GBP', 'JPY'], ['€100', 100, 'EUR', null], ['50 euros', 50, 'EUR', null], ['£50 in', 50, 'GBP', null], ['£50 in eu', 50, 'GBP', null], ['a$5 in £', 5, 'AUD', 'GBP'],
  ])('%s', (s, amount, from, to) => expect(readMoney(s)).toEqual({ amount, from, to }));
  it.each(['£60 between Amy and Ben', 'increase £80 by 15%', '£2000 at 3%', 'pounds', '£', '50'])('leaves %s alone', (s) => expect(readMoney(s)).toBeNull());
  it('converts through euros', () => {
    const r = { date: '2026-12-31', perEuro: { EUR: 1, GBP: 0.8, USD: 1.2 } };
    expect(exchange(8, 'GBP', 'USD', r)).toBeCloseTo(12);
    expect(exchange(8, 'GBP', 'ISK', r)).toBeNull();
    expect(money(12, 'USD')).toBe('$12.00');
  });
});

describe('timer', () => {
  it('reads lengths', () => {
    expect(['5 minutes', '90 s', '1 hour 30 min', '1h30m', '5:30', '10', '1.5 hours', 'half an hour', 'an hour and 5 minutes'].map(readDuration)).toEqual([300, 90, 5400, 5400, 330, 600, 5400, 1800, 3900]);
    expect(readDuration('5 bananas')).toBeNull();
  });
  it('keeps up with typing', () => {
    expect(['timer', 'timer 5', 'timer 5 mi', 'timer 5 minutes', '90 second timer'].map((s) => readTimer(s))).toEqual([300, 300, 300, 300, 90].map((seconds) => ({ kind: 'timer', seconds, name: '' })));
    expect([5, 65, 3700].map(clockText)).toEqual(['0:05', '1:05', '1:01:40']);
  });
});

describe('colours', () => {
  it('reads and converts', () => {
    expect(toHex(readColour('rgb(45, 212, 191)')!)).toBe('#2dd4bf');
    expect(toHex(readColour('#abc')!)).toBe('#aabbcc');
    expect(toHsl(readColour('#ff0000')!)).toEqual([0, 100, 50]);
    expect(toHex(fromHsl(120, 100, 25))).toBe('#008000');
    expect(contrast(readColour('white')!).black).toBeCloseTo(21);
    expect(readColour('tan')).toBeNull();
    expect(readColour('constructor')).toBeNull();
    expect(readColour('rgb(300, 0, 0)')).toBeNull();
  });
});

describe('chance', () => {
  it('reads', () => {
    expect(readChance('roll 3d6')).toEqual({ kind: 'dice', count: 3, sides: 6 });
    expect(readChance('random number between 5 and 1')).toEqual({ kind: 'number', from: 1, to: 5 });
    expect(readChance('pick Pizza, tacos, or sushi')).toEqual({ kind: 'pick', options: ['Pizza', 'tacos', 'sushi'] });
    expect(readChance('flip 500 coins')).toBeNull();
  });
  it('stays in range and reaches both ends', () => {
    const seen = new Set(Array.from({ length: 500 }, () => randomInt(-1, 2)));
    expect([...seen].sort((a, b) => a - b)).toEqual([-1, 0, 1, 2]);
  });
});

describe('moon', () => {
  it('matches known full and new moons', () => {
    expect(moonAt(new Date('2025-01-13T22:27:00Z')).name).toBe('Full moon');
    expect(moonAt(new Date('2025-03-29T10:58:00Z')).name).toBe('New moon');
    expect(moonAt(new Date('2025-01-13T22:27:00Z')).lit).toBeGreaterThan(0.98);
  });
});

describe('weather', () => {
  it('reads places', () => {
    expect(['weather', 'weather in', 'weather in Paris', 'weather in par', 'weather in Leighton Buzzard', "what's the weather like in Rome?", 'paris weather', 'Tokyo', 'weather leeds'].map((s) => readWeather(s)?.place)).toEqual([null, null, 'Paris', 'par', 'leighton buzzard', 'Rome', 'Paris', 'Tokyo', 'Leeds']);
    expect(readWeather('weather in par')?.guess).toBe('Paris');
    expect(readWeather('temperature conversion')).toBeNull();
  });
  it('starts the hours from now', () => {
    const time = Array.from({ length: 48 }, (_, i) => `2026-12-${31 + Math.floor(i / 24)}T${String(i % 24).padStart(2, '0')}:00`);
    const all = <T,>(v: T) => time.map(() => v);
    const w = readForecast(
      { name: 'X', zone: 'UTC', region: '', latitude: 0, longitude: 0 },
      {
        timezone: 'UTC',
        current: { time: '2026-12-31T16:15', temperature_2m: 5, apparent_temperature: 2, relative_humidity_2m: 80, wind_speed_10m: 10, weather_code: 3, is_day: 0, surface_pressure: 1010 },
        hourly: { time, temperature_2m: time.map((_, i) => i), precipitation_probability: all(null), weather_code: all(0), is_day: all(1), wind_speed_10m: all(9) },
        daily: { time: ['2026-12-31'], weather_code: [3], temperature_2m_max: [6], temperature_2m_min: [1], precipitation_probability_max: [null], sunrise: ['2026-12-31T08:06'], sunset: ['2026-12-31T16:01'], uv_index_max: [null] },
      },
    );
    expect(w.hours[w.start]).toMatchObject({ temp: 16, rain: 0, wind: 9 });
  });
});

describe('dictionary and lookup', () => {
  it('reads', () => {
    expect(['define serendipity', 'what does ephemeral mean?', 'happy synonyms', 'define', 'define 3x'].map(readDefine)).toEqual(['serendipity', 'ephemeral', 'happy', null, null]);
    expect(['who is Ada Lovelace?', 'what is a black hole', 'Eiffel Tower', 'wiki red panda', 'ab', 'x = 3', 'what is the area of a'].map(readLookup)).toEqual(['Ada Lovelace', 'black hole', 'Eiffel Tower', 'red panda', null, null, null]);
  });
  it('tidies up what comes back', () => {
    const e = readEntry([{ word: 'hi', phonetics: [{ audio: '' }, { text: '/haɪ/', audio: 'a.mp3' }], meanings: [{ partOfSpeech: 'noun', definitions: [{ definition: 'A greeting', synonyms: ['hello'] }], synonyms: ['hello'] }] }]);
    expect(e).toMatchObject({ phonetic: '/haɪ/', audio: 'a.mp3', meanings: [{ synonyms: ['hello'] }] });
    const page = { fullurl: 'u', extract: 'Text' };
    expect(readPages([{ ...page, title: 'B', index: 2 }, { ...page, title: 'List', index: 1, pageprops: { disambiguation: '' } }, { ...page, title: 'A', index: 1 }, { title: 'Empty', fullurl: 'u' }]).map((p) => p.title)).toEqual(['A', 'B', 'List']);
  });
});
