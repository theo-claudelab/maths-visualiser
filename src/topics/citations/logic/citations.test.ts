import { describe, expect, it } from 'vitest';
import { BLANK, cite, plain, readCitation, readDate, readNames } from './citations';
import type { Details } from './citations';

const book: Details = { ...BLANK, source: 'book', authors: 'Toni Morrison', title: 'Beloved', publisher: 'Vintage International', date: '2004' };
const web: Details = { ...BLANK, authors: 'Jane Q. Doe; John Smith', title: 'How Bees See', within: 'Nature Weekly', date: 'March 3, 2024', url: 'https://example.com/bees', read: '2025-09-14' };
const paper: Details = { ...BLANK, source: 'article', authors: 'Ann Lee, Raj Patel and Li Wei', title: 'Sleep and Memory', within: 'Journal of Sleep', date: '2021', volume: '12', issue: '3', pages: '45-61', url: '10.1000/xyz123' };
const full = (d: Details, s: Parameters<typeof cite>[1]) => plain(cite(d, s).full);
const inText = (d: Details, s: Parameters<typeof cite>[1]) => plain(cite(d, s).inText);

describe('citations', () => {
  it('MLA', () => {
    expect(full(book, 'mla')).toBe('Morrison, Toni. Beloved. Vintage International, 2004.');
    expect(full(web, 'mla')).toBe('Doe, Jane Q., and John Smith. “How Bees See.” Nature Weekly, 3 Mar. 2024, example.com/bees. Accessed 14 Sept. 2025.');
    expect(full(paper, 'mla')).toBe('Lee, Ann, et al. “Sleep and Memory.” Journal of Sleep, vol. 12, no. 3, 2021, pp. 45-61, https://doi.org/10.1000/xyz123.');
    expect(inText(paper, 'mla')).toBe('(Lee et al. 45)');
    expect(inText(web, 'mla')).toBe('(Doe and Smith)');
  });
  it('APA', () => {
    expect(full(book, 'apa')).toBe('Morrison, T. (2004). Beloved. Vintage International.');
    expect(full({ ...book, edition: '2' }, 'apa')).toBe('Morrison, T. (2004). Beloved (2nd ed.). Vintage International.');
    expect(full(web, 'apa')).toBe('Doe, J. Q., & Smith, J. (2024, March 3). How Bees See. Nature Weekly. https://example.com/bees');
    expect(full(paper, 'apa')).toBe('Lee, A., Patel, R., & Wei, L. (2021). Sleep and Memory. Journal of Sleep, 12(3), 45–61. https://doi.org/10.1000/xyz123');
    expect(inText(web, 'apa')).toBe('(Doe & Smith, 2024)');
    expect(inText(paper, 'apa')).toBe('(Lee et al., 2021)');
    expect(full({ ...web, authors: '', date: '' }, 'apa')).toBe('How Bees See. (n.d.). Nature Weekly. https://example.com/bees');
  });
  it('Chicago', () => {
    expect(full(book, 'chicago')).toBe('Morrison, Toni. Beloved. Vintage International, 2004.');
    expect(full(web, 'chicago')).toBe('Doe, Jane Q., and John Smith. “How Bees See.” Nature Weekly. March 3, 2024. https://example.com/bees.');
    expect(full(paper, 'chicago')).toBe('Lee, Ann, Raj Patel, and Li Wei. “Sleep and Memory.” Journal of Sleep 12, no. 3 (2021): 45–61. https://doi.org/10.1000/xyz123.');
    expect(inText(book, 'chicago')).toBe('Toni Morrison, Beloved (Vintage International, 2004), 12.');
  });
  it('Harvard', () => {
    expect(full(book, 'harvard')).toBe('Morrison, T. (2004) Beloved. Vintage International.');
    expect(full(web, 'harvard')).toBe('Doe, J. Q. and Smith, J. (2024) How Bees See. Nature Weekly. Available at: https://example.com/bees (Accessed: 14 September 2025).');
    expect(full(paper, 'harvard')).toBe('Lee, A., Patel, R. and Wei, L. (2021) ‘Sleep and Memory’, Journal of Sleep, 12(3), pp. 45–61. Available at: https://doi.org/10.1000/xyz123.');
  });
  it('keeps an organization in one piece', () => expect(full({ ...web, authors: 'World Health Organization', group: true, within: 'World Health Organization' }, 'apa')).toBe('World Health Organization. (2024, March 3). How Bees See. https://example.com/bees'));
  it('reads names and dates', () => {
    expect(readNames('Ludwig van Beethoven')).toEqual([{ first: 'Ludwig', last: 'van Beethoven' }]);
    expect(readNames('King, Martin Luther')).toEqual([{ first: 'Martin Luther', last: 'King' }]);
    expect(readNames('Martin Luther King Jr.')).toEqual([{ first: 'Martin Luther', last: 'King Jr.' }]);
    expect(readDate('4 July 2020')).toEqual({ y: '2020', m: 6, d: 4 });
    expect(readDate('2020')).toEqual({ y: '2020', m: null, d: null });
  });
  it('reads the question', () => {
    for (const q of ['cite a website', 'MLA citation', 'apa', 'works cited', 'cite a book in chicago', 'harvard referencing', 'how do I cite a book in MLA format', 'bibliography', 'journal article citation in APA']) expect(readCitation(q), q).not.toBeNull();
    expect(readCitation('cite a book in APA')).toEqual({ style: 'apa', source: 'book' });
    for (const q of ['chicago', 'harvard university', 'weather in chicago', 'time in chicago', 'book', 'website', 'excited', 'reference']) expect(readCitation(q), q).toBeNull();
  });
});
