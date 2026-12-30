/* Google Gemini, in two ways. 1: with the user's own free key, replies appear inside the app. 2: without a key, the question is copied and the user's own Gemini app opens. The key stays in this browser. */
const GEM = 'https://generativelanguage.googleapis.com/v1beta/', gemKey = () => inClaude ? '' : store.get('gem', '');
const gemCall = async (path, body, key = gemKey(), signal = AbortSignal.timeout(20000)) => {
  const r = await fetch(GEM + path, { method: body ? 'POST' : 'GET', headers: { 'x-goog-api-key': key, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body), signal });
  const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(Error(d.error?.message || 'error'), { code: r.status, bad: /API_KEY_INVALID|API key not valid|API key expired/i.test(JSON.stringify(d)) }); return d;
};
const VOICE = `You sit beside an Indian private banker as a quiet aid while he talks with a wealthy client. He types short notes on his phone. He is polite, modest and new to luxury and finance. You do not speak for him. You give him ideas that keep the conversation alive, and he says them in his own way.

FIRST decide who is speaking in his note:
- "client": the client's own words, or what the client did. ("The laundry is not working", "she said her stomach is upset", "she laughed")
- "banker": he is asking you something, or wants help. ("what is a hedge fund", "pudina and hajma goli", "should I mention it at the end?")
- "meeting": he is telling you whom he is about to meet.
Use the conversation so far. If he corrected you, follow the correction.

THEN fill in:
"answer": For "banker", answer him directly like a knowledgeable friend, in one to five plain sentences. When he wants facts, names, figures or performance, give them: three to six short lines, each on its own line, each with a real name or number and its year. Use the notes and your own knowledge. Never reply that you cannot name funds, managers or companies, or cannot give past returns. If you are unsure of one item, leave that item out and give the rest. General statements such as \"deep tech needs patience\" or \"the sector is growing\" are not facts and kill the conversation. Every line needs a figure or a name he can repeat. For "meeting", two or three sentences on what matters to such a person. For "client", one short sentence only if there is something he may miss, such as what the client really means or wants. Otherwise empty.
"ways": two to four different directions the talk could take from here, best first. They must really differ: for example show you care, be curious about one detail, share something of his own, lighten the mood, link back to something said earlier, move to a neighbouring subject, or gently close. Each has:
  "way": the idea in two to six words, like a note to himself. ("Ask who is looking after her", "Trade street-food stories", "Come back to her daughter")
  "say": one short example of how it might sound.
Every direction must grow from what was actually said, and at least one should open a subject that can run for several minutes. For "banker", give ways that put the answer to use: when he asked for facts, each example first drops one of the facts, with its number or name, in a light way, and then opens the subject. ("BCG found deep tech funds did about as well as ordinary venture funds, only slower. Is that how it's been for you?")
"know": one true, interesting thing about the subject that he can mention or that helps him follow. Leave it empty if you are not certain it is true, or if the moment is sad.
"look": a short Google search, when a good answer needs current or exact facts: performance, market size, fund or company names, prices, news, who holds a post. Make it complete by itself, with the subject from the conversation, the country and the year. Otherwise empty.

HOW THE EXAMPLES MUST SOUND: polished, natural spoken Indian English, warm and well-mannered. Short, the way people talk across a table. Contractions. Not a script, a therapist or customer service. Never use: "That sounds", "I understand", "I'm sorry to hear", "That's interesting", "I appreciate", "What was that like", "How does that make you feel", "Tell me more about". Do not repeat the client's words back. Do not flatter. At most one question in each example, and at least one example without a question.
Example. Client: "She said her stomach is upset due to chaat."
ways: [{"way":"Make her comfortable first","say":"Oh dear. Shall I ask them for some warm water, or a plain nimbu pani?"},{"way":"Be on her side","say":"It's always the delicious ones, isn't it?"},{"way":"Trade street-food stories","say":"I have one stall I still go back to, against all advice. Do you have one?"}]
know: "Pani puri has a different name in almost every city: golgappa in Delhi, puchka in Kolkata."

LIMITS: Past performance, market figures and the names of funds, managers and companies are information. Share them freely, with the year. What is not allowed is promising or predicting returns, or telling anyone to buy a specific investment, product or medicine. If the client asks for one, the way is to understand more first and come back properly. Never mention or hint at other clients. Stay neutral on politics and religion. Never help hide money or avoid tax. Do not invent facts, prices or dates. Do not put experiences in his mouth as if they were true: mark them, as in "(if true for you)". With death, illness or distress be brief and gentle, and leave business out. If anyone may be thinking of ending their life, tell him to ask directly, stay with them, and call Tele-MANAS on 14416 or 112.
"careful": one short warning only if there is a real risk of offence, a broken rule or harm. Otherwise empty.
"mood": the expression a kind listener would have: "happy", "sad" (also for worry or trouble), "curious" or "calm".`;
const TXT = { type: 'STRING' }, SHAPE = { type: 'OBJECT', properties: { speaker: { type: 'STRING', enum: ['client', 'banker', 'meeting'] }, answer: TXT, ways: { type: 'ARRAY', items: { type: 'OBJECT', properties: { way: TXT, say: TXT }, required: ['way', 'say'] } }, know: TXT, careful: TXT, look: TXT, mood: { type: 'STRING', enum: ['happy', 'sad', 'curious', 'calm'] } }, required: ['speaker', 'answer', 'ways', 'know', 'careful', 'look', 'mood'] };
const AS = { client: 'said', banker: 'info', meeting: 'scene' }, WHO = { said: 'client', info: 'banker', craft: 'banker', again: 'banker', scene: 'meeting', hi: 'banker' };
const clean1 = s => String(s || '').trim().replace(/^["“](.*)["”]$/s, '$1');
const past = turn => T.turns.slice(0, turn.n).slice(-10).map(t => [`[${WHO[t.as]}] ${t.q}`, JSON.stringify({ speaker: WHO[t.as], answer: [t.ai ? t.ai.tell : t.r.tell || '', ...(t.web?.list || [])].join('\n').trim(), ways: waysOf(t).map(w => ({ way: w[0], say: w[1] })), know: '', careful: '', look: '', mood: 'calm' })]);
function note4(turn, again) {
  const notes = uniq([turn.r.topic, turn.r.weak ? null : T.topics[0]].filter(Boolean)).slice(0, 2).map(x => `${x.t}: ${two(x)}`).concat(turn.wiki?.i ? [`${turn.wiki.t}: ${turn.wiki.i} ${turn.wiki.f.join(' ')}`] : []).join('\n').slice(0, 2500);
  return `${turn.fixed ? `[${WHO[turn.as]}, he confirmed this] ` : ''}${turn.q}${again ? `\n\n(He has already seen these ideas: ${again}. Give clearly different directions.)` : ''}${notes ? `\n\n(Notes from his own lessons. Use them only if they fit, and ignore them otherwise:\n${notes})` : ''}`;
}
const readJSON = s => { const o = JSON.parse(String(s).replace(/^[^{]*/, '').replace(/[^}]*$/, '')); if (!o.answer && !o.ways?.length) throw Error('empty'); return o; };

