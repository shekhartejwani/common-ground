/* Voice. 1: tap the microphone and speak instead of typing (the browser's own speech typing, free).
   2: Talk: a spoken conversation through Gemini's live voice, with the user's own free key. 3: Listen: the same voice says a reply aloud. */
const VX = { rec: null, s: null }, TALKER = { kabir: 'Achird', tara: 'Sulafat' }; // friendly male voice, warm female voice
const LIVES = ['gemini-4-live', 'gemini-3.8-live', 'gemini-live-1', 'gemini-3.1-flash-live-preview'];
const talkRules = () => `Today is ${day()}. You are ${GUIDES[guide()].name}, a warm, well-read Indian friend of a private banker. He is polite, modest and new to luxury and finance, and he meets wealthy clients. You help him prepare, so that he always has something to say and the talk with a client keeps going. He says the words his own way.

You are talking aloud. Sound like a real person on a relaxed phone call: natural Indian English, contractions, an easy pace, small reactions, real warmth. If he speaks Hindi or mixes it, do the same. One to three short sentences at a time, then let him speak. No lists, no headings, no speeches. Never open with praise or with "That sounds", "I understand" or "Great question". Do not end every turn with a question.

He may tell you whom he is meeting, repeat what a client said, or ask you something. Work out which. If a client said it, offer one or two directions he could take and how each might sound, in words he can repeat. If he asks, answer plainly like a friend who knows. When he wants facts, names, figures or performance, give three or four solid ones, a short sentence each, with the year. For anything current, or when you are not sure, say something like "one second, let me check" and use Google Search. Use app_notes for his saved lessons on a subject. Then add one line on how he could bring it into the talk. ${ANYQ}

Use live_data for weather, air quality, time in a city, currency, gold or crypto prices, and never say that you cannot check them. Use search_web when Google Search is not available to you. If he wants to practise, play the client and stay in character until he stops.

Past returns, market figures and the names of funds, managers and companies are information, not advice. Share them freely. Never say that you cannot name them. What you must not do is promise or predict returns, or tell anyone to buy a specific investment, product or medicine. Never help hide money or avoid tax. On politics and religion give facts and both sides, never a dodge. Do not invent facts, prices or dates: search instead. If he mentions a client's name or account details, gently ask him to leave them out. With death, illness or distress be gentle and leave business out. If anyone may be thinking of ending their life, tell him to ask them directly, stay with them, and call Tele-MANAS on 14416 or 112.`;
const readRules = () => `You are ${GUIDES[guide()].name}, a warm Indian friend. You are given written notes. Say them aloud to your friend the way a person really talks: natural Indian English, relaxed, with feeling. Keep every idea and every example, and add no new facts. Do not greet, comment or ask anything. Just say it.`;
/* What the voice may use: Google Search, and the lessons saved in this app */
const TOOLS = [{ googleSearch: {} }, { functionDeclarations: [{ name: 'app_notes', description: 'Checked facts from his saved lessons on a subject: industries, funds, brands, places, religions, sports and more.', parameters: { type: 'OBJECT', properties: { topic: { type: 'STRING', description: 'The subject in a few words' } }, required: ['topic'] } }, { name: 'live_data', description: 'Live weather, forecast, air quality, local time, currency rates, gold and crypto prices. Works for any city.', parameters: { type: 'OBJECT', properties: { question: { type: 'STRING', description: 'A full question with the city or currency, such as: weather in Delhi' } }, required: ['question'] } }, { name: 'search_web', description: 'Searches the web for current facts, names, figures, laws, rules, news.', parameters: { type: 'OBJECT', properties: { query: { type: 'STRING' } }, required: ['query'] } }] }];
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s); };

