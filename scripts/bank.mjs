// Background and headlines on the subjects clients raise most, so that the app has an answer without any AI and offline. Free sources: Wikipedia and Google News.
import { readFile, writeFile } from 'node:fs/promises';
// words that lead here | Wikipedia page | what to search in the news (empty: no news, as for illness)
const S = `cuba|Cuba–United States relations|Cuba United States
iran|Iran–United States relations|Iran
israel,gaza,palestine|Gaza war|Israel Gaza
ukraine,russia,putin|Russo-Ukrainian war|Ukraine Russia
china,taiwan|China–India relations|India China
pakistan|India–Pakistan relations|India Pakistan
trump,white house|Donald Trump|Trump
us tariffs,tariff,tariffs,trade deal|Tariffs in the second Trump administration|India US tariff trade deal
modi,parliament,bjp,congress|Government of India|Indian politics
elections,election|Elections in India|India elections
union budget,budget|Union budget of India|India Union Budget
rbi,reserve bank,repo rate,interest rates|Reserve Bank of India|RBI interest rates
sebi|Securities and Exchange Board of India|SEBI rules
gst|Goods and Services Tax (India)|GST India
inflation|Inflation in India|India inflation
rupee,dollar,currency|Indian rupee|rupee dollar
indian economy,gdp,economy|Economy of India|India GDP growth
crude oil,oil price,oil prices,brent|Price of oil|crude oil price
nifty,sensex,stock market,share market|NIFTY 50|Nifty Sensex markets
us stocks,nasdaq,wall street,s&p|S&P 500|Wall Street S&P 500
gold|Gold as an investment|gold price India
silver|Silver as an investment|silver price India
bitcoin,crypto,ethereum|Bitcoin|bitcoin
mutual funds,mutual fund,sip,sips|Mutual funds in India|mutual funds India AMFI
aif,private equity,hedge fund,alternative investment|Alternative investment|AIF private equity India
private credit|Private credit|private credit India
venture capital,startup,startups|Venture capital|venture capital India startups
deep tech|Deep tech|deep tech funds India
unlisted shares,ipo,ipos|Initial public offering|India IPO
nse ipo,nse|National Stock Exchange of India|NSE IPO
family office,family offices|Family office|family offices India
succession,inheritance,family business|Family business|family business succession India
gift city,ifsc|Gujarat International Finance Tec-City|GIFT City
singapore|Singapore|Singapore wealth family office
dubai,uae|Dubai|Dubai property wealth
london|London|London luxury property
switzerland|Switzerland|Swiss banking wealth
real estate,property|Real estate in India|India luxury homes property
reit,reits|Real estate investment trust|REIT India
rolex|Rolex|Rolex watch
patek,patek philippe|Patek Philippe|Patek Philippe watch
audemars,audemars piguet,royal oak|Audemars Piguet|Audemars Piguet watch
cartier|Cartier (jeweler)|Cartier luxury
omega|Omega SA|Omega watch
watches,watch|Mechanical watch|luxury watches
hermes,hermès,birkin|Hermès|Hermès luxury
louis vuitton,lvmh|LVMH|LVMH
chanel|Chanel|Chanel luxury
gucci|Gucci|Gucci luxury
diamonds,diamond|Diamond|diamond prices jewellery
jewellery,jewelry|Jewellery|jewellery India
ferrari|Ferrari|Ferrari car
lamborghini|Lamborghini|Lamborghini car
porsche|Porsche|Porsche car
rolls-royce,rolls royce|Rolls-Royce Motor Cars|Rolls-Royce car
bentley|Bentley|Bentley car
mercedes|Mercedes-Benz|Mercedes-Benz India
bmw|BMW|BMW India
tesla,elon musk|Tesla, Inc.|Tesla India
electric cars,electric vehicles,ev,evs|Electric vehicle industry in India|electric vehicles India
classic cars,vintage cars|Classic car|classic car auction
yachts,yacht|Yacht|superyacht
private jets,private jet|Business jet|private jet India
wine,wines|Wine|fine wine market
whisky,whiskey,single malt|Single malt whisky|whisky auction India
art,paintings|Modern Indian painting|Indian art auction
m f husain,husain|M. F. Husain|M F Husain painting
sotheby's,christie's,auction|Christie's|Christie's Sotheby's auction
golf|Golf|golf
padel|Padel|padel India
cricket|Cricket in India|India cricket
ipl|Indian Premier League|IPL
football,fifa|Association football|football
tennis,wimbledon|Tennis|tennis
formula 1,f1|Formula One|Formula 1
polo|Polo|polo India
horse racing,horses|Horse racing in India|horse racing India
chess,gukesh|Gukesh Dommaraju|chess India
bollywood|Hindi cinema|Bollywood films
yoga|Yoga|yoga
ayurveda|Ayurveda|ayurveda
meditation|Meditation|
longevity|Longevity|longevity clinics
artificial intelligence,ai,chatgpt|Artificial intelligence|artificial intelligence India
semiconductors,semiconductor,chips|Semiconductor industry in India|semiconductor India
data centres,data centers,data centre|Data center|data centres India
quantum computing|Quantum computing|quantum computing
space,isro|Indian Space Research Organisation|ISRO space
defence,defense|Defence industry of India|India defence exports
drones,drone|Unmanned aerial vehicle|drone India
pharma,pharmaceuticals|Pharmaceutical industry in India|pharma India exports
hospitals,healthcare|Healthcare in India|hospitals India
textiles,textile,garments|Textile industry in India|textile exports India
steel|Iron and steel industry in India|steel India
cement|Cement industry in India|cement India
coal|Coal in India|coal India
solar,renewable energy|Solar power in India|solar India
nuclear|Nuclear power in India|nuclear power India
chemicals,chemical|Chemical industry in India|chemical industry India
jewellers,surat|Surat|Surat diamond industry
real estate developers,builders|Real estate in India|real estate developers India
hotels,hospitality|Hospitality industry|hotels India
restaurants,restaurant|Restaurant|restaurants India
airlines,aviation,indigo,air india|Aviation in India|airlines India
shipping,ports,port|Ports in India|shipping ports India
logistics|Logistics|logistics India
agriculture,farming|Agriculture in India|agriculture India
tea|Tea in India|tea industry India
fmcg|Fast-moving consumer goods|FMCG India
banks,banking|Banking in India|banks India
insurance|Insurance in India|insurance India
fintech,upi|Unified Payments Interface|UPI payments fintech
telecom,jio|Telecommunications in India|telecom India
media|Mass media in India|media industry India
education abroad,study abroad,harvard,oxford|Harvard University|study abroad Indian students
ivy league|Ivy League|Ivy League admissions
boarding school,boarding schools|Boarding school|boarding schools
international school|International school|international schools India
iit,iits,iim|Indian Institutes of Technology|IIT
visa,visas,h-1b,h1b|H-1B visa|H-1B visa
golden visa|UAE golden visa|golden visa
climate change,climate|Climate change|climate India
philanthropy,charity|Philanthropy|philanthropy India
wedding,weddings|Weddings in India|luxury wedding India
travel,holiday|Tourism|luxury travel
japan|Japan|Japan travel
italy|Italy|Italy travel
france,paris|Paris|Paris
maldives|Maldives|Maldives tourism
kashmir|Kashmir|Kashmir tourism
rajasthan,udaipur,jaipur|Rajasthan|Rajasthan palaces
goa|Goa|Goa property tourism
hinduism|Hinduism|
islam|Islam|
jainism|Jainism|
sikhism|Sikhism|
christianity|Christianity|
buddhism|Buddhism|
ambani,reliance|Mukesh Ambani|Reliance Ambani
adani|Gautam Adani|Adani
tata|Tata Group|Tata Group
warren buffett,buffett,berkshire|Warren Buffett|Berkshire Hathaway
vanguard|The Vanguard Group|Vanguard funds
blackrock|BlackRock|BlackRock
thyroid|Hypothyroidism|
diabetes,diabetic,sugar|Type 2 diabetes|
blood pressure,hypertension|Hypertension|
cholesterol|Hypercholesterolemia|
heart attack|Myocardial infarction|
stroke|Stroke|
cancer|Cancer|
knee,arthritis,knee replacement|Osteoarthritis|
back pain|Back pain|
migraine,headache|Migraine|
acidity,acid reflux|Gastroesophageal reflux disease|
sleep apnea,snoring|Obstructive sleep apnea|
insomnia|Insomnia|
kidney stones,kidney stone|Kidney stone disease|
asthma|Asthma|
dementia,alzheimer,alzheimer's|Alzheimer's disease|
parkinson,parkinson's|Parkinson's disease|
dengue|Dengue fever|
flu|Influenza|
vitamin d|Vitamin D deficiency|
fatty liver|Metabolic dysfunction–associated steatotic liver disease|
ozempic,weight loss|Semaglutide|
cataract|Cataract|
trend bwatch||watch market report 2026 collectors demand
trend bjewel||fine jewellery demand trend coloured gemstones
trend bcar||luxury car sales wealthy buyers
trend bart||art market report auction sales
trend bwine||fine wine market report demand
trend binv||family offices wealthy investors survey allocation
trend bwhy||luxury spending wealthy India trend
trend comm||conversation skills listening small talk research
active listening,listening|Active listening|
small talk|Small talk|
body language|Body language|
negotiation|Negotiation|
storytelling|Storytelling|
persuasion|Persuasion|`.split('\n').map(l => l.split('|')).map(([k, t, q]) => ({ k: k.replace(/,/g, '|'), t, q }));
const HYPE = /to buy|recommend|stock pick|price target|multibagger|horoscope|upside|\d+ stocks|coupon|deal of|\bporn|\brape|murder|live updates|share price live/i;
export async function bank(get, plain, stopAt) {
  const OUT = new URL('../data/bank.json', import.meta.url), old = new Map((JSON.parse(await readFile(OUT, 'utf8').catch(() => '{"items":[]}')).items).map(x => [x.k, x])), now = Date.now(), wait = ms => new Promise(r => setTimeout(r, ms));
  const split = s => s.replace(/\([^()]*\)/g, '').replace(/\s+([,.;])/g, '$1').replace(/\s+/g, ' ').split(/(?<=[.!?])\s+(?=[A-Z0-9])/).filter(x => x.length > 30 && x.length < 260);
  let news = 0, wiki = 0, failed = 0; const order = [...S].sort((a, b) => (old.get(a.k)?.at || 0) - (old.get(b.k)?.at || 0));
  // The background changes slowly: once a week is enough. Twenty pages per request, to be gentle on Wikipedia
  const need = S.filter(s => { const o = old.get(s.k); return s.t && (!o?.i || o.t !== s.t || now - o.w > 6 * 864e5); });
  for (let i = 0, miss = 0; i < need.length && miss < 4 && Date.now() < stopAt; i += 20) for (let turn = 0; turn < 3 && miss < 4; turn++) try {
    const group = need.slice(i, i + 20), d = await (await get('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', prop: 'extracts|info', inprop: 'url', exintro: 1, explaintext: 1, exlimit: 20, redirects: 1, format: 'json', formatversion: 2, titles: group.map(s => s.t).join('|') }), { 'User-Agent': 'CommonGroundBot/1.0 (https://github.com/shekhartejwani/common-ground)' })).json(), to = {}; for (const r of [...(d.query.normalized || []), ...(d.query.redirects || [])]) to[r.from] = r.to;
    for (const s of group) { let t = s.t; for (let k = 0; k < 3 && to[t]; k++) t = to[t]; const p = d.query.pages.find(p => p.title === t), x = split(p?.extract || ''); if (x.length < 2) { console.log('no text', s.t); continue; }
      const rest = x.slice(1), good = [...rest.filter(y => !s.q ? /symptom|sign|risk|cause|treat|prevent|diagnos/i.test(y) : /\d|largest|first|oldest/i.test(y)), ...rest];
      old.set(s.k, { at: 0, n: [], ...old.get(s.k), k: s.k, t: s.t, i: x[0], f: [...new Set(good)].filter(y => !/^(It|They|This|These|He|She|His|Her|Its|However|Also|Such)\b/.test(y) || !s.q).slice(0, 5), u: p.fullurl, w: now }); wiki++; }
    await wait(1500); break;
  } catch (e) { miss++; console.log('kept background', e.message); await wait(12000); }
  for (const s of order) {
    if (Date.now() > stopAt || failed > 14) break; const o = old.get(s.k) || { k: s.k, t: s.t, i: '', f: [], u: '', n: [], w: 0 };
    if (s.q) try {
      const x = await (await get(`https://news.google.com/rss/search?q=${encodeURIComponent(s.q + ' when:14d')}&hl=en-IN&gl=IN&ceid=IN:en`)).text(), seen = new Set();
      const n = [...x.matchAll(/<item[\s>][\s\S]*?<\/item>/g)].map(m => { const g = r => plain(m[0].match(r)?.[1]), h = g(/<title>([\s\S]*?)<\/title>/), src = g(/<source[^>]*>([\s\S]*?)<\/source>/), d = Date.parse(g(/<pubDate>([\s\S]*?)<\/pubDate>/)); return [h.endsWith(' - ' + src) ? h.slice(0, -src.length - 3) : h, src, g(/<link>([\s\S]*?)<\/link>/), d ? new Date(d).toISOString().slice(0, 10) : '']; }).filter(y => y[0].length > 25 && y[0].length < 150 && /^https:/.test(y[2]) && !HYPE.test(y[0]) && !seen.has(y[0].slice(0, 25)) && seen.add(y[0].slice(0, 25))).slice(0, 5);
      if (n.length) { o.n = n; news++; } await wait(300);
    } catch (e) { failed++; console.log('kept news', s.k, e.message); }
    o.at = now; old.set(s.k, o);
  }
  const items = S.map(s => old.get(s.k)).filter(x => x?.i || x?.n?.length); if (!items.length) throw Error('empty');
  await writeFile(OUT, JSON.stringify({ day: new Date().toISOString().slice(0, 10), items }) + '\n'); console.log('ok   Subject bank', items.length, 'subjects,', wiki, 'backgrounds and', news, 'news lists new'); return items;
}
