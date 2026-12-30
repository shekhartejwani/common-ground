/* Live chat. gemini.js writes the replies when it is connected. Otherwise, or offline, mind.js picks from the saved lines. */
const T = { turns: [], topics: [], used: new Set(), set: false, busy: 0 };
const pickNew = a => { const f = a.filter(x => !T.used.has(x)), p = f.length ? f : a, v = p[Math.floor(Math.random() * p.length)]; T.used.add(v); return v; };
const SMALLW = new Set('a an the to of in on at is it and or but so just very really with for from by as that this there then i we you they he she my our your was were am are be been do did have has had not no yes'.split(' '));
/* every fact in the lessons, one line each */
let FACTS = null;
function facts4(text, n = 3) {
  if (!FACTS) FACTS = CARDS.filter(x => x.s !== 'convo' && x.s !== 'skills').flatMap(x => [...x.b.split(/(?<=\.) /), ...(x.k || []), ...(x.flow || []), ...(x.pains || []).map(p => p[0] + '. What may help: ' + p[1]), ...(x.fit || []).map(p => p.join(': ')), ...(x.spec || []).map(p => p.join(': ')), x.story].filter(Boolean).map(f => ({ f, id: x.id, w: new Set(toks(f + ' ' + x.t).map(stem)) })));
  const W = [...new Set(toks(text).filter(t => !STOP.has(t) && !SMALLW.has(t) && t.length > 1).map(stem))]; if (!W.length) return [];
  const dfw = {}; for (const w of W) dfw[w] = FACTS.reduce((s, f) => s + f.w.has(w), 0);
  return FACTS.map(f => { let s = 0, n = 0; for (const w of W) if (f.w.has(w)) { n++; s += Math.log(FACTS.length / dfw[w]); } return { f, s, ok: W.length === 1 || n >= Math.max(2, W.length * .6) }; }).filter(r => r.ok && r.s > 4.2).sort((a, b) => b.s - a.s).slice(0, n).map(r => r.f);
}
function setTopic(q, peek) {
  const ind = industry(q), t = toks(q).filter(w => !STOP.has(w)).map(stem);
  const p = plan(q), hit = p ? p.r.filter(x => { const d = IDX.find(i => i.x === x); return [...t, ...toks(q).flatMap(w => toks(SYN[w] || '')).map(stem)].some(w => d.t.has(w)); }) : [];
  const n = uniq([...(ind ? [ind] : []), ...hit.filter(x => x.s !== 'convo' && x.s !== 'skills')]).slice(0, 3);
  if (n.length && !peek) T.topics = uniq([...n, ...T.topics]).slice(0, 5);
  return n;
}

