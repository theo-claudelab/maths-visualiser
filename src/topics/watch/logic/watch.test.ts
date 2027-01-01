import { describe, expect, it } from 'vitest';
import { readMusic, readReleases } from '@/topics/music/logic/music';
import { plainText, readWatch } from './watch';

describe('movies and shows', () => {
  it.each([
    ['when is the next episode of Severance', 'show', 'severance'],
    ['how many seasons of the office', 'show', 'the office'],
    ['Severance season 3', 'show', 'severance'],
    ['stranger things tv show', 'show', 'stranger things'],
    ['Inception movie', 'film', 'inception'],
    ['who directed Jaws', 'film', 'jaws'],
    ['movie Up', 'film', 'up'],
    ['cast of Fargo', 'either', 'fargo'],
    ['who plays Jim in The Office', 'either', 'the office'],
  ])('%s', (q, kind, title) => expect(readWatch(q)).toEqual({ kind, title }));
  it('tonight', () => expect(readWatch("what's on TV tonight")).toEqual({ kind: 'tonight' }));
  it.each(['cast', 'movie', 'scary movie', 'show', 'show me', 'light show', 'type cast', 'next season', 'good movie', 'how many seasons are there'])('leaves %s alone', (q) => expect(readWatch(q)).toBeNull());
});
describe('music', () => {
  it.each([
    ['who sings Bohemian Rhapsody', { kind: 'song', title: 'bohemian rhapsody' }],
    ['Blinding Lights song', { kind: 'song', title: 'blinding lights' }],
    ['Taylor Swift albums', { kind: 'artist', name: 'taylor swift' }],
    ["drake's latest album", { kind: 'artist', name: 'drake' }],
    ['songs by Queen', { kind: 'artist', name: 'queen' }],
    ['Thriller album', { kind: 'album', title: 'thriller' }],
  ])('%s', (q, want) => expect(readMusic(q)).toEqual(want));
  it.each(['song', 'love song', 'photo album', 'bird song', 'music', 'birthday song'])('leaves %s alone', (q) => expect(readMusic(q)).toBeNull());
  it('sorts out releases', () => {
    const g = (title: string, date: string, second: string[] = []) => ({ id: title, title, 'first-release-date': date, 'primary-type': 'Album', 'secondary-types': second });
    expect(readReleases([g('Old', '2006-10-24'), g('Live', '2011', ['Live']), g('New', '2024-04-19'), g('Unknown', '')]).map((r) => r.title)).toEqual(['New', 'Old']);
  });
});
it('strips markup', () => expect(plainText('<p>Tom &amp; <b>Jerry</b></p>')).toBe('Tom & Jerry'));
