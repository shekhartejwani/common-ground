/* Live chat: shows the replies from mind.js, looks things up online, and can use a free AI that runs on the device. */
const WLLM = 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/lib/index.js', MODEL = 'Qwen2.5-1.5B-Instruct';
const T = { turns: [], topics: [], used: new Set(), set: false, busy: 0 };
const AI = { engine: null, nano: null, state: 'off', note: '', pct: 0 };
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

/* ---------- AI (optional, on the device) ---------- */
function aiPrompt(turn) {
  const notes = uniq([turn.r.topic, ...T.topics.slice(0, 1)].filter(Boolean)).map(x => `${x.t}: ${two(x)}`).join('\n').slice(0, 1500), m = turn.r.mode, ask = m === 'info' || m === 'craft';
  const hist = T.turns.slice(0, turn.n).slice(-6).map(t => `${t.r.mode === 'said' ? 'Client' : t.r.mode === 'scene' ? 'Setting' : 'Banker to you'}: ${t.q}\nYou suggested: ${t.ai?.say || t.r.say || t.ai?.tell || t.r.tell}`).join('\n').slice(-1600);
  return [{ role: 'system', content: `You sit beside an Indian private banker during a conversation and whisper to him, like a warm, quick friend who is good with people. He knows little about luxury or finance.
Write the way people really speak: short, specific, a little personal, sometimes playful. React to the exact detail that was said before asking anything, and ask at most one question. Never open two replies the same way. Avoid stock phrases such as "That sounds", "I'm sorry to hear", "favourite place", "happy to chat", "What was it about". Do not explain what the client feels.
Never promise returns, recommend an investment or a medicine, or mention other clients. Stay neutral on politics and religion. Do not invent facts, prices or numbers. With loss or illness, be gentle and brief.` },
  { role: 'user', content: `${notes ? 'Notes you may use:\n' + notes + '\n\n' : ''}${hist ? 'So far:\n' + hist + '\n\n' : ''}${ask ? `He asks YOU: "${turn.q}"\nAnswer him directly.\n\nReply in this form only:\nTELL: your answer, one to four plain sentences\nSAY: one line he could say to the client about it, if that helps` : m === 'scene' ? `He is about to meet: "${turn.q}"\n\nReply in this form only:\nTELL: two sentences on what matters to such a person\nSAY: a natural first line\nOR: a different first line` : `The CLIENT just said: "${turn.q}"\n\nExample. Client: "I ate some chaat and now my stomach is bad." SAY: Oh no, betrayed by chaat! Are you all right to sit here? OR: I hope it was at least a delicious mistake.\n\nReply in this form only:\nSAY: what he says next\nOR: a second option with a different mood`}` }];
}
function parseAI(t) {
  t = String(t).replace(/<think>[\s\S]*?(<\/think>|$)/g, '').replace(/\*\*/g, ''); const o = { tell: '', say: '', or: '' }; let cur = '';
  for (const l of t.split('\n')) { const m = l.match(/^\s*(TELL|SAY|OR)\s*:\s*(.*)$/i); if (m) { cur = m[1].toLowerCase(); o[cur] = m[2]; } else if (l.trim() && cur) o[cur] += ' ' + l.trim(); }
  for (const k in o) o[k] = o[k].trim().replace(/^["“](.*)["”]$/, '$1'); return o;
}
async function gpuOK() { try { const a = navigator.gpu && await navigator.gpu.requestAdapter(); return a ? { f16: a.features.has('shader-f16') } : null; } catch { return null; } }
/* Some browsers carry their own small AI. If this one does, use it: nothing to download. */
async function findNano() { try { if (inClaude || !('LanguageModel' in self)) return; if (await LanguageModel.availability() === 'available') { AI.nano = LanguageModel; AI.state = 'on'; drawAI(); } } catch { } }
async function startAI() {
  if (AI.state === 'loading' || AI.engine) return; AI.state = 'loading'; AI.note = 'Starting'; AI.pct = 0; drawAI();
  try {
    const g = await gpuOK(); if (!g) throw Error('nogpu');
    try { await navigator.storage?.persist?.(); } catch { }
    const L = await import(WLLM);
    AI.engine = await L.CreateMLCEngine(MODEL + (g.f16 ? '-q4f16_1-MLC' : '-q4f32_1-MLC'), { initProgressCallback: p => { AI.pct = Math.round((p.progress || 0) * 100); AI.note = /cache/i.test(p.text) && !/fetch/i.test(p.text) ? 'Loading from this device' : 'Downloading once'; drawAI(); } });
    AI.state = 'on'; store.set('ai', 'big');
  } catch (e) { AI.engine = null; AI.state = 'fail'; AI.note = e?.message === 'nogpu' ? 'This browser cannot run the built-in AI. Try the latest Chrome or Safari on a newer phone or computer. The chat works without it.' : navigator.onLine ? 'The AI did not start. The device may be short of memory or space. Close other apps and try again.' : 'The AI needs internet the first time. The chat works without it.'; }
  drawAI();
}
async function removeAI() { try { AI.engine?.unload?.(); } catch { } AI.engine = null; AI.state = 'off'; store.set('ai', ''); try { for (const k of await caches.keys()) if (/webllm/i.test(k)) await caches.delete(k); } catch { } drawAI(); }
async function askAI(turn) {
  const me = ++T.busy, msgs = aiPrompt(turn), show = t => { if (me !== T.busy) return; const o = parseAI(t); if (o.say || o.tell) { turn.ai = o; drawTurn(turn); } };
  turn.wait = true; drawTurn(turn);
  try {
    if (inClaude) { await ready; if (!sample) throw 0; const res = await sample(msgs[0].content + '\n\n' + msgs[1].content, { cache: false, ...(turn.r.mode === 'info' && canSearch ? { webSearch: true } : {}), onText: ({ text }) => show(text) }); show(res.text); }
    else if (AI.nano) { const s = await AI.nano.create({ initialPrompts: [msgs[0]] }); show(await s.prompt(msgs[1].content)); s.destroy?.(); }
    else if (AI.engine) { try { AI.engine.interruptGenerate(); } catch { } let t = ''; const s = await AI.engine.chat.completions.create({ messages: msgs, stream: true, max_tokens: 180, temperature: .8, top_p: .9 }); for await (const c of s) { t += c.choices[0]?.delta?.content || ''; if (me !== T.busy) break; show(t); } }
  } catch { }
  turn.wait = false; drawTurn(turn);
}
const aiOn = () => inClaude ? !!sample : !!(AI.engine || AI.nano);
function drawAI() {
  const el = $('#aibar'); if (!el) return; if (inClaude) { el.innerHTML = ''; return; }
  el.innerHTML = AI.state === 'on' ? `<p class="mut sm">A free AI on this device is helping with the wording. ${AI.engine ? '<button class="lnk" id="aix">Remove it</button>' : ''}</p>`
    : AI.state === 'loading' ? `<p class="mut sm" role="status">${esc(AI.note)}: ${AI.pct}%. You can already use the chat.</p><div class="bar"><i style="width:${AI.pct}%"></i></div>`
    : `<details class="aiopt"><summary>Add a free AI for more varied wording</summary><p class="mut sm">${AI.state === 'fail' ? esc(AI.note) : 'The chat already works without it. This one downloads once (about 900 MB, so use Wi-Fi), then runs on this device, even offline. Nothing you type leaves the device. It is small, so do not rely on its facts.'}</p><button class="btn2" data-ai="1">Download it</button></details>`;
  el.querySelectorAll('[data-ai]').forEach(b => b.onclick = startAI); if ($('#aix')) $('#aix').onclick = removeAI;
}