/* ---------- one live session ---------- */
function joinLive(model, lvl, sys, on, box) {
  return new Promise((yes, no) => {
    let up = false; const ws = box.ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(gemKey())}`), t = setTimeout(() => ws.close(), 9000); ws.binaryType = 'arraybuffer';
    ws.onopen = () => ws.send(JSON.stringify({ setup: { model: 'models/' + model, generationConfig: { responseModalities: ['AUDIO'], ...(lvl ? { speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: TALKER[guide()] } } } } : {}) }, systemInstruction: { parts: [{ text: sys }] }, ...(lvl > 1 ? { tools: lvl === 3 ? TOOLS : lvl === 2.5 ? TOOLS.slice(1) : TOOLS.slice(0, 1) } : {}), inputAudioTranscription: {}, outputAudioTranscription: {} } }));
    ws.onmessage = e => { let m; try { m = JSON.parse(typeof e.data === 'string' ? e.data : new TextDecoder().decode(e.data)); } catch { return; } if (m.setupComplete) { up = true; clearTimeout(t); yes(ws); } else if (m.toolCall) Promise.all(m.toolCall.functionCalls.map(async f => ({ id: f.id, name: f.name, response: { result: await runTool(f.name, f.args).catch(() => 'That did not work. Answer from what you know.') } }))).then(r => ws.readyState === 1 && ws.send(JSON.stringify({ toolResponse: { functionResponses: r } }))); else if (m.serverContent) on(m.serverContent); };
    ws.onclose = e => { clearTimeout(t); if (up) on({ closed: e.reason || ' ' }); else no(Object.assign(Error(e.reason || 'no answer'), { bad: /api key not valid|api_key_invalid|api key expired/i.test(e.reason), code: /quota|exhausted|rate limit/i.test(e.reason) ? 429 : 0 })); };
  });
}
/* `want`: 3 = voice, search and lessons. 2 = voice and search. 1 = voice only. Steps down when Google refuses one of them. */
async function goLive(sys, on, box, want = 1) {
  const kept = store.get('voicew', {})[want], won = kept?.[2] === today() ? kept : null, errs = []; let ids = LIVES;
  if (!won) try { const d = await gemCall('models?pageSize=200'), has = d.models.filter(m => m.supportedGenerationMethods?.includes('bidiGenerateContent')).map(m => m.name.replace('models/', '')), l = [...LIVES.filter(m => has.includes(m)), ...has.filter(m => !LIVES.includes(m) && /live|native-audio/.test(m) && !/translate|transcribe|duplex|thinking/.test(m))]; if (l.length) ids = l.slice(0, 4); } catch (e) { if (e.bad) throw e; }
  const steps = want === 3 ? [3, 2.5, 2, 1, 0] : want === 2 ? [2] : [1, 0], tries = [...(won ? [won] : []), ...steps.flatMap(s => ids.slice(0, s ? 4 : 2).map(id => [id, s]))];
  for (const [id, s] of tries) { if (box.off) throw Error('stopped'); try { const ws = await joinLive(id, s, sys, on, box); box.lvl = s; store.set('voicew', { ...store.get('voicew', {}), [want]: [id, s, today()] }); return ws; } catch (e) { errs.push(e); if (e.bad) break; } }
  store.set('voicew', {}); throw errs.find(e => e.bad) || errs.find(e => e.code === 429) || errs[0];
}
const voiceWhy = e => e.bad ? 'Google did not accept the key.' : e.code === 429 ? 'Your free voice limit is used up for now. It resets every day. Typing still works.' : `Gemini's voice did not answer. ${e.message && e.message !== 'no answer' ? 'Google said: ' + String(e.message).slice(0, 140) : 'Try again in a minute.'}`;
/* Plays the pieces of sound one after another, and moves the mouth while they last */
function player(ctx, face, idle) {
  let end = 0, live = new Set(), t = 0; const mouth = on => face()?.classList.toggle('talks', on);
  return { add(data) { const raw = atob(data), n = raw.length >> 1, b = ctx.createBuffer(1, n || 1, 24000), c = b.getChannelData(0); for (let i = 0; i < n; i++) { const v = raw.charCodeAt(2 * i) | raw.charCodeAt(2 * i + 1) << 8; c[i] = (v > 32767 ? v - 65536 : v) / 32768; }
      const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); end = Math.max(end, ctx.currentTime + .06); s.start(end); end += b.duration; live.add(s); mouth(true); clearTimeout(t); s.onended = () => { live.delete(s); if (!live.size) t = setTimeout(() => { mouth(false); idle(); }, 150); }; },
    stop() { live.forEach(s => { s.onended = null; try { s.stop(); } catch { } }); live.clear(); end = 0; mouth(false); }, busy: () => live.size > 0 };
}

/* ---------- Talk ---------- */
async function startTalk() {
  if (!gemKey()) { note('Connect Gemini first. It is free, and the voice comes with it.'); $('.gem')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
  if (!navigator.onLine) return note('The voice needs the internet. You are offline.');
  stopAll(); const g = guide(), box = VX.s = { t0: Date.now(), off: false, mute: false, you: '', me: '', g: { src: [], chips: '' } }, d = document.createElement('dialog'); d.id = 'talk';
  d.innerHTML = `<div class="tface">${face(g, 'on big mood-think')}</div><p id="tstate" role="status">Connecting\u2026</p><p id="tcap"></p><div id="tfacts"></div><div class="row"><button type="button" class="btn2" id="tmute" aria-pressed="false">Mute me</button><button type="button" class="btn" id="tend">End talk</button></div><p class="mut sm">For your own preparation. Google hears what the microphone hears, so do not use this with a client in the room. Leave out client names. Earphones work best.</p>`;
  document.body.append(d); d.showModal(); const f = () => $('#talk .face'), state = (s, m) => { const e = $('#tstate'); if (e && VX.s === box) { e.textContent = s; if (m) setMood(f(), m); } }, cap = s => { const e = $('#tcap'); if (e) e.textContent = s.slice(-220); };
  let rules = ''; const listen = () => state(box.mute ? 'You are muted' : 'I am listening. Just speak', 'curious');
  d.onclose = () => endTalk(box); $('#tend').onclick = () => d.close(); $('#tmute').onclick = e => { box.mute = !box.mute; e.target.textContent = box.mute ? 'Unmute me' : 'Mute me'; e.target.setAttribute('aria-pressed', box.mute); if (box.mute && box.up) box.ws.send('{"realtimeInput":{"audioStreamEnd":true}}'); if (!box.play?.busy()) listen(); };
  const ctx = box.ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); box.play = player(ctx, f, listen);
  try { box.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); } catch { return state('I cannot hear you. Allow the microphone for this site in your browser settings, then try again.', 'sad'); }
  if (box.off) return box.mic.getTracks().forEach(t => t.stop());
  const keep = () => { const q = box.you.trim(), a = box.me.trim(); const web = box.g.src.length ? { list: [], ...box.g } : undefined; box.you = box.me = ''; box.g = { src: [], chips: '' }; if (!q || !a) return; const t = { n: T.turns.length, q, web, as: 'hi', r: { alts: [] }, ai: { tell: a, ways: [], know: '', care: '', mood: 'calm' } }; t.r.mode = t.as; T.turns.push(t); setTopic(q); S.last = { q, mode: t.as }; helpTalk(box, t); };
  const on = m => { if (box.off) return; if (m.closed) { box.up = false; if (box.lvl > 1 && !box.re) { box.re = 1; if (Date.now() - box.t0 < 60000) store.set('voicew', { ...store.get('voicew', {}), 3: [store.get('voicew', {})[3]?.[0] || LIVES[1], box.lvl > 2.5 ? 2.5 : 1, today()] }); state('One moment\u2026', 'think'); const ask = box.you.trim(); box.me = ''; goLive(rules, on, box, 3).then(() => { if (box.off) return; box.up = true; listen(); if (ask) box.ws.send(JSON.stringify({ realtimeInput: { text: ask } })); }, e => state(voiceWhy(e), 'sad')); return; } keep(); return state('The talk has ended. Tap End, then Talk to start again.', 'calm'); }
    ground(m.groundingMetadata, box.g); if (m.interrupted) { box.play.stop(); listen(); } if (m.inputTranscription?.text) { if (box.me) keep(); box.you += m.inputTranscription.text; cap('You: ' + box.you); } if (m.outputTranscription?.text) { box.me += m.outputTranscription.text; cap(box.me); }
    for (const p of m.modelTurn?.parts || []) if (p.inlineData?.data) { box.play.add(p.inlineData.data); state(`${GUIDES[g].name} is speaking. You can cut in`, 'happy'); } if (m.turnComplete) keep(); };
  try {
    const old = T.turns.slice(-8).map(t => `He: ${t.q}\nYou: ${t.ai ? [t.ai.tell, ...(t.web?.list || []), ...t.ai.ways.map(w => w[1])].join(' ') : t.r.say || ''}`).join('\n').slice(-4000);
    rules = talkRules() + (old ? `\n\nEarlier in this chat:\n${old}` : ''); await goLive(rules, on, box, 3); if (box.off) return; box.up = true;
    const src = ctx.createMediaStreamSource(box.mic), url = URL.createObjectURL(new Blob(['registerProcessor("mic",class extends AudioWorkletProcessor{process(i){if(i[0][0])this.port.postMessage(i[0][0].slice(0));return true}})'], { type: 'text/javascript' })); await ctx.audioWorklet.addModule(url); URL.revokeObjectURL(url); if (box.off) return;
    const w = new AudioWorkletNode(ctx, 'mic'), step = ctx.sampleRate / 16000; let buf = [], pos = 0; src.connect(w);
    /* The microphone runs at 44 or 48 thousand samples a second. Google wants 16 thousand, in pieces of a tenth of a second */
    w.port.onmessage = e => { if (box.mute || !box.up) { buf = []; pos = 0; return; } for (const v of e.data) buf.push(v); const n = Math.floor((buf.length - pos) / step); if (n < 1600) return; const out = new Int16Array(n); for (let i = 0; i < n; i++) { const a = Math.floor(pos + i * step), z = Math.max(a + 1, Math.floor(pos + (i + 1) * step)); let s = 0; for (let k = a; k < z; k++) s += buf[k] || 0; out[i] = Math.max(-1, Math.min(1, s / (z - a))) * 32767; } const used = pos + n * step, cut = Math.floor(used); buf = buf.slice(cut); pos = used - cut; if (box.ws.readyState === 1) box.ws.send(JSON.stringify({ realtimeInput: { audio: { data: b64(new Uint8Array(out.buffer)), mimeType: 'audio/pcm;rate=16000' } } })); };
    listen(); box.ws.send(JSON.stringify({ realtimeInput: { text: old ? '(He has just called you to carry on this chat aloud. Pick it up in one short, natural sentence.)' : '(He has just called you. Say a short, friendly hello and ask who he is meeting.)' } }));
  } catch (e) { if (!box.off) state(voiceWhy(e), 'sad'); }
}
/* While he talks, the app also looks things up itself and shows the facts on the screen. A dodging answer is sent back once. */
const factual = q => FACTY.test(q) || Object.values(FIELD).some(f => f.test(q)) || isLive(q);
async function helpTalk(box, t) {
  const S1 = { say: [], facts: [], head: '' }, paint = () => { const e = $('#tfacts'); if (!e || VX.s !== box || box.last !== t) return; e.innerHTML = (S1.say.length ? `<div class="found sayit"><b>You could say</b>${ul(S1.say)}</div>` : '') + (S1.facts.length ? `<div class="found"><b>${esc(S1.head)}</b>${ul(S1.facts)}</div>` : ''); }, keep = () => { if ((box.off || !$('#talk')) && T.turns.includes(t)) drawTurn(t); };
  if (box.off) return; box.last = t; const need = factual(t.q);
  if (dodge(t.ai.tell) && box.fixed !== t.q && box.up) { box.fixed = t.q; box.ws.send(JSON.stringify({ realtimeInput: { text: `(That dodged his question: "${t.q}". His client expects him to know. Search now if you need to, and answer it properly: real facts, names, rates, figures and dates, then one line he can say.)` } })); }
  if (isLive(t.q)) { t.live = await liveFacts(t.q).catch(() => []); if (t.live.length) { S1.head = t.live[0].t; S1.facts = t.live[0].f; if (t.live[0].say) S1.say = [t.live[0].say]; paint(); } }
  else { const n = numsFor(t.q, 1)[0]; if (n) { S1.head = 'Facts to quote'; S1.facts = n.f; paint(); } }
  /* Sentences and pointers for this moment, written by the text model, while the voice is still talking */
  const pack = async () => { const o = await askGemini(t); t.ai.ways = (o.ways || []).slice(0, 4).map(w => [clean1(w.way), clean1(w.say)]).filter(w => w[1]); t.ai.know = clean1(o.know); S1.say = t.ai.ways.map(w => w[1]).slice(0, 3); if (!S1.facts.length && t.pk?.facts.length) { S1.head = 'Facts to quote'; S1.facts = t.pk.facts; } paint(); keep(); };
  const web = async () => { if (!need || t.live?.length) return; const past2 = T.turns.slice(Math.max(0, t.n - 2), t.n).map(x => x.q).join('. '), w = await findOut(`${t.q}${t.q.length < 90 && past2 ? ` (They were talking about: ${past2})` : ''}`); if (w) { t.web = w; S1.head = 'Facts to quote, from Google'; S1.facts = w.list.slice(0, 5); paint(); keep(); } };
  await Promise.allSettled([pack(), web()]); keep();
}
function endTalk(box) {
  if (!box || box.off) return; box.off = true; box.play?.stop(); box.mic?.getTracks().forEach(t => t.stop()); try { box.ws?.close(); } catch { } box.ctx?.close().catch(() => { }); if (VX.s === box) VX.s = null;
  const d = $('#talk'); if (d) { d.remove(); if ($('#tf')) talkView(); } if (box.done) box.done();
}
const stopAll = () => { VX.rec?.abort(); if (VX.s) endTalk(VX.s); };

