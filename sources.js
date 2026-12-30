/* Free public sources, besides Wikipedia, that the app asks while you wait. None needs a key or an account. If one is down, the others still answer. */
const bare = s => { const d = document.createElement('textarea'); d.innerHTML = String(s || '').replace(/<[^>]+>/g, ' '); return d.value.replace(/\s+/g, ' ').trim(); };
const same = (a, b) => { const A = new Set(toks(a).map(stem)); return toks(b).filter(t => !SMALLW.has(t)).every(t => A.has(stem(t))); };
const SKY = c => c === 0 ? 'clear sky' : c < 4 ? 'some cloud' : c < 50 ? 'fog' : c < 70 ? 'rain' : c < 80 ? 'snow' : c < 90 ? 'showers' : 'storms';
const ASKS = {
  async place(t) {
    const g = (await j('https://geocoding-api.open-meteo.com/v1/search?count=1&name=' + encodeURIComponent(t))).results?.[0]; if (!g || !same(g.name, t)) return []; const cc = g.country_code, out = [];
    const [w, e, h, v] = await Promise.allSettled([j(`https://api.open-meteo.com/v1/forecast?latitude=${g.latitude}&longitude=${g.longitude}&current=temperature_2m,weather_code&timezone=auto`), j(`https://api.worldbank.org/v2/country/${cc}/indicator/NY.GDP.MKTP.KD.ZG?format=json&mrnev=1`), j(`https://date.nager.at/api/v3/NextPublicHolidays/${cc}`), j('https://en.wikivoyage.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', origin: '*', redirects: 1, prop: 'extracts', explaintext: 1, exintro: 1, titles: t }))]);
    if (w.value?.current) out.push(['Open-Meteo', 'https://open-meteo.com/', `Right now: ${Math.round(w.value.current.temperature_2m)}°C, ${SKY(w.value.current.weather_code)}. An easy way in: "How do you find the weather there?"`]);
    const x = v.status === 'fulfilled' && Object.values(v.value.query?.pages || {})[0]?.extract, s = x ? sents(x).slice(0, 2).join(' ') : ''; if (s) out.push(['Wikivoyage travel guide', 'https://en.wikivoyage.org/wiki/' + encodeURIComponent(t), s]);
    const y = e.value?.[1]?.[0]; if (y?.value != null) out.push(['World Bank', 'https://data.worldbank.org/country/' + cc, `The economy of ${y.country.value} ${y.value < 0 ? 'shrank' : 'grew'} ${Math.abs(y.value).toFixed(1)}% in ${y.date}.`]);
    const n = h.value?.[0]; if (n) out.push(['Nager.Date', 'https://date.nager.at/', `Next public holiday in ${g.country}: ${n.name}, ${new Date(n.date + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}.`]);
    return out;
  },
  async art(t) {
    const d = await j('https://api.artic.edu/api/v1/artworks/search?limit=6&fields=id,title,artist_title,date_display,short_description&q=' + encodeURIComponent(t));
    return d.data.filter(x => x.artist_title && (same(x.artist_title, t) || same(x.title, t))).slice(0, 2).map(x => ['Art Institute of Chicago', 'https://www.artic.edu/artworks/' + x.id, `"${bare(x.title)}" by ${x.artist_title}, ${x.date_display}. ${bare(x.short_description).split(/(?<=\.) /)[0]}`.trim()]);
  },
  async book(t) {
    const d = await j('https://openlibrary.org/search.json?limit=5&fields=key,title,author_name,first_publish_year,edition_count&q=' + encodeURIComponent(t)), b = d.docs.filter(x => x.author_name && x.first_publish_year && x.edition_count > 2 && (same(x.title, t) || same(x.author_name.join(' '), t))).sort((a, b) => b.edition_count - a.edition_count).slice(0, 2);
    return b.map(x => ['Open Library', 'https://openlibrary.org' + x.key, `Book: "${x.title}" by ${x.author_name[0]}, first published in ${x.first_publish_year}, ${x.edition_count} editions since.`]);
  },
  async food(t) {
    const m = (await j('https://www.themealdb.com/api/json/v1/1/search.php?s=' + encodeURIComponent(t))).meals?.[0]; if (!m || !same(m.strMeal, t)) return [];
    const g = [...Array(8)].map((_, i) => m['strIngredient' + (i + 1)]).filter(Boolean).map(x => x.toLowerCase()); return [['TheMealDB', 'https://www.themealdb.com/meal/' + m.idMeal, `${m.strMeal}: made with ${g.slice(0, 6).join(', ')}.`]];
  },
  async word(t) {
    if (/\s/.test(t.trim())) return []; const d = (await j('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(t.toLowerCase())))[0], m = d.meanings.flatMap(x => x.definitions).slice(0, 2).map(x => x.definition);
    return m.length ? [['Wiktionary dictionary', d.sourceUrls?.[0] || 'https://en.wiktionary.org/', `Meaning: ${m.join(' Or: ')}`]] : [];
  },
  async study(t) {
    const d = await j('https://api.openalex.org/works?per-page=2&filter=type:review,cited_by_count:%3E200&sort=relevance_score:desc&search=' + encodeURIComponent(t));
    return d.results.map(x => ['OpenAlex research index', x.doi || x.id, `Research review: "${bare(x.title)}" (${x.publication_year}), cited ${x.cited_by_count.toLocaleString('en')} times.`]);
  }
};
/* Extra lines for a topic, chosen by what kind of thing it is */
async function moreFrom(title, desc) {
  const k = KIND.find(x => x[1].test(desc || ''))?.[0] || 'idea', t = title.replace(/\s*\(.*\)/, ''), want = { place: ['place'], food: ['food'], art: ['art', 'book'], person: ['art', 'book'], idea: ['word', 'book'], work: ['word'] }[k] || [];
  if (/sleep|diet|fasting|exercise|meditation|yoga|longevity|vitamin|stress|ageing|aging|health|wellness/i.test(t + ' ' + desc)) want.push('study');
  const r = await Promise.allSettled(want.map(w => ASKS[w](t))); return r.flatMap(x => x.status === 'fulfilled' ? x.value : []).slice(0, 4);
}
/* If the full Wikipedia search is busy, try its short summary, a dictionary, a travel source and a recipe source */
async function without(q) {
  const t = lookWords(q).join(' '); if (!t) return null; const title = cap(q.replace(R_INFO, '').replace(/^\s*(a|an|the|about|of|on)\s+/i, '').replace(/[?.!]+$/, '').trim() || t);
  const sum = await j('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title.replace(/ /g, '_')) + '?redirect=true').catch(() => null), ok = sum?.extract && sum.type === 'standard', s = ok ? sents(sum.extract) : [];
  const r = await Promise.allSettled([ok ? moreFrom(sum.title, sum.description) : ASKS.word(t), ...(ok ? [] : [ASKS.place(t), ASKS.food(t)])]), x = r.flatMap(y => y.status === 'fulfilled' ? y.value : []); if (!s.length && !x.length) return null;
  const kind = ok && KIND.find(k => k[1].test(sum.description || '')) || KIND.at(-1), a = kind[2].map(v => v.replace(/\{t\}/g, ok ? sum.title : t));
  return s.length ? { t: sum.title, d: sum.description || '', i: s.slice(0, 2).join(' '), f: s.slice(2, 5), a, u: sum.content_urls.desktop.page, x, at: Date.now() } : { t: title, d: '', i: x[0][2], f: [], a, u: x[0][1], x: x.slice(1, 4), src: x[0][0], at: Date.now() };
}
