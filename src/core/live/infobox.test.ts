import { expect, it } from 'vitest';
import { bare, infobox, sortBoxed, values } from './infobox';

const FILM = `{{Short description|2010 film}}
{{Infobox film
| name           = Inception
| image          = Inception.jpg
| director       = [[Christopher Nolan]]
| starring       = {{Plainlist|<!-- as on the poster -->
* [[Leonardo DiCaprio]]
* [[Ken Watanabe]]
* [[Elliot Page]]{{efn|Credited as E.P.}}
}}
| studio         = {{ubl|[[Legendary Entertainment|Legendary Pictures]]|[[Syncopy Inc.|Syncopy]]}}
| released       = {{Film date|2010|7|8|[[Odeon Luxe Leicester Square|London]]|2010|7|16|United States}}
| runtime        = 148 minutes<ref name="bbfc">{{cite web|title=x|url=https://a.b/?c=d|e}}</ref>
| budget         = $160 million<ref name="BOM"/>
| country        =
}}
'''''Inception''''' is a 2010 film.`;

it('reads a film', () => {
  const b = infobox(FILM);
  expect(values(b.director)).toEqual(['Christopher Nolan']);
  expect(values(b.starring)).toEqual(['Leonardo DiCaprio', 'Ken Watanabe', 'Elliot Page']);
  expect(values(b.studio)).toEqual(['Legendary Pictures', 'Syncopy']);
  expect(values(b.released)).toEqual(['July 8, 2010']);
  expect(values(b.runtime)).toEqual(['148 minutes']);
  expect(values(b.budget)).toEqual(['$160 million']);
  expect(b.country).toBeUndefined();
});
it('reads a song', () => {
  const b = infobox(`{{Infobox song
| artist = [[Queen (band)|Queen]]
| album = [[A Night at the Opera (Queen album)|A Night at the Opera]]
| released = {{start date|1975|10|31|df=yes}}
| length = {{duration|m=5|s=5}}
| genre = {{hlist|[[Progressive rock]]|[[hard rock]]}}
}}`);
  expect([b.artist, b.album, b.released, b.length].map((x) => values(x)[0])).toEqual(['Queen', 'A Night at the Opera', 'October 31, 1975', '5:05']);
  expect(values(b.genre)).toEqual(['Progressive rock', 'hard rock']);
});
it('copes without a box', () => expect(infobox('Just words')).toEqual({}));
it('puts the exact name first', () => {
  const p = (title: string, index: number) => ({ title, index, about: null, text: '', image: null, url: '', box: {} });
  expect(sortBoxed([p('Titanic II', 1), p('Titanic (1997 film)', 2)], 'titanic')[0].title).toBe('Titanic (1997 film)');
  expect(bare('The Dark Knight (film)')).toBe('dark knight');
});
