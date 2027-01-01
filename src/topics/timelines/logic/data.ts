/** when | what | a little more. A minus sign is BC, and a dash is how long it went on. */
export const TIMELINES: Record<string, { title: string; names: RegExp; events: string }> = {
  ww1: { title: 'World War I', names: /^(?:world war (?:1|i|one)|ww ?(?:1|i)|(?:the )?(?:first world|great) war)$/, events: `
1914|Archduke Franz Ferdinand is shot|June 28, in Sarajevo. A tangle of alliances drags everyone in.
1914|Germany invades Belgium|August 4. Britain declares war the same day.
1914|The Christmas truce|Soldiers climb out of the trenches to swap gifts and sing. Some play soccer.
1915|Gallipoli|Allied troops fail to take the Dardanelles from Turkey.
1915|The Lusitania is sunk|By a German U-boat. 128 of the dead are American.
1916|Verdun|Ten months, and around 700,000 casualties, for almost no change.
1916|The Somme|57,470 British casualties on the first day. Tanks are used for the first time in September.
1917|The United States joins|April 6, after submarine attacks and the Zimmermann telegram.
1917|Revolution in Russia|The Bolsheviks take over, and leave the war the next year.
1918|The Spring Offensive|Germany's last big push, which runs out of steam.
1918|Armistice|The 11th hour of the 11th day of the 11th month.
1919|The Treaty of Versailles|Germany is blamed and billed. Marshal Foch called it "an armistice for twenty years".` },
  ww2: { title: 'World War II', names: /^(?:world war (?:2|ii|two)|ww ?(?:2|ii)|(?:the )?second world war)$/, events: `
1933|Hitler becomes chancellor|Within months Germany is a dictatorship.
1937|Japan invades China|The war in Asia begins two years before Europe's.
1939|Germany invades Poland|September 1. Britain and France declare war two days later.
1940|France falls|In six weeks. 338,000 soldiers escape from Dunkirk.
1940|The Battle of Britain|"Never was so much owed by so many to so few."
1941|Germany invades the Soviet Union|The biggest invasion in history, with over 3 million men.
1941|Pearl Harbor|December 7. The United States joins the war the next day.
1942|Midway|Japan loses four aircraft carriers, and the Pacific turns.
1942|The Holocaust becomes systematic|The Wannsee Conference plans it. Six million Jews are murdered, and millions of others.
1943|Stalingrad|The German army surrenders, and never recovers in the east.
1944|D-Day|June 6. 156,000 troops land in Normandy.
1945|Victory in Europe|May 8, a week after Hitler's suicide.
1945|Hiroshima and Nagasaki|August 6 and 9. Japan surrenders on August 15.
1945|The United Nations|51 countries sign up, to stop it happening again.` },
  cold: { title: 'The Cold War', names: /^(?:the )?cold war$/, events: `
1945|Yalta and Potsdam|The winners divide up Germany, and stop trusting each other.
1946|The "iron curtain"|Churchill names the line down the middle of Europe.
1947|The Truman Doctrine|America promises to contain communism.
1948|The Berlin airlift|West Berlin is fed by plane for nearly a year.
1949|NATO is founded|And the Soviet Union tests its first atomic bomb.
1950-1953|The Korean War|It ends about where it began, on the 38th parallel.
1957|Sputnik|A beeping metal ball starts the space race.
1961|The Berlin Wall goes up|Overnight, on August 13.
1962|The Cuban Missile Crisis|Thirteen days: the closest we have come to nuclear war.
1965|American troops go to Vietnam|The last leave in 1973, and Saigon falls in 1975.
1972|Nixon goes to China|And signs the first arms limits with Moscow.
1979|The Soviet Union invades Afghanistan|It stays for nine years.
1985|Gorbachev takes over|*Glasnost* (openness) and *perestroika* (rebuilding).
1989|The Berlin Wall falls|November 9, after an official misreads a note on live television.
1991|The Soviet Union ends|On December 26. Fifteen countries replace it.` },
  revolution: { title: 'The American Revolution', names: /^(?:the )?american (?:revolution|revolutionary war|war of independence)$|^(?:the )?revolutionary war$/, events: `
1763|The French and Indian War ends|Britain is deep in debt, and looks to the colonies to help.
1765|The Stamp Act|"No taxation without representation."
1770|The Boston Massacre|British soldiers kill five people.
1773|The Boston Tea Party|342 chests of tea go into the harbor.
1775|Lexington and Concord|The first shots of the war: "the shot heard round the world".
1776|The Declaration of Independence|Adopted on July 4.
1776|Washington crosses the Delaware|On Christmas night, to surprise the Hessians at Trenton.
1777|Saratoga|The win that brings France in on the American side.
1777-1778|Winter at Valley Forge|About 2,000 soldiers die of cold and disease.
1781|Yorktown|Cornwallis surrenders.
1783|The Treaty of Paris|Britain recognizes the United States.
1787|The Constitution|Written in Philadelphia, in one hot summer with the windows shut.` },
  civil: { title: 'The American Civil War', names: /^(?:the )?(?:american|us) civil war$|^(?:the )?civil war$/, events: `
1850|The Compromise of 1850|It includes a harsh Fugitive Slave Act.
1852|Uncle Tom's Cabin|Harriet Beecher Stowe's novel sells 300,000 copies in a year.
1857|Dred Scott|The Supreme Court says Black people can't be citizens.
1860|Lincoln is elected|South Carolina leaves the Union within weeks.
1861|Fort Sumter|April 12: the war begins.
1862|Antietam|The bloodiest single day in American history.
1863|The Emancipation Proclamation|January 1. Enslaved people in the rebel states are declared free.
1863|Gettysburg|July 1 to 3: the turning point. Lincoln's speech in November takes two minutes.
1864|Sherman's March to the Sea|He burns Atlanta, and reaches Savannah by Christmas.
1865|Lee surrenders|April 9, at Appomattox Court House.
1865|Lincoln is assassinated|Five days later.
1865|The 13th Amendment|Slavery is abolished. About 700,000 soldiers have died.` },
  rights: { title: 'The civil rights movement', names: /^(?:the )?(?:us |american )?civil rights(?: movement)?$/, events: `
1896|Plessy v. Ferguson|The Supreme Court allows "separate but equal".
1909|The NAACP is founded|W. E. B. Du Bois is one of the founders.
1947|Jackie Robinson plays for the Dodgers|The first Black major league player in the modern era.
1954|Brown v. Board of Education|Separate schools are unequal, and have to end.
1955|The Montgomery bus boycott|Rosa Parks stays in her seat, and it lasts 381 days.
1957|The Little Rock Nine|Soldiers walk nine students into school.
1960|The Greensboro sit-ins|Four students sit at a lunch counter, and won't leave.
1961|The Freedom Rides|Buses are burned, and riders beaten.
1963|The March on Washington|250,000 people hear "I Have a Dream".
1964|The Civil Rights Act|Segregation in public places is banned.
1965|Selma, and the Voting Rights Act|After "Bloody Sunday" on the Edmund Pettus Bridge.
1968|Martin Luther King Jr. is assassinated|April 4, in Memphis. The Fair Housing Act passes a week later.` },
  french: { title: 'The French Revolution', names: /^(?:the )?french revolution$/, events: `
1789|The Estates General meets|The first time since 1614, because the king has run out of money.
1789|The Tennis Court Oath|The commoners swear not to leave without a constitution.
1789|The Bastille falls|July 14. It held only seven prisoners.
1789|The Rights of Man|"Men are born and remain free and equal in rights."
1791|The king tries to escape|He is recognized and brought back.
1792|France becomes a republic|September 22. They restart the calendar at Year 1.
1793|Louis XVI goes to the guillotine|Marie Antoinette follows in October. She never said "let them eat cake".
1793-1794|The Reign of Terror|About 17,000 are officially executed. It ends with Robespierre's own turn.
1799|Napoleon takes power|In a coup in November.
1804|Napoleon crowns himself emperor|Fifteen years after getting rid of a king.` },
  space: { title: 'The space race', names: /^(?:the )?space (?:race|exploration)$|^(?:history of )?space(?: travel| history)?$/, events: `
1957|Sputnik 1|The first satellite. It just beeps.
1957|Laika|The first animal in orbit. She didn't come back.
1961|Yuri Gagarin|The first person in space: one orbit.
1962|John Glenn|The first American in orbit, with Katherine Johnson checking the math.
1963|Valentina Tereshkova|The first woman in space.
1965|Alexei Leonov|The first spacewalk. His suit puffs up, and he nearly can't get back in.
1968|Apollo 8|The first people round the moon, and the Earthrise photo.
1969|Apollo 11|"One giant leap for mankind."
1970|Apollo 13|"Houston, we've had a problem." All three get home.
1975|Apollo-Soyuz|An American and a Russian shake hands in orbit.
1981|The first space shuttle|Columbia, launched exactly 20 years after Gagarin.
1990|Hubble|Blurry at first. Astronauts fit it with glasses in 1993.
1998|The International Space Station|Somebody has lived there ever since November 2000.
2012|Curiosity lands on Mars|Lowered on cables from a flying crane.
2021|The James Webb telescope|It sees galaxies from over 13 billion years ago.` },
  tudors: { title: 'The Tudors', names: /^(?:the )?tudors?(?: england| period)?$/, events: `
1485|Bosworth|Henry Tudor beats Richard III, and the Wars of the Roses are nearly over.
1509|Henry VIII becomes king|At 17. He marries Catherine of Aragon within weeks.
1533|He marries Anne Boleyn|And their daughter Elizabeth is born.
1534|The Act of Supremacy|Henry makes himself head of the Church of England.
1536|Anne Boleyn is beheaded|And the monasteries begin to close.
1545|The Mary Rose sinks|With Henry watching from the shore.
1547|Edward VI becomes king|Aged nine.
1553|Lady Jane Grey|Queen for nine days. Then Mary I.
1558|Elizabeth I becomes queen|She reigns for 44 years, and never marries.
1587|Mary, Queen of Scots, is executed|After 19 years as a prisoner.
1588|The Spanish Armada|Beaten by fire ships, and then by the weather.
1603|Elizabeth dies|James VI of Scotland becomes James I of England as well.` },
  rome: { title: 'Ancient Rome', names: /^(?:the )?(?:ancient rome|roman empire|rome|romans)$/, events: `
-753|Rome is founded, says legend|By Romulus, raised by a wolf.
-509|The Republic|The last king is thrown out.
-264|The Punic Wars begin|Three wars with Carthage over 118 years.
-218|Hannibal crosses the Alps|With 37 elephants.
-73|Spartacus|An escaped gladiator leads a slave revolt.
-44|Julius Caesar is assassinated|On the Ides of March.
-27|Augustus becomes the first emperor|And the Republic is over, whatever he called it.
64|The Great Fire of Rome|Nero didn't fiddle. Fiddles hadn't been invented.
79|Vesuvius buries Pompeii|In about a day.
80|The Colosseum opens|With 100 days of games.
117|The empire at its biggest|Under Trajan, from Scotland's edge to the Persian Gulf.
313|Christianity becomes legal|Constantine's Edict of Milan.
395|East and west split for good|Constantinople carries on for another thousand years.
476|The western empire falls|The last emperor is a boy called Romulus.` },
  egypt: { title: 'Ancient Egypt', names: /^(?:the )?ancient egypt(?:ians)?$/, events: `
-3100|Egypt is united|By Narmer, the first pharaoh.
-2560|The Great Pyramid|2.3 million blocks. The tallest building in the world for 3,800 years.
-1478|Hatshepsut rules|A woman, shown in statues with a pharaoh's beard.
-1353|Akhenaten|He scraps the gods in favor of one, the sun. It doesn't last.
-1332|Tutankhamun|King at about 9, dead at about 19, and famous for not being robbed.
-1279|Ramses II|66 years as pharaoh, and perhaps 100 children.
-332|Alexander the Great takes Egypt|And founds Alexandria.
-196|The Rosetta Stone|The same text in three scripts. It was the key to hieroglyphs in 1822.
-30|Cleopatra dies|And Egypt becomes part of Rome.` },
  industrial: { title: 'The Industrial Revolution', names: /^(?:the )?industrial revolution$/, events: `
1712|Newcomen's steam engine|For pumping water out of mines.
1764|The spinning jenny|One person can spin eight threads at once, then eighty.
1769|James Watt's steam engine|It uses far less coal, and powers everything.
1779|The first iron bridge|In Shropshire, and it is still standing.
1793|The cotton gin|It makes cotton pay, and slavery in the American South spread.
1811|The Luddites|Workers smash the machines that are taking their jobs.
1825|The first public steam railroad|Stockton to Darlington.
1833|The Factory Act|Children under nine can't work in British textile mills.
1856|Cheap steel|The Bessemer process.
1876|The telephone|And the light bulb follows in 1879.
1908|The Model T|By 1925 one rolls off the line every 10 seconds.` },
  computers: { title: 'The history of computers', names: /^(?:the )?(?:history of )?(?:computers?|computing|the internet|internet)(?: history)?$/, events: `
1837|The Analytical Engine|Babbage designs a computer made of brass. It is never built.
1843|The first program|Ada Lovelace writes it, for that machine.
1936|The Turing machine|Alan Turing works out what computers can and can't do, before there are any.
1945|ENIAC|30 tons, 18,000 valves. Its first programmers were six women.
1947|The transistor|And a moth stuck in a relay: the first computer bug, taped into the log.
1969|ARPANET|The first message is "LO". It was meant to be "LOGIN", but it crashed.
1971|The first microprocessor|Intel's 4004. 2,300 transistors; a phone now has around 20 billion.
1977|The Apple II|Home computers arrive.
1983|The internet switches to TCP/IP|On January 1, its official birthday.
1989|The World Wide Web|Tim Berners-Lee, at CERN.
1998|Google|Started in a garage. (Never heard of it.)
2007|The iPhone|The internet moves into pockets.
2022|ChatGPT|Artificial intelligence gets a chat box.` },
};