/* ---------- view ---------- */
const WHOSE = { said: 'They said', info: 'You asked', craft: 'You asked', scene: 'You are meeting', again: 'You asked', hi: 'You' };
/* Directions the talk could take, from Gemini or from the saved ideas: [idea, example] */
const LEAD = { sad: 'Be kind first', happy: 'Share the moment', curious: 'Follow the detail', calm: 'A simple reply' }, WAY = { Lighter: 'Keep it light', Deeper: 'Go a little deeper', Or: 'Another way', And: 'Then ask', 'Then ask': 'Then ask', Later: 'For later', 'Or ask': 'Or ask' };
const waysOf = t => t.ai ? t.ai.ways : [...(t.r.say ? [[t.r.mode === 'scene' ? 'Open with' : t.r.mode === 'said' ? LEAD[moodOf({ ...t, wait: 0 })] : 'Use it like this', t.r.say]] : []), ...(t.r.alts || []).map(a => [WAY[a[0]] || a[0], a[1]])];
const knowOf = t => t.ai ? t.ai.know : t.r.mode === 'said' && !t.r.safe && !S.sad ? glossOf(t.q).find(g => g[2] && !T.turns.slice(0, t.n).some(x => g[1].test(x.q)))?.[2] || '' : '';
function turnHTML(t) {
  const r = t.r, a = t.ai, tell = a ? a.tell : r.tell, ways = waysOf(t), know = knowOf(t), last = t.n === T.turns.length - 1, w = t.wiki, hold = t.wait && !a, link = r.topic && (!a || named(r.topic, t.q)) ? r.topic : null, tip = a ? a.care : r.tip;
  return `<p class="them"><b>${WHOSE[t.as]}${last && ['said', 'info', 'craft', 'hi'].includes(t.as) ? ` <button class="flip" data-n="${t.n}">${t.as === 'said' ? 'No, I am asking you' : 'No, they said it'}</button>` : ''}</b>${esc(t.q)}</p><div class="rep">${face(guide(), (last ? 'on now' : 'mini') + ' mood-' + moodOf(t))}<div class="next">${hold ? '<p class="dots" role="status" aria-label="Thinking"><i></i><i></i><i></i></p></div></div>' : `
  ${tell && (a || !(w && w.i && r.miss)) ? `<p class="tell">${esc(tell)}</p>` : ''}${w?.i && !a ? `<p class="tell">${esc(w.i)}</p>${w.f[0] ? `<p class="tell">${esc(w.f[0])}</p>` : ''}` : ''}${ways.length ? `<p class="cue">Ways to keep it going</p><ul class="ways">${ways.map(x => `<li><b>${esc(x[0])}</b>${x[1] ? `<span>${esc(/^\(/.test(x[1]) ? x[1] : '\u201c' + x[1] + '\u201d')}</span>` : ''}</li>`).join('')}</ul>` : ''}
  ${know ? `<p class="know"><b>Worth knowing</b>${esc(know)}</p>` : ''}${tip ? `<p class="careful">${esc(tip)}</p>` : ''}
  ${w === 1 ? '<p class="mut sm" role="status">Looking it up…</p>' : w === 0 && r.miss && !r.topic && !a ? `<p class="mut sm">${navigator.onLine ? 'I found nothing reliable online. Try fewer words.' : 'You are offline, so I could not look it up.'}</p>` : w?.i ? `<details><summary>More, and where this comes from</summary>${wikiHTML(w)}</details>` : ''}
  ${t.note ? `<p class="mut sm">${esc(t.note)}</p>` : ''}
  ${last || link ? `<div class="acts">${last && ways.length ? `<button class="lnk more" data-n="${t.n}">More ideas</button>` : ''}${last && !inClaude && !t.r.safe && !gemKey() ? `<button class="lnk app" data-n="${t.n}">Open on Gemini's website</button>` : ''}${link ? `<a href="#c-${link.id}">Read: ${esc(link.t)}</a>` : ''}</div>` : ''}</div></div>`}`;
}
function drawTurn(t) { const el = $('#t' + t.n); if (el) { const o = [...el.querySelectorAll('details')].map(d => d.open); el.innerHTML = turnHTML(t); el.querySelectorAll('details').forEach((d, i) => { if (o[i]) d.open = true; }); } }
async function look(t, extra) {
  if (t.wiki === 1) return; t.wiki = 1; drawTurn(t); const q = t.q.replace(R_INFO, ' ').trim() || t.q; let w = null; try { w = await lookup(q); } catch { } if (!w && navigator.onLine && !inClaude) try { w = await without(q); } catch { }
  t.wiki = w || 0; if (w && t.r.miss && !extra) t.r.say = unq(w.a[Math.floor(Math.random() * 2)]); drawTurn(t); if (!w) return; speak();
  if (!w.x && navigator.onLine && !inClaude) { try { w.x = await moreFrom(w.t, w.d); const all = store.get('wiki', {}), k = Object.keys(all).find(k => all[k].t === w.t); if (k) { all[k].x = w.x; store.set('wiki', all); } } catch { } drawTurn(t); }
}
/* These two always use the checked wording, never an AI */
const FIXED = ['low', 'secret'];
function answer(t, again) {
  const hard = !/^(what|how|explain)\b/i.test(t.q) && FIXED.includes(LINES.find(l => l[1].test(t.q))?.[0]); if (hard) t.as = 'said';
  t.ai = null; t.note = ''; t.r = think(t.match || t.q, t.as); drawTurn(t); const tp = $('#topic'); if (tp) tp.textContent = T.topics[0] ? 'Topic: ' + T.topics[0].t : '';
  const need = !inClaude && t.r.miss && (t.as === 'info' || t.as === 'scene');
  if (!hard && (aiOn() || inClaude)) aiTurn(t, again).then(() => { if (need && !t.wiki && navigator.onLine) look(t, 1); }); else if (need) look(t);
}
function sendTurn(text, force, match) {
  text = text.trim(); if (!text) return; const t = { n: T.turns.length, q: text, match, fixed: !!(force && match) }; t.as = force && (T.turns.length || match) ? force : readAs(text); t.r = { mode: t.as, alts: [] };
  T.turns.push(t); $('#hello')?.remove(); const tp = $('.top'); if (tp) tp.hidden = false; $('.qk').hidden = false; if (t.n) drawTurn(T.turns[t.n - 1]);
  $('#log').insertAdjacentHTML('beforeend', `<div class="turn" id="t${t.n}"></div>`); answer(t);
  $('#tq').value = ''; $('#tq').placeholder = 'What did they say? Or ask me anything'; $('#t' + t.n).scrollIntoView({ block: 'start' });
  document.querySelectorAll('.face.on').forEach(f => { if (!f.closest('#t' + t.n)) f.classList.remove('on'); }); speak(talkFor(t));
}
const QUICK = [['They went quiet', 'went quiet'], ['They laughed', 'laugh'], ['They asked about other clients', 'other clients'], ['They are upset', 'i am upset'], ['Time to finish', 'have to go']];
function talkView() {
  const g = guide(), h = new Date().getHours();
  main.innerHTML = `<div class="wrap chat"><div id="log" aria-live="polite">${T.turns.length ? `<div class="row top"><p class="mut sm" id="topic">${T.topics[0] ? 'Topic: ' + esc(T.topics[0].t) : ''}</p><button class="btn2" id="tn">New chat</button></div>` + T.turns.map(t => `<div class="turn" id="t${t.n}">${turnHTML(t)}</div>`).join('') : `<div id="hello"><div class="stage"><button type="button" class="hi" aria-label="${GUIDES[g].name}. Tap to see an expression">${face(g, 'on big mood-happy')}</button></div><div class="panel"><p class="mut">${h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}, I am ${GUIDES[g].name}.</p><h1 class="ch">Who are you meeting today?</h1><p>I help you keep the conversation going. Tell me about them, type what they just said, or ask me anything. I give you ideas, and you say them your way.</p>${inClaude || gemKey() ? '' : '<p><button class="btn" id="togem">Bring Gemini into this app</button></p>'}<div class="pick">${['Coal exporter who wants to expand', 'She wears a Cartier watch', 'His son is going to study in London', 'How do I start with a quiet client?', 'What is a family office?'].map(e => `<button class="btn2 st">${e}</button>`).join('')}</div><div class="row who"><span class="mut sm">Your guide</span>${Object.keys(GUIDES).map(k => `<button type="button" class="gbtn" data-g="${k}" aria-pressed="${k === g}">${face(k, 'mini')}<span>${GUIDES[k].name}</span></button>`).join('')}</div></div></div><div class="row top" hidden><p class="mut sm" id="topic"></p><button class="btn2" id="tn">New chat</button></div>`}</div><div id="aibar"></div></div>
  <form class="say" id="tf"><div class="wrap"><div class="qk" ${T.turns.length ? '' : 'hidden'}>${QUICK.map((k, i) => `<button type="button" class="btn2" data-q="${i}">${k[0]}</button>`).join('')}</div><div class="in"><label for="tq" hidden>What they said, or your question</label><input type="text" id="tq" autocomplete="off" placeholder="${T.turns.length ? 'What did they say? Or ask me anything' : 'A client, their words, or a question'}"><button class="btn">Send</button></div></div></form>`;
  main.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { store.set('guide', b.dataset.g); talkView(); });
  const hb = $('.hi'), hf = hb?.firstElementChild, seq = ['curious', 'think', 'sad', 'happy', 'calm']; let si = 0; if (hb) { hb.onclick = () => setMood(hf, seq[si++ % 5]); setTimeout(() => { if (!si) setMood(hf, 'calm'); }, 5000); }
  const tg = $('#togem'); if (tg) tg.onclick = () => { $('.gem')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  $('#log').onclick = e => { const b = e.target.closest('.flip,.more,.app'); if (!b) return; const t = T.turns[b.dataset.n]; if (b.classList.contains('app')) return openApp(t, b); if (b.classList.contains('flip')) { t.as = t.as === 'said' ? (R_CRAFT.some(r => r.test(t.q)) ? 'craft' : 'info') : 'said'; t.wiki = undefined; t.fixed = true; } answer(t, b.classList.contains('more') ? waysOf(t).map(w => w[0] + ': ' + w[1]).join(' | ') : ''); };
  $('#tf').onsubmit = e => { e.preventDefault(); sendTurn($('#tq').value); };
  main.querySelectorAll('.st').forEach(b => b.onclick = () => sendTurn(b.textContent));
  main.querySelectorAll('[data-q]').forEach(b => b.onclick = () => sendTurn(QUICK[b.dataset.q][0], 'said', QUICK[b.dataset.q][1]));
  $('#tn').onclick = () => { Object.assign(T, { turns: [], topics: [], used: new Set(), set: false }); resetMind(); T.busy++; talkView(); scrollTo(0, 0); };
  drawAI(); if (!T.turns.length) speak(2200); if (T.turns.length) $('#t' + (T.turns.length - 1)).scrollIntoView({ block: 'start' });
}
