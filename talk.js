/* Talk, second version. Google's live voices often ignore sound that is streamed to them and send nothing back. So the app itself hears when he starts and stops, sends each thing he said as one finished message, and tries other natural voices when one stays silent. It never uses the device's computer voice. */
const wav = pcm => { const b = new ArrayBuffer(44 + pcm.length * 2), v = new DataView(b), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, pcm.length * 2, true); new Int16Array(b, 44).set(pcm); return new Uint8Array(b); };
/* His words as text, through Gemini's normal free service. '' means there was no speech */
async function wordsOf(pcm) {
  let last; const data = b64(wav(pcm)); for (const m of store.get('gemm', []).filter(m => m?.id).sort((a, b) => /lite/.test(b.id) - /lite/.test(a.id)).slice(0, 3)) try { const d = await gemCall(`models/${m.id}:generateContent`, { contents: [{ role: 'user', parts: [{ text: 'Write down the words spoken in this recording, with English letters. The speaker is Indian and may mix Hindi and English. Give only the words. If nobody speaks, reply only with NONE.' }, { inlineData: { mimeType: 'audio/wav', data } }] }], generationConfig: { temperature: 0, maxOutputTokens: 600, ...(m.think ? { thinkingConfig: { thinkingLevel: m.think } } : {}) } }, undefined, AbortSignal.timeout(12000)), s = (d.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('').trim(); return /^\W*none\W*$/i.test(s) ? '' : s; } catch (e) { last = e; if (e.bad) break; }
  throw last || Error('no model');
}
/* Greetings and small talk need a friendly word, never facts */
const HI1 = /^(oh |so |ok(ay)?[ ,]+)?(hi+|hello+|hey+|namaste|namaskar|good (morning|afternoon|evening)|thanks?( you)?|ok(ay)?|great|nice|bye|how are you( doing)?|can you hear me|are you there|what'?s up)([ ,!.?]+(kabir|tara|there|ji|friend|how are you( doing)?|today|can you hear me|are you there|again|so much|very much|bhai|yaar))*\W*$/i;
const smallSay = q => /hear me|are you there/i.test(q) ? 'Yes, I can hear you clearly. Who are we talking about today?' : /how are you|what'?s up/i.test(q) ? 'I am very well, thank you. How is your day going? Is there a client you want to prepare for?' : /thank/i.test(q) ? 'Any time. Shall we go through anything else?' : /bye/i.test(q) ? 'Bye! All the best with the meeting.' : choose(['Hello! Good to hear from you. Who are you meeting?', 'Hi! Nice to talk to you. Is there a client you want to prepare for?'], q + T.turns.length);
const readHi = readAs; readAs = q => HI1.test(q) && /kabir|tara|hear me|are you there/i.test(q) ? 'hi' : readHi(q);
const turnHi = aiTurn; aiTurn = async (t, again) => { if (t.as !== 'hi' || !HI1.test(t.q)) return turnHi(t, again); t.r = { ...t.r, tell: smallSay(t.q), say: '', alts: [] }; drawTurn(t); };
/* A fact has a figure or a name in it. General remarks are dropped */
const askSolid = askGemini; askGemini = async (t, again) => { const o = await askSolid(t, again); if (t.pk?.facts) t.pk.facts = t.pk.facts.filter(f => /\d/.test(f) || /[a-z,] [A-Z][a-z]/.test(f)); return o; };
const toolTalk = runTool; runTool = (...a) => { if (VX.s) VX.s.tool = Date.now(); return toolTalk(...a); };

/* Gemini's reading voice: natural, but only a few times a day on the free plan */
async function sayNice(text) {
  if (store.get('ttsout', 0) > Date.now()) return null; let ids = store.get('ttsm', []); if (!ids.length) { const d = await gemCall('models?pageSize=200'); ids = d.models.map(m => m.name.replace('models/', '')).filter(n => /tts/.test(n)).sort((a, b) => /flash/.test(b) - /flash/.test(a) || b.localeCompare(a)).slice(0, 3); store.set('ttsm', ids); }
  let full = ids.length > 0; for (const id of ids) try { const d = await gemCall(`models/${id}:generateContent`, { contents: [{ role: 'user', parts: [{ text: `Say this warmly, in natural Indian English, like a friend on the phone: ${text}` }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: TALKER[guide()] } } } } }, undefined, AbortSignal.timeout(14000)), a = d.candidates?.[0]?.content?.parts?.find(p => p.inlineData?.data)?.inlineData.data; if (a) return a; full = false; } catch (e) { if (e.code !== 429) full = false; if (e.bad) break; }
  if (full) store.set('ttsout', Date.now() + 36e5); return null;
}

async function startTalk() {
  if (!gemKey()) { note('Connect Gemini first. It is free, and the voice comes with it.'); $('.gem')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
  if (!navigator.onLine) return note('The voice needs the internet. You are offline.');
  stopAll(); const g = guide(), name = GUIDES[g].name, box = VX.s = { off: false, mute: false, me: '', up: false, opens: 0, u: null, last: '', asText: store.get('vtext', '') === today() }, d = document.createElement('dialog'); d.id = 'talk';
  d.innerHTML = `<button type="button" class="tface" id="tcut" aria-label="${name}. Tap to cut in">${face(g, 'on big mood-think')}</button><p id="tstate" role="status">Connecting\u2026</p><div id="tlevel" aria-hidden="true"><i></i></div><p id="tcap"></p><div id="tfacts"></div><div class="row"><button type="button" class="btn" id="tdone" hidden></button><button type="button" class="btn2" id="tmute" aria-pressed="false">Mute me</button><button type="button" class="btn2" id="tend">End talk</button></div><p class="mut sm" id="tfoot">For your own preparation. Google hears what the microphone hears, so do not use this with a client in the room. Leave out client names.</p>`;
  document.body.append(d); d.showModal();
  const f = () => $('#talk .face'), mine = () => !box.off && VX.s === box, btn = s => { const b = $('#tdone'); if (b) { b.hidden = !s; b.textContent = s || ''; } }, state = (s, m) => { const e = $('#tstate'); if (e && mine()) { e.textContent = s; if (m) setMood(f(), m); } }, cap = s => { const e = $('#tcap'); if (e && mine()) { e.textContent = s; e.scrollTop = e.scrollHeight; } };
  const clear1 = u => { if (u) { clearTimeout(u.timer); clearTimeout(u.slow); } }, end1 = u => { if (u) { u.wait = false; u.done = true; clear1(u); } };
  /* While he speaks, or is about to, the microphone is not used: his own voice from the loudspeaker must not cut him off */
  const speaking = () => box.play?.busy() || box.u?.got && !box.u.done || Date.now() < (box.hold || 0);
  const listen = () => { if (box.off || box.u?.wait || box.wait2 || box.play?.busy()) return; box.quiet = 0; box.hold = Date.now() + 450; btn(''); state(box.mute ? 'You are muted. Tap Unmute me to go on' : box.read ? 'My voice is out for now. Read my answer, then just speak' : 'I am listening. Just speak', 'curious'); box.read = false; };
  const idle = () => { const u = box.u; if (u?.got && !u.done) { clearTimeout(box.lag); box.lag = setTimeout(() => { if (u === box.u && !box.play.busy()) { end1(u); listen(); } }, 4000); } else listen(); };
  const cutIn = () => { if (!speaking()) return; box.play.stop(); if (box.u && !box.u.done) box.skip = true; box.deaf = true; end1(box.u); listen(); };
  d.onclose = () => endTalk(box); $('#tend').onclick = () => d.close(); $('#tcut').onclick = cutIn; $('#tdone').onclick = () => speaking() ? cutIn() : finish(true);
  $('#tmute').onclick = e => { if (!box.mute) finish(true); box.mute = !box.mute; e.target.textContent = box.mute ? 'Unmute me' : 'Mute me'; e.target.setAttribute('aria-pressed', box.mute); if (!speaking()) listen(); };
  const ctx = box.ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); d.addEventListener('click', () => ctx.state === 'suspended' && ctx.resume()); box.play = player(ctx, f, idle);
  try { box.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); } catch { return state('I cannot hear you. Allow the microphone for this site in your browser settings, then try again.', 'sad'); }
  if (box.off) return box.mic.getTracks().forEach(t => t.stop()); ctx.resume();

  /* ---- Gemini's reading voice, for when the live voices are silent. If that is out too, he reads the answer on the screen ---- */
  const aloud = async (text, quiet) => { if (box.off) return; if (!text) return listen(); box.deaf = true; box.last = text; cap(text); const u = box.u; if (!quiet) { state('One moment\u2026', 'think'); box.wait2 = true; const a = await sayNice(text).catch(() => null); box.wait2 = false; if (box.off || u !== box.u) return; if (a) { box.play.add(a); state(`${name} is speaking`, 'happy'); return btn('Let me speak'); } } box.read = true; listen(); };

  /* ---- facts and sentences on the screen for what was just said ---- */
  const show = t => { const e = $('#tfacts'); if (!e || !mine() || box.u?.t !== t) return; const say = [...(t.live || []).map(x => x.say), ...(t.ai?.ways || []).map(w => w[1])].filter(Boolean).slice(0, 3), n = numsFor(t.q, 1)[0], facts = (t.live?.length ? t.live[0].f : t.web?.list?.length ? t.web.list : t.pk?.facts?.length ? t.pk.facts : n?.f || []).slice(0, 5); e.innerHTML = (say.length ? `<div class="found sayit"><b>You could say</b>${ul(say)}</div>` : '') + (facts.length ? `<div class="found"><b>Facts to quote</b>${ul(facts)}</div>` : ''); };
  const work = async (u, q) => {
    if (HI1.test(q)) return { small: true, ai: { tell: smallSay(q), ways: [] } };
    const as = readAs(q), t = u.t = { n: T.turns.length, q, as, r: think(q, as), ai: null }; t.r.mode = as; T.turns.push(t); setTopic(q); S.last = { q, mode: as }; show(t);
    if (isLive(q)) { t.live = await liveFacts(q).catch(() => []); show(t); }
    try { const o = await askGemini(t); t.ai = { tell: clean1(o.answer), ways: (o.ways || []).slice(0, 4).map(w => [clean1(w.way), clean1(w.say)]).filter(w => w[1]), know: clean1(o.know), care: clean1(o.careful), look: '', mood: o.mood || 'calm' }; } catch { await freePack(t).catch(() => 0); if (!t.ai) t.ai = { tell: t.r.tell || '', ways: waysOf(t), know: '', care: '', mood: 'calm' }; }
    if (u.voice && !dodge(u.voice)) t.ai.tell = u.voice; show(t); if (!t.live?.length && factual(q)) findOut(q).then(w => { if (w) { t.web = w; show(t); if ((box.off || !$('#talk')) && T.turns.includes(t)) drawTurn(t); } }).catch(() => { }); return t;
  };
  const written = t => { const live = t.live?.[0], say = t.ai.ways[0]?.[1]; return [live ? live.f.slice(0, 2).join('. ') : t.ai.tell || (t.pk?.facts || []).slice(0, 2).join('. '), say && `You could say: ${say}`].filter(Boolean).join(' '); };

  /* ---- Gemini's voice ---- */
  const send = parts => { if (box.ws?.readyState !== 1) return false; box.deaf = false; box.me = ''; try { box.ws.send(JSON.stringify({ clientContent: { turns: [{ role: 'user', parts }], turnComplete: true } })); return true; } catch { return false; } };
  let rules = ''; const open1 = async () => { box.opens++; box.up = false; await liveBase(rules, on, box, 3); if (box.off) throw Error('stopped'); box.up = true; box.skip = false; };
  /* Leave this voice and connect to another one */
  const swap = async () => { const V0 = store.get('voicew', {}), i = LIVES.indexOf(V0[3]?.[0]); if (i >= 0) LIVES.push(...LIVES.splice(i, 1)); store.set('voicew', { ...V0, 3: null }); const w = box.ws; if (w) { w.onclose = w.onmessage = null; try { w.close(); } catch { } } await Promise.race([open1(), new Promise((_, no) => setTimeout(() => no(Error('slow')), 9000))]); };
  const await1 = (u, ms) => { clearTimeout(u.timer); u.timer = setTimeout(() => Date.now() - (box.tool || 0) < 6000 ? await1(u, 4000) : rescue(u), ms); };
  /* No voice came back. 1: the same question as text, which the voices answer more reliably. 2: another voice. 3: Gemini's reading voice, or the answer on the screen */
  async function rescue(u) {
    if (box.off || u !== box.u || !u.wait || u.busy) return; u.busy = true; clear1(u); state('One moment\u2026', 'think'); u.step = (u.step || 0) + 1; const still1 = () => !box.off && u === box.u && u.wait;
    if (u.hello) { if (u.step === 1) try { await swap(); u.busy = false; if (!still1()) return; send([{ text: '(He has just called you. Say a short, friendly hello and ask who he is meeting.)' }]); return await1(u, 5000); } catch { } if (!still1()) return; box.noVoice = true; end1(u); return aloud('Hello! Who are you meeting today?', true); }
    const q = await Promise.race([u.words, new Promise(r => setTimeout(r, 9000, null))]); if (!still1()) return; if (q === '') { end1(u); return listen(); }
    if (q && u.step === 1 && box.up && !u.asText) { u.asText = box.asText = true; store.set('vtext', today()); if (send([{ text: q }])) { u.busy = false; return await1(u, 5000); } u.step = 2; }
    if (q && u.step <= 2 && box.opens < 5 && !box.noVoice) try { u.step = 2; await swap(); if (!still1()) return; if (send([{ text: q }])) { u.busy = false; return await1(u, 6000); } } catch { box.noVoice = true; }
    if (!still1()) return; box.noVoice = true; const t = await Promise.race([u.job, new Promise(r => setTimeout(r, 20000, null))]); if (!still1()) return; end1(u); if (t === '') return listen(); if (!t?.ai) return state('I could not make out the words. Say it again, or type it', 'sad'); aloud(written(t));
  }
  function on(m) {
    if (box.off) return; const u = box.u;
    if (m.closed) { box.up = false; if (u && (u.wait || u.got && !u.done && !box.play.busy())) { u.wait = true; u.got = false; u.step = Math.max(1, u.step || 0); rescue(u); } else if (box.opens < 5) open1().catch(() => { }); return; }
    if (box.skip) { if (m.interrupted || m.turnComplete) box.skip = false; return; } if (box.deaf || !u) return;
    if (m.outputTranscription?.text) { box.me += m.outputTranscription.text; cap(box.me); }
    for (const p of m.modelTurn?.parts || []) if (p.inlineData?.data?.length > 64) { box.play.add(p.inlineData.data); if (!u.got) { u.got = true; u.wait = false; clear1(u); state(`${name} is speaking. Tap him to cut in`.replace('him', g === 'kabir' ? 'him' : 'her'), 'happy'); btn('Let me speak'); } }
    if (!m.turnComplete) return; const me = box.me.trim(); box.me = '';
    if (u.got) { if (!u.step && !u.hello && me && me.split(' ').length < 4 && !/[.!?]$/.test(me)) { /* he stopped after two words: ask again */ u.got = false; u.wait = true; return rescue(u); } u.done = true; u.voice = box.last = me; if (u.t?.ai && me && !dodge(me)) u.t.ai.tell = me; if (!box.play.busy()) listen(); }
    else if (u.wait && !u.busy) await1(u, 2500); /* an empty reply, or the end of an earlier one */
  }

  /* ---- hearing when he starts and stops ---- */
  let take = [], pre = [], loud = [], floor = .004, voiced = 0, still = 0; const wipe = () => { take = []; pre = []; loud = []; voiced = still = 0; box.talking = false; };
  const same = q => { const A = toks(q).filter(w => w.length > 2), B = new Set(toks(box.last)); return A.length > 2 && A.filter(w => B.has(w)).length / A.length > .75; };
  function finish(force) {
    if (!box.talking) return; const all = take, n = voiced; wipe(); btn(''); if (n < (force ? 2 : 3)) return listen();
    const pcm = new Int16Array(all.length * 1600); all.forEach((x, i) => pcm.set(x, i * 1600)); clear1(box.u); const u = box.u = { wait: true }, at = Date.now(), e = $('#tfacts'); if (e) e.innerHTML = ''; cap(''); state('Thinking\u2026', 'think');
    /* his words: '' when nobody spoke, or when the microphone only heard the guide */
    u.words = wordsOf(pcm).then(q => { if (!q || same(q)) { if (u === box.u && !u.got) { box.deaf = true; end1(u); listen(); } return ''; } if (u === box.u && !u.got) cap('You: ' + q); return q; }, () => null);
    u.job = u.words.then(q => box.off || q === '' ? '' : q ? work(u, q) : null).catch(() => null); u.slow = setTimeout(() => u === box.u && u.wait && !u.busy && state('Looking it up\u2026', 'think'), 4500);
    if (box.noVoice) { u.step = 2; return rescue(u); } if (!box.up) { u.step = 1; return rescue(u); }
    if (box.asText) { u.asText = true; u.words.then(q => { if (!q || !u.wait || u !== box.u) return q === null && send([{ inlineData: { mimeType: 'audio/pcm;rate=16000', data: b64(new Uint8Array(pcm.buffer)) } }]); send([{ text: q }]); await1(u, 7000); }); return await1(u, 14000); }
    if (!send([{ inlineData: { mimeType: 'audio/pcm;rate=16000', data: b64(new Uint8Array(pcm.buffer)) } }])) { u.step = 1; return rescue(u); } await1(u, 12000); u.words.then(q => { if (q && u.wait && !u.busy) await1(u, Math.max(1500, 6500 - (Date.now() - at))); });
  }
  const piece = p => {
    let s = 0; for (const v of p) s += v * v; const r = Math.sqrt(s / p.length) / 32768, i = $('#tlevel i'), shut = box.mute || speaking(); if (i) i.style.width = Math.min(100, shut ? 0 : r * 900) + '%'; if (shut) { if (box.talking || pre.length) wipe(); return; }
    if (!box.heard && r > .0008) box.heard = true; box.quiet = (box.quiet || 0) + 1; if (!box.heard && box.quiet === 60) state('No sound is coming from your microphone. Check that it is switched on and not used by another app', 'sad');
    const thr = Math.max(.008, floor * 2.5), hi = r > thr; if (!box.talking) { floor = r < floor ? r : floor * .97 + Math.min(r, .03) * .03; pre.push(p); if (pre.length > 5) pre.shift(); loud.push(hi); if (loud.length > 3) loud.shift(); if (loud.filter(Boolean).length < 2) return; box.talking = true; take = pre; voiced = 2; still = 0; clear1(box.u); if (box.u?.wait) { box.deaf = true; end1(box.u); } state('I hear you\u2026', 'curious'); btn('I have finished'); return; }
    take.push(p); if (r > thr * .8) { voiced++; still = 0; } else still++; if (still >= 9 || take.length > 450) finish();
  };
  try {
    const src = ctx.createMediaStreamSource(box.mic), url = URL.createObjectURL(new Blob(['registerProcessor("mic",class extends AudioWorkletProcessor{process(i){if(i[0][0])this.port.postMessage(i[0][0].slice(0));return true}})'], { type: 'text/javascript' })); await ctx.audioWorklet.addModule(url); URL.revokeObjectURL(url); if (box.off) return;
    const w = new AudioWorkletNode(ctx, 'mic'), step = ctx.sampleRate / 16000; let buf = [], pos = 0; src.connect(w);
    /* The microphone runs at 44 or 48 thousand samples a second. Google wants 16 thousand. Pieces of a tenth of a second */
    w.port.onmessage = e => { if (box.off) return; for (const v of e.data) buf.push(v); while (Math.floor((buf.length - pos) / step) >= 1600) { const out = new Int16Array(1600); for (let i = 0; i < 1600; i++) { const a = Math.floor(pos + i * step), z = Math.max(a + 1, Math.floor(pos + (i + 1) * step)); let s = 0; for (let k = a; k < z; k++) s += buf[k] || 0; out[i] = Math.max(-1, Math.min(1, s / (z - a))) * 32767; } const used = pos + 1600 * step, cut = Math.floor(used); buf = buf.slice(cut); pos = used - cut; if (box.ready) piece(out); } };
    const old = T.turns.slice(-8).map(t => `He: ${t.q}\nYou: ${t.ai ? [t.ai.tell, ...(t.web?.list || []), ...t.ai.ways.map(w => w[1])].join(' ') : t.r.say || ''}`).join('\n').slice(-4000); rules = talkRules() + (old ? `\n\nEarlier in this chat:\n${old}` : '');
    const hello = box.u = { hello: true, wait: true }; try { await open1(); } catch (e) { if (box.off) return; if (e.bad) return state('Your key has stopped working. Close this and add a new key', 'sad'); box.noVoice = true; }
    box.ready = true; if (box.noVoice) { end1(hello); return aloud('Hello! Who are you meeting today?', true); } send([{ text: old ? '(He has just called you to carry on this chat aloud. Pick it up in one short, natural sentence.)' : '(He has just called you. Say a short, friendly hello and ask who he is meeting.)' }]); await1(hello, 6500);
  } catch (e) { if (!box.off) state('The microphone did not start. Close this and try again', 'sad'); }
}
document.head.insertAdjacentHTML('beforeend', '<style>#tlevel{height:6px;border-radius:3px;background:var(--line);width:150px;margin:0 auto 12px;overflow:hidden}#tlevel i{display:block;height:100%;width:0;border-radius:3px;background:#2f6fd6;transition:width .1s linear}#talk[open]{display:flex;flex-direction:column;overflow:hidden}#talk>*{flex:none}#talk #tcut{border:0;background:none;padding:0;margin:0 auto;border-radius:50%;cursor:pointer}#talk #tcap{min-height:1.5em;max-height:22dvh;overflow:auto;margin-bottom:12px}#talk #tfacts{flex:0 1 auto;min-height:0;max-height:none;overflow:auto}#talk .row{margin:12px 0 10px}#talk:has(.found) #tfoot{display:none}</style>');
if ($('#call')) $('#call').onclick = startTalk;
/* The Listen button: Gemini's live voice, then its reading voice. Never the device's computer voice */
hear = async (t, b) => {
  const again = VX.s?.btn === b; hearBase(t, b); if (again) return; let heard = false; for (let i = 0; i < 30; i++) { await new Promise(r => setTimeout(r, 300)); if (b.textContent === 'Stop') heard = true; if (heard || VX.s && VX.s.btn !== b) return; if (!VX.s) break; }
  if (!b.isConnected) return; const out = $('#vsay')?.textContent; if (!VX.s && !/limit|did not answer/.test(out || '')) return; if (VX.s) stopAll();
  const box = VX.s = { off: false, btn: b, done: () => { if (b.isConnected) b.textContent = 'Listen'; } }, ctx = box.ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); box.play = player(ctx, () => $(`#t${t.n} .face`), () => endTalk(box)); b.textContent = 'Getting the voice\u2026'; note('');
  const a = await sayNice([t.ai ? t.ai.tell : t.r.tell, ...waysOf(t).map(w => w[1])].filter(Boolean).join('. ').slice(0, 900)).catch(() => null); if (box.off) return; if (a) { box.play.add(a); b.textContent = 'Stop'; } else { endTalk(box); note('Gemini\'s voice is out for now. Please read the reply on the screen.'); }
};
/* An earlier version used the computer voice. If it is still talking, stop it */
window.speechSynthesis?.cancel(); addEventListener('pagehide', () => window.speechSynthesis?.cancel());
