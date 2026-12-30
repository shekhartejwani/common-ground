/* Live chat. With a free Google Gemini key, Gemini writes the replies. Without one, or offline, mind.js picks from the saved lines. */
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

/* ---------- Google Gemini: the key is pasted by the user and stays in this browser ---------- */
const GEM = 'https://generativelanguage.googleapis.com/v1beta/', gemKey = () => inClaude ? '' : store.get('gem', '');
const gemCall = async (path, body, key = gemKey()) => {
  const r = await fetch(GEM + path, { method: body ? 'POST' : 'GET', headers: { 'x-goog-api-key': key, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(20000) });
  const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(Error(d.error?.message || 'error'), { code: r.status, bad: /API_KEY_INVALID|API key not valid/i.test(JSON.stringify(d)) }); return d;
};
/* Google renames its models often, so ask which ones this key can use and keep the best quick ones */
async function gemModels(key) {
  const d = await gemCall('models?pageSize=200', null, key), v = n => +(n.match(/gemini-(\d+(\.\d+)?)/)?.[1] || 0);
  const all = d.models.filter(m => m.supportedGenerationMethods?.includes('generateContent')).map(m => m.name.replace('models/', '')).filter(n => /^gemini-.*flash/.test(n) && !/image|tts|audio|live|embed|native|computer|robot|exp/.test(n));
  const rank = l => l.sort((a, b) => v(b) - v(a) || a.length - b.length), full = rank(all.filter(n => !/lite|latest/.test(n))), lite = rank(all.filter(n => /lite/.test(n) && !/latest/.test(n)));
  const list = [...new Set([...full.slice(0, 2), ...lite.slice(0, 2), ...all.filter(n => /latest/.test(n)), ...full.slice(2, 4)])].slice(0, 6); if (!list.length) throw Error('no model'); return list;
}
const VOICE = `You are the private coach of an Indian private banker. He sits with a wealthy client and types short notes to you on his phone. He is polite, modest and new to luxury and finance.

FIRST decide who is speaking in his note:
- "client": the client's own words, or what the client did. ("The laundry is not working", "we want to open in Vietnam", "she laughed")
- "banker": he is asking you something, or wants help with wording. ("what is a hedge fund", "pudina and hajma goli", "should I mention it at the end?")
- "meeting": he is telling you whom he is about to meet.
Use the conversation so far to decide. If he corrected you, follow the correction.

THEN help him.
If "client": in "say", write exactly what he could say next, word for word. Understand what the client really means and answer that, as a well-mannered, warm, educated Indian gentleman would in polished, natural spoken English. One or two sentences. Often a simple, human remark is better than a question. If you ask, ask only one thing, and make it follow from what was said. In "other", give a second version that takes a different direction. Leave "answer" empty.
If "banker": in "answer", reply to him directly like a knowledgeable friend, in one to five plain sentences. Explain unusual words. In "say", add one line for the client only if it helps.
If "meeting": in "answer", two or three sentences on what matters to such a person. In "say", a natural first line. In "other", another.

HOW IT MUST SOUND: like a real person talking, never like a script, a therapist or a customer-service desk. Vary the openings. Use contractions. Never use: "That sounds", "I understand", "I'm sorry to hear", "That's interesting", "I appreciate", "What was that like", "How does that make you feel", "Tell me more about". Do not repeat the client's words back. Do not flatter. Do not praise ordinary things.
Examples of the right sound:
Client: "The laundry is not working." -> "Oh, what a nuisance, and in this humidity. Is someone coming to look at it?"
Client: "I ate some chaat and my stomach is upset." -> "Oh dear. It's always the delicious ones, isn't it? Shall we keep this short so you can rest?"
Client: "My father started this in 1985." -> "1985! Nobody would have given him a loan in those days. How on earth did he manage it?"
Client: "Ship was late again." -> "Again? Your buyer must be losing patience by now."

LIMITS: Never promise or predict returns, and never recommend a specific investment, product or medicine. If the client asks for one, he should say gracefully that he would like to understand more first and will come back properly. Never mention or hint at other clients. Stay neutral on politics and religion. Never help hide money or avoid tax. Do not make up facts, prices, dates, or experiences the banker has not had. If you are not sure of a fact, say so in "answer". With death, illness or distress be brief, gentle and leave business out. If anyone may be thinking of ending their life, tell the banker to ask directly, stay with them, and call Tele-MANAS on 14416 or 112.
In "careful", add one short warning only if there is a real risk of offence, a rule being broken, or harm. Otherwise leave it empty.
In "mood", choose the expression a kind listener would have: "happy", "sad" (also for worry or trouble), "curious" or "calm".`;
const SHAPE = { type: 'OBJECT', properties: { speaker: { type: 'STRING', enum: ['client', 'banker', 'meeting'] }, answer: { type: 'STRING' }, say: { type: 'STRING' }, other: { type: 'STRING' }, careful: { type: 'STRING' }, mood: { type: 'STRING', enum: ['happy', 'sad', 'curious', 'calm'] } }, required: ['speaker', 'answer', 'say', 'other', 'careful', 'mood'] };
const AS = { client: 'said', banker: 'info', meeting: 'scene' }, WHO = { said: 'client', info: 'banker', craft: 'banker', again: 'banker', scene: 'meeting', hi: 'banker' };
const clean1 = s => String(s || '').trim().replace(/^["“](.*)["”]$/s, '$1');
const past = turn => T.turns.slice(0, turn.n).slice(-10).map(t => [`[${WHO[t.as]}] ${t.q}`, JSON.stringify({ speaker: WHO[t.as], answer: t.ai?.tell || t.r.tell || '', say: t.ai?.say || t.r.say || '', other: '', careful: '' })]);
function note4(turn, again) {
  const notes = uniq([turn.r.topic, turn.r.weak ? null : T.topics[0]].filter(Boolean)).slice(0, 2).map(x => `${x.t}: ${two(x)}`).concat(turn.wiki?.i ? [`${turn.wiki.t}: ${turn.wiki.i} ${turn.wiki.f.join(' ')}`] : []).join('\n').slice(0, 2500);
  return `${turn.fixed ? `[${WHO[turn.as]}, he confirmed this] ` : ''}${turn.q}${again ? `\n\n(He did not like: "${again}". Give something clearly different in wording and direction.)` : ''}${notes ? `\n\n(Notes from his own lessons. Use them only if they fit, and ignore them otherwise:\n${notes})` : ''}`;
}
const readJSON = s => { const o = JSON.parse(String(s).replace(/^[^{]*/, '').replace(/[^}]*$/, '')); if (!o.say && !o.answer) throw Error('empty'); return o; };
async function askGemini(turn, again) {
  const talk = [...past(turn).flatMap(p => [{ role: 'user', parts: [{ text: p[0] }] }, { role: 'model', parts: [{ text: p[1] }] }]), { role: 'user', parts: [{ text: note4(turn, again) }] }];
  const body = t => ({ systemInstruction: { parts: [{ text: VOICE }] }, contents: talk, generationConfig: { temperature: 1, maxOutputTokens: 3000, responseMimeType: 'application/json', responseSchema: SHAPE, ...(t ? { thinkingConfig: { thinkingLevel: 'low' } } : {}) } });
  const go = async m => { const p = `models/${m}:generateContent`; try { return await gemCall(p, body(/gemini-([3-9]|\d\d)/.test(m))); } catch (e) { if (e.code === 400 && !e.bad) return gemCall(p, body(false)); throw e; } };
  let last; for (const m of store.get('gemm', [])) try { const d = await go(m); return readJSON((d.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('')); } catch (e) { last = e; if (e.bad || e.code === 403 || e.name === 'TimeoutError' || e instanceof TypeError) break; }
  throw last || Error('no model');
}
/* Only for the private copy inside claude.ai, where the page may not call Google */
async function askHost(turn, again) {
  await ready; if (!sample) throw Error('no host'); const r = await sample(`${VOICE}\n\nReply only with JSON: {"speaker":"","answer":"","say":"","other":"","careful":"","mood":"calm"}\n\n${past(turn).map(p => 'NOTE: ' + p[0] + '\nREPLY: ' + p[1]).join('\n')}\nNOTE: ${note4(turn, again)}\nREPLY:`, { cache: false }); return readJSON(r.text);
}
const aiOn = () => inClaude ? !!sample : !!gemKey();
const talkFor = t => Math.min(4500, 900 + ((t.ai?.say || t.ai?.tell || t.r.say || t.r.tell || '').length) * 22);
async function aiTurn(turn, again) {
  T.busy++; turn.wait = true; turn.note = ''; turn.ai = null; drawTurn(turn);
  try {
    const o = await (inClaude ? askHost : askGemini)(turn, again); if (!T.turns.includes(turn)) return;
    if (!turn.fixed && AS[o.speaker] && WHO[turn.as] !== o.speaker) turn.as = AS[o.speaker]; S.last = { q: turn.q, mode: turn.as === 'again' ? 'said' : turn.as };
    turn.ai = { tell: clean1(o.answer), say: clean1(o.say), or: clean1(o.other), care: clean1(o.careful), mood: o.mood };
  } catch (e) { turn.note = inClaude ? '' : e.bad || e.code === 403 ? 'Google did not accept the key, so this is a saved line. Disconnect below and paste a new key.' : e.code === 429 ? 'The free Gemini limit is used up for now, so this is a saved line. It resets every day.' : navigator.onLine ? 'Gemini did not answer in time, so this is a saved line.' : 'You are offline, so this is a saved line.'; }
  turn.wait = false; drawTurn(turn); speak(talkFor(turn));
}
async function saveKey(k) {
  const el = $('#gemsay'); k = k.trim(); if (!k) return; el.textContent = 'Checking the key with Google…';
  try { const m = await gemModels(k); store.set('gem', k); store.set('gemm', m); if (T.turns.length) drawAI(); else talkView(); } catch (e) { el.textContent = e.bad ? 'Google says this key is not valid. Copy it again, all of it, without spaces.' : e.code === 403 ? 'Google refused this key. Create a new one in AI Studio and try that.' : navigator.onLine ? 'Could not reach Google just now. Please try again in a minute.' : 'You are offline. Connect to the internet first.'; }
}
function drawAI() {
  const el = $('#aibar'); if (!el) return; if (inClaude) { el.innerHTML = ''; return; }
  if (gemKey()) { el.innerHTML = '<p class="mut sm">Replies are written by Google Gemini. Leave out names, account numbers and anything confidential, because Google may use free-plan text to improve its products. <button class="lnk" id="gemx">Disconnect</button></p>'; $('#gemx').onclick = () => { store.set('gem', ''); store.set('gemm', []); drawAI(); }; return; }
  el.innerHTML = `<section class="gem"><h2>Get natural replies</h2><p>Right now I can only choose from saved lines. Connect Google Gemini, which is free, and I can answer anything properly.</p><ol><li>Open <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a> and sign in with Google.</li><li>Press <b>Create API key</b>, then copy the key.</li><li>Paste it here.</li></ol><form id="gemf"><label for="gemk" hidden>Gemini key</label><input type="password" id="gemk" autocomplete="off" placeholder="Paste the key"><button class="btn">Connect</button></form><p class="mut sm" id="gemsay" role="status">The key stays in this browser and goes only to Google. Do not add a payment card, and it stays free. Never type client names or account details.</p></section>`;
  $('#gemf').onsubmit = e => { e.preventDefault(); saveKey($('#gemk').value); };
}

/* ---------- view ---------- */
const WHOSE = { said: 'They said', info: 'You asked', craft: 'You asked', scene: 'You are meeting', again: 'You asked', hi: 'You' };
const line = s => `<p class="q">${esc(s.startsWith('(') ? s : '“' + s + '”')}</p>`;
function turnHTML(t) {
  const r = t.r, a = t.ai, tell = a ? a.tell : r.tell, say = a ? a.say : r.say, alts = a ? (a.or ? [['Or', a.or]] : []) : r.alts || [], last = t.n === T.turns.length - 1, w = t.wiki, hold = t.wait && !a, link = r.topic && (!a || named(r.topic, t.q)) ? r.topic : null, tip = a ? a.care : r.tip;
  return `<p class="them"><b>${WHOSE[t.as]}${last && ['said', 'info', 'craft', 'hi'].includes(t.as) ? ` <button class="flip" data-n="${t.n}">${t.as === 'said' ? 'No, I am asking you' : 'No, they said it'}</button>` : ''}</b>${esc(t.q)}</p><div class="rep">${face(guide(), (last ? 'on now' : 'mini') + ' mood-' + moodOf(t))}<div class="next">${hold ? '<p class="dots" role="status" aria-label="Thinking"><i></i><i></i><i></i></p></div></div>' : `
  ${tell && (a || !(w && w.i && r.miss)) ? `<p class="tell">${esc(tell)}</p>` : ''}${w?.i && !a ? `<p class="tell">${esc(w.i)}</p>${w.f[0] ? `<p class="tell">${esc(w.f[0])}</p>` : ''}` : ''}${say ? (tell || (w?.i && !a) ? '<p class="cue">You could say</p>' : '') + line(say) : ''}
  ${alts.map(x => `<p class="alt"><b>${esc(x[0])}</b>${esc(x[1])}</p>`).join('')}${tip ? `<p class="careful">${esc(tip)}</p>` : ''}
  ${w === 1 ? '<p class="mut sm" role="status">Looking it up…</p>' : w === 0 && r.miss && !r.topic && !a ? `<p class="mut sm">${navigator.onLine ? 'I found nothing reliable online. Try fewer words.' : 'You are offline, so I could not look it up.'}</p>` : w?.i ? `<details><summary>More, and where this comes from</summary>${wikiHTML(w)}</details>` : ''}
  ${t.note ? `<p class="mut sm">${esc(t.note)}</p>` : ''}
  ${last || link ? `<div class="acts">${last && say && r.mode !== 'hi' ? `<button class="lnk more" data-n="${t.n}">Another line</button>` : ''}${link ? `<a href="#c-${link.id}">Read: ${esc(link.t)}</a>` : ''}</div>` : ''}</div></div>`}`;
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
  main.innerHTML = `<div class="wrap chat"><div id="log" aria-live="polite">${T.turns.length ? `<div class="row top"><p class="mut sm" id="topic">${T.topics[0] ? 'Topic: ' + esc(T.topics[0].t) : ''}</p><button class="btn2" id="tn">New chat</button></div>` + T.turns.map(t => `<div class="turn" id="t${t.n}">${turnHTML(t)}</div>`).join('') : `<div id="hello"><div class="stage"><button type="button" class="hi" aria-label="${GUIDES[g].name}. Tap to see an expression">${face(g, 'on big mood-happy')}</button></div><div class="panel"><p class="mut">${h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}, I am ${GUIDES[g].name}.</p><h1 class="ch">Who are you meeting today?</h1><p>Tell me about them, type what they just said, or ask me anything. I will work out which it is.</p>${inClaude || gemKey() ? '' : '<p><button class="btn" id="togem">Connect the free AI for natural replies</button></p>'}<div class="pick">${['Coal exporter who wants to expand', 'She wears a Cartier watch', 'His son is going to study in London', 'How do I start with a quiet client?', 'What is a family office?'].map(e => `<button class="btn2 st">${e}</button>`).join('')}</div><div class="row who"><span class="mut sm">Your guide</span>${Object.keys(GUIDES).map(k => `<button type="button" class="gbtn" data-g="${k}" aria-pressed="${k === g}">${face(k, 'mini')}<span>${GUIDES[k].name}</span></button>`).join('')}</div></div></div><div class="row top" hidden><p class="mut sm" id="topic"></p><button class="btn2" id="tn">New chat</button></div>`}</div><div id="aibar"></div></div>
  <form class="say" id="tf"><div class="wrap"><div class="qk" ${T.turns.length ? '' : 'hidden'}>${QUICK.map((k, i) => `<button type="button" class="btn2" data-q="${i}">${k[0]}</button>`).join('')}</div><div class="in"><label for="tq" hidden>What they said, or your question</label><input type="text" id="tq" autocomplete="off" placeholder="${T.turns.length ? 'What did they say? Or ask me anything' : 'A client, their words, or a question'}"><button class="btn">Send</button></div></div></form>`;
  main.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { store.set('guide', b.dataset.g); talkView(); });
  const hb = $('.hi'), hf = hb?.firstElementChild, seq = ['curious', 'think', 'sad', 'happy', 'calm']; let si = 0; if (hb) { hb.onclick = () => setMood(hf, seq[si++ % 5]); setTimeout(() => { if (!si) setMood(hf, 'calm'); }, 5000); }
  const tg = $('#togem'); if (tg) tg.onclick = () => { $('.gem')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); $('#gemk')?.focus({ preventScroll: true }); };
  $('#log').onclick = e => { const b = e.target.closest('.flip,.more'); if (!b) return; const t = T.turns[b.dataset.n]; if (b.classList.contains('flip')) { t.as = t.as === 'said' ? (R_CRAFT.some(r => r.test(t.q)) ? 'craft' : 'info') : 'said'; t.wiki = undefined; t.fixed = true; } answer(t, b.classList.contains('more') ? t.ai?.say || t.r.say : ''); };
  $('#tf').onsubmit = e => { e.preventDefault(); sendTurn($('#tq').value); };
  main.querySelectorAll('.st').forEach(b => b.onclick = () => sendTurn(b.textContent));
  main.querySelectorAll('[data-q]').forEach(b => b.onclick = () => sendTurn(QUICK[b.dataset.q][0], 'said', QUICK[b.dataset.q][1]));
  $('#tn').onclick = () => { Object.assign(T, { turns: [], topics: [], used: new Set(), set: false }); resetMind(); T.busy++; talkView(); scrollTo(0, 0); };
  drawAI(); if (!T.turns.length) speak(2200); if (T.turns.length) $('#t' + (T.turns.length - 1)).scrollIntoView({ block: 'start' });
}
