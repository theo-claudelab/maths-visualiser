export interface Book { by: string; year: string; kind: string; summary: string; themes: [string, string][]; characters: [string, string][]; quotes: [string, string][] }
/** by | year | kind, then a summary, then ~themes, @characters and "quotes, one a line. */
const RAW: Record<string, string> = {
  romeo: `William Shakespeare|about 1595|Tragedy
In Verona, the Montagues and Capulets have hated each other for so long that nobody says why. Romeo and Juliet fall in love at a party, and marry in secret the next day. Romeo kills Juliet's cousin Tybalt in a street fight and is banished. Juliet takes a potion that makes her seem dead, so she can escape to him, but the letter explaining it never arrives. He finds her, and drinks poison. She wakes, finds him, and uses his dagger. The families make peace over their bodies. It all takes about four days.
~Love|It is sudden, overwhelming and blind to sense. It brings out the best in them, and gets them killed.
~Fate|The very first speech calls them "star-crossed". Every chance goes wrong.
~Conflict|The feud turns small quarrels deadly, and only ends when it has cost both families a child.
~Light and dark|They only meet at night, yet describe each other as light.
@Romeo|A Montague. He loves being in love, and acts before he thinks.
@Juliet|A Capulet, not yet 14, and the more practical of the two.
@Mercutio|Romeo's funny, fiery friend. His death turns the comedy into a tragedy.
@Tybalt|Juliet's cousin, always looking for a fight.
@Friar Laurence|Marries them, hoping it will end the feud.
@The Nurse|Raised Juliet, and carries her messages.
"But, soft! what light through yonder window breaks?|Romeo, under the balcony (2.2)
"O Romeo, Romeo! wherefore art thou Romeo?|Juliet. "Wherefore" means **why**, not where (2.2)
"A plague o' both your houses!|Mercutio, dying (3.1)
"These violent delights have violent ends.|Friar Laurence (2.6)`,
  hamlet: `William Shakespeare|about 1600|Tragedy
The ghost of Hamlet's father says he was murdered by his own brother, Claudius, who is now king and married to Hamlet's mother. Hamlet swears revenge, then can't bring himself to do it. He pretends to be mad, and has actors perform the murder to see Claudius's reaction. He kills Polonius by mistake, and Ophelia, whom he loved, drowns. In a rigged fencing match at the end, nearly everyone is poisoned, including Claudius and Hamlet himself.
~Revenge|Is it justice, or just more murder? Three sons lose fathers, and each deals with it differently.
~Indecision|Hamlet thinks so much about what to do that events overtake him.
~Madness|He is acting mad. Or is he? Ophelia really is.
~Appearance and reality|Everyone in Denmark is watching, hiding or pretending.
@Hamlet|Prince of Denmark: clever, grieving and stuck.
@Claudius|His uncle, and a guilty and capable king.
@Gertrude|His mother, who remarried within two months.
@Ophelia|Pulled between her father, her brother and Hamlet.
@Polonius|Her father, full of advice and fond of eavesdropping.
@Horatio|Hamlet's true friend, who lives to tell the story.
"To be, or not to be: that is the question.|Hamlet, on whether life is worth it (3.1)
"Something is rotten in the state of Denmark.|Marcellus, a guard (1.4)
"Though this be madness, yet there is method in't.|Polonius (2.2)
"The lady doth protest too much, methinks.|Gertrude, watching the play (3.2)`,
  macbeth: `William Shakespeare|about 1606|Tragedy
Three witches tell Macbeth, a brave general, that he will be king of Scotland. Pushed by his wife, he murders King Duncan and takes the crown. To stay safe he has to keep killing: his friend Banquo, then Macduff's wife and children. Lady Macbeth is driven mad by guilt and dies. The witches promise that no one "of woman born" can harm him, but Macduff was cut from his mother early. Macbeth is killed, and Duncan's son is king.
~Ambition|He isn't evil to begin with. Wanting power without limits makes him so.
~Guilt|Blood won't wash off, ghosts come to dinner and nobody can sleep.
~Fate and free will|Do the witches decide it, or only say what he already wants?
~Masculinity|Lady Macbeth and others keep asking what it means to "be a man".
@Macbeth|A hero who becomes a tyrant, and knows it.
@Lady Macbeth|Stronger at first, but it is she who breaks.
@Banquo|Hears the prophecies too, and does nothing about them.
@Macduff|Loses his whole family, and ends it.
@The witches|They never lie, exactly.
"Is this a dagger which I see before me?|Macbeth, before the murder (2.1)
"Out, damned spot! out, I say!|Lady Macbeth, sleepwalking (5.1)
"Fair is foul, and foul is fair.|The witches (1.1)
"Life's but a walking shadow, a poor player.|Macbeth, hearing that his wife is dead (5.5)`,
  dream: `William Shakespeare|about 1595|Comedy
Four young lovers run away into a wood near Athens, where the fairy king and queen are having a row. Puck, a mischievous sprite, puts a love potion on the wrong eyes, so both men chase the wrong woman. He also gives Bottom, an amateur actor, a donkey's head, and the fairy queen falls for him. By morning it is put right, everyone marries, and Bottom's friends perform a gloriously bad play.
~Love|It is irrational. People fall in and out of it for no reason at all.
~Dreams and reality|Nobody is sure afterward what really happened.
~Order and disorder|The city has rules, and the wood has none.
@Puck|Causes most of the trouble, and enjoys it.
@Oberon and Titania|King and queen of the fairies, quarreling over a boy.
@Bottom|Thinks he can play every part. He gets one he didn't expect.
@Hermia, Helena, Lysander and Demetrius|The lovers. Don't worry, they lose track too.
"The course of true love never did run smooth.|Lysander (1.1)
"Lord, what fools these mortals be!|Puck (3.2)
"Though she be but little, she is fierce.|Helena, about Hermia (3.2)`,
  othello: `William Shakespeare|about 1603|Tragedy
Othello, a respected Black general in Venice, secretly marries Desdemona. His ensign Iago, passed over for promotion, decides to ruin him. Using hints, lies and a stolen handkerchief, he convinces Othello that Desdemona is unfaithful with Cassio. Othello smothers her. Iago's own wife, Emilia, reveals the truth, and Othello kills himself.
~Jealousy|"The green-eyed monster", and it needs almost no evidence.
~Race|Othello is called names behind his back, and Iago uses his feeling of not belonging.
~Appearance and reality|Everybody calls Iago "honest".
@Othello|Great in war, and too trusting in everything else.
@Iago|One of the best villains ever written. He gives several reasons, and none seem enough.
@Desdemona|Loyal, outspoken, and innocent.
@Cassio|The lieutenant who got the job.
@Emilia|Iago's wife, who finds her voice too late.
"O, beware, my lord, of jealousy; it is the green-eyed monster.|Iago, causing it (3.3)
"I am not what I am.|Iago (1.1)
"One that loved not wisely but too well.|Othello, of himself (5.2)`,
  caesar: `William Shakespeare|1599|Tragedy
Caesar comes home to Rome so popular that some fear he will be king. Cassius talks the honorable Brutus into joining a plot, and they stab Caesar in the Senate on the Ides of March. Brutus explains himself to the crowd and lets Mark Antony speak as well, a fatal mistake: Antony turns them into a mob. Civil war follows, and Brutus and Cassius die by their own swords.
~Power|Is it right to kill someone for what they might become?
~Persuasion|The same crowd cheers two opposite speeches within minutes.
~Honor|Brutus does a terrible thing for good reasons.
@Brutus|The real tragic hero, torn between a friend and Rome.
@Julius Caesar|Dead by Act 3, and more powerful afterward.
@Cassius|Lean, hungry, and envious.
@Mark Antony|Everyone underestimates him.
"Et tu, Brute?|Caesar, seeing his friend among them (3.1)
"Friends, Romans, countrymen, lend me your ears.|Antony (3.2)
"Beware the ides of March.|A soothsayer (1.2)
"The fault, dear Brutus, is not in our stars, but in ourselves.|Cassius (1.2)`,
  gatsby: `F. Scott Fitzgerald|1925|Novel
Nick Carraway moves to Long Island in the summer of 1922, next door to the mysterious Jay Gatsby, who throws huge parties. Gatsby made his fortune illegally, all to win back Daisy, Nick's cousin, who married the rich and brutal Tom Buchanan. For a while it seems to work. Then Daisy, driving Gatsby's car, kills Tom's mistress, Myrtle. Gatsby takes the blame, and Myrtle's husband shoots him. Almost nobody comes to the funeral.
~The American Dream|Gatsby remakes himself completely, and it still isn't enough.
~Wealth and class|Old money looks down on new money, and smashes things up and walks away.
~The past|Gatsby believes you can repeat it. The whole book says you can't.
~Illusion|He loves an idea of Daisy that no one could live up to.
@Jay Gatsby|Born James Gatz, poor, in North Dakota.
@Nick Carraway|Tells the story. Claims to be honest, and you should wonder.
@Daisy Buchanan|Charming, careless and trapped.
@Tom Buchanan|Rich, racist and unfaithful.
@Jordan Baker|A golfer who cheats.
@Myrtle and George Wilson|From the Valley of Ashes, between the mansions and the city.
"So we beat on, boats against the current, borne back ceaselessly into the past.|The last line
"Can't repeat the past? Why of course you can!|Gatsby
"They were careless people, Tom and Daisy.|Nick
"The green light, the orgastic future that year by year recedes before us.|Nick, on what Gatsby reached for`,
  mockingbird: `Harper Lee|1960|Novel
In 1930s Alabama, Scout and her brother Jem spend their summers daring each other to approach the house of Boo Radley, whom nobody ever sees. Their father, Atticus, a lawyer, defends Tom Robinson, a Black man falsely accused of raping a white woman. He proves Tom couldn't have done it, and the jury convicts him anyway. Tom is shot trying to escape. The accuser's father attacks the children, and it is Boo Radley who saves them.
~Racial injustice|The evidence is clear, and it makes no difference.
~Growing up|Scout and Jem learn that people can be good and bad at once.
~Empathy|You have to climb into someone's skin and walk around in it.
~Courage|It is knowing you're beaten before you begin, and beginning anyway.
@Scout Finch|Six when it starts. She tells the story, looking back.
@Atticus Finch|Her father: calm, fair, and the best shot in the county.
@Jem Finch|Her older brother, who takes the verdict hardest.
@Boo Radley|Not a monster at all.
@Tom Robinson|Convicted because of who he is.
@Bob and Mayella Ewell|The accusers, poor and despised themselves.
"You never really understand a person until you consider things from his point of view.|Atticus
"It's a sin to kill a mockingbird.|Atticus. They do nothing but sing for us
"People generally see what they look for, and hear what they listen for.|Judge Taylor`,
  mice: `John Steinbeck|1937|Novella
Two farm workers, small quick George and huge gentle Lennie, travel California in the Depression, dreaming of a place of their own with rabbits. Lennie, who has a learning disability, likes to stroke soft things and doesn't know his own strength. At a new ranch he accidentally breaks the neck of Curley's wife. Before the lynch mob can reach him, George tells him about the farm one last time, and shoots him.
~Dreams|Nearly everyone has one. None come true.
~Loneliness|Ranch hands drift, and envy George and Lennie for having each other.
~Power and weakness|The old, the Black, the disabled and women all get pushed down, and sometimes push each other.
@George Milton|Looks after Lennie, and complains about it.
@Lennie Small|Anything but small.
@Curley's wife|Never given a name, and that is the point.
@Crooks|The Black stable hand, kept apart from everyone.
@Candy|Old, one-handed, and wants in on the farm.
@Slim|The one everybody respects.
"Guys like us, that work on ranches, are the loneliest guys in the world.|George
"An' live off the fatta the lan'.|Lennie
"I seen hundreds of men come by... every damn one of 'em's got a little piece of land in his head.|Crooks`,
  flies: `William Golding|1954|Novel
A plane crashes on an island, leaving only schoolboys. Ralph is voted leader, and wants shelters, rules and a signal fire. Jack wants to hunt. Fear of a "beast" spreads, and Jack's tribe takes over. They kill Simon, who has worked out that the beast is only themselves, then Piggy, and hunt Ralph through the burning forest. A naval officer arrives, and is disappointed in them.
~Civilization and savagery|Rules hold for a while. Golding thinks not for long.
~Fear|The beast isn't real, and it still takes over.
~Power|Ralph's comes from votes, and Jack's from fear.
@Ralph|The elected chief, who is fair and overwhelmed.
@Jack|Head choirboy turned hunter.
@Piggy|The brains. Nobody listens.
@Simon|Kind, and the only one who understands.
@Roger|Just enjoys it.
"Maybe there is a beast... maybe it's only us.|Simon
"Kill the pig. Cut her throat. Spill her blood.|The hunters
"Ralph wept for the end of innocence, the darkness of man's heart.|The narrator, near the end`,
  '1984': `George Orwell|1949|Novel
Winston Smith lives in Airstrip One, once Britain, where the Party watches everyone through telescreens and rewrites the past. His job is to do the rewriting. He starts a forbidden diary, and a forbidden affair with Julia. They trust O'Brien, who seems to be in the resistance and isn't. Winston is tortured until he betrays Julia, and truly believes that 2 + 2 = 5. The last line is that he loved Big Brother.
~Surveillance|Telescreens, spies, and children who report their parents.
~Truth|Whoever controls the past controls the future.
~Language|Newspeak shrinks the dictionary until rebellion can't even be thought.
~Power|The Party wants it purely for its own sake.
@Winston Smith|39, tired, and curious.
@Julia|Breaks rules for fun, not for politics.
@O'Brien|The most frightening kind of villain: patient.
@Big Brother|The face on every poster. He may not exist.
"Big Brother is watching you.|Every poster
"War is peace. Freedom is slavery. Ignorance is strength.|The Party's slogans
"It was a bright cold day in April, and the clocks were striking thirteen.|The first line
"Freedom is the freedom to say that two plus two make four.|Winston's diary`,
  farm: `George Orwell|1945|Allegory
The animals of Manor Farm throw out Mr. Jones and run it themselves, as equals. The pigs, being clever, take charge. Napoleon chases out his rival, Snowball, with dogs, and gets the rules changed one by one while the others work harder for less. Loyal Boxer, the horse, is sold to the glue factory. By the end the pigs walk on two legs, and the animals can't tell them from the humans.
~Corruption of power|Every rebel in charge ends up like the boss they replaced.
~Propaganda|Squealer can turn black into white.
~The Russian Revolution|Napoleon is Stalin, Snowball is Trotsky, and Old Major is Marx and Lenin.
@Napoleon|A pig who says little, and takes everything.
@Snowball|Full of ideas. Gets blamed for everything afterward.
@Squealer|Explains why it is all for your own good.
@Boxer|"I will work harder."
@Benjamin|The donkey who sees it all and says nothing.
"All animals are equal, but some animals are more equal than others.|The last commandment left
"Four legs good, two legs bad.|The sheep
"The creatures outside looked from pig to man, and from man to pig... but already it was impossible to say which was which.|The ending`,
  fahrenheit: `Ray Bradbury|1953|Novel
In a future where books are banned, firemen start fires. Guy Montag enjoys his job until a neighbor, Clarisse, asks if he is happy. He begins stealing books, while his wife lives through her wall-sized televisions and turns him in. Ordered to burn his own house, he turns the flamethrower on his captain and runs. He finds people who have each memorized a book, just as the city is destroyed by war.
~Censorship|The public gave up books first. The burning came after.
~Technology|Always on, always loud, and nobody talks.
~Knowledge and ignorance|Being comfortable isn't the same as being happy.
@Guy Montag|A fireman who starts to think.
@Clarisse McClellan|17, and notices things.
@Captain Beatty|Has read everything, and hates it.
@Mildred|Montag's wife, always plugged in.
@Faber|A retired professor who is scared to help, and does.
"It was a pleasure to burn.|The first line
"There must be something in books, things we can't imagine, to make a woman stay in a burning house.|Montag`,
  catcher: `J. D. Salinger|1951|Novel
Holden Caulfield, 16, is expelled from yet another school, and spends three days wandering New York instead of going home. He drinks, calls old friends, and finds nearly everyone "phony". He is grieving for his younger brother, Allie. The one person he trusts is his little sister, Phoebe. Watching her on a carousel, he is suddenly happy. He tells the story from somewhere he has gone to get better.
~Growing up|Holden wants to catch children before they fall into it.
~Alienation|He pushes people away, then wonders why he's lonely.
~Grief|He hardly ever brings up Allie directly. Watch when he does.
@Holden Caulfield|Funny, unreliable, and not all right.
@Phoebe|10, and wiser than him.
@Allie|Died of leukemia. Wrote poems on his baseball mitt.
@Mr. Antolini|A teacher who gives good advice, and then a bad moment.
"I'm the most terrific liar you ever saw in your life.|Holden
"Don't ever tell anybody anything. If you do, you start missing everybody.|The last line`,
  frankenstein: `Mary Shelley|1818|Gothic novel
Victor Frankenstein builds a living creature out of body parts, and is so horrified that he runs away. Left alone, the creature teaches himself to read and longs for friends, but everyone attacks him on sight. He asks Victor for a companion. Victor agrees, then destroys her, and the creature kills everyone Victor loves. They chase each other to the Arctic, where Victor dies, and the creature mourns him.
~Ambition|Victor asks whether he can, and never whether he should.
~Responsibility|What do you owe to something you made?
~Isolation|It makes both of them into monsters.
~Nature and nurture|The creature is born kind.
@Victor Frankenstein|The scientist. He is the one called Frankenstein.
@The creature|Never given a name. Very well spoken.
@Elizabeth|Victor's bride, for one night.
@Henry Clerval|The good friend Victor should have listened to.
@Robert Walton|The explorer whose letters frame the story.
"I ought to be thy Adam, but I am rather the fallen angel.|The creature
"Beware; for I am fearless, and therefore powerful.|The creature
"I was benevolent and good; misery made me a fiend.|The creature`,
  pride: `Jane Austen|1813|Novel
The Bennets have five daughters and no fortune, so marrying well matters. Elizabeth, the second, takes against the rich Mr. Darcy, who insults her at a dance. He falls for her anyway and proposes so rudely that she refuses. His letter shows she was wrong about him, and about the charming Wickham. When Wickham runs off with her sister Lydia, Darcy quietly puts it right. He proposes again, much better.
~Pride and prejudice|Each has both. Each has to give them up.
~Marriage|For love, for money, for safety: the book compares them all.
~Class|Darcy has to look past it. His aunt never will.
~Reputation|One sister's mistake could ruin all five.
@Elizabeth Bennet|Quick, funny, and too sure of her first impressions.
@Mr. Darcy|Shy, proud, and very rich: £10,000 a year.
@Jane Bennet|The kind, beautiful eldest. Marries Mr. Bingley.
@Mr. Wickham|Charming. That should have been the clue.
@Mrs. Bennet|Her poor nerves.
@Mr. Collins|Proposes like someone reading out terms and conditions.
"It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.|The first line
"You have bewitched me, body and soul.|Nobody: that one is only in the 2005 film
"You must allow me to tell you how ardently I admire and love you.|Darcy's first, bad proposal`,
  eyre: `Charlotte Brontë|1847|Novel
Jane is an orphan, bullied by her aunt and sent to a grim school. She becomes governess at Thornfield, and falls in love with its owner, Mr. Rochester. On their wedding day she learns he already has a wife, locked in the attic. Jane leaves with nothing. Later she inherits money and turns down a cold clergyman. She goes back to find Thornfield burned down, and Rochester blind and free. Reader, she marries him.
~Independence|She won't be owned, even by someone she loves.
~Class|Governesses are neither servants nor family.
~Morality|She leaves him because staying would cost her self-respect.
@Jane Eyre|Small, plain, and unbreakable.
@Mr. Rochester|Brooding, witty, and hiding something upstairs.
@Bertha Mason|The wife in the attic. Later writers told her side.
@St. John Rivers|Wants a missionary's wife, not a wife.
@Helen Burns|Jane's gentle friend at school.
"Reader, I married him.|Jane
"I am no bird; and no net ensnares me.|Jane
"Do you think, because I am poor, obscure, plain, and little, I am soulless and heartless?|Jane`,
  wuthering: `Emily Brontë|1847|Novel
Heathcliff, an orphan brought to a house on the Yorkshire moors, grows up wild and inseparable from Catherine. She loves him, but marries the gentlemanly Edgar Linton. Heathcliff leaves, comes back rich, and spends the rest of his life taking revenge on both families, even after Catherine dies. Only when their children fall in love does he let go, and die hoping to join her.
~Passion|It is as wild as the weather, and as comfortable.
~Revenge|Heathcliff wins everything, and it means nothing.
~Nature and culture|The stormy Heights, and the polite Grange.
@Heathcliff|Not the romantic hero the songs suggest.
@Catherine Earnshaw|Torn between who she is and who she wants to be.
@Edgar Linton|Kind, and no match for it all.
@Nelly Dean|The housekeeper telling the story, with opinions.
@Hareton and young Cathy|They get it right.
"Whatever our souls are made of, his and mine are the same.|Catherine
"Nelly, I am Heathcliff!|Catherine`,
  carol: `Charles Dickens|1843|Novella
On Christmas Eve the miser Ebenezer Scrooge is visited by the ghost of his partner, Jacob Marley, dragging the chains he made in life. Three more spirits show him his lonely past, the joy others find in the present, and a future where Tiny Tim is dead and nobody mourns Scrooge. He wakes up in time for Christmas Day, sends the Cratchits a turkey, and becomes as good a man as the city knew.
~Redemption|It is never too late to change.
~Poverty|Ignorance and Want are shown as starving children. Dickens wanted readers to do something.
~Greed|Money kept Scrooge safe, and alone.
@Ebenezer Scrooge|"A squeezing, wrenching, grasping, scraping, clutching, covetous old sinner."
@Bob Cratchit|His underpaid clerk.
@Tiny Tim|His youngest son, who walks with a crutch.
@Jacob Marley|"Dead: to begin with."
@Fred|Scrooge's cheerful nephew, who keeps inviting him.
"Bah! Humbug!|Scrooge
"God bless us, every one!|Tiny Tim
"I wear the chain I forged in life.|Marley
"Are there no prisons? ... And the Union workhouses?|Scrooge`,
  jekyll: `Robert Louis Stevenson|1886|Gothic novella
The lawyer Mr. Utterson worries about his friend Dr. Jekyll, who has left everything in his will to the vile Mr. Hyde. Hyde tramples a child and beats a man to death. Jekyll shuts himself away. When they break down the door they find Hyde dead in Jekyll's clothes. A letter explains: Jekyll had made a potion to split off his evil side, and in the end couldn't change back.
~Duality|"Man is not truly one, but truly two."
~Reputation|Victorian gentlemen would rather hide a thing than face it.
~Science|Jekyll goes where he shouldn't.
@Dr. Jekyll|Respected, and bored of it.
@Mr. Hyde|Everyone hates him on sight, and no one can say why.
@Mr. Utterson|Discreet to a fault.
@Dr. Lanyon|Sees it happen, and dies of the shock.
"If he be Mr. Hyde, I shall be Mr. Seek.|Utterson
"Man is not truly one, but truly two.|Jekyll`,
  scarlet: `Nathaniel Hawthorne|1850|Novel
In Puritan Boston, Hester Prynne has a baby while her husband is away, and is made to wear a red A for "adultery". She won't name the father. It is the minister, Dimmesdale, whose secret guilt is killing him. Her husband, calling himself Chillingworth, moves in with him to torment him. Dimmesdale finally confesses on the scaffold, and dies. Hester keeps wearing the A, until people think it means "Able".
~Sin and guilt|Hester's is public and she survives it. Dimmesdale's is hidden, and he doesn't.
~Judgment|The town is crueler than the crime.
~Identity|She changes what the letter means.
@Hester Prynne|Proud, kind and very good with a needle.
@Arthur Dimmesdale|The adored minister with a secret.
@Roger Chillingworth|Her husband. Revenge eats him.
@Pearl|Her wild, truthful daughter.
"On a field, sable, the letter A, gules.|The last line: a red A on black`,
  crucible: `Arthur Miller|1953|Play
Salem, 1692. Girls caught dancing in the forest escape blame by accusing others of witchcraft. Abigail, who wants John Proctor, names his wife, Elizabeth. The trials reward confession and punish denial. Proctor admits his affair to discredit Abigail, but it fails. Offered his life for a false confession, he signs it, then tears it up and hangs.
~Hysteria|Once fear starts, no one dares to be the one who stops it.
~Integrity|Proctor would rather die than sign his name to a lie.
~McCarthyism|Miller wrote it about the hunt for communists in the 1950s, and was later questioned himself.
@John Proctor|A farmer, good and guilty.
@Abigail Williams|17, and terrifying.
@Elizabeth Proctor|Honest. The one time she lies, it ruins them.
@Reverend Hale|Arrives certain, and leaves broken.
@Judge Danforth|Can't be wrong, because he has already hanged people.
"Because it is my name! Because I cannot have another in my life!|Proctor`,
  salesman: `Arthur Miller|1949|Play
Willy Loman is 63, exhausted, and can't sell any more. He drifts between now and the past, when his sons were going to be great. Biff, the elder, has never settled, ever since he found Willy with another woman. Willy loses his job, and decides his life insurance is worth more than he is. Hardly anyone comes to his funeral.
~The American Dream|Willy believes being "well liked" is enough.
~Denial|The whole family lies, mostly out of love.
~Fathers and sons|What they want for each other is crushing them.
@Willy Loman|The name is no accident.
@Linda|His wife, who sees everything.
@Biff|Finally tells the truth.
@Happy|Isn't.
"Attention, attention must be finally paid to such a person.|Linda
"He's liked, but he's not well liked.|Biff`,
  inspector: `J. B. Priestley|1945|Play
In 1912 the wealthy Birlings are celebrating an engagement when an inspector calls. A young woman, Eva Smith, has killed herself. One by one he shows that each of them helped to push her there. He leaves, and they work out that he wasn't a real inspector. The parents are relieved. Then the phone rings: a girl has just died, and an inspector is on his way.
~Social responsibility|"We are members of one body."
~Class|The Birlings could ruin her without noticing.
~Generations|The young learn. Their parents won't.
@Inspector Goole|Say his name out loud.
@Mr. Birling|Thinks the Titanic is unsinkable, and there won't be a war.
@Sheila|Changes the most.
@Eric|Drinks, and has more to hide.
@Gerald|Kind to her, until he wasn't.
@Eva Smith|We never see her.
"We don't live alone. We are members of one body.|The Inspector
"If men will not learn that lesson, then they will be taught it in fire and blood and anguish.|The Inspector`,
  raisin: `Lorraine Hansberry|1959|Play
The Youngers, a Black family sharing a tiny Chicago apartment, are waiting for a $10,000 insurance check. Mama wants a house, Walter a liquor store, and Beneatha medical school. Mama puts money down on a house in a white area, and Walter loses the rest to a con man. A neighbor offers to pay them not to move in. Walter nearly takes it, then refuses, and they go.
~Dreams deferred|The title comes from a Langston Hughes poem.
~Race and housing|Hansberry's own family fought this, all the way to the Supreme Court.
~Pride|In the end it is worth more than the check.
@Mama (Lena)|Holds on to a small, stubborn plant.
@Walter Lee|35, a chauffeur, and sick of it.
@Ruth|His tired wife.
@Beneatha|His sister, working out who she is.
"There is always something left to love.|Mama`,
  odyssey: `Homer|about 700 BC|Epic poem
After ten years at Troy, Odysseus takes ten more to get home to Ithaca. He blinds a Cyclops, outwits Circe, visits the dead, sails past the Sirens tied to his mast, and is kept by Calypso for seven years. At home, over a hundred suitors are eating his food and pestering his wife, Penelope, who has held them off by unpicking her weaving every night. He arrives disguised as a beggar, strings his old bow, and deals with them.
~Homecoming|The Greek word is *nostos*. It is where "nostalgia" comes from.
~Cunning|He wins with his wits more often than with his strength.
~Hospitality|How people treat strangers shows who they are.
@Odysseus|Clever, proud, and a magnificent liar.
@Penelope|His equal in cunning.
@Telemachus|Their son, growing up fast.
@Athena|The goddess on his side.
@Poseidon|The god who isn't.
@Argos|His dog, who waited 20 years. Bring tissues.
"Tell me, O Muse, of that ingenious hero who traveled far and wide.|The opening
"My name is Nobody.|Odysseus, to the Cyclops`,
  beowulf: `Unknown|between 700 and 1000|Epic poem
A monster called Grendel has been eating the Danish king's men for 12 years. Beowulf arrives from across the sea and tears his arm off, bare-handed. Grendel's mother comes for revenge, and he kills her in her underwater cave. Fifty years later he is an old king when a dragon wakes. His men run, all but Wiglaf. They kill it together, and Beowulf dies of his wounds.
~Heroism|Fame is the only thing that lasts.
~Good and evil|Monsters from the dark, against a hall full of light.
~Death|He knows he will lose one day, and goes anyway.
@Beowulf|Has the strength of thirty men in his grip.
@Grendel|A descendant of Cain who can't stand the sound of singing.
@Hrothgar|The king with the monster problem.
@Wiglaf|The one who stayed.
"Hwæt!|The first word. Roughly: "Listen!"`,
  huck: `Mark Twain|1884|Novel
Huck fakes his own death to escape his violent father, and floats down the Mississippi on a raft with Jim, who has escaped from slavery. They meet feuding families, con men and mobs. Huck has been taught that helping Jim is stealing, and decides that he'd rather go to hell than turn him in. It ends with Tom Sawyer making a needless game of freeing Jim, who was already free.
~Freedom|The raft is the only place they have it.
~Conscience against society|Everything Huck has been taught is wrong, and he works it out alone.
~Racism|Twain is mocking it. His language means classes still argue over the book.
@Huckleberry Finn|13 or so, practical and kind.
@Jim|The best father figure in the book.
@Pap|Huck's real father, and the worst.
@Tom Sawyer|Reads too many adventure stories.
@The Duke and the King|Neither is either.
"All right, then, I'll go to hell.|Huck, choosing Jim
"Human beings can be awful cruel to one another.|Huck`,
  apart: `Chinua Achebe|1958|Novel
Okonkwo is a famous wrestler and farmer in an Igbo village, driven by fear of being weak like his father. He takes part in killing a boy he had raised, and is later exiled for an accidental death. When he returns, missionaries and British rule have divided his people, and his own son has joined them. He kills a messenger, sees that nobody will fight beside him, and hangs himself.
~Tradition and change|The village isn't perfect. What replaces it isn't better.
~Masculinity|Okonkwo's idea of strength destroys him.
~Colonialism|The last paragraph reduces his whole life to a line in an official's book.
@Okonkwo|Strong everywhere but where it counts.
@Nwoye|His gentle son.
@Ezinma|The daughter he wishes were a boy.
@Ikemefuna|The boy given to the village, who calls him father.
@Obierika|The friend who thinks things through.
"He has put a knife on the things that held us together and we have fallen apart.|Obierika`,
  night: `Elie Wiesel|1956|Memoir
Elie is 15 when his family is taken from Sighet to Auschwitz in 1944. His mother and little sister are killed on the first night. He and his father are kept alive to work, and survive hunger, beatings and a death march to Buchenwald, where his father dies months before it is freed. Looking in a mirror afterward, he sees a corpse looking back.
~Faith|He loses his belief in God's justice, and never quite stops arguing with God.
~Inhumanity|What was done to them, and what it did to them.
~Silence|He wrote it because the world had said nothing.
~Fathers and sons|They keep each other alive, and he is haunted by having sometimes resented it.
@Eliezer|The author, as a boy.
@Shlomo|His father.
@Moishe the Beadle|Comes back to warn them. Nobody believes him.
"Never shall I forget that night, the first night in camp.|Eliezer`,
  giver: `Lois Lowry|1993|Novel
Jonas lives in a community with no pain, no color and no choices. At 12 he is chosen as the next Receiver of Memory, and an old man, the Giver, passes on everything people gave up: snow, war, music, love. When he learns what "release" really means, and that baby Gabriel is next, he runs away with him. His going gives the memories back to everyone.
~Memory|Without pain there is no joy either.
~Choice|Safe isn't the same as good.
~Individuality|Sameness is kind, until it isn't.
@Jonas|Starts to see red, literally.
@The Giver|Has carried it alone for too long.
@Gabriel|The baby who won't sleep.
"The worst part of holding the memories is not the pain. It's the loneliness of it.|The Giver`,
  outsiders: `S. E. Hinton|1967|Novel
Ponyboy and his brothers are greasers, poor kids always at war with the rich Socs. When Socs nearly drown Ponyboy, his friend Johnny stabs one. They hide in an old church, and when it catches fire they save the children inside. Johnny dies of his burns, and Dally, who can't bear it, gets himself shot. Ponyboy writes it all down for English class.
~Class|"Things are rough all over."
~Family|The ones you're born with, and the ones you find.
~Innocence|Worth keeping, and hard to keep.
@Ponyboy Curtis|14, and likes films and sunsets.
@Johnny Cade|The gang's pet, and its hero.
@Dally Winston|The toughest. It doesn't help.
@Darry and Sodapop|His brothers, holding it together.
@Cherry Valance|A Soc who sees the same sunset.
"Stay gold, Ponyboy. Stay gold.|Johnny
"When I stepped out into the bright sunlight from the darkness of the movie house, I had only two things on my mind.|The first line, and the last. Hinton was 15 when she started it`,
};
export function bookOf(id: string): Book {
  const [head, summary, ...rest] = RAW[id].split('\n');
  const [author, year, kind] = head.split('|');
  const pick = (c: string) => rest.filter((r) => r[0] === c).map((r) => r.slice(1).split('|') as [string, string]);
  return { by: author, year, kind, summary, themes: pick('~'), characters: pick('@'), quotes: pick('"') };
}