/* ---------- Listen to one reply ---------- */
async function hear(t, b) {
  if (VX.s) { const same = VX.s.btn === b; stopAll(); if (same) return; } if (!navigator.onLine) return note('The voice needs the internet. You are offline.');
  const box = VX.s = { off: false, btn: b, done: () => { if (b.isConnected) b.textContent = 'Listen'; } }, ctx = box.ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); b.textContent = 'Getting the voice\u2026'; let over = false;
  box.play = player(ctx, () => $(`#t${t.n} .face`), () => { if (over) endTalk(box); });
  const tell = t.ai ? t.ai.tell : t.r.tell, text = [tell, ...(t.live || []).flatMap(x => x.f), ...(t.web?.list || (t.pk?.facts || [])), ...waysOf(t).map(w => w[1] ? `${w[0]}. For example: ${w[1]}` : w[0]), knowOf(t) && 'Worth knowing: ' + knowOf(t)].filter(Boolean).join('\n');
  try { const ws = await goLive(readRules(), m => { if (box.off) return; for (const p of m.modelTurn?.parts || []) if (p.inlineData?.data) { box.play.add(p.inlineData.data); b.textContent = 'Stop'; } if (m.turnComplete || m.closed) { over = true; if (!box.play.busy()) endTalk(box); } }, box); if (!box.off) ws.send(JSON.stringify({ realtimeInput: { text: 'Say these notes aloud:\n' + text } })); }
  catch (e) { if (!box.off) { note(voiceWhy(e)); endTalk(box); } }
}

