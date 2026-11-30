/* A local, attributed reading bank. Sources/selection notes: docs/QUOTES.md. */
(function(root){
 'use strict';
 const james='https://psychclassics.yorku.ca/James/Principles/prin4.htm';
 const franklin='https://www.gutenberg.org/cache/epub/148/pg148.html';
 const epictetus='https://upload.wikimedia.org/wikipedia/commons/7/7c/The_Discourses_of_Epictetus%2C_with_the_Encheiridion_and_fragments_%28IA_dscrsesepictetus00epiciala%29.pdf';
 const marcus5='https://classics.mit.edu/Antoninus/meditations.5.five.html',marcus6='https://classics.mit.edu/Antoninus/meditations.6.six.html';
 const walden2='https://en.wikisource.org/wiki/Walden_(1854)_Thoreau/Where_I_Lived,_and_What_I_Lived_for',walden18='https://en.wikisource.org/wiki/Walden_(1854)_Thoreau/Conclusion';
 const tao='https://en.wikisource.org/wiki/T%C3%A2o_Teh_King';
 const quotes=[
  {id:'maxwell-routine',text:'You’ll never change your life until you change something you do daily. The secret of your success is found in your daily routine.',author:'John C. Maxwell',work:'Daily routine',source:'https://growth.maxwellleadership.com/',userProvided:true},
  {id:'james-effort',text:'Keep the faculty of effort alive in you by a little gratuitous exercise every day.',author:'William James',work:'The Principles of Psychology, Chapter IV: Habit (1890)',source:james},
  {id:'butler-habit',text:'First forget inspiration. Habit is more dependable. Habit will sustain you whether you’re inspired or not.',author:'Octavia E. Butler',work:'Furor Scribendi; quoted by The Huntington',source:'https://www.huntington.org/sites/default/files/pdfs/create-personal-manifesto.pdf',userProvided:true},
  {id:'franklin-order',text:'Let all your things have their places; let each part of your business have its time.',author:'Benjamin Franklin',work:'Autobiography, Part II: Order',source:franklin},
  {id:'clear-daily-habits',text:'Making a choice that is 1 percent better or 1 percent worse seems insignificant in the moment, but over the span of moments that make up a lifetime these choices determine the difference between who you are and who you could be. Success is the product of daily habits—not once-in-a-lifetime transformations.',author:'James Clear',work:'Atomic Habits',source:'https://jamesclear.com/quote/atomic-habits',userProvided:true},
  {id:'emerson-work',text:'Do your work, and you shall reinforce yourself.',author:'Ralph Waldo Emerson',work:'Self-Reliance (1841)',source:'https://emersoncentral.com/texts/essays-first-series/self-reliance/'},
  {id:'fogg-seed',text:'If you pick the right small behavior and sequence it right, then you won’t have to motivate yourself to have it grow. It will just happen naturally, like a good seed planted in a good spot.',author:'BJ Fogg',work:'Quoted in Why is it So Hard to Form Good Habits?',source:'https://jamesclear.com/why-is-it-so-hard-to-form-good-habits',userProvided:true},
  {id:'thoreau-morning',text:'Every morning was a cheerful invitation to make my life of equal simplicity, and I may say innocence, with Nature herself.',author:'Henry David Thoreau',work:'Walden: Where I Lived, and What I Lived for (1854)',source:walden2},
  {id:'powell-little-matters',text:'If you are going to achieve excellence in big things, you develop the habit in little matters.',author:'Colin Powell',work:'On excellence in small matters; quoted by the Detroit Branch NAACP',source:'https://static1.squarespace.com/static/5e8ccbbb5940b157ab757bed/t/616dae0d276ed221df4d4aea/1634577933857/Press%2BStatement%2B-%2BPassing%2Bof%2BGeneral%2BColin%2BPowell.pdf',userProvided:true},
  {id:'epictetus-practice',text:'Every habit and faculty is maintained and increased by the corresponding actions: the habit of walking by walking, the habit of running by running.',author:'Epictetus',work:'Discourses II.18, George Long translation',source:epictetus},
  {id:'durant-excellence',text:'We are what we repeatedly do. Excellence, then, is not an act, but a habit.',author:'Will Durant',work:'The Story of Philosophy, Chapter II; summarizing Aristotle',source:'https://quotogeny.com/q/we-are-what-we-repeatedly-do/',userProvided:true},
  {id:'marcus-thoughts',text:'Such as are thy habitual thoughts, such also will be the character of thy mind; for the soul is dyed by the thoughts.',author:'Marcus Aurelius',work:'Meditations V.16, George Long translation',source:marcus5},
  {id:'keller-humble-tasks',text:'I long to accomplish a great and noble task; but it is my chief duty and joy to accomplish humble tasks as though they were great and noble.',author:'Helen Keller',work:'Optimism, Part I (1903)',source:'https://en.wikisource.org/wiki/Optimism_(Keller)'},
  {id:'james-opportunity',text:'Seize the very first possible opportunity to act on every resolution you make, and on every emotional prompting you may experience in the direction of the habits you aspire to gain.',author:'William James',work:'The Principles of Psychology, Chapter IV: Habit (1890)',source:james},
  {id:'franklin-resolution',text:'Resolve to perform what you ought; perform without fail what you resolve.',author:'Benjamin Franklin',work:'Autobiography, Part II: Resolution',source:franklin},
  {id:'laozi-step',text:'The journey of a thousand li commenced with a single step.',author:'Laozi',work:'Tâo Teh King, Chapter 64, James Legge translation (1891)',source:tao},
  {id:'montgomery-tomorrow',text:'Marilla, isn’t it nice to think that to-morrow is a new day with no mistakes in it yet?',author:'L. M. Montgomery',work:'Anne of Green Gables, Chapter XXI (1908); spoken by Anne',source:'https://en.wikisource.org/wiki/Page:Anneofgreengables-rbsc.djvu/269'},
  {id:'emerson-action',text:'The law of nature is, Do the thing, and you shall have the power: but they who do not the thing have not the power.',author:'Ralph Waldo Emerson',work:'Compensation (1841)',source:'https://emersoncentral.com/texts/essays-first-series/compensation/'},
  {id:'thoreau-day',text:'To affect the quality of the day, that is the highest of arts.',author:'Henry David Thoreau',work:'Walden: Where I Lived, and What I Lived for (1854)',source:walden2},
  {id:'marcus-possible',text:'If a thing is difficult to be accomplished by thyself, do not think that it is impossible for man: but if anything is possible for man and conformable to his nature, think that this can be attained by thyself too.',author:'Marcus Aurelius',work:'Meditations VI.19, George Long translation',source:marcus6},
  {id:'keller-each-day',text:'It is my service to think how I can best fulfil the demands that each day makes upon me, and to rejoice that others can do what I cannot.',author:'Helen Keller',work:'Optimism, Part I (1903)',source:'https://en.wikisource.org/wiki/Optimism_(Keller)'},
  {id:'franklin-tranquillity',text:'Be not disturbed at trifles, or at accidents common or unavoidable.',author:'Benjamin Franklin',work:'Autobiography, Part II: Tranquillity',source:franklin},
  {id:'epictetus-reading',text:'If you would be a good reader, read; if a writer, write.',author:'Epictetus',work:'Discourses II.18, George Long translation',source:epictetus},
  {id:'thoreau-foundations',text:'If you have built castles in the air, your work need not be lost; that is where they should be. Now put the foundations under them.',author:'Henry David Thoreau',work:'Walden: Conclusion (1854)',source:walden18},
  {id:'laozi-small',text:'All difficult things in the world are sure to arise from a previous state in which they were easy, and all great things from one in which they were small.',author:'Laozi',work:'Tâo Teh King, Chapter 63, James Legge translation (1891)',source:tao},
  {id:'keller-hope',text:'Optimism is the faith that leads to achievement; nothing can be done without hope.',author:'Helen Keller',work:'Optimism, Part III (1903)',source:'https://en.wikisource.org/wiki/Optimism_(Keller)'},
  {id:'emerson-practice',text:'Practice is nine tenths.',author:'Ralph Waldo Emerson',work:'Power, The Conduct of Life (1860)',source:'https://emersoncentral.com/texts/the-conduct-of-life/power/'},
  {id:'franklin-industry',text:'Lose no time; be always employ’d in something useful; cut off all unnecessary actions.',author:'Benjamin Franklin',work:'Autobiography, Part II: Industry',source:franklin},
  {id:'marcus-listening',text:'Accustom thyself to attend carefully to what is said by another, and as much as it is possible, be in the speaker’s mind.',author:'Marcus Aurelius',work:'Meditations VI.53, George Long translation',source:marcus6},
  {id:'thoreau-awake',text:'Only that day dawns to which we are awake.',author:'Henry David Thoreau',work:'Walden: Conclusion (1854)',source:walden18}
 ].map(q=>Object.freeze(q));
 Object.freeze(quotes);
 const pad=n=>String(n).padStart(2,'0');
 function dateKey(date=new Date()){
  if(!(date instanceof Date)||!Number.isFinite(date.getTime()))throw Error('A valid local date is required');
  return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`;
 }
 function forDate(date=new Date()){
  dateKey(date);
  // Count calendar days, not elapsed 24-hour periods (which drift across DST).
  const days=Math.floor((Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())-Date.UTC(2026,10,29))/86400000);
  return quotes[((days%quotes.length)+quotes.length)%quotes.length];
 }
 function untilTomorrow(date=new Date()){
  dateKey(date);
  return new Date(date.getFullYear(),date.getMonth(),date.getDate()+1).getTime()-date.getTime();
 }
 const api={quotes,forDate,dateKey,untilTomorrow};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DailyQuotes=api;
})(globalThis);
