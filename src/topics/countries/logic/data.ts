/** code | name | capital | money (name, code) | languages | people in millions | thousands of km². A continent at a time. 2024 figures, rounded. */
const TABLE: Record<string, string> = {
  Africa: `
DZ|Algeria|Algiers|Algerian dinar,DZD|Arabic, Tamazight|47|2382
AO|Angola|Luanda|kwanza,AOA|Portuguese|38|1247
BJ|Benin|Porto-Novo|West African CFA franc,XOF|French|14|115
BW|Botswana|Gaborone|pula,BWP|English, Setswana|2.5|582
BF|Burkina Faso|Ouagadougou|West African CFA franc,XOF|Mooré, Dyula|24|274
BI|Burundi|Gitega|Burundian franc,BIF|Kirundi, French, English|14|28
CV|Cape Verde|Praia|Cape Verdean escudo,CVE|Portuguese|0.52|4
CM|Cameroon|Yaoundé|Central African CFA franc,XAF|French, English|29|475
CF|Central African Republic|Bangui|Central African CFA franc,XAF|French, Sango|5.3|623
TD|Chad|N'Djamena|Central African CFA franc,XAF|French, Arabic|20|1284
KM|Comoros|Moroni|Comorian franc,KMF|Comorian, Arabic, French|0.87|2
CG|Republic of the Congo|Brazzaville|Central African CFA franc,XAF|French|6.3|342
CD|Democratic Republic of the Congo|Kinshasa|Congolese franc,CDF|French|109|2345
CI|Ivory Coast|Yamoussoukro|West African CFA franc,XOF|French|32|322
DJ|Djibouti|Djibouti|Djiboutian franc,DJF|French, Arabic|1.2|23
EG|Egypt|Cairo|Egyptian pound,EGP|Arabic|117|1002
GQ|Equatorial Guinea|Malabo|Central African CFA franc,XAF|Spanish, French, Portuguese|1.9|28
ER|Eritrea|Asmara|nakfa,ERN|Tigrinya, Arabic, English|3.5|118
SZ|Eswatini|Mbabane|lilangeni,SZL|Swazi, English|1.2|17
ET|Ethiopia|Addis Ababa|birr,ETB|Amharic|132|1104
GA|Gabon|Libreville|Central African CFA franc,XAF|French|2.5|268
GM|The Gambia|Banjul|dalasi,GMD|English|2.8|11
GH|Ghana|Accra|cedi,GHS|English|34|239
GN|Guinea|Conakry|Guinean franc,GNF|French|15|246
GW|Guinea-Bissau|Bissau|West African CFA franc,XOF|Portuguese|2.2|36
KE|Kenya|Nairobi|Kenyan shilling,KES|Swahili, English|56|580
LS|Lesotho|Maseru|loti,LSL|Sesotho, English|2.3|30
LR|Liberia|Monrovia|Liberian dollar,LRD|English|5.6|111
LY|Libya|Tripoli|Libyan dinar,LYD|Arabic|7.4|1760
MG|Madagascar|Antananarivo|ariary,MGA|Malagasy, French|32|587
MW|Malawi|Lilongwe|Malawian kwacha,MWK|English, Chichewa|22|118
ML|Mali|Bamako|West African CFA franc,XOF|Bambara and 12 others|24|1240
MR|Mauritania|Nouakchott|ouguiya,MRU|Arabic|5.2|1031
MU|Mauritius|Port Louis|Mauritian rupee,MUR|English, French, Creole|1.3|2
MA|Morocco|Rabat|Moroccan dirham,MAD|Arabic, Tamazight|38|447
MZ|Mozambique|Maputo|metical,MZN|Portuguese|35|802
NA|Namibia|Windhoek|Namibian dollar,NAD|English|3|826
NE|Niger|Niamey|West African CFA franc,XOF|Hausa|27|1267
NG|Nigeria|Abuja|naira,NGN|English|233|924
RW|Rwanda|Kigali|Rwandan franc,RWF|Kinyarwanda, English, French, Swahili|14|26
ST|São Tomé and Príncipe|São Tomé|dobra,STN|Portuguese|0.24|1
SN|Senegal|Dakar|West African CFA franc,XOF|French|19|197
SC|Seychelles|Victoria|Seychellois rupee,SCR|Creole, English, French|0.13|0.5
SL|Sierra Leone|Freetown|leone,SLE|English|8.6|72
SO|Somalia|Mogadishu|Somali shilling,SOS|Somali, Arabic|19|638
ZA|South Africa|Pretoria|rand,ZAR|Zulu, Xhosa, Afrikaans, English and 8 others|64|1221
SS|South Sudan|Juba|South Sudanese pound,SSP|English|12|644
SD|Sudan|Khartoum|Sudanese pound,SDG|Arabic, English|50|1861
TZ|Tanzania|Dodoma|Tanzanian shilling,TZS|Swahili, English|69|947
TG|Togo|Lomé|West African CFA franc,XOF|French|9.5|57
TN|Tunisia|Tunis|Tunisian dinar,TND|Arabic|12|164
UG|Uganda|Kampala|Ugandan shilling,UGX|English, Swahili|50|242
ZM|Zambia|Lusaka|Zambian kwacha,ZMW|English|21|753
ZW|Zimbabwe|Harare|Zimbabwe Gold,ZWG|English, Shona, Ndebele and 13 others|17|391`,
  Asia: `
AF|Afghanistan|Kabul|afghani,AFN|Pashto, Dari|43|653
AM|Armenia|Yerevan|dram,AMD|Armenian|3|30
AZ|Azerbaijan|Baku|Azerbaijani manat,AZN|Azerbaijani|10|87
BH|Bahrain|Manama|Bahraini dinar,BHD|Arabic|1.6|0.8
BD|Bangladesh|Dhaka|taka,BDT|Bengali|174|148
BT|Bhutan|Thimphu|ngultrum,BTN|Dzongkha|0.79|38
BN|Brunei|Bandar Seri Begawan|Brunei dollar,BND|Malay|0.46|6
KH|Cambodia|Phnom Penh|riel,KHR|Khmer|18|181
CN|China|Beijing|yuan,CNY|Mandarin Chinese|1419|9597
GE|Georgia|Tbilisi|lari,GEL|Georgian|3.8|70
IN|India|New Delhi|Indian rupee,INR|Hindi, English and 21 others|1451|3287
ID|Indonesia|Jakarta|rupiah,IDR|Indonesian|283|1905
IR|Iran|Tehran|Iranian rial,IRR|Persian|92|1648
IQ|Iraq|Baghdad|Iraqi dinar,IQD|Arabic, Kurdish|46|438
IL|Israel|Jerusalem|shekel,ILS|Hebrew|9.4|22
JP|Japan|Tokyo|yen,JPY|Japanese|124|378
JO|Jordan|Amman|Jordanian dinar,JOD|Arabic|12|89
KZ|Kazakhstan|Astana|tenge,KZT|Kazakh, Russian|21|2725
KW|Kuwait|Kuwait City|Kuwaiti dinar,KWD|Arabic|4.9|18
KG|Kyrgyzstan|Bishkek|Kyrgyz som,KGS|Kyrgyz, Russian|7.2|200
LA|Laos|Vientiane|kip,LAK|Lao|7.8|237
LB|Lebanon|Beirut|Lebanese pound,LBP|Arabic|5.8|10
MY|Malaysia|Kuala Lumpur|ringgit,MYR|Malay|36|330
MV|Maldives|Malé|rufiyaa,MVR|Dhivehi|0.53|0.3
MN|Mongolia|Ulaanbaatar|tugrik,MNT|Mongolian|3.5|1564
MM|Myanmar|Naypyidaw|kyat,MMK|Burmese|55|677
NP|Nepal|Kathmandu|Nepalese rupee,NPR|Nepali|30|147
KP|North Korea|Pyongyang|North Korean won,KPW|Korean|26|121
OM|Oman|Muscat|Omani rial,OMR|Arabic|5.3|310
PK|Pakistan|Islamabad|Pakistani rupee,PKR|Urdu, English|251|881
PS|Palestine|Ramallah (administrative)|shekel,ILS|Arabic|5.5|6
PH|Philippines|Manila|Philippine peso,PHP|Filipino, English|116|300
QA|Qatar|Doha|Qatari riyal,QAR|Arabic|3|12
SA|Saudi Arabia|Riyadh|Saudi riyal,SAR|Arabic|34|2150
SG|Singapore|Singapore|Singapore dollar,SGD|English, Malay, Mandarin, Tamil|5.8|0.7
KR|South Korea|Seoul|South Korean won,KRW|Korean|52|100
LK|Sri Lanka|Sri Jayawardenepura Kotte|Sri Lankan rupee,LKR|Sinhala, Tamil|23|66
SY|Syria|Damascus|Syrian pound,SYP|Arabic|25|185
TW|Taiwan|Taipei|New Taiwan dollar,TWD|Mandarin Chinese|23|36
TJ|Tajikistan|Dushanbe|somoni,TJS|Tajik|11|143
TH|Thailand|Bangkok|baht,THB|Thai|72|513
TL|Timor-Leste|Dili|US dollar,USD|Portuguese, Tetum|1.4|15
TR|Turkey|Ankara|Turkish lira,TRY|Turkish|87|784
TM|Turkmenistan|Ashgabat|Turkmen manat,TMT|Turkmen|7.5|488
AE|United Arab Emirates|Abu Dhabi|UAE dirham,AED|Arabic|11|84
UZ|Uzbekistan|Tashkent|Uzbek som,UZS|Uzbek|36|447
VN|Vietnam|Hanoi|dong,VND|Vietnamese|101|331
YE|Yemen|Sana'a|Yemeni rial,YER|Arabic|41|528`,
  Europe: `
AL|Albania|Tirana|lek,ALL|Albanian|2.4|29
AD|Andorra|Andorra la Vella|euro,EUR|Catalan|0.08|0.5
AT|Austria|Vienna|euro,EUR|German|9.2|84
BY|Belarus|Minsk|Belarusian ruble,BYN|Belarusian, Russian|9.1|208
BE|Belgium|Brussels|euro,EUR|Dutch, French, German|12|31
BA|Bosnia and Herzegovina|Sarajevo|convertible mark,BAM|Bosnian, Croatian, Serbian|3.2|51
BG|Bulgaria|Sofia|euro,EUR|Bulgarian|6.4|111
HR|Croatia|Zagreb|euro,EUR|Croatian|3.9|57
CY|Cyprus|Nicosia|euro,EUR|Greek, Turkish|1.4|9
CZ|Czech Republic|Prague|Czech koruna,CZK|Czech|11|79
DK|Denmark|Copenhagen|Danish krone,DKK|Danish|6|43
EE|Estonia|Tallinn|euro,EUR|Estonian|1.4|45
FI|Finland|Helsinki|euro,EUR|Finnish, Swedish|5.6|338
FR|France|Paris|euro,EUR|French|68|552
DE|Germany|Berlin|euro,EUR|German|84|358
GR|Greece|Athens|euro,EUR|Greek|10|132
HU|Hungary|Budapest|forint,HUF|Hungarian|9.6|93
IS|Iceland|Reykjavik|Icelandic króna,ISK|Icelandic|0.39|103
IE|Ireland|Dublin|euro,EUR|Irish, English|5.3|70
IT|Italy|Rome|euro,EUR|Italian|59|301
XK|Kosovo|Pristina|euro,EUR|Albanian, Serbian|1.6|11
LV|Latvia|Riga|euro,EUR|Latvian|1.9|65
LI|Liechtenstein|Vaduz|Swiss franc,CHF|German|0.04|0.2
LT|Lithuania|Vilnius|euro,EUR|Lithuanian|2.9|65
LU|Luxembourg|Luxembourg|euro,EUR|Luxembourgish, French, German|0.67|3
MT|Malta|Valletta|euro,EUR|Maltese, English|0.56|0.3
MD|Moldova|Chișinău|Moldovan leu,MDL|Romanian|2.4|34
MC|Monaco|Monaco|euro,EUR|French|0.04|0.002
ME|Montenegro|Podgorica|euro,EUR|Montenegrin|0.62|14
NL|Netherlands|Amsterdam|euro,EUR|Dutch|18|42
MK|North Macedonia|Skopje|denar,MKD|Macedonian, Albanian|1.8|26
NO|Norway|Oslo|Norwegian krone,NOK|Norwegian|5.6|385
PL|Poland|Warsaw|zloty,PLN|Polish|37|313
PT|Portugal|Lisbon|euro,EUR|Portuguese|11|92
RO|Romania|Bucharest|Romanian leu,RON|Romanian|19|238
RU|Russia|Moscow|ruble,RUB|Russian|144|17098
SM|San Marino|San Marino|euro,EUR|Italian|0.03|0.06
RS|Serbia|Belgrade|Serbian dinar,RSD|Serbian|6.6|77
SK|Slovakia|Bratislava|euro,EUR|Slovak|5.4|49
SI|Slovenia|Ljubljana|euro,EUR|Slovene|2.1|20
ES|Spain|Madrid|euro,EUR|Spanish|49|506
SE|Sweden|Stockholm|Swedish krona,SEK|Swedish|11|450
CH|Switzerland|Bern|Swiss franc,CHF|German, French, Italian, Romansh|9|41
UA|Ukraine|Kyiv|hryvnia,UAH|Ukrainian|38|604
GB|United Kingdom|London|pound sterling,GBP|English|69|244
VA|Vatican City|Vatican City|euro,EUR|Italian, Latin|0.0005|0.0005`,
  'North America': `
AG|Antigua and Barbuda|Saint John's|East Caribbean dollar,XCD|English|0.09|0.4
BS|The Bahamas|Nassau|Bahamian dollar,BSD|English|0.4|14
BB|Barbados|Bridgetown|Barbadian dollar,BBD|English|0.28|0.4
BZ|Belize|Belmopan|Belize dollar,BZD|English|0.42|23
CA|Canada|Ottawa|Canadian dollar,CAD|English, French|41|9985
CR|Costa Rica|San José|colón,CRC|Spanish|5.1|51
CU|Cuba|Havana|Cuban peso,CUP|Spanish|11|110
DM|Dominica|Roseau|East Caribbean dollar,XCD|English|0.07|0.8
DO|Dominican Republic|Santo Domingo|Dominican peso,DOP|Spanish|11|49
SV|El Salvador|San Salvador|US dollar,USD|Spanish|6.3|21
GD|Grenada|St. George's|East Caribbean dollar,XCD|English|0.12|0.3
GT|Guatemala|Guatemala City|quetzal,GTQ|Spanish|18|109
HT|Haiti|Port-au-Prince|gourde,HTG|Haitian Creole, French|12|28
HN|Honduras|Tegucigalpa|lempira,HNL|Spanish|11|112
JM|Jamaica|Kingston|Jamaican dollar,JMD|English|2.8|11
MX|Mexico|Mexico City|Mexican peso,MXN|Spanish|131|1964
NI|Nicaragua|Managua|córdoba,NIO|Spanish|6.9|130
PA|Panama|Panama City|balboa,PAB|Spanish|4.5|75
KN|Saint Kitts and Nevis|Basseterre|East Caribbean dollar,XCD|English|0.05|0.3
LC|Saint Lucia|Castries|East Caribbean dollar,XCD|English|0.18|0.6
VC|Saint Vincent and the Grenadines|Kingstown|East Caribbean dollar,XCD|English|0.1|0.4
TT|Trinidad and Tobago|Port of Spain|Trinidad and Tobago dollar,TTD|English|1.5|5
US|United States|Washington, D.C.|US dollar,USD|English|340|9834`,
  'South America': `
AR|Argentina|Buenos Aires|Argentine peso,ARS|Spanish|46|2780
BO|Bolivia|Sucre|boliviano,BOB|Spanish, Quechua, Aymara and 34 others|12|1099
BR|Brazil|Brasília|real,BRL|Portuguese|212|8510
CL|Chile|Santiago|Chilean peso,CLP|Spanish|20|756
CO|Colombia|Bogotá|Colombian peso,COP|Spanish|53|1142
EC|Ecuador|Quito|US dollar,USD|Spanish|18|256
GY|Guyana|Georgetown|Guyanese dollar,GYD|English|0.83|215
PY|Paraguay|Asunción|guaraní,PYG|Spanish, Guaraní|6.9|407
PE|Peru|Lima|sol,PEN|Spanish, Quechua, Aymara|34|1285
SR|Suriname|Paramaribo|Surinamese dollar,SRD|Dutch|0.63|164
UY|Uruguay|Montevideo|Uruguayan peso,UYU|Spanish|3.4|176
VE|Venezuela|Caracas|bolívar,VES|Spanish|28|916`,
  Oceania: `
AU|Australia|Canberra|Australian dollar,AUD|English|27|7692
FJ|Fiji|Suva|Fijian dollar,FJD|Fijian, English, Hindi|0.93|18
KI|Kiribati|Tarawa|Australian dollar,AUD|Gilbertese, English|0.13|0.8
MH|Marshall Islands|Majuro|US dollar,USD|Marshallese, English|0.04|0.2
FM|Micronesia|Palikir|US dollar,USD|English|0.11|0.7
NR|Nauru|Yaren (in practice)|Australian dollar,AUD|Nauruan, English|0.01|0.02
NZ|New Zealand|Wellington|New Zealand dollar,NZD|English, Māori|5.3|268
PW|Palau|Ngerulmud|US dollar,USD|Palauan, English|0.02|0.5
PG|Papua New Guinea|Port Moresby|kina,PGK|English, Tok Pisin, Hiri Motu|11|463
WS|Samoa|Apia|tālā,WST|Samoan, English|0.22|3
SB|Solomon Islands|Honiara|Solomon Islands dollar,SBD|English|0.82|29
TO|Tonga|Nukuʻalofa|paʻanga,TOP|Tongan, English|0.1|0.7
TV|Tuvalu|Funafuti|Australian dollar,AUD|Tuvaluan, English|0.01|0.03
VU|Vanuatu|Port Vila|vatu,VUV|Bislama, French, English|0.33|12`,
};