/** number(s) | name | from | to | party | something about them */
export const PRESIDENTS = `
1|George Washington|1789|1797|None|He turned down a third term, and set the pattern.
2|John Adams|1797|1801|Federalist|The first to live in the White House, while the paint was wet.
3|Thomas Jefferson|1801|1809|Democratic-Republican|Bought Louisiana and doubled the country for about 3 cents an acre.
4|James Madison|1809|1817|Democratic-Republican|The shortest, at 5 ft 4. The British burned the White House on him.
5|James Monroe|1817|1825|Democratic-Republican|Told Europe to stay out of the Americas: the Monroe Doctrine.
6|John Quincy Adams|1825|1829|Democratic-Republican|Son of the second. He swam naked in the Potomac at 5 a.m.
7|Andrew Jackson|1829|1837|Democratic|The Trail of Tears followed from his Indian Removal Act.
8|Martin Van Buren|1837|1841|Democratic|The first born an American citizen. His first language was Dutch.
9|William Henry Harrison|1841|1841|Whig|31 days: the shortest. His speech in the cold took nearly two hours.
10|John Tyler|1841|1845|Whig|Had 15 children. A grandson lived until 2025.
11|James K. Polk|1845|1849|Democratic|Promised four things and one term, and kept his word.
12|Zachary Taylor|1849|1850|Whig|Died after a hot July 4, cherries and cold milk.
13|Millard Fillmore|1850|1853|Whig|Signed the Compromise of 1850.
14|Franklin Pierce|1853|1857|Democratic|The Kansas-Nebraska Act pushed the country toward war.
15|James Buchanan|1857|1861|Democratic|The only one who never married.
16|Abraham Lincoln|1861|1865|Republican|The tallest, at 6 ft 4. Kept papers in his hat.
17|Andrew Johnson|1865|1869|National Union|The first to be impeached. He survived by one vote.
18|Ulysses S. Grant|1869|1877|Republican|Once stopped for speeding, on a horse.
19|Rutherford B. Hayes|1877|1881|Republican|Had the first White House telephone. Almost nobody to call.
20|James A. Garfield|1881|1881|Republican|Shot after four months, and finished off by his doctors' dirty hands. He had found his own proof of the Pythagorean theorem.
21|Chester A. Arthur|1881|1885|Republican|Said to own 80 pairs of pants.
22|Grover Cleveland|1885|1889|Democratic|Married in the White House.
23|Benjamin Harrison|1889|1893|Republican|Grandson of the ninth. Afraid of the new electric light switches.
24|Grover Cleveland|1893|1897|Democratic|Back again: the first with two separate terms.
25|William McKinley|1897|1901|Republican|Assassinated in Buffalo.
26|Theodore Roosevelt|1901|1909|Republican|The youngest, at 42. The teddy bear is named after him.
27|William Howard Taft|1909|1913|Republican|Later chief justice, the only person to do both.
28|Woodrow Wilson|1913|1921|Democratic|Took America into World War I, and proposed the League of Nations.
29|Warren G. Harding|1921|1923|Republican|Lost a set of White House china in a card game, or so they say.
30|Calvin Coolidge|1923|1929|Republican|"Silent Cal". He kept a raccoon.
31|Herbert Hoover|1929|1933|Republican|The Wall Street Crash came seven months in.
32|Franklin D. Roosevelt|1933|1945|Democratic|Four elections, the New Deal and World War II.
33|Harry S. Truman|1945|1953|Democratic|The S doesn't stand for anything.
34|Dwight D. Eisenhower|1953|1961|Republican|Ran D-Day, then built the interstates.
35|John F. Kennedy|1961|1963|Democratic|The youngest elected, at 43. Promised the moon.
36|Lyndon B. Johnson|1963|1969|Democratic|The Civil Rights Act, and the Vietnam War.
37|Richard Nixon|1969|1974|Republican|The only one to resign.
38|Gerald Ford|1974|1977|Republican|Never elected president or vice president.
39|Jimmy Carter|1977|1981|Democratic|A peanut farmer who lived to 100, the longest of any.
40|Ronald Reagan|1981|1989|Republican|A film actor first. Kept a jar of jelly beans.
41|George H. W. Bush|1989|1993|Republican|In office when the Berlin Wall fell. Banned broccoli from Air Force One.
42|Bill Clinton|1993|2001|Democratic|Played the saxophone on television.
43|George W. Bush|2001|2009|Republican|September 11 came in his first year.
44|Barack Obama|2009|2017|Democratic|The first Black president. Has two Grammys.
45|Donald Trump|2017|2021|Republican|The first with no time in the army or in government.
46|Joe Biden|2021|2025|Democratic|The oldest to leave office, at 82.
47|Donald Trump|2025||Republican|The second with two separate terms, after Cleveland.`;

