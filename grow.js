/* New lessons, written every day by the robot on GitHub from Wikipedia and saved in data/library.json. Kept on the device for offline use. */
SECTIONS.splice(1, 0, ['fresh', 'New every day', 'Fresh topics, added automatically each morning']); secName.fresh = 'New every day';
/* Everyday words in a longer title say nothing about the topic: "late" is not the Late Bronze Age */
const PLAIN = /^(late|early|age|collapse|new|old|great|big|small|first|last|high|low|long|short|open|white|black|red|green|blue|time|day|night|year|world|house|home|man|men|woman|women|people|life|work|water|line|road|street|city|state|game|book|film|list|history|war|the|of|and|in)$/;
function addLibrary(L) {
  if (L?.onday?.length && !byId.wonday) { c('wonday', 'fresh', 'On this day in history', { b: 'A small story from today\'s date is an easy way to start. Pick one and say it in your own words.', table: L.onday.map(e => [String(e.y), e.t]), say: '"Do you know what happened on this day?"', ask: '"What were you doing in the year of that event?"', care: 'From Wikipedia (CC BY-SA). Check a fact before you rely on it.' }); byId.wonday = CARDS.at(-1); IDX.push({ x: byId.wonday, t: new Set(['onday']), b: new Set() }); }
  for (const [i, x] of (L?.items || []).entries()) {
    const id = 'w' + toks(x.t).join('-'); if (byId[id] || !x.i) continue;
    c(id, 'fresh', String(x.t), { b: x.i, k: x.f, asks: x.a, ask: x.a[0], al: x.d, url: x.u, on: x.on, care: 'Text from Wikipedia (CC BY-SA), shortened by a program. Check a fact before you rely on it.' });
    const card = CARDS.at(-1); byId[id] = card; CONVO[id] = x.d && KIND[1][1].test(x.d) ? 'place' : 'hobby'; IDX.push({ x: card, t: new Set(toks(x.t.replace(/\(.*\)/, '')).filter((w, i, all) => all.length < 2 || !PLAIN.test(w)).map(stem)), b: new Set() });
  }
  if (/^#(learn|s-fresh|c-w)/.test(location.hash)) route();
}
(async () => {
  if (inClaude) return; const far = window.NEWS_URL?.replace('daily.json', 'library.json'); let L = null, box = null; try { box = await caches.open('common-ground-lib'); } catch { }
  if (far && navigator.onLine) try { const r = await fetch(far + '?d=' + today(), { signal: AbortSignal.timeout(12000) }); if (r.ok) { box?.put('library', r.clone()); L = await r.json(); } } catch { }
  if (!L) try { const r = await box?.match('library') || (location.protocol !== 'file:' && await fetch('data/library.json')); if (r && r.ok !== false) L = await r.json(); } catch { }
  addLibrary(L);
})();
/* Sad or serious news always comes before anything else, even as the first message of a chat */
const readFirst = readAs, aboutThing = q => R_VERB.test(q) && !R_INFO.test(q) && !R_CRAFT.some(r => r.test(q)) && !/\b(meeting|client|customer|prospect|who|exporter|importer|founder|owner|family|collector|couple|man|woman|lady|gentleman)\b/i.test(q) && (/^(the|our|a|an)\b/i.test(q) || LINES.some(l => l[1].test(q)) && !/^(he|she|they|his|her|their)\b/i.test(q));
readAs = q => !/^(meeting|what|how|should|can i|explain)\b/i.test(q) && ['died', 'serious', 'low', 'breakup'].includes(LINES.find(l => l[1].test(q))?.[0]) || aboutThing(q) ? 'said' : readFirst(q);
byId.ilegacy.t = 'Handing over the business and the family story'; IDX.find(d => d.x.id === 'ilegacy').t.delete('pass');
const thinkFirst = think;
think = (q, m) => { if (m === 'hi') return { mode: m, tell: 'Hello! Tell me who you are meeting, or type what they just said, and I will suggest where the talk could go. You can also ask me anything, such as "What is a hedge fund?"', say: '', alts: [] }; if (m !== 'scene' || !['died', 'serious'].includes(LINES.find(l => l[1].test(q))?.[0])) return thinkFirst(q, m); const x = byId.ksad; T.set = true; S.sad = true; S.last = { q, mode: m }; return { mode: m, tell: two(x), say: 'I am so sorry. I do not have the right words.', alts: [['Then, only if they want to', 'Would you like to tell me about them?']], tip: x.care, topic: x, safe: true }; };
/* Small household troubles */
LINES.unshift(['broken', /\b(not|isn'?t|stopped|stops|never) work(ing|s)?\b|\bbroken?\b|broke down|leak(ing|s)?\b|out of order|repair|power cut|no (water|electricity|internet|signal)/i, { r: [`Oh, how tiresome.`, `That is the last thing you need.`], q: [`Is someone coming to look at it?`, `How long has it been like that?`, `Are you managing without it?`], c: `A small household trouble. Be sympathetic for a moment, offer a contact if you have a good one, then move on.` }]);
LINES.unshift(['staff', /\b(cook|maid|driver|nanny|gardener|helper|watchman|servant)\b.*\b(left|gone|quit|sick|leave|absent|away|late)\b/i, { r: [`Oh no, that turns the whole house upside down.`, `Ah, and good people are so hard to replace.`], q: [`Are you managing in the meantime?`, `Had they been with you long?`] }]);
/* When no saved line fits, stay short and neutral. Never pull in an unrelated topic. */
const saidFirst = said, vague = /^(small|talk\w*|works?|working|thing|things|people|keep|move|moving|buying|good|first|cook)$/;
said = q => {
  const words = toks(q).filter(w => !vague.test(w)).join(' ');
  if (LINES.some(l => l[1].test(q)) || glossOf(q).length) { const r = saidFirst(q); if (r.topic && !named(r.topic, words)) r.topic = null; return r; }
  sense(q); const x = setTopic(q).find(y => named(y, words)), a = x && [...(x.asks || []), x.ask].filter(Boolean).map(unq).find(v => !T.used.has(v)); if (a) T.used.add(a);
  return { mode: 'said', say: a || choose([`Oh, I see. What happened?`, `Is that so? Do go on.`, `I see. How are you finding it?`, `Really? How did that come about?`], q), alts: [], topic: x, weak: !x };
};
