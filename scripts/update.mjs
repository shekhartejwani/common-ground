// Runs every day on GitHub. Reads free public sources and writes data/daily.json. If one source fails, yesterday's part is kept.
import { readFile, writeFile } from 'node:fs/promises';
import { execSync } from 'node:child_process';
import vm from 'node:vm';
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; CommonGround/1.0; +https://github.com/shekhartejwani/common-ground)', Accept: '*/*' };
const OUT = new URL('../data/daily.json', import.meta.url);
const old = JSON.parse(await readFile(OUT, 'utf8').catch(() => '{}'));
const get = async (u, o = {}) => { const r = await fetch(u, { headers: { ...UA, ...o }, signal: AbortSignal.timeout(30000) }); if (r.status === 403 && !o.again) return get(u, { ...o, again: '1', 'User-Agent': 'CommonGroundBot/1.0 (https://github.com/shekhartejwani/common-ground)' }); if (!r.ok) throw Error(r.status + ' ' + u); return r; };
const safe = async (name, f, keep) => { try { const v = await f(); if (!v || v.length === 0) throw Error('empty'); console.log('ok  ', name); return v; } catch (e) { console.log('kept', name, e.message); return keep; } };
const plain = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

// Topic, address, how many headlines to keep (the app shows 30)
const FEEDS = [
  ['Markets', 'https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms', 2],
  ['Business', 'https://feeds.bbci.co.uk/news/business/rss.xml', 2],
  ['Companies in India', 'https://www.livemint.com/rss/companies', 2],
  ['Reserve Bank of India', 'https://www.rbi.org.in/pressreleases_rss.xml', 1],
  ['SEBI', 'https://www.sebi.gov.in/sebirss.xml', 1],
  ['US Federal Reserve', 'https://www.federalreserve.gov/feeds/press_all.xml', 1],
  ['World', 'https://feeds.bbci.co.uk/news/world/rss.xml', 2],
  ['Watches', 'https://www.hodinkee.com/articles/rss.xml', 2],
  ['Cars, homes and wine', 'https://robbreport.com/feed/', 2],
  ['Art', 'https://www.theartnewspaper.com/rss.xml', 2],
  ['Travel', 'https://www.theguardian.com/uk/travel/rss', 1],
  ['World heritage', 'https://whc.unesco.org/en/news/rss/', 1],
  ['Food', 'https://www.theguardian.com/food/rss', 1],
  ['Books', 'https://www.theguardian.com/books/rss', 1],
  ['History and culture', 'https://www.smithsonianmag.com/rss/latest_articles/', 1],
  ['Sport in India', 'https://www.thehindu.com/sport/feeder/default.rss', 1],
  ['Sport', 'https://feeds.bbci.co.uk/sport/rss.xml', 1],
  ['Studying abroad', 'https://www.thepienews.com/feed/', 1],
  ['Research', 'https://news.harvard.edu/gazette/feed/', 1],
  ['Health', 'https://www.sciencedaily.com/rss/health_medicine.xml', 1],
  ['Space', 'https://www.nasa.gov/feed/', 1]
];
const TIPS = /to buy|recommend|stock pick|price target|multibagger|horoscope|upside|\bstocks? (to|with|for)\b|\d+ stocks|do you own/i;
const DRY = /auction|money market operations|reserve money|recovery certificate|adjudication|certificate no|sectoral|lending and deposit|weekly statistical|penalty on|order in the matter|in respect of|settlement order|T-?bill|treasury bill|state government securities|murder|\brap(e|ist)|porn|killed|retard/i;
const items = [];
for (const [topic, url, max] of FEEDS) items.push(...await safe(topic, async () => {
  const x = await (await get(url)).text();
  return [...x.matchAll(/<item[\s>][\s\S]*?<\/item>/g)].filter(m => { const d = Date.parse(plain(m[0].match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1])); return !(Date.now() - d > 30 * 864e5); }).map(m => ({ topic, h: plain(m[0].match(/<title>([\s\S]*?)<\/title>/)?.[1]), url: plain(m[0].match(/<link>([\s\S]*?)<\/link>/)?.[1]).replace(/^http:/, 'https:') })).filter(i => i.h && /^https:\/\//.test(i.url) && !TIPS.test(i.h) && !DRY.test(i.h)).slice(0, max);
}, (old.items || []).filter(i => i.topic === topic)));