export const MONARCHS = `
1|William I|1066|1087|Normandy|The Conqueror. Had everything counted, for the Domesday Book.
2|William II|1087|1100|Normandy|Rufus. Shot by an arrow while hunting: an accident, probably.
3|Henry I|1100|1135|Normandy|Died, they say, of too many lampreys.
4|Stephen|1135|1154|Blois|Spent it at war with his cousin Matilda.
5|Henry II|1154|1189|Plantagenet|His knights murdered Thomas Becket.
6|Richard I|1189|1199|Plantagenet|The Lionheart. Spent about six months of his reign in England.
7|John|1199|1216|Plantagenet|Made to seal Magna Carta.
8|Henry III|1216|1272|Plantagenet|King at nine, for 56 years.
9|Edward I|1272|1307|Plantagenet|Longshanks. Conquered Wales.
10|Edward II|1307|1327|Plantagenet|Lost at Bannockburn.
11|Edward III|1327|1377|Plantagenet|Began the Hundred Years' War.
12|Richard II|1377|1399|Plantagenet|Faced the Peasants' Revolt at 14.
13|Henry IV|1399|1413|Lancaster|Took the throne from his cousin.
14|Henry V|1413|1422|Lancaster|Agincourt.
15|Henry VI|1422|1461|Lancaster|King as a baby. Back again for six months in 1470.
16|Edward IV|1461|1483|York|At 6 ft 4, the tallest.
17|Edward V|1483|1483|York|One of the princes in the Tower, never seen again.
18|Richard III|1483|1485|York|Found under a parking lot in Leicester, in 2012.
19|Henry VII|1485|1509|Tudor|Ended the Wars of the Roses.
20|Henry VIII|1509|1547|Tudor|Divorced, beheaded, died; divorced, beheaded, survived.
21|Edward VI|1547|1553|Tudor|King at nine, dead at fifteen.
22|Mary I|1553|1558|Tudor|Burned nearly 300 Protestants.
23|Elizabeth I|1558|1603|Tudor|Shakespeare, Drake and the Armada.
24|James I|1603|1625|Stuart|Already James VI of Scotland. The Gunpowder Plot was meant for him.
25|Charles I|1625|1649|Stuart|Lost a civil war, and then his head.
26|Charles II|1660|1685|Stuart|The Merry Monarch. Hid up an oak tree first.
27|James II|1685|1688|Stuart|Thrown out.
28|William III and Mary II|1689|1702|Stuart|Ruled together, until Mary died in 1694.
29|Anne|1702|1714|Stuart|England and Scotland became Great Britain.
30|George I|1714|1727|Hanover|Spoke very little English.
31|George II|1727|1760|Hanover|The last to lead an army into battle.
32|George III|1760|1820|Hanover|Lost America.
33|George IV|1820|1830|Hanover|Banned his own wife from his coronation.
34|William IV|1830|1837|Hanover|The Sailor King.
35|Victoria|1837|1901|Hanover|63 years, nine children, and a quarter of the world.
36|Edward VII|1901|1910|Saxe-Coburg and Gotha|Waited 59 years for the job.
37|George V|1910|1936|Windsor|Changed the family's German name in 1917.
38|Edward VIII|1936|1936|Windsor|Gave it up to marry Wallis Simpson.
39|George VI|1936|1952|Windsor|The King's Speech.
40|Elizabeth II|1952|2022|Windsor|70 years: the longest of all.
41|Charles III|2022||Windsor|At 73, the oldest to start.`;