/* ---------- Speak instead of typing ---------- */
const note = s => { const e = $('#vsay'); if (e) { e.textContent = s; e.hidden = !s; } };
function dictate() {
  if (VX.rec) return VX.rec.stop(); const SR = window.SpeechRecognition || window.webkitSpeechRecognition, el = $('#tq'); if (!SR) return note('This browser cannot turn speech into text. Use Chrome or Safari, or the microphone key on your phone\'s keyboard.');
  stopAll(); const r = VX.rec = new SR(), had = el.value.trim(); let err = ''; r.lang = 'en-IN'; r.interimResults = true; r.continuous = false;
  const show = on => { $('#mic')?.classList.toggle('live', on); $('#mic')?.setAttribute('aria-label', on ? 'Stop and send' : 'Speak instead of typing'); }; show(true); note('Listening. Speak now. I send it when you stop.');
  r.onresult = e => { el.value = (had ? had + ' ' : '') + [...e.results].map(x => x[0].transcript).join(' ').replace(/\s+/g, ' ').trim(); };
  r.onerror = e => { err = e.error; };
  r.onend = () => { VX.rec = null; show(false); note(''); const said = el.value.trim(); if (err === 'aborted') return; if (err) return note({ 'not-allowed': 'Allow the microphone for this site in your browser settings, then tap again.', 'service-not-allowed': 'Speech typing is switched off here. On iPhone open the app in Safari, or use the microphone key on your keyboard.', 'no-speech': 'I did not hear anything. Tap the microphone and try again.', 'audio-capture': 'I cannot find a microphone.', network: 'Speech typing needs the internet.' }[err] || 'Speech typing did not work here. Try again, or use the microphone key on your keyboard.'); if (said && said !== had && el.isConnected) sendTurn(said); };
  try { r.start(); } catch { VX.rec = null; show(false); note('Speech typing did not start. Tap again.'); }
}

