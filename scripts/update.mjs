// Runs every day on GitHub. Reads free public sources and writes data/daily.json. If one source fails, yesterday's part is kept.
import { readFile, writeFile } from 'node:fs/promises';
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; CommonGround/1.0; +https://github.com/shekhartejwani/common-ground)', Accept: '*/*' };
const OUT = new URL('../data/daily.json', import.meta.url);
const old = JSON.parse(await readFile(OUT, 'utf8').catch(() => '{}'));
const get = async (u, o = {}) => { const r = await fetch(u, { headers: { ...UA, ...o }, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw Error(r.status + ' ' + u); return r; };
const safe = async (name, f, keep) => { try { const v = await f(); if (!v || v.length === 0) throw Error('empty'); console.log('ok  ', name); return v; } catch (e) { console.log('kept', name, e.message); return keep; } };
const plain = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

const FEEDS = [
  ['Markets', 'https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms'],
  ['Business', 'https://feeds.bbci.co.uk/news/business/rss.xml'],
  ['Companies in India', 'https://www.livemint.com/rss/companies'],
  ['World', 'https://feeds.bbci.co.uk/news/world/rss.xml'],
  ['Sport', 'https://feeds.bbci.co.uk/sport/rss.xml'],
  ['Watches', 'https://www.hodinkee.com/articles/rss.xml'],
  ['Cars, homes and wine', 'https://robbreport.com/feed/'],
  ['Art', 'https://www.theartnewspaper.com/rss.xml'],
  ['Studying abroad', 'https://www.thepienews.com/feed/']
];
const TIPS = /to buy|recommend|stock pick|price target|multibagger|horoscope/i;
const items = [];
for (const [topic, url] of FEEDS) items.push(...await safe(topic, async () => {
  const x = await (await get(url)).text();
  return [...x.matchAll(/<item[\s>][\s\S]*?<\/item>/g)].map(m => ({ topic, h: plain(m[0].match(/<title>([\s\S]*?)<\/title>/)?.[1]), url: plain(m[0].match(/<link>([\s\S]*?)<\/link>/)?.[1]) })).filter(i => i.h && /^https:\/\//.test(i.url) && !TIPS.test(i.h)).slice(0, 3);
}, (old.items || []).filter(i => i.topic === topic)));

const nf = (n, d = 0) => Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const fx = await safe('Exchange rates', async () => { const { rates: r } = await (await get('https://open.er-api.com/v6/latest/USD')).json(); return [['1 US dollar', '₹' + nf(r.INR, 2)], ['1 euro', '₹' + nf(r.INR / r.EUR, 2)], ['1 British pound', '₹' + nf(r.INR / r.GBP, 2)], ['1 UAE dirham', '₹' + nf(r.INR / r.AED, 2)]]; }, (old.figs || []).slice(0, 4));
const cr = await safe('Gold and Bitcoin', async () => { const c = await (await get('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,pax-gold&vs_currencies=usd')).json(); return [['Gold, 1 ounce (by gold token)', '$' + nf(c['pax-gold'].usd)], ['Bitcoin', '$' + nf(c.bitcoin.usd)]]; }, (old.figs || []).slice(4));

const LANDS = ['Q668', 'Q30', 'Q145', 'Q148', 'Q17', 'Q334', 'Q878', 'Q851', 'Q846', 'Q801', 'Q142', 'Q183', 'Q38', 'Q29', 'Q28', 'Q159', 'Q16', 'Q408', 'Q155', 'Q884', 'Q252', 'Q902', 'Q837', 'Q258', 'Q114', 'Q1033'];
const leaders = await safe('World leaders', async () => {
  const q = `SELECT ?c ?cLabel ?s ?sLabel ?g ?gLabel WHERE { VALUES ?c { ${LANDS.map(x => 'wd:' + x).join(' ')} } OPTIONAL { ?c wdt:P35 ?s } OPTIONAL { ?c wdt:P6 ?g } SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }`;
  const b = (await (await get('https://query.wikidata.org/sparql?query=' + encodeURIComponent(q), { Accept: 'application/sparql-results+json' })).json()).results.bindings, m = {};
  for (const r of b) { const k = r.c.value.split('/').pop(), v = m[k] ??= { n: r.cLabel.value.replace("People's Republic of China", 'China'), s: new Set(), g: new Set() }; if (r.sLabel) v.s.add(r.sLabel.value); if (r.gLabel) v.g.add(r.gLabel.value); }
  const rows = LANDS.filter(k => m[k]).map(k => { const { n, s, g } = m[k], S = [...s].join(' / '), G = [...g].join(' / '); return [n, S === G || !G ? S : !S ? G : `${G} (government). ${S} (head of state)`]; }).filter(r => r[1]);
  if (rows.length < 20) throw Error('too few'); return rows;
}, old.leaders || []);

// One good conversation topic a day, in turn
const TOPICS = ['Stepwell', 'Patola Sari', 'Sotheby\'s', 'Tulip mania', 'Pashmina', 'Vincent van Gogh', 'Taj Mahal Palace Hotel', 'Champagne', 'Kintsugi', 'Silk Road', 'Ferrari', 'Asiatic lion', 'Savile Row', 'Darjeeling tea', 'Bauhaus', 'Koh-i-Noor', 'Wimbledon Championships', 'S. H. Raza', 'Hermès', 'Saffron', 'Falconry', 'Chess', 'Machu Picchu', 'Ikigai', 'Black pepper', 'Orient Express', 'Rembrandt', 'Jaipur', 'Coffee', 'Monaco Grand Prix', 'Le Corbusier', 'Indigo dye', 'Rolex', 'Pearl hunting', 'Northern lights', 'Cricket World Cup', 'Fabergé egg', 'Ajanta Caves', 'Suez Canal', 'Alphonso mango', 'Polo', 'Stradivarius', 'Venice', 'M. F. Husain', 'Dutch East India Company', 'Great Migration of Serengeti', 'Origami', 'Bidriware', 'Golf', 'Ratan Tata', 'Amber Fort', 'Perfume', 'Tea ceremony', 'Burj Khalifa', 'Nalanda mahavihara', 'Swiss made', 'Truffle', 'Antarctica', 'Ravi Shankar', 'Lothal'];
const story = await safe('Story of the day', async () => {
  const t = TOPICS[Math.floor((Date.now() + 198e5) / 864e5) % TOPICS.length];
  const p = await (await get('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(t.replace(/ /g, '_')))).json();
  return { title: plain(p.title), text: p.extract.split(/(?<=\.) (?=[A-Z])/).slice(0, 4).join(' '), url: p.content_urls.desktop.page };
}, old.story);

await writeFile(OUT, JSON.stringify({ at: Date.now(), items, figs: [...fx, ...cr], leaders, story }, null, 1) + '\n');
