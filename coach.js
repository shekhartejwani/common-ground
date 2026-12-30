/* Live chat coach: instant offline replies from the saved lessons, plus an AI (Claude inside claude.ai, or a small model inside the browser). */
const WLLM = 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/lib/index.js';
const MODELS = { big: ['Qwen2.5-1.5B-Instruct', 'about 900 MB'] };
const T = { turns: [], topics: [], used: new Set(), set: false, busy: 0 };
const AI = { engine: null, state: 'off', note: '', pct: 0 };
const pickNew = a => { const f = a.find(x => !T.used.has(x)) || a[Math.floor(Math.random() * a.length)]; T.used.add(f); return f; };
const FLIP = { my: 'your', mine: 'yours', our: 'your', ours: 'yours', i: 'you', we: 'you', me: 'you', us: 'you', "i'm": 'you are', "we're": 'you are', am: 'are', was: 'were', your: 'my', you: 'I' };
const SMALLW = new Set('a an the to of in on at is it and or but so just very really with for from by as that this there then i we you they he she my our your was were am are be been do did have has had not no yes'.split(' '));
function echo(t) {
  const w = t.replace(/[^\p{L}\p{N}'%.\- ]/gu, ' ').trim().split(/\s+/).filter(Boolean); let s = w.slice(-4);
  while (s.length > 1 && SMALLW.has(s[0].toLowerCase()) && !/^(my|our)$/i.test(s[0])) s.shift();
  while (s.length > 1 && SMALLW.has(s[s.length - 1].toLowerCase())) s.pop();
  s = s.map(x => FLIP[x.toLowerCase()] || x).join(' ').replace(/\.$/, '');
  return s && s.length < 40 ? s[0].toUpperCase() + s.slice(1) : '';
}
/* every fact in the lessons, one line each */
let FACTS = null;
function facts4(text, n = 3) {
  if (!FACTS) FACTS = CARDS.filter(x => x.s !== 'convo').flatMap(x => [...x.b.split(/(?<=\.) /), ...(x.k || []), ...(x.flow || []), ...(x.pains || []).map(p => p[0] + '. What may help: ' + p[1]), ...(x.fit || []).map(p => p.join(': ')), ...(x.spec || []).map(p => p.join(': ')), x.story, x.care].filter(Boolean).map(f => ({ f, id: x.id, w: new Set(toks(f + ' ' + x.t).map(stem)) })));
  const W = [...new Set(toks(text).filter(t => !STOP.has(t) && !SMALLW.has(t) && t.length > 1).map(stem))]; if (!W.length) return [];
  const dfw = {}; for (const w of W) dfw[w] = FACTS.reduce((s, f) => s + f.w.has(w), 0);
  const top = new Set(T.topics.map(x => x.id));
  return FACTS.map(f => { let s = 0, n = 0; for (const w of W) if (f.w.has(w)) { n++; s += Math.log(FACTS.length / dfw[w]); } const on = top.has(f.id); return { f, s: s && s + (on ? 2 : 0), ok: on || W.length === 1 || n >= Math.max(2, W.length * .6) }; }).filter(r => r.ok && r.s > 4.2).sort((a, b) => b.s - a.s).slice(0, n).map(r => r.f);
}
const RULES = [
 ['loss', /passed away|\bdied\b|\bdeath\b|funeral|cancer|in hospital|very ill|\bsick\b|divorc|separated|miscarr/i,
  ['"I am so sorry. We can leave the business for another day."', '"Thank you for telling me. Please take all the time you need."'], ['"How is the family coping?"', '"Is there anything practical I can take off your hands this week?"'], 'Do not sell anything today. Do not ask for details. Send a short, warm message tomorrow.'],
 ['others', /other (clients|people|customers|investors)|what (is|are) (everyone|everybody|others)|who else/i,
  ['"I never discuss other clients, but I can tell you what the published surveys show."'], ['"What have you been hearing yourself?"', '"Would you like to see where you stand against those surveys, privately?"'], 'Never name or hint at another client, even with a smile.'],
 ['advice', /should i (buy|sell|invest|put)|guarante|risk.?free|best (fund|stock|share|investment|return)|which (stock|fund|share)|assured|double my/i,
  ['"I would rather give you the right answer than a fast one. May I first understand what this money is for?"', '"Nobody can promise a return, and I would worry about anyone who does."'], ['"When would you need this money back?"', '"If it fell 20% next year, what would you want to do?"'], 'Never promise a return. Do not recommend a specific investment on the spot.'],
 ['fee', /commission|your fee|your charges|how do you (make|earn)|hidden (cost|charge)/i,
  ['"That is a fair question. I will send you every cost on one page, including what we earn."'], ['"Which charge surprised you most with your current bank?"'], 'Answer openly. Hiding a fee destroys trust.'],
 ['politics', /\bmodi\b|\btrump\b|this government|the government is|election|\bbjp\b|congress|politic|prime minister|left.?wing|right.?wing/i,
  ['"In my job I hear every side, so I keep mine at home. What has affected you most?"'], ['"Does it change where you want to hold assets?"', '"Is it the business or the family that feels it more?"'], 'Do not agree or disagree. Turn it into a planning question.'],
 ['angry', /complain|angry|upset|disappoint|terrible|nobody (called|replied|answered)|waste of time|bad service|fed up/i,
  ['"You are right to be annoyed, and I am sorry. Let me write down exactly what happened."'], ['"What would put this right for you?"', '"May I call you by tomorrow evening with an answer?"'], 'Do not defend or blame a colleague. Listen until they have finished, then promise one thing and do it.'],
 ['bye', /have to (go|leave|run)|another meeting|\bbye\b|running late|wrap up|out of time|let'?s stop/i,
  ['"Thank you, I learnt a lot today. I will send you one short note by tomorrow evening."'], ['"What is the one thing you would like me to come back with?"', '"Is the same time next week convenient?"'], 'Stop on time. One clear next step, no brochure.'],
 ['quiet', /^(yes|no|ok|okay|hmm+|fine|good|maybe|nothing|not really|sure|i see|yeah|yep|nope|nothing much|silence|quiet|they went quiet)\W*$/i,
  ['Count to five in your head first. Then: "May I ask you something different?"', '"I have been asking all the questions! What would you like to know from me?"', '"Let me ask it in a better way."'], ['"What is keeping you busy outside work these days?"', '"What are you most looking forward to this year?"', '"How did you get started in this?"'], 'Short answers mean they are bored, busy or thinking. Change the subject once. If it is still short, offer to finish early.'],
 ['joke', /haha|laugh|joking|lol/i, ['Laugh with them, and wait a moment.', '"I will remember that one."'], ['"Has it always been like that?"', '"Who else in the family has your sense of humour?"'], ''],
 ['question', /\?\s*$|^(what|how|why|when|who|which|where|do you|can you|could you|are you|is it|is there|did you|have you|tell me)\b/i,
  ['"I do not know that well enough to answer on the spot. May I check and reply by tomorrow evening?"', '"Good question. Let me tell you what I know, and what I would check."'], ['"What makes you ask? Is it something you are considering?"', '"Which part matters most to you?"'], 'Use the facts below only if you are comfortable with them. Never invent a number.'],
 ['problem', /problem|issue|delay|\blate\b|stuck|worr|difficult|\bhard\b|loss|losing|pressure|too much|costly|shortage|reject|unpaid|not paid|waiting|demurrage|\bslow\b|blocked|tension|trouble|falling|dropped/i,
  ['"That sounds frustrating. How long has it been going on?"', '"I see. And when that happens, who carries the cost?"', '"Walk me through the last time it happened."'], ['"If that were solved, what would change for you?"', '"What have you already tried?"', '"What does it cost you in a normal month?"'], 'Do not jump to a product. Ask two more questions first.'],
 ['family', /\b(father|mother|dad|mom|mum|papa|wife|husband|son|daughter|brother|sister|grand\w+|children|kids|parents|uncle|family)\b/i,
  ['"That makes it special. Tell me a little about them."', '"You say that with a smile. What are they like?"'], ['"What did they teach you that you still use?"', '"Do they share your interest?"', '"How involved are they in the decisions?"'], 'Ask warmly, once. If they do not go further, neither should you.'],
 ['past', /years? ago|\bsince\b|used to|childhood|when i was|long time|first time|\b(19|20)\d\d\b|started/i,
  ['"What was it like at the beginning?"', '"That is a long journey. What nearly stopped you?"'], ['"Who helped you most in those days?"', '"What would you tell yourself back then?"', '"What has changed the most since?"'], ''],
 ['plan', /expand|\bgrow|planning|\bplan\b|\bwant\b|looking (to|for)|thinking (of|about)|next year|launch|new (office|market|plant|factory|product)|considering|hoping/i,
  ['"That is exciting. What is making this the right moment?"', '"What is stopping you today: money, people, permission or customers?"'], ['"What would the first 90 days look like?"', '"Who needs to agree before you start?"', '"What would make you decide not to do it?"'], ''],
 ['proud', /\blove\b|\bbest\b|favou?rite|proud|beautiful|amazing|enjoy|happy|\bwon\b|passion|crazy about|collect/i,
  ['"I can hear how much you enjoy it. How did it begin?"', '"What makes a really good one, in your eyes?"'], ['"Which one means the most to you?"', '"Who do you share it with?"', '"Is there one that got away?"'], ''],
 ['money', /price|cost|crore|lakh|million|billion|expensive|cheap|₹|\$|percent|%/i,
  ['"Is that higher than you expected, or about normal?"', '"What makes the difference between a good price and a bad one here?"'], ['"Where do you see it going from here?"', '"How do you decide what is worth paying?"'], 'Do not quote a price from memory. Ask theirs.']
];
const DEF = [['"{e}? Tell me more about that."', '"{e}. How does that work in practice?"', '"I have never understood that properly. How would you explain it to a beginner?"', '"{e}? What does that mean for you day to day?"'], ['"And then what happens?"', '"How did you get started with that?"', '"What do most people get wrong about it?"', '"What is the hardest part?"', '"Who taught you?"']];
function setTopic(q) {
  const ind = industry(q), t = toks(q).filter(w => !STOP.has(w)).map(stem);
  const p = plan(q), hit = p ? p.r.filter(x => { const d = IDX.find(i => i.x === x); return [...t, ...toks(q).flatMap(w => toks(SYN[w] || '')).map(stem)].some(w => d.t.has(w)); }) : [];
  const n = uniq([...(ind ? [ind] : []), ...hit.filter(x => x.s !== 'convo')]).slice(0, 3);
  if (n.length) T.topics = uniq([...n, ...T.topics]).slice(0, 5);
  return n;
}
function coach(text, kind) {
  const q = text.trim(), fresh = setTopic(q);
  if (kind === 'explain') {
    const f = facts4(q, 4), x = fresh[0];
    return { head: x ? x.t : q, say: x ? x.b : f.length ? f[0].f : 'I have no saved note on that. Ask the client: "I do not know that one. What is special about it?" People enjoy explaining.', plain: 1, asks: (x?.asks || (x?.ask ? [x.ask] : ['"How would you explain it to a beginner?"'])).slice(0, 3), know: f.filter(y => !x || !x.b.includes(y.f)).slice(0, 3), care: x?.care, topic: x };
  }
  if (!T.set) {
    T.set = true; const x = T.topics[0], cx = x && TALK[CONVO[x.id]];
    return { head: x ? x.t : 'Starting', say: x?.say || (cx && cx[1][0][1]) || '"Thank you for the time. What would make this meeting useful for you?"', asks: [...(x?.asks || []), x?.ask, '"How did you get started?"', '"What is keeping you busy outside work?"'].filter(Boolean).filter((a, i, l) => l.indexOf(a) === i).slice(0, 3), know: x ? (x.k || []).slice(0, 3).map(f => ({ f, id: x.id })) : [], care: x?.care || 'Type what they say, in a few words. I will help with the next line.', topic: x };
  }
  const r = RULES.find(y => y[1].test(q)), e = echo(q);
  const nx = !r && fresh.find(x => x.say && !T.used.has(x.say)); if (nx) T.used.add(nx.say);
  const clean = e && !/\b(is|are|like|also|want|think|has|have)\b/i.test(e);
  const say = nx ? nx.say : r ? pickNew(r[2]) : pickNew(clean ? DEF[0] : DEF[0].filter(s => !s.includes('{e}'))).replace('{e}', e);
  const pool = T.topics.slice(0, 2).flatMap(x => x.asks || (x.ask ? [x.ask] : [])).filter(a => !T.used.has(a));
  const sens = r && ['loss', 'angry', 'bye', 'others', 'advice', 'fee', 'politics'].includes(r[0]);
  const asks = [pickNew(r ? r[3] : DEF[1])]; if (sens) { const m = r[3].find(a => !asks.includes(a)); if (m) asks.push(m); } else { for (const a of pool.slice(0, 2)) { asks.push(a); T.used.add(a); } if (asks.length < 3) asks.push(pickNew(DEF[1].filter(a => !asks.includes(a)))); }
  return { head: r ? { loss: 'Be kind first', others: 'Protect your clients', advice: 'Slow it down', fee: 'Be open', politics: 'Stay neutral', angry: 'Calm it first', bye: 'Close well', quiet: 'Bring it back to life', question: 'They asked you', problem: 'A problem: stay with it', family: 'Family: go gently', past: 'A story: follow it', plan: 'A plan: explore it', proud: 'They love this', money: 'Money came up', joke: 'Enjoy the moment' }[r[0]] : 'Keep them talking', say, asks, know: r && r[0] === 'loss' ? [] : facts4(q, 3), care: r ? r[4] : '', topic: fresh[0], safe: !!sens, miss: !r && !fresh.length };
}

/* ---------- AI ---------- */
function aiPrompt(text, kind, r) {
  const notes = uniq([...T.topics.slice(0, 2), ...r.know.map(k => byId[k.id]).filter(Boolean)].filter(Boolean)).slice(0, 3).map(x => `${x.t}: ${x.b}`).concat(r.know.map(k => k.f)).join('\n').slice(0, 1800);
  const hist = T.turns.slice(-6, -1).map(t => `${t.kind === 'explain' ? 'Banker asked' : 'Client/scene'}: ${t.q}\nSuggested reply: ${t.ai?.say || t.r.say}`).join('\n').slice(-1500);
  return [{ role: 'system', content: `You coach a polite relationship banker during a live talk with a wealthy client. The banker is a beginner in this subject. Use short, simple, natural English.
Rules: never promise returns, never recommend a specific investment, never mention other clients, stay neutral on politics and religion, be gentle about family or loss. Do not state prices, dates or numbers unless they are in the notes. If the client asks something you cannot answer from the notes, the banker should offer to check and reply.` },
  { role: 'user', content: `Notes:\n${notes || 'none'}\n\nConversation so far:\n${hist || 'just starting'}\n\n${kind === 'explain' ? `The banker asks you: "${text}". Explain it simply.` : T.turns.length < 2 ? `The situation: "${text}". Suggest how to open.` : `The client just said: "${text}"`}\n\nAnswer in exactly this form and nothing else:\nSAY: one or two sentences the banker can say now\nASK: a follow-up question that grows from what the client said\nASK: another, deeper question\nKNOW: one or two sentences explaining what the client means or feels, in plain words` }];
}
function parseAI(t) {
  t = String(t).replace(/<think>[\s\S]*?(<\/think>|$)/g, '').replace(/\*\*/g, ''); const o = { say: '', asks: [], know: '' }; let cur = '';
  for (const l of t.split('\n')) { const m = l.match(/^\s*(?:[-*\d.)]\s*)*(SAY|ASK|KNOW)\s*\d?\s*:\s*(.*)$/i); if (m) { cur = m[1].toUpperCase(); if (cur === 'ASK') o.asks.push(m[2]); else o[cur.toLowerCase()] = m[2]; } else if (l.trim() && cur) { if (cur === 'ASK') o.asks[o.asks.length - 1] += ' ' + l.trim(); else o[cur.toLowerCase()] += ' ' + l.trim(); } }
  o.asks = o.asks.map(a => a.trim()).filter(Boolean).slice(0, 2); return o;
}
async function gpuOK() { try { const a = navigator.gpu && await navigator.gpu.requestAdapter(); return a ? { f16: a.features.has('shader-f16') } : null; } catch { return null; } }
async function startAI(size) {
  if (AI.state === 'loading' || AI.engine) return; AI.state = 'loading'; AI.note = 'Starting'; AI.pct = 0; drawAI();
  try {
    const g = await gpuOK(); if (!g) throw Error('nogpu');
    try { await navigator.storage?.persist?.(); } catch { }
    const L = await import(WLLM);
    const id = MODELS[size][0] + (g.f16 ? '-q4f16_1-MLC' : '-q4f32_1-MLC');
    AI.engine = await L.CreateMLCEngine(id, { initProgressCallback: p => { AI.pct = Math.round((p.progress || 0) * 100); AI.note = /cache/i.test(p.text) && !/fetch/i.test(p.text) ? 'Loading from this device' : 'Downloading once'; drawAI(); } });
    AI.state = 'on'; store.set('ai', size);
  } catch (e) { AI.engine = null; AI.state = 'fail'; AI.note = e?.message === 'nogpu' ? 'This browser cannot run the built-in AI. Try the latest Chrome or Safari on a newer phone or computer. The saved guide still works.' : navigator.onLine ? 'The AI did not start. The device may be short of memory or space. Close other apps and try again.' : 'The AI needs internet the first time. The saved guide still works.'; }
  drawAI();
}
async function removeAI() { try { AI.engine?.unload?.(); } catch { } AI.engine = null; AI.state = 'off'; store.set('ai', ''); try { for (const k of await caches.keys()) if (/webllm/i.test(k)) await caches.delete(k); } catch { } drawAI(); }
async function askAI(turn) {
  const me = ++T.busy, msgs = aiPrompt(turn.q, turn.kind, turn.r), show = t => { if (me !== T.busy) return; const o = parseAI(t); if (o.say) { turn.ai = o; drawTurn(turn); } };
  turn.wait = true; drawTurn(turn);
  try {
    if (inClaude) { await ready; if (!sample) throw 0; const res = await sample(msgs[0].content + '\n\n' + msgs[1].content, { cache: false, ...(turn.kind === 'explain' && canSearch ? { webSearch: true } : {}), onText: ({ text }) => show(text) }); show(res.text); }
    else if (AI.engine) { try { AI.engine.interruptGenerate(); } catch { } let t = ''; const s = await AI.engine.chat.completions.create({ messages: msgs, stream: true, max_tokens: 200, temperature: .6, top_p: .9 }); for await (const c of s) { t += c.choices[0]?.delta?.content || ''; if (me !== T.busy) break; show(t); } }
  } catch { }
  turn.wait = false; drawTurn(turn);
}

/* ---------- view ---------- */
const aiOn = () => inClaude ? !!sample : !!AI.engine;
function drawAI() {
  const el = $('#aibar'); if (!el) return;
  if (inClaude) { el.innerHTML = '<p class="mut sm">Instant lines come from the saved guide. Claude then improves them.</p>'; return; }
  el.innerHTML = AI.state === 'on' ? '<p class="mut sm">AI is on and runs on this device, even offline. <button class="lnk" id="aix">Remove it</button></p>'
    : AI.state === 'loading' ? `<p class="mut sm" role="status">${esc(AI.note)}: ${AI.pct}%. You can already use the chat.</p><div class="bar"><i style="width:${AI.pct}%"></i></div>`
    : `<p class="mut sm">${AI.state === 'fail' ? esc(AI.note) : 'The chat works now, offline, from the saved guide. You can also add a free AI that runs on this device. It downloads once, so use Wi-Fi. It is small, so treat it as a helper for wording, not for facts.'}</p><div class="row">${`<button class="btn2" data-ai="big">Add the free AI (${MODELS.big[1]})</button>`}</div>`;
  el.querySelectorAll('[data-ai]').forEach(b => b.onclick = () => startAI(b.dataset.ai)); if ($('#aix')) $('#aix').onclick = removeAI;
}
function turnHTML(t) {
  const r = t.r, a = t.ai, say = a?.say || r.say, asks = a ? uniq([...a.asks, ...r.asks].map(x => ({ id: x }))).map(x => x.id).slice(0, 3) : r.asks;
  return `<p class="them"><b>${t.kind === 'explain' ? 'You asked' : t.first ? 'The situation' : 'They said'}</b>${esc(t.q)}</p><div class="rep">${face(guide(), t.n === T.turns.length - 1 ? 'on mini' : 'mini')}<div class="next"><h3>${esc(r.head)}</h3><p class="q">${esc(say)}</p>${asks.length ? `<ul>${asks.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${a?.know ? `<p class="mut">${esc(a.know)}</p>` : ''}
  ${r.know.some(k => k.id) ? `<details ${t.kind === 'explain' || t.first ? 'open' : ''}><summary>Helpful facts</summary><ul>${r.know.filter(k => k.id).map(k => `<li>${esc(k.f)} <a href="#c-${k.id}">${esc(byId[k.id].t)}</a></li>`).join('')}</ul></details>` : ''}${r.care ? `<p class="careful">${esc(r.care)}</p>` : ''}
  ${t.wait ? '<p class="mut sm" role="status">AI is thinking of something better…</p>' : a ? '<p class="mut sm">Improved by AI. Check any fact before you rely on it.</p>' : ''}
  ${t.wiki === 1 ? '<p class="mut sm" role="status">Looking it up online…</p>' : t.wiki === 0 ? `<p class="mut sm">${navigator.onLine ? 'Nothing reliable found online. Try fewer or simpler words.' : 'You are offline, so I could not look this up. Topics you looked up before still open.'}</p>` : t.wiki ? wikiHTML(t.wiki) : !inClaude && navigator.onLine && lookWords(t.q).length && t.r.head !== 'Be kind first' ? `<button class="btn2 lu" data-n="${t.n}">Look it up online</button>` : ''}</div></div>`;
}
function drawTurn(t) { const el = $('#t' + t.n); if (el) { const o = [...el.querySelectorAll('details')].map(d => d.open); el.innerHTML = turnHTML(t); el.querySelectorAll('details').forEach((d, i) => { if (o[i] !== undefined) d.open = o[i]; }); } }
async function look(t) { if (t.wiki === 1) return; t.wiki = 1; drawTurn(t); try { t.wiki = await lookup(t.q) || 0; } catch { t.wiki = 0; } if (t.wiki) { t.r.know = [...t.r.know, { f: t.wiki.i }]; if (t.r.miss || /no saved note/.test(t.r.say)) { t.r.head = t.wiki.t; t.r.say = t.kind === 'explain' ? t.wiki.i : t.wiki.a[0]; t.r.asks = t.wiki.a.slice(1, 4); } } drawTurn(t); speak(); }
function sendTurn(text, kind) {
  text = text.trim(); if (!text) return; const first = !T.set && kind !== 'explain';
  const t = { n: T.turns.length, q: text, kind, first, r: coach(text, kind) }; T.turns.push(t); $('#hello')?.remove(); const tp = $('.top'); if (tp) tp.hidden = false; $('.qk').hidden = false;
  $('#log').insertAdjacentHTML('beforeend', `<div class="turn" id="t${t.n}">${turnHTML(t)}</div>`);
  $('#tq').value = ''; $('#tq').placeholder = 'Type a few of their words'; $('#t' + t.n).scrollIntoView({ block: 'start' });
  $('#topic').textContent = T.topics[0] ? 'Topic: ' + T.topics[0].t : '';
  document.querySelectorAll('.face.on').forEach(f => { if (!f.closest('#t' + t.n)) f.classList.remove('on'); }); speak();
  const auto = !inClaude && (kind === 'explain' || (first && !T.topics.length)), go = () => { if (!t.r.safe && (aiOn() || (inClaude && !sample))) askAI(t); };
  auto ? look(t).then(go) : go();
}
const QUICK = [['They went quiet', 'quiet'], ['They laughed', 'laugh'], ['They asked about other clients', 'What are your other clients doing?'], ['They are upset', 'I am upset'], ['Time to finish', 'I have to go']];
function talkView() {
  const g = guide(), nm = GUIDES[g].name, h = new Date().getHours();
  main.innerHTML = `<div class="wrap chat"><div id="log" aria-live="polite">${T.turns.length ? `<div class="row top"><p class="mut sm" id="topic">${T.topics[0] ? 'Topic: ' + esc(T.topics[0].t) : ''}</p><button class="btn2" id="tn">New chat</button></div>` + T.turns.map(t => `<div class="turn" id="t${t.n}">${turnHTML(t)}</div>`).join('') : `<div id="hello"><div class="stage">${face(g, 'on big')}</div><div class="panel"><p class="mut">${h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}, I am ${nm}.</p><h1 class="ch">Who are you meeting today?</h1><p>Tell me in a few words. During the meeting, type what they say and I will give you the next line.</p><div class="pick">${['Coal exporter who wants to expand', 'She wears a Cartier watch', 'His son is going to study in London', 'Golf with a founder', 'Money in a Vanguard global fund'].map(e => `<button class="btn2 st">${e}</button>`).join('')}</div><div class="row who"><span class="mut sm">Your guide</span>${Object.keys(GUIDES).map(k => `<button class="gbtn" data-g="${k}" aria-pressed="${k === g}" aria-label="Choose ${GUIDES[k].name}">${face(k, 'mini')}<span>${GUIDES[k].name}</span></button>`).join('')}</div></div></div><div class="row top" hidden><p class="mut sm" id="topic"></p><button class="btn2" id="tn">New chat</button></div>`}</div><div id="aibar"></div></div>
  <form class="say" id="tf"><div class="wrap"><div class="qk" ${T.turns.length ? "" : "hidden"}>${QUICK.map((k, i) => `<button type="button" class="btn2" data-q="${i}">${k[0]}</button>`).join('')}</div><div class="in"><label for="tq" hidden>What they said</label><input type="text" id="tq" autocomplete="off" placeholder="${T.set ? 'Type a few of their words' : 'Describe the client in a few words'}"><button class="btn">Next line</button><button type="button" class="btn2" id="te">Explain</button></div></div></form>`;
  main.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { store.set('guide', b.dataset.g); talkView(); speak(); });
  $('#log').onclick = e => { const b = e.target.closest('.lu'); if (b) look(T.turns[b.dataset.n]); };
  $('#tf').onsubmit = e => { e.preventDefault(); sendTurn($('#tq').value, 'said'); };
  $('#te').onclick = () => { const v = $('#tq').value; v.trim() ? sendTurn(v, 'explain') : $('#tq').focus(); };
  main.querySelectorAll('.st').forEach(b => b.onclick = () => sendTurn(b.textContent, 'said'));
  main.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { T.set = true; sendTurn(QUICK[b.dataset.q][1], 'said'); });
  $('#tn').onclick = () => { Object.assign(T, { turns: [], topics: [], used: new Set(), set: false }); T.busy++; talkView(); scrollTo(0, 0); };
  drawAI(); if (!T.turns.length) speak(1800); if (T.turns.length) $('#t' + (T.turns.length - 1)).scrollIntoView({ block: 'start' });
  if (inClaude) ready.then(drawAI); else if (AI.state === 'off' && store.get('ai', '')) startAI(store.get('ai', ''));
}
