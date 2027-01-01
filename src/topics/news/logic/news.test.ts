import { expect, it } from 'vitest';
import { readFeed } from '../../../../api/news';
import { ago, match, readNews } from './news';

it.each([
  ['news', 'us', null], ["what's the latest news", 'us', null], ['headlines today', 'us', null], ['tech news', 'tech', null], ['news about space', 'science', null], ['news about Ukraine', 'top', 'ukraine'], ['iran news', 'top', 'iran'], ["what's happening in the world", 'us', null],
])('%s', (q, section, about) => expect(readNews(q)).toEqual({ section, about }));
it.each(['new', 'newspaper', 'good news', 'who invented the newspaper', 'fox news'])('leaves %s alone', (q) => expect(readNews(q)).toBeNull());
it('reads a feed', () => {
  const xml = '<rss><channel><title>BBC</title><item><title><![CDATA[Cats &amp; dogs]]></title><description>It&#39;s <b>raining</b></description><link>https://www.bbc.com/news/articles/a1?at_medium=RSS</link><pubDate>Fri, 01 Jan 2027 10:00:00 GMT</pubDate></item><item><title>Bad</title><link>javascript:alert(1)</link></item></channel></rss>';
  expect(readFeed(xml)).toEqual([{ title: 'Cats & dogs', text: "It's raining", link: 'https://www.bbc.com/news/articles/a1', at: Date.UTC(2027, 0, 1, 10) }]);
});
it('finds stories about something', () => {
  const s = (title: string, link: string) => ({ title, text: '', link, at: 1 });
  expect(match([s('Iran talks', 'a'), s('Iran talks', 'a'), s('Tirana', 'b')], 'iran')).toHaveLength(1);
});
it('says how long ago', () => expect([ago(0, 5 * 60_000), ago(0, 3 * 3_600_000), ago(0, 26 * 3_600_000)]).toEqual(['5 min ago', '3 hours ago', 'yesterday']));