export interface Country {
  code: string;
  name: string;
  capital: string;
  money: string;
  moneyCode: string;
  languages: string;
  /** How many people. */
  people: number;
  /** km² */
  area: number;
  continent: string;
}
export const COUNTRIES: Country[] = Object.entries(TABLE).flatMap(([continent, rows]) =>
  rows.trim().split('\n').map((r) => {
    const [code, name, capital, money, languages, people, area] = r.split('|');
    const [moneyName, moneyCode] = money.split(',');
    return { code, name, capital, money: moneyName, moneyCode, languages, people: Math.round(Number(people) * 1e6), area: Number(area) * 1000, continent };
  }),
);
export const CONTINENTS = Object.keys(TABLE);

/** A country's flag. Pictures (from country-flag-icons) rather than emoji, which Windows doesn't draw. */
export const flagOf = (c: Country) => `/flags/${c.code}.svg`;

/** Something worth knowing about some of them. */
export const NOTE: Record<string, string> = {
  AU: 'It is wider than the moon.', BO: 'Sucre is the capital on paper, but the government sits in La Paz, higher up than any other.', BR: 'It touches every country in South America except Chile and Ecuador.', BT: 'It measures Gross National Happiness, and it takes in more carbon than it puts out.',
  CA: 'It has more lakes than the rest of the world put together.', CH: 'It has never officially named a capital. Bern is the "federal city".', CL: 'It is 4,300 km long, but only about 180 km wide.', CN: 'It is five time zones wide, but uses only one.', CO: 'The only country in South America with coasts on both the Pacific and the Caribbean.',
  CZ: 'People here drink more beer each than almost anywhere else.', DK: 'Its flag is the oldest still in use, from at least 1625. Legend says it fell from the sky in 1219.', EG: 'There are more pyramids next door, in Sudan.', ET: 'It has its own calendar with 13 months, and is seven or eight years behind.',
  FI: 'It has about three million saunas for five and a half million people.', FR: 'With its overseas territories, it covers 12 time zones, more than any other country.', GB: 'The only country that leaves its name off its stamps.', GR: 'It has about 6,000 islands, and people live on around 227 of them.', IN: 'More people live here than in any other country, since 2023.',
  ID: 'It is building a new capital, Nusantara, because Jakarta is sinking.', IE: 'The harp on its coins faces the other way from the one on a Guinness.', IS: 'The phone book goes by first names, because there are hardly any family names.', IT: 'It has two whole countries inside it: San Marino and Vatican City.', JP: 'It has over 14,000 islands, and millions of vending machines.',
  KI: 'The only country in all four hemispheres.', KZ: 'The biggest country with no coast, and where apples first came from.', LI: 'You can rent a good part of it for your wedding.', LS: 'It is completely surrounded by South Africa.', MC: 'Smaller than Central Park.', MG: 'About nine in ten of its plants and animals live nowhere else.', MN: 'There are more horses than people.', MV: 'The lowest country on Earth: nowhere is much over 2 m above the sea.',
  MX: 'It gave the world chocolate, corn and chilies.', NL: 'About a quarter of it is below sea level.', NO: 'It put salmon on sushi, in an advertising campaign in the 1980s.', NP: 'The only flag in the world that isn’t a rectangle or a square.', NZ: 'The first country where women could vote, in 1893.', PG: 'It has over 800 languages, the most of any country.', PH: 'Its flag is flown upside down, red at the top, in wartime.', PY: 'Its flag has a different badge on each side.',
  RU: 'So big that it covers 11 time zones.', SA: 'The biggest country without a single river.', SE: 'It changed from driving on the left to the right overnight, in 1967.', SG: 'A city, an island and a country, all at once.', SM: 'The oldest republic in the world, founded (it says) in the year 301.', SR: 'The only country in the Americas that speaks Dutch.', TH: 'Bangkok’s full ceremonial name has 168 letters.', TR: 'Istanbul is in two continents.', US: 'Alaska is its most northern, western and eastern state: some of its islands are past the 180° line.', VA: 'The smallest country in the world, with its own post office.', ZA: 'It has three capitals: Pretoria, Cape Town and Bloemfontein.',
};