const nf = (n, d = 0) => Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const fx = await safe('Exchange rates', async () => { const { rates: r } = await (await get('https://open.er-api.com/v6/latest/USD')).json(); return [['1 US dollar', '₹' + nf(r.INR, 2)], ['1 euro', '₹' + nf(r.INR / r.EUR, 2)], ['1 British pound', '₹' + nf(r.INR / r.GBP, 2)], ['1 UAE dirham', '₹' + nf(r.INR / r.AED, 2)]]; }, (old.figs || []).slice(0, 4));
const cr = await safe('Gold and Bitcoin', async () => { const c = await (await get('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,pax-gold&vs_currencies=usd')).json(); return [['Gold, 1 ounce (by gold token)', '$' + nf(c['pax-gold'].usd)], ['Bitcoin', '$' + nf(c.bitcoin.usd)]]; }, (old.figs || []).slice(4));

// Wikipedia's list is kept up to date by many editors. Wikidata, used before, named former leaders and showed codes for some names.
const LANDS = ['India', 'United States', 'United Kingdom', 'China', 'Japan', 'Singapore', 'United Arab Emirates', 'Saudi Arabia', 'Qatar', 'Israel', 'France', 'Germany', 'Italy', 'Spain', 'Hungary', 'Russia', 'Canada', 'Australia', 'Brazil', 'South Korea', 'Indonesia', 'Bangladesh', 'Nepal', 'South Africa', 'Kenya', 'Nigeria'];
const leaders = await safe('World leaders', async () => {
  const h = (await (await get('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'parse', format: 'json', page: 'List of current heads of state and government', prop: 'text', redirects: 1 }), { 'User-Agent': 'CommonGroundBot/1.0 (https://github.com/shekhartejwani/common-ground)' })).json()).parse.text['*'];
  const m = {}; let land = '';
  for (const [, row] of h.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const th = row.match(/<th scope="row"[\s\S]*?<\/th>/); if (th) land = plain([...th[0].matchAll(/<a [^>]*>([^<]+)<\/a>/g)].at(-1)?.[1]);
    if (!land) continue;
    for (const [, td] of row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)) for (const part of td.replace(/<sup[\s\S]*?<\/sup>/g, '').split(/<br ?\/?>|<\/?li>|<\/?p>/)) {
      const [, office, name] = plain(part).match(/^(.{3,60}?) – (.{3,60})$/) || []; if (!name || /^Q\d+$/.test(name) || /governor.general/i.test(office)) continue;
      const l = m[land] ??= [], i = l.findIndex(x => x.startsWith(name + ' (')), t = `${name} (${office})`; // one line per person, under the best-known title
      if (i < 0) l.push(t); else if (/^(President|Prime Minister)$/.test(office)) l[i] = t;
    }
  }
  const rows = LANDS.filter(k => m[k]).map(k => [k, m[k].reverse().join('. ')]);
  if (rows.length < 22) throw Error('too few: ' + rows.length); return rows;
}, old.leaders || []);

// One good conversation topic a day, in turn
const TOPICS = ['Stepwell', 'Patola Sari', 'Sotheby\'s', 'Tulip mania', 'Pashmina', 'Vincent van Gogh', 'Taj Mahal Palace Hotel', 'Champagne', 'Kintsugi', 'Silk Road', 'Ferrari', 'Asiatic lion', 'Savile Row', 'Darjeeling tea', 'Bauhaus', 'Koh-i-Noor', 'Wimbledon Championships', 'S. H. Raza', 'Hermès', 'Saffron', 'Falconry', 'Chess', 'Machu Picchu', 'Ikigai', 'Black pepper', 'Orient Express', 'Rembrandt', 'Jaipur', 'Coffee', 'Monaco Grand Prix', 'Le Corbusier', 'Indigo dye', 'Rolex', 'Pearl hunting', 'Northern lights', 'Cricket World Cup', 'Fabergé egg', 'Ajanta Caves', 'Suez Canal', 'Alphonso mango', 'Polo', 'Stradivarius', 'Venice', 'M. F. Husain', 'Dutch East India Company', 'Great Migration of Serengeti', 'Origami', 'Bidriware', 'Golf', 'Ratan Tata', 'Amber Fort', 'Perfume', 'Tea ceremony', 'Burj Khalifa', 'Nalanda mahavihara', 'Swiss made', 'Truffle', 'Antarctica', 'Ravi Shankar', 'Lothal'];
const story = await safe('Story of the day', async () => {
  const t = TOPICS[Math.floor((Date.now() + 198e5) / 864e5) % TOPICS.length];
  const p = await (await get('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(t.replace(/ /g, '_')))).json();
  return { title: plain(p.title), text: p.extract.split(/(?<=\.) (?=[A-Z])/).slice(0, 4).join(' '), url: p.content_urls.desktop.page };
}, old.story);

// On this day in history
const HARSH = /\b(wars?|kill\w*|massacre\w*|genocid\w*|holocaust|murder\w*|suicid\w*|rap(e|ist|ed)|sex\w*|porn\w*|tortur\w*|terror\w*|nazi\w*|slave\w*|abort\w*|bomb\w*|shoot\w*|shot|crash\w*|disaster\w*|earthquake|assassin\w*|execut(ed|ion)\w*|cancer|disease|epidemic|drugs?|cocaine|heroin|weapons?|battles?|invasion|invad\w*|attack\w*|died|deaths?|dead|hijack\w*|riots?|militant\w*|penis|vagina|prostitut\w*|cannibal\w*)\b/i;
const ist = new Date(Date.now() + 198e5), pad = n => String(n).padStart(2, '0'), day = ist.toISOString().slice(0, 10);
const onday = await safe('On this day', async () => {
  const d = await (await get(`https://en.wikipedia.org/api/rest_v1/feed/onthisday/selected/${pad(ist.getUTCMonth() + 1)}/${pad(ist.getUTCDate())}`)).json();
  return d.selected.map(e => ({ y: e.year, t: plain(e.text).replace(/\s*\(pictured\)/i, ''), u: e.pages?.[0]?.content_urls?.desktop?.page || '' })).filter(e => !HARSH.test(e.t) && !/fired on|crushed|rebellion|investigation|protest|rupture|oil spill|flood|cyclone|hurricane|storm/i.test(e.t)).slice(0, 4);
}, []);
await writeFile(OUT, JSON.stringify({ at: Date.now(), items, figs: [...fx, ...cr], leaders, story, onday }, null, 1) + '\n');

// New lessons every day. They are picked from Wikipedia's own list of its most important articles, so the app never runs out.
const LIB = new URL('../data/library.json', import.meta.url), PER_DAY = 3, FIRST = 40, MAX = 500;
const lib = JSON.parse(await readFile(LIB, 'utf8').catch(() => '{"items":[]}'));
const { KIND, sents } = vm.runInNewContext(await readFile(new URL('../lookup.js', import.meta.url), 'utf8') + ';({KIND,sents})', {});
// Wikipedia asks robots to say who they are, go slowly and wait when told to
const BOT = { 'User-Agent': 'CommonGroundBot/1.0 (https://github.com/shekhartejwani/common-ground)' }, STOP_AT = Date.now() + (+process.env.MINUTES || 5) * 6e4, wait = ms => new Promise(r => setTimeout(r, ms));
const wiki = async p => {
  for (let n = 0; ; n++) {
    await wait(1200); const r = await fetch('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', redirects: 1, ...p }), { headers: BOT, signal: AbortSignal.timeout(30000) });
    if (r.ok) return r.json(); const s = Math.min(+r.headers.get('retry-after') || 20, 70);
    if (n > 3 || Date.now() + s * 1000 > STOP_AT) throw Error(r.status + ' Wikipedia is busy'); await wait(s * 1000 + 500);
  }
};
const GROUPS = [['Everyday life', 'Everyday life'], ['Arts', 'Arts'], ['Places', 'Geography'], ['History', 'History'], ['Ideas', 'Philosophy and religion'], ['Society', 'Society and social sciences'], ['Technology', 'Technology']];
// The list of topics is kept in data/topics.json and refreshed once a month
const TOP = new URL('../data/topics.json', import.meta.url), top = JSON.parse(await readFile(TOP, 'utf8').catch(() => '{}'));
const pool = async g => {
  if (top[g]?.month === day.slice(0, 7)) return top[g].list;
  try { const out = []; let c = {}; do { const d = await wiki({ prop: 'links', titles: 'Wikipedia:Vital articles/Level/4/' + g, plnamespace: 0, pllimit: 'max', ...c }); for (const p of Object.values(d.query.pages)) out.push(...(p.links || []).map(l => l.title)); c = d.continue; } while (c);
    if (out.length < 50) throw Error('short list ' + g); top[g] = { month: day.slice(0, 7), list: out.filter(t => !HARSH.test(t)) }; await writeFile(TOP, JSON.stringify(top) + '\n'); } catch (e) { if (!top[g]) throw e; }
  return top[g].list;
};
async function lesson(title, group) {
  const p = Object.values((await wiki({ prop: 'extracts|description|info', inprop: 'url', explaintext: 1, exsectionformat: 'plain', titles: title })).query.pages)[0];
  if (!p?.extract || /may refer to:/.test(p.extract.slice(0, 200))) return null;
  const lines = p.extract.split('\n').filter(l => l.length > 60 && /[.!?]["”]?$/.test(l.trim())), intro = sents(lines.slice(0, 3).join(' '));
  if (intro.length < 2 || HARSH.test(p.title + ' ' + (p.description || '') + ' ' + intro.slice(0, 2).join(' '))) return null;
  const good = sents(lines.slice(3).join(' ').slice(0, 40000)).filter(x => !HARSH.test(x) && !/^(This|These|It|He|She|They|However|But|Also|In addition|For example|Another|Such|Some|Both|His|Her|Their|Thus|Therefore|Moreover|Similarly|Other)\b/.test(x)).map((x, i) => ({ x, v: (/\b(first|largest|oldest|only|never|invented|named after|known for|record|famous|originally|legend)\b/i.test(x) ? 2 : 0) + (/\d/.test(x) ? .5 : 0) + (x.length < 170 ? .6 : 0) - i * .006 })).sort((a, b) => b.v - a.v).map(o => o.x);
  const f = [...new Set(good)].slice(0, 4); if (f.length < 3) return null;
  const kind = KIND.find(k => k[1].test(p.description || '')) || KIND.at(-1);
  return { t: p.title, g: group, d: p.description || '', i: intro.slice(0, 2).join(' '), f, a: kind[2].slice(0, 3).map(x => x.replace(/\{t\}/g, p.title)), u: p.fullurl, on: day };
}
if (lib.day !== day || lib.items.length < FIRST) {
  const have = new Set(lib.items.map(x => x.t)), want = lib.items.length < FIRST ? FIRST - lib.items.length : PER_DAY, add = [], old = lib.items, save = () => writeFile(LIB, JSON.stringify({ day: old.length + add.length < FIRST ? '' : day, onday, items: [...add, ...old].slice(0, MAX) }, null, 1) + '\n');
  await save();
  for (let tries = 0; add.length < want && tries < want * 6 + 12 && Date.now() < STOP_AT; tries++) await safe('Lesson', async () => {
    let title, group;
    const own = TOPICS.filter(t => !have.has(t)); if (own.length && add.length % 3 === 0) { title = own[Math.floor(Math.random() * own.length)]; group = 'Good to talk about'; }
    else { const g = GROUPS[Math.floor(Math.random() * GROUPS.length)], l = await pool(g[1]); title = l[Math.floor(Math.random() * l.length)]; group = g[0]; }
    if (have.has(title)) return 'seen'; have.add(title); const x = await lesson(title, group);
    if (!x || have.has(x.t) && x.t !== title) return 'skipped ' + title; have.add(x.t); add.push(x); await save(); return x;
  }, null);
  if (add.length) console.log('Lessons added:', add.map(x => x.t).join(' | '));
}
// The other jobs, each in its own file. The list is in jobs.json
for (const n of JSON.parse(await readFile(new URL('./jobs.json', import.meta.url), 'utf8'))) await safe(n, async () => (await import(`./${n}.mjs`))[n](get, plain, Date.now() + 15e4), 1);
if (process.env.GITHUB_ACTIONS) execSync('git add data');