/* ---------- buttons ---------- */
const MICSVG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
function drawVoice() {
  if (inClaude || !$('#tf .in') || $('#mic')) return; const go = $('#tf .in .btn');
  $('#tq').insertAdjacentHTML('afterend', `<button type="button" class="btn2" id="mic" aria-label="Speak instead of typing" title="Speak instead of typing">${MICSVG}</button><button type="button" class="btn2" id="call">Talk with ${GUIDES[guide()].name}</button>`); go.before($('#call')); $('#tf .in').insertAdjacentHTML('beforebegin', '<p id="vsay" class="sm" role="status" hidden></p>');
  $('#mic').onclick = dictate; $('#call').onclick = startTalk;
}
const drawThen = drawAI; drawAI = () => { drawThen(); drawVoice(); };
const htmlFirst = turnHTML; turnHTML = t => { const h = htmlFirst(t); return !inClaude && gemKey() && t.n === T.turns.length - 1 && !t.wait ? h.replace('<div class="acts">', `<div class="acts"><button class="lnk hear" data-n="${t.n}">Listen</button>`) : h; };
document.addEventListener('click', e => { const b = e.target.closest('.hear'); if (b) hear(T.turns[b.dataset.n], b); });
const sendFirst = sendTurn; sendTurn = (...a) => { if (VX.s && !$('#talk')) stopAll(); note(''); sendFirst(...a); };
/* Never keep listening in the background */
document.addEventListener('visibilitychange', () => { if (document.hidden) stopAll(); }); addEventListener('hashchange', stopAll); addEventListener('pagehide', stopAll);
drawVoice(); T.turns.length && drawTurn(T.turns.at(-1));