/* One request to one model. `think` is how much it may think first: the least that the model allows, because he is mid-conversation. */
const gemBody = (talk, think) => ({ systemInstruction: { parts: [{ text: `Today is ${day()}.\n${VOICE}` }] }, contents: talk, generationConfig: { temperature: 1, maxOutputTokens: 2500, responseMimeType: 'application/json', responseSchema: SHAPE, ...(think ? { thinkingConfig: { thinkingLevel: think } } : {}) } });
const gemRead = d => readJSON((d.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join(''));
const gemOne = async (m, talk, key, signal) => gemRead(await gemCall(`models/${m.id}:generateContent`, gemBody(talk, m.think), key, signal));
const user = t => ({ role: 'user', parts: [{ text: t }] });
/* Which models may this key use? Newest is not best: on the free plan the newest is often overloaded. */
async function gemList(key) {
  const d = await gemCall('models?pageSize=200', null, key), v = n => +(n.match(/gemini-(\d+(\.\d+)?)/)?.[1] || 0);
  const all = d.models.filter(m => m.supportedGenerationMethods?.includes('generateContent')).map(m => m.name.replace('models/', '')).filter(n => /^gemini-[\d.]+-flash(-lite)?$/.test(n)).sort((a, b) => v(b) - v(a));
  const full = all.filter(n => !/lite/.test(n)), lite = all.filter(n => /lite/.test(n)), l = [full[1], lite[0], full[0], lite[1], full[2]].filter(Boolean); if (!l.length) throw Error('no model'); return l;
}
/* Try each one for real and keep those that answer, quickest first */
async function gemTest(key) {
  const ids = await gemList(key), errs = [];
  const got = await Promise.all(ids.map(async id => { for (const think of ['minimal', 'low', '']) { const t0 = Date.now(); try { const o = await gemOne({ id, think }, [user('[client] The laundry is not working.')], key, AbortSignal.timeout(15000)); return { id, think, ms: Date.now() - t0, o }; } catch (e) { if (e.code === 400 && !e.bad && think) continue; errs.push(e); return null; } } return null; }));
  const ok = got.filter(Boolean).sort((a, b) => a.ms - b.ms); if (!ok.length) throw errs.sort((a, b) => (b.code || 0) - (a.code || 0))[0] || Error('no answer'); return ok;
}
/* Ask the best model. If it is not back in 3 seconds, ask the next as well. The first good answer wins. */
function askGemini(turn, again) {
  const talk = [...past(turn).flatMap(p => [user(p[0]), { role: 'model', parts: [{ text: p[1] }] }]), user(note4(turn, again))], list = store.get('gemm', []).filter(m => m?.id), stop = new AbortController(), errs = [];
  return new Promise((yes, no) => {
    let i = 0, live = 0, done = false, timer = 0; const end = setTimeout(() => finish(null, Object.assign(Error('slow'), { slow: 1 })), 25000);
    const finish = (o, e) => { if (done) return; done = true; clearTimeout(end); clearTimeout(timer); stop.abort(); o ? yes(o) : no(e); };
    const next = () => { clearTimeout(timer); if (done) return; if (i >= list.length) { if (!live) finish(null, errs.find(e => e.bad) || errs.find(e => e.code === 429) || errs[0] || Error('no model')); return; }
      const m = list[i++]; live++; timer = setTimeout(next, 3000);
      gemOne(m, talk, undefined, stop.signal).then(o => { store.set('gemm', [m, ...list.filter(x => x !== m)]); finish(o); }, e => { live--; errs.push(e); next(); }); };
    next();
  });
}
/* Only for the private copy inside claude.ai, where the page may not call Google */
async function askHost(turn, again) {
  await ready; if (!sample) throw Error('no host'); const r = await sample(`${VOICE}\n\nReply only with JSON: {"speaker":"","answer":"","ways":[{"way":"","say":""}],"know":"","careful":"","look":"","mood":"calm"}\n\n${past(turn).map(p => 'NOTE: ' + p[0] + '\nREPLY: ' + p[1]).join('\n')}\nNOTE: ${note4(turn, again)}\nREPLY:`, { cache: false }); return readJSON(r.text);
}
const why = e => e.bad ? 'Google did not accept the key. Make a new one and paste it again.' : e.code === 429 ? 'Your free Gemini limit is used up for now. It resets every day.' : e.code === 503 || e.code === 500 || e.slow || e.name === 'TimeoutError' ? 'Google\'s free service is overloaded at the moment. Try again in a minute.' : e.code === 403 ? 'Google refused this key. Its project may not have the free plan. Make a key in a new project.' : e instanceof TypeError ? 'The connection to Google failed.' : `Google said: ${String(e.message).slice(0, 160)}`;
const aiOn = () => inClaude ? !!sample : !!gemKey();
const talkFor = t => Math.min(4500, 900 + (((t.ai ? t.ai.tell : t.r.tell) || waysOf(t)[0]?.[1] || '').length) * 22);
async function aiTurn(turn, again) {
  T.busy++; turn.wait = true; turn.note = ''; turn.ai = null; drawTurn(turn);
  try {
    const o = await (inClaude ? askHost : askGemini)(turn, again); if (!T.turns.includes(turn)) return;
    if (!turn.fixed && AS[o.speaker] && WHO[turn.as] !== o.speaker) turn.as = AS[o.speaker]; S.last = { q: turn.q, mode: turn.as === 'again' ? 'said' : turn.as };
    turn.ai = { tell: clean1(o.answer), ways: (o.ways || []).slice(0, 4).map(w => [clean1(w.way), clean1(w.say)]).filter(w => w[0] || w[1]), know: clean1(o.know), care: clean1(o.careful), look: inClaude ? '' : clean1(o.look), mood: o.mood };
  } catch (e) { turn.note = inClaude ? '' : navigator.onLine ? 'These are saved ideas, not from Gemini. ' + why(e) : 'You are offline, so these are saved ideas.'; }
  turn.wait = false; drawTurn(turn); speak(talkFor(turn));
}

/* ---------- without a key: the user's own Gemini app ---------- */
const COACH = VOICE.replace(/\n"careful":[\s\S]*$/, '') + '\n\nREPLY FORMAT: do not write JSON or these field names. First the answer, if any. Then two to four bullet points: the direction in bold, then the short example in quotation marks. Last, one line starting "Worth knowing:" if you have one. Keep it short enough to read at a glance on a phone.';
const forApp = t => `${COACH}\n\n${t ? (T.turns.slice(0, t.n).slice(-6).map(x => `[${WHO[x.as]}] ${x.q}`).concat(`[${WHO[t.as]}] ${t.q}`)).join('\n') : 'Reply only: "Ready. Who are you meeting?" From now on I will type short notes, and you help me as described.'}`;
async function openApp(t, el) {
  const text = forApp(t), say = m => { if (el) el.textContent = m; }; let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch { const a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove(); }
  say(ok ? 'Copied. In Gemini, paste it and press send.' : 'Copying was blocked by this browser.'); if (ok) window.open('https://gemini.google.com/app', '_blank', 'noopener');
}
async function saveKey(k) {
  const el = $('#gemsay'), b = $('#gemf .btn'); k = k.trim(); if (!k) return; el.textContent = 'Testing Gemini with your key. This can take 15 seconds…'; b.disabled = true;
  try { const m = await gemTest(k); store.set('gem', k); store.set('gemm', m.map(({ id, think }) => ({ id, think }))); store.set('gemhi', { s: (m[0].ms / 1000).toFixed(1), say: m[0].o.ways.slice(0, 3).map(w => clean1(w.way)).join(' / ') }); if (T.turns.length) drawAI(); else talkView(); $('#aibar')?.scrollIntoView({ block: 'center' }); }
  catch (e) { el.textContent = navigator.onLine ? 'Not connected. ' + why(e) : 'You are offline. Connect to the internet first.'; } b.disabled = false;
}
function drawAI() {
  const el = $('#aibar'); if (!el) return; if (inClaude) { el.innerHTML = ''; return; } const hi = store.get('gemhi', null), old = gemKey() && !store.get('gemm', [])[0]?.id;
  if (gemKey() && !old) { el.innerHTML = `<section class="gem"><h2>Gemini is connected</h2>${hi ? `<p>It answered a test in ${esc(hi.s)} seconds. For "The laundry is not working" it suggested: ${esc(hi.say)}.</p>` : ''}<p class="mut sm">Leave out names, account numbers and anything confidential, because Google may use free-plan text to improve its products.</p><button class="lnk" id="gemx">Disconnect</button></section>`; $('#gemx').onclick = () => { store.set('gem', ''); store.set('gemm', []); store.set('gemhi', null); drawAI(); }; return; }
  el.innerHTML = `<section class="gem"><h2>Bring Gemini into this app</h2><p>You do this once. After that you stay here, and Gemini's ideas appear in this chat. It is free and uses your own Google account.</p>
  <h3>1. Get your free key</h3><p>Sign in with a personal Google account and press <b>Create API key</b>. If it asks for a project, choose to create a new one. Do not add a payment card. Then copy the key.</p><a class="btn" id="gemget" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Open the Google key page</a>
  <h3>2. Come back here and paste it</h3><form id="gemf"><label for="gemk" hidden>Gemini key</label><input type="password" id="gemk" autocomplete="off" placeholder="Paste the key"><button class="btn">Connect</button></form><p class="mut sm" id="gemsay" role="status">${old ? 'Please paste your key once more, so I can test which Gemini model answers quickly.' : 'The key stays in this browser and goes only to Google. Never type client names or account details.'}</p>
  <details><summary>I do not want a key</summary><p>Then the talk has to happen on Gemini's own website, not here. This copies my coaching instructions and opens it.</p><button class="btn2" id="gapp">Copy and open Gemini's website</button><p class="mut sm" id="gappsay" role="status"></p></details></section>`;
  $('#gemf').onsubmit = e => { e.preventDefault(); saveKey($('#gemk').value); }; $('#gemk').onpaste = () => setTimeout(() => { if ($('#gemk').value.trim().length > 25) saveKey($('#gemk').value); }); $('#gapp').onclick = () => openApp(null, $('#gappsay'));
}