/* ---------- view ---------- */
const WHOSE = { said: 'They said', info: 'You asked', craft: 'You asked', scene: 'You are meeting', again: 'You asked', hi: 'You' };
const line = s => `<p class="q">${esc(s.startsWith('(') ? s : '“' + s + '”')}</p>`;
function turnHTML(t) {
  const r = t.r, a = t.ai, tell = a?.tell || (a && r.mode === 'said' ? '' : r.tell), say = a ? a.say : r.say, alts = a ? (a.or ? [['Or', a.or]] : []) : r.alts || [], last = t.n === T.turns.length - 1, w = t.wiki;
  return `<p class="them"><b>${WHOSE[t.as]}${last && ['said', 'info', 'craft', 'hi'].includes(t.as) ? ` <button class="flip" data-n="${t.n}">${t.as === 'said' ? 'No, I am asking you' : 'No, they said it'}</button>` : ''}</b>${esc(t.q)}</p><div class="rep">${face(guide(), last ? 'on mini' : 'mini')}<div class="next">
  ${tell && !(w && w.i && r.miss) ? `<p class="tell">${esc(tell)}</p>` : ''}${w?.i ? `<p class="tell">${esc(w.i)}</p>${w.f[0] ? `<p class="tell">${esc(w.f[0])}</p>` : ''}` : ''}${say ? (tell || w?.i ? '<p class="cue">You could say</p>' : '') + line(say) : ''}
  ${alts.map(x => `<p class="alt"><b>${esc(x[0])}</b>${esc(x[1])}</p>`).join('')}${r.tip ? `<p class="careful">${esc(r.tip)}</p>` : ''}
  ${w === 1 ? '<p class="mut sm" role="status">Looking it up…</p>' : w === 0 && r.miss && !r.topic ? `<p class="mut sm">${navigator.onLine ? 'I found nothing reliable online. Try fewer words.' : 'You are offline, so I could not look it up.'}</p>` : w?.i ? `<details><summary>More, and where this comes from</summary>${wikiHTML(w)}</details>` : ''}
  ${t.wait && !a ? '<p class="mut sm" role="status">Finding better words…</p>' : ''}
  ${last || r.topic ? `<div class="acts">${last && say && r.mode !== 'hi' ? `<button class="lnk more" data-n="${t.n}">Another line</button>` : ''}${r.topic ? `<a href="#c-${r.topic.id}">Read: ${esc(r.topic.t)}</a>` : ''}</div>` : ''}</div></div>`;
}
function drawTurn(t) { const el = $('#t' + t.n); if (el) { const o = [...el.querySelectorAll('details')].map(d => d.open); el.innerHTML = turnHTML(t); el.querySelectorAll('details').forEach((d, i) => { if (o[i]) d.open = true; }); } }
async function look(t) {
  if (t.wiki === 1) return; t.wiki = 1; drawTurn(t); const q = t.q.replace(R_INFO, ' ').trim() || t.q; let w = null; try { w = await lookup(q); } catch { } if (!w && navigator.onLine && !inClaude) try { w = await without(q); } catch { }
  t.wiki = w || 0; if (w && t.r.miss) t.r.say = unq(w.a[Math.floor(Math.random() * 2)]); drawTurn(t); if (!w) return; speak();
  if (!w.x && navigator.onLine && !inClaude) { try { w.x = await moreFrom(w.t, w.d); const all = store.get('wiki', {}), k = Object.keys(all).find(k => all[k].t === w.t); if (k) { all[k].x = w.x; store.set('wiki', all); } } catch { } drawTurn(t); }
}
function answer(t) {
  t.ai = null; t.r = think(t.match || t.q, t.as); drawTurn(t); const tp = $('#topic'); if (tp) tp.textContent = T.topics[0] ? 'Topic: ' + T.topics[0].t : '';
  const go = () => { if (!t.r.safe && t.as !== 'hi' && (aiOn() || (inClaude && !sample))) askAI(t); }, online = !inClaude && t.r.miss && (t.as === 'info' || t.as === 'scene'); online ? look(t).then(() => { if (!t.wiki) go(); }) : go();
}
function sendTurn(text, force, match) {
  text = text.trim(); if (!text) return; const t = { n: T.turns.length, q: text, match }; t.as = force && T.turns.length ? force : force && match ? force : readAs(text); t.r = { mode: t.as, alts: [] };
  T.turns.push(t); $('#hello')?.remove(); const tp = $('.top'); if (tp) tp.hidden = false; $('.qk').hidden = false; if (t.n) drawTurn(T.turns[t.n - 1]);
  $('#log').insertAdjacentHTML('beforeend', `<div class="turn" id="t${t.n}"></div>`); answer(t);
  $('#tq').value = ''; $('#tq').placeholder = 'What did they say? Or ask me anything'; $('#t' + t.n).scrollIntoView({ block: 'start' });
  document.querySelectorAll('.face.on').forEach(f => { if (!f.closest('#t' + t.n)) f.classList.remove('on'); }); speak();
}
const QUICK = [['They went quiet', 'went quiet'], ['They laughed', 'laugh'], ['They asked about other clients', 'other clients'], ['They are upset', 'i am upset'], ['Time to finish', 'have to go']];
function talkView() {
  const g = guide(), nm = GUIDES[g].name, h = new Date().getHours();
  main.innerHTML = `<div class="wrap chat"><div id="log" aria-live="polite">${T.turns.length ? `<div class="row top"><p class="mut sm" id="topic">${T.topics[0] ? 'Topic: ' + esc(T.topics[0].t) : ''}</p><button class="btn2" id="tn">New chat</button></div>` + T.turns.map(t => `<div class="turn" id="t${t.n}">${turnHTML(t)}</div>`).join('') : `<div id="hello"><div class="stage">${face(g, 'on big')}</div><div class="panel"><p class="mut">${h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}, I am ${nm}.</p><h1 class="ch">Who are you meeting today?</h1><p>Tell me about them, type what they just said, or ask me anything. I will work out which it is.</p><div class="pick">${['Coal exporter who wants to expand', 'She wears a Cartier watch', 'His son is going to study in London', 'How do I start with a quiet client?', 'What is a family office?'].map(e => `<button class="btn2 st">${e}</button>`).join('')}</div><div class="row who"><span class="mut sm">Your guide</span>${Object.keys(GUIDES).map(k => `<button class="gbtn" data-g="${k}" aria-pressed="${k === g}" aria-label="Choose ${GUIDES[k].name}">${face(k, 'mini')}<span>${GUIDES[k].name}</span></button>`).join('')}</div></div></div><div class="row top" hidden><p class="mut sm" id="topic"></p><button class="btn2" id="tn">New chat</button></div>`}</div><div id="aibar"></div></div>
  <form class="say" id="tf"><div class="wrap"><div class="qk" ${T.turns.length ? '' : 'hidden'}>${QUICK.map((k, i) => `<button type="button" class="btn2" data-q="${i}">${k[0]}</button>`).join('')}</div><div class="in"><label for="tq" hidden>What they said, or your question</label><input type="text" id="tq" autocomplete="off" placeholder="${T.turns.length ? 'What did they say? Or ask me anything' : 'A client, their words, or a question'}"><button class="btn">Send</button></div></div></form>`;
  main.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { store.set('guide', b.dataset.g); talkView(); speak(); });
  $('#log').onclick = e => { const b = e.target.closest('.flip,.more'); if (!b) return; const t = T.turns[b.dataset.n]; if (b.classList.contains('flip')) { t.as = t.as === 'said' ? (R_CRAFT.some(r => r.test(t.q)) ? 'craft' : 'info') : 'said'; t.wiki = undefined; } answer(t); };
  $('#tf').onsubmit = e => { e.preventDefault(); sendTurn($('#tq').value); };
  main.querySelectorAll('.st').forEach(b => b.onclick = () => sendTurn(b.textContent));
  main.querySelectorAll('[data-q]').forEach(b => b.onclick = () => sendTurn(QUICK[b.dataset.q][0], 'said', QUICK[b.dataset.q][1]));
  $('#tn').onclick = () => { Object.assign(T, { turns: [], topics: [], used: new Set(), set: false }); resetMind(); T.busy++; talkView(); scrollTo(0, 0); };
  drawAI(); if (!T.turns.length) speak(1800); if (T.turns.length) $('#t' + (T.turns.length - 1)).scrollIntoView({ block: 'start' });
  if (inClaude) ready.then(drawAI); else if (AI.state === 'off') { if (store.get('ai', '')) startAI(); else findNano(); }
}
