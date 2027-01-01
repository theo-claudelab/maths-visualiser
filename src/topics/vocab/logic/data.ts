export const LANGS = { es: { name: 'Spanish', code: 'es-ES' }, fr: { name: 'French', code: 'fr-FR' }, de: { name: 'German', code: 'de-DE' }, it: { name: 'Italian', code: 'it-IT' } } as const;
export type Lang = keyof typeof LANGS;
export type SetId = 'numbers' | 'days' | 'months' | 'colors' | 'family' | 'greetings' | 'food' | 'animals' | 'body' | 'weather' | 'questions' | 'school';
/** English | Spanish | French | German | Italian */
export const SETS: Record<SetId, { name: string; names: RegExp; rows: string }> = {
  numbers: { name: 'Numbers', names: /^numbers?(?: 1 ?(?:to|-) ?\d+)?$/, rows: `1|uno|un|eins|uno
2|dos|deux|zwei|due
3|tres|trois|drei|tre
4|cuatro|quatre|vier|quattro
5|cinco|cinq|fünf|cinque
6|seis|six|sechs|sei
7|siete|sept|sieben|sette
8|ocho|huit|acht|otto
9|nueve|neuf|neun|nove
10|diez|dix|zehn|dieci
11|once|onze|elf|undici
12|doce|douze|zwölf|dodici
13|trece|treize|dreizehn|tredici
14|catorce|quatorze|vierzehn|quattordici
15|quince|quinze|fünfzehn|quindici
16|dieciséis|seize|sechzehn|sedici
17|diecisiete|dix-sept|siebzehn|diciassette
18|dieciocho|dix-huit|achtzehn|diciotto
19|diecinueve|dix-neuf|neunzehn|diciannove
20|veinte|vingt|zwanzig|venti
30|treinta|trente|dreißig|trenta
40|cuarenta|quarante|vierzig|quaranta
50|cincuenta|cinquante|fünfzig|cinquanta
60|sesenta|soixante|sechzig|sessanta
70|setenta|soixante-dix|siebzig|settanta
80|ochenta|quatre-vingts|achtzig|ottanta
90|noventa|quatre-vingt-dix|neunzig|novanta
100|cien|cent|hundert|cento
1,000|mil|mille|tausend|mille` },
  days: { name: 'Days of the week', names: /^days(?: of the week)?$|^weekdays$/, rows: `Monday|lunes|lundi|Montag|lunedì
Tuesday|martes|mardi|Dienstag|martedì
Wednesday|miércoles|mercredi|Mittwoch|mercoledì
Thursday|jueves|jeudi|Donnerstag|giovedì
Friday|viernes|vendredi|Freitag|venerdì
Saturday|sábado|samedi|Samstag|sabato
Sunday|domingo|dimanche|Sonntag|domenica
today|hoy|aujourd'hui|heute|oggi
tomorrow|mañana|demain|morgen|domani
yesterday|ayer|hier|gestern|ieri` },
  months: { name: 'Months', names: /^months(?: of the year)?$/, rows: `January|enero|janvier|Januar|gennaio
February|febrero|février|Februar|febbraio
March|marzo|mars|März|marzo
April|abril|avril|April|aprile
May|mayo|mai|Mai|maggio
June|junio|juin|Juni|giugno
July|julio|juillet|Juli|luglio
August|agosto|août|August|agosto
September|septiembre|septembre|September|settembre
October|octubre|octobre|Oktober|ottobre
November|noviembre|novembre|November|novembre
December|diciembre|décembre|Dezember|dicembre` },
  colors: { name: 'Colors', names: /^colou?rs$/, rows: `red|rojo|rouge|rot|rosso
orange|naranja|orange|orange|arancione
yellow|amarillo|jaune|gelb|giallo
green|verde|vert|grün|verde
blue|azul|bleu|blau|blu
purple|morado|violet|lila|viola
pink|rosa|rose|rosa|rosa
brown|marrón|marron|braun|marrone
black|negro|noir|schwarz|nero
white|blanco|blanc|weiß|bianco
gray|gris|gris|grau|grigio` },
  family: { name: 'Family', names: /^family(?: members)?$/, rows: `mother|la madre|la mère|die Mutter|la madre
father|el padre|le père|der Vater|il padre
sister|la hermana|la sœur|die Schwester|la sorella
brother|el hermano|le frère|der Bruder|il fratello
daughter|la hija|la fille|die Tochter|la figlia
son|el hijo|le fils|der Sohn|il figlio
grandmother|la abuela|la grand-mère|die Großmutter|la nonna
grandfather|el abuelo|le grand-père|der Großvater|il nonno
aunt|la tía|la tante|die Tante|la zia
uncle|el tío|l'oncle|der Onkel|lo zio
cousin (boy)|el primo|le cousin|der Cousin|il cugino
friend (boy)|el amigo|l'ami|der Freund|l'amico` },
  greetings: { name: 'Greetings', names: /^(?:greetings|basics|(?:basic |common |useful )?phrases)$/, rows: `hello|hola|bonjour|hallo|ciao
good morning|buenos días|bonjour|guten Morgen|buongiorno
good evening|buenas tardes|bonsoir|guten Abend|buonasera
good night|buenas noches|bonne nuit|gute Nacht|buonanotte
goodbye|adiós|au revoir|auf Wiedersehen|arrivederci
please|por favor|s'il vous plaît|bitte|per favore
thank you|gracias|merci|danke|grazie
you're welcome|de nada|de rien|gern geschehen|prego
yes|sí|oui|ja|sì
no|no|non|nein|no
sorry|lo siento|désolé|Entschuldigung|mi dispiace
how are you?|¿cómo estás?|comment ça va ?|wie geht's?|come stai?
my name is…|me llamo…|je m'appelle…|ich heiße…|mi chiamo…
I don't understand|no entiendo|je ne comprends pas|ich verstehe nicht|non capisco
where is the bathroom?|¿dónde está el baño?|où sont les toilettes ?|wo ist die Toilette?|dov'è il bagno?
the check, please|la cuenta, por favor|l'addition, s'il vous plaît|die Rechnung, bitte|il conto, per favore` },
  food: { name: 'Food and drink', names: /^(?:foods?(?: and drinks?)?|drinks)$/, rows: `bread|el pan|le pain|das Brot|il pane
cheese|el queso|le fromage|der Käse|il formaggio
egg|el huevo|l'œuf|das Ei|l'uovo
meat|la carne|la viande|das Fleisch|la carne
chicken|el pollo|le poulet|das Hähnchen|il pollo
fish|el pescado|le poisson|der Fisch|il pesce
apple|la manzana|la pomme|der Apfel|la mela
potato|la patata|la pomme de terre|die Kartoffel|la patata
tomato|el tomate|la tomate|die Tomate|il pomodoro
water|el agua|l'eau|das Wasser|l'acqua
milk|la leche|le lait|die Milch|il latte
coffee|el café|le café|der Kaffee|il caffè
ice cream|el helado|la glace|das Eis|il gelato` },
  animals: { name: 'Animals', names: /^(?:animals|pets)$/, rows: `dog|el perro|le chien|der Hund|il cane
cat|el gato|le chat|die Katze|il gatto
horse|el caballo|le cheval|das Pferd|il cavallo
cow|la vaca|la vache|die Kuh|la mucca
pig|el cerdo|le cochon|das Schwein|il maiale
sheep|la oveja|le mouton|das Schaf|la pecora
bird|el pájaro|l'oiseau|der Vogel|l'uccello
rabbit|el conejo|le lapin|das Kaninchen|il coniglio
mouse|el ratón|la souris|die Maus|il topo
bear|el oso|l'ours|der Bär|l'orso
butterfly|la mariposa|le papillon|der Schmetterling|la farfalla` },
  body: { name: 'The body', names: /^(?:(?:the )?body(?: parts)?|parts of the body)$/, rows: `head|la cabeza|la tête|der Kopf|la testa
eye|el ojo|l'œil|das Auge|l'occhio
ear|la oreja|l'oreille|das Ohr|l'orecchio
nose|la nariz|le nez|die Nase|il naso
mouth|la boca|la bouche|der Mund|la bocca
hair|el pelo|les cheveux|das Haar|i capelli
arm|el brazo|le bras|der Arm|il braccio
hand|la mano|la main|die Hand|la mano
leg|la pierna|la jambe|das Bein|la gamba
foot|el pie|le pied|der Fuß|il piede
heart|el corazón|le cœur|das Herz|il cuore` },
  weather: { name: 'Weather', names: /^weather$/, rows: `it's hot|hace calor|il fait chaud|es ist heiß|fa caldo
it's cold|hace frío|il fait froid|es ist kalt|fa freddo
it's sunny|hace sol|il y a du soleil|es ist sonnig|c'è il sole
it's raining|llueve|il pleut|es regnet|piove
it's snowing|nieva|il neige|es schneit|nevica
it's windy|hace viento|il y a du vent|es ist windig|c'è vento
spring|la primavera|le printemps|der Frühling|la primavera
summer|el verano|l'été|der Sommer|l'estate
fall|el otoño|l'automne|der Herbst|l'autunno
winter|el invierno|l'hiver|der Winter|l'inverno` },
  questions: { name: 'Question words', names: /^question(?:s| words)$/, rows: `who?|¿quién?|qui ?|wer?|chi?
what?|¿qué?|quoi ?|was?|che cosa?
where?|¿dónde?|où ?|wo?|dove?
when?|¿cuándo?|quand ?|wann?|quando?
why?|¿por qué?|pourquoi ?|warum?|perché?
how?|¿cómo?|comment ?|wie?|come?
how much?|¿cuánto?|combien ?|wie viel?|quanto?
which?|¿cuál?|lequel ?|welcher?|quale?` },
  school: { name: 'School', names: /^(?:school(?: supplies| subjects)?|classroom)$/, rows: `school|la escuela|l'école|die Schule|la scuola
teacher (man)|el profesor|le professeur|der Lehrer|il professore
student (boy)|el alumno|l'élève|der Schüler|lo studente
book|el libro|le livre|das Buch|il libro
pen|el bolígrafo|le stylo|der Kugelschreiber|la penna
pencil|el lápiz|le crayon|der Bleistift|la matita
paper|el papel|le papier|das Papier|la carta
desk|el escritorio|le bureau|der Schreibtisch|la scrivania
homework|los deberes|les devoirs|die Hausaufgaben|i compiti
math|las matemáticas|les maths|Mathe|la matematica
history|la historia|l'histoire|Geschichte|la storia` },
};
export interface Note { title: string; names: RegExp; says: string; rows: [string, string, string][]; lang: Lang; tip: string }
/** The bits that trip everyone up. */
export const NOTES: Record<string, Note> = {
  ser: { title: 'Ser or estar?', lang: 'es', names: /^(?:ser (?:vs\.?|or|and|versus|o|y) estar|estar (?:vs\.?|or|and|versus|o|y) ser)$/, says: 'Both mean "to be". **Ser** is what something is. **Estar** is how or where it is.', rows: [['ser', 'who or what', 'Soy Ana. Soy profesora.'], ['ser', 'where from', 'Somos de México.'], ['ser', 'time and dates', 'Son las tres.'], ['ser', 'what it is like', 'Es alto y simpático.'], ['estar', 'where it is', 'Madrid está en España.'], ['estar', 'feelings', 'Estoy cansado.'], ['estar', 'happening now', 'Estamos comiendo.']], tip: '"How you feel and where you are, always use the verb estar." Except for death, oddly: *está muerto*.' },
  por: { title: 'Por or para?', lang: 'es', names: /^(?:por (?:vs\.?|or|and|versus|o|y) para|para (?:vs\.?|or|and|versus|o|y) por)$/, says: 'Both can be "for". **Para** looks ahead, to a goal or a place. **Por** looks at the reason, or the way through.', rows: [['para', 'who it is for', 'Es para ti.'], ['para', 'in order to', 'Estudio para aprender.'], ['para', 'deadlines', 'Es para el lunes.'], ['para', 'heading to', 'Salgo para París.'], ['por', 'because of', 'Gracias por todo.'], ['por', 'through', 'Camino por el parque.'], ['por', 'swapping, prices', 'Pagué diez euros por el libro.'], ['por', 'how long', 'Estudié por dos horas.']], tip: 'If you could say "in order to" or "headed for", it is para.' },
  articles: { title: 'Der, die or das?', lang: 'de', names: /^(?:der,? die,?(?: or| and| oder| und)? das|german (?:articles|genders?|cases))$/, says: 'German has three genders, and "the" changes with the job the noun does in the sentence.', rows: [['der', 'masculine, doing it', 'Der Hund schläft.'], ['den', 'masculine, having it done', 'Ich sehe den Hund.'], ['dem', 'masculine or neuter, to or for', 'Ich gebe dem Hund Wasser.'], ['die', 'feminine, or any plural', 'Die Katze schläft.'], ['der', 'feminine, to or for', 'Ich helfe der Frau.'], ['das', 'neuter', 'Das Kind spielt.'], ['des', 'masculine or neuter, of', 'Das Haus des Mannes.']], tip: 'Words ending in -ung, -heit, -keit and -schaft are always die. Anything small ending in -chen is das, which is how a girl (*das Mädchen*) is neuter.' },
  passe: { title: 'Passé composé or imparfait?', lang: 'fr', names: /^(?:pass[eé] compos[eé] (?:vs\.?|or|and|versus|ou|et) (?:l')?imparfait|imparfait (?:vs\.?|or|and|versus|ou|et) pass[eé] compos[eé])$/, says: 'Passé composé is for **what happened**. Imparfait is for **what was going on**.', rows: [['p. composé', 'done once', 'J\'ai mangé une pomme.'], ['p. composé', 'then, then, then', 'Il est entré et il a crié.'], ['imparfait', 'used to', 'Je jouais au foot le samedi.'], ['imparfait', 'the scene', 'Il faisait froid.'], ['both', 'interrupted', 'Je dormais quand tu as appelé.']], tip: 'In a film, the imparfait is the background and the passé composé is the action.' },
  tu: { title: 'Tu or vous?', lang: 'fr', names: /^(?:tu (?:vs\.?|or|and|versus|ou|et) vous|vous (?:vs\.?|or|and|versus|ou|et) tu)$/, says: 'Both mean "you". **Tu** is for one person you know well. **Vous** is for anyone else, and always for more than one.', rows: [['tu', 'friends, family, children, pets', 'Tu viens, Léo ?'], ['vous', 'strangers, teachers, shops', 'Vous avez du pain ?'], ['vous', 'two or more people', 'Vous êtes prêts ?']], tip: 'Not sure? Say vous. They will tell you if tu is fine: *on peut se tutoyer*.' },
  preterite: { title: 'Preterite or imperfect?', lang: 'es', names: /^(?:spanish )?(?:preterite? (?:vs\.?|or|and|versus) imperfect|imperfect (?:vs\.?|or|and|versus) preterite?)$/, says: 'The **preterite** is for what happened and finished. The **imperfect** is for what was going on or used to happen.', rows: [['preterite', 'done once', 'Ayer comí paella.'], ['preterite', 'then, then', 'Entró y se sentó.'], ['imperfect', 'used to', 'Jugaba al fútbol.'], ['imperfect', 'time, age, weather', 'Eran las dos y llovía.'], ['both', 'interrupted', 'Dormía cuando llamaste.']], tip: '*Ayer* and *una vez* point to the preterite. *Siempre* and *cada día* point to the imperfect.' },
};
