/* Talk, second version. Google's live voices often ignore sound that is streamed to them and send nothing back. So the app itself hears when he starts and stops, sends each thing he said as one finished message, and answers another way when the voice stays silent. */
const wav = pcm => { const b = new ArrayBuffer(44 + pcm.length * 2), v = new DataView(b), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, pcm.length * 2, true); new Int16Array(b, 44).set(pcm); return new Uint8Array(b); };
/* His words as text, through Gemini's normal free service. '' means there was no speech */
async function wordsOf(pcm) {
  let last; const data = b64(wav(pcm)); for (const m of store.get('gemm', []).filter(m => m?.id).sort((a, b) => /lite/.test(b.id) - /lite/.test(a.id)).slice(0, 3)) try { const d = await gemCall(`models/${m.id}:generateContent`, { contents: [{ role: 'user', parts: [{ text: 'Write down the words spoken in this recording, with English letters. The speaker is Indian and may mix Hindi and English. Give only the words. If nobody speaks, reply only with NONE.' }, { inlineData: { mimeType: 'audio/wav', data } }] }], generationConfig: { temperature: 0, maxOutputTokens: 600, ...(m.think ? { thinkingConfig: { thinkingLevel: m.think } } : {}) } }, undefined, AbortSignal.timeout(12000)), s = (d.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('').trim(); return /^\W*none\W*$/i.test(s) ? '' : s; } catch (e) { last = e; if (e.bad) break; }
  throw last || Error('no model');
}
async function startTalk() {
  if (!gemKey()) { note('Connect Gemini first. It is free, and the voice comes with it.'); $('.gem')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
  if (!navigator.onLine) return note('The voice needs the internet. You are offline.');
  stopAll(); speechSynthesis?.cancel(); const g = guide(), name = GUIDES[g].name, box = VX.s = { off: false, mute: false, me: '', up: false, miss: 0, opens: 0, u: null }, d = document.createElement('dialog'); d.id = 'talk';
  d.innerHTML = `<div class="tface">${face(g, 'on big mood-think')}</div><p id="tstate" role="status">Connecting\u2026</p><div id="tlevel" aria-hidden="true"><i></i></div><p id="tcap"></p><div id="tfacts"></div><div class="row"><button type="button" class="btn" id="tdone" hidden>I have finished</button><button type="button" class="btn2" id="tmute" aria-pressed="false">Mute me</button><button type="button" class="btn2" id="tend">End talk</button></div><p class="mut sm">For your own preparation. Google hears what the microphone hears, so do not use this with a client in the room. Leave out client names. Earphones work best.</p>`;
  document.body.append(d); d.showModal();
  const f = () => $('#talk .face'), state = (s, m) => { const e = $('#tstate'); if (e && VX.s === box) { e.textContent = s; if (m) setMood(f(), m); } }, cap = s => { const e = $('#tcap'); if (e && VX.s === box) e.textContent = s.length > 260 ? '\u2026' + s.slice(-260) : s; };
  const listen = () => { if (box.off || box.u?.wait) return; box.quiet = 0; state(box.mute ? 'You are muted' : 'I am listening. Just speak', 'curious'); };
  d.onclose = () => endTalk(box); $('#tend').onclick = () => d.close(); $('#tdone').onclick = () => finish(true);
  $('#tmute').onclick = e => { if (!box.mute) finish(true); box.mute = !box.mute; e.target.textContent = box.mute ? 'Unmute me' : 'Mute me'; e.target.setAttribute('aria-pressed', box.mute); if (!box.play?.busy() && !box.aloud) listen(); };
  const ctx = box.ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); d.addEventListener('click', () => ctx.state === 'suspended' && ctx.resume()); box.play = player(ctx, f, listen);
  try { box.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); } catch { return state('I cannot hear you. Allow the microphone for this site in your browser settings, then try again.', 'sad'); }
  if (box.off) return box.mic.getTracks().forEach(t => t.stop()); ctx.resume();

  /* ---- answering aloud with the device's own voice, when Gemini's is silent ---- */
  const aloud = text => { if (box.off || !text) return listen(); box.deaf = true; cap(text); state(`${name} is speaking`, 'happy'); const S1 = window.speechSynthesis, over = () => { if (!box.aloud) return; box.aloud = false; clearTimeout(box.at); f()?.classList.remove('talks'); listen(); }; if (!S1) { box.aloud = false; return listen(); }
    box.aloud = true; f()?.classList.add('talks'); S1.cancel(); const V1 = S1.getVoices(), man = g === 'kabir', L1 = V1.filter(v => /en.IN/i.test(v.lang)), v = L1.find(v => man ? /prabhat|rishi|ravi|\bmale/i.test(v.name) : /neerja|veena|heera|female/i.test(v.name)) || L1.find(v => /natural|online|google/i.test(v.name)) || L1[0] || V1.find(v => /^en/i.test(v.lang)), u = new SpeechSynthesisUtterance(text); if (v) u.voice = v; u.lang = v?.lang || 'en-IN'; u.rate = .97; u.onend = u.onerror = over; S1.speak(u); box.at = setTimeout(over, 5000 + text.length * 95); };
  const hush = () => { if (box.aloud) { box.aloud = false; clearTimeout(box.at); window.speechSynthesis?.cancel(); f()?.classList.remove('talks'); } };

  /* ---- facts and sentences on the screen for what he just said ---- */
  const show = t => { const e = $('#tfacts'); if (!e || VX.s !== box || box.u?.t !== t) return; const say = [...(t.live || []).map(x => x.say), ...(t.ai?.ways || []).map(w => w[1])].filter(Boolean).slice(0, 3), n = numsFor(t.q, 1)[0], facts = (t.live?.length ? t.live[0].f : t.web?.list?.length ? t.web.list : t.pk?.facts?.length ? t.pk.facts : n?.f || []).slice(0, 5); e.innerHTML = (say.length ? `<div class="found sayit"><b>You could say</b>${ul(say)}</div>` : '') + (facts.length ? `<div class="found"><b>Facts to quote</b>${ul(facts)}</div>` : ''); };
  const work = async (u, q) => {
    const as = readAs(q), t = u.t = { n: T.turns.length, q, as, r: think(q, as), ai: null }; t.r.mode = as; T.turns.push(t); setTopic(q); S.last = { q, mode: as }; show(t);
    if (isLive(q)) { t.live = await liveFacts(q).catch(() => []); show(t); }
    try { const o = await askGemini(t); t.ai = { tell: clean1(o.answer), ways: (o.ways || []).slice(0, 4).map(w => [clean1(w.way), clean1(w.say)]).filter(w => w[1]), know: clean1(o.know), care: clean1(o.careful), look: '', mood: o.mood || 'calm' }; } catch { await freePack(t).catch(() => 0); if (!t.ai) t.ai = { tell: t.r.tell || '', ways: waysOf(t), know: '', care: '', mood: 'calm' }; }
    if (u.voice && !dodge(u.voice)) t.ai.tell = u.voice; show(t); if (!t.live?.length && factual(q)) findOut(q).then(w => { if (w) { t.web = w; show(t); if ((box.off || !$('#talk')) && T.turns.includes(t)) drawTurn(t); } }).catch(() => { }); return t;
  };
  /* The voice stayed silent: read out the written answer instead */
  const byHand = async u => {
    if (box.off || u !== box.u || u.done || u.hand) return; u.hand = true; clearTimeout(u.timer); clearTimeout(u.slow); box.deaf = true; box.miss++; if (box.up) { /* this voice stayed silent: try another one, and after that stop waiting for voices */ const V0 = store.get('voicew', {}), id = V0[3]?.[0], i = LIVES.indexOf(id); if (i >= 0) LIVES.push(...LIVES.splice(i, 1)); store.set('voicew', { ...V0, 3: null }); if (box.miss > 1) box.byHand = true; try { box.ws?.close(); } catch { } }
    if (u.hello) { u.wait = false; u.done = true; return aloud('Hello! Who are you meeting today?'); } state('One moment\u2026', 'think');
    const t = await Promise.race([u.job, new Promise(r => setTimeout(r, 25000, null))]); if (box.off || u !== box.u) return; u.wait = false; u.done = true; if (t === '') return listen();
    if (!t?.ai) { state('I could not make out the words. Say it again, or type it', 'sad'); return; }
    const live = t.live?.[0], say = t.ai.ways[0]?.[1]; aloud([live ? live.f.slice(0, 2).join('. ') : t.ai.tell || (t.pk?.facts || []).slice(0, 2).join('. '), say && `You could say: ${say}`].filter(Boolean).join(' '));
  };
  const await1 = (u, ms) => { clearTimeout(u.timer); u.timer = setTimeout(() => byHand(u), ms); };

  /* ---- what Gemini's voice sends back ---- */
  const on = m => {
    if (box.off) return; const u = box.u; if (m.closed) { box.up = false; if (u?.wait && !u.hand) byHand(u); if (!box.byHand && box.opens < 4) open1().catch(() => { box.byHand = true; }); else box.byHand = true; return; }
    if (box.deaf) return; if (m.interrupted) box.play.stop();
    if (m.outputTranscription?.text) { box.me += m.outputTranscription.text; cap(box.me); }
    for (const p of m.modelTurn?.parts || []) if (p.inlineData?.data?.length > 64) { box.play.add(p.inlineData.data); if (u) { u.got = true; u.wait = false; clearTimeout(u.timer); clearTimeout(u.slow); } state(`${name} is speaking. You can cut in`, 'happy'); }
    if (m.turnComplete && u) { const me = box.me.trim(); box.me = ''; if (u.got) { box.miss = 0; u.done = true; u.voice = me; if (u.t?.ai && me && !dodge(me)) u.t.ai.tell = me; if (!box.play.busy()) listen(); } else if (me && !u.hand) { u.voice = me; u.wait = false; u.done = true; clearTimeout(u.timer); clearTimeout(u.slow); aloud(me); } else if (u.wait && !u.tool) byHand(u); }
  };
  const send = parts => box.ws.send(JSON.stringify({ clientContent: { turns: [{ role: 'user', parts }], turnComplete: true } }));
  let rules = ''; const open1 = async () => { box.opens++; await liveBase(rules, on, box, 3); if (box.off) throw Error('stopped'); box.up = true; };

  /* ---- hearing when he starts and stops ---- */
  let take = [], pre = [], loud = [], floor = .004, voiced = 0, still = 0;
  function finish(force) {
    if (!box.talking && !(force && voiced > 1)) return; const all = take; box.talking = false; take = []; pre = []; loud = []; const n = voiced; voiced = still = 0; const b = $('#tdone'); if (b) b.hidden = true; if (n < 3 && !force || !all.length) return listen();
    const pcm = new Int16Array(all.length * 1600); all.forEach((x, i) => pcm.set(x, i * 1600)); if (box.u) { clearTimeout(box.u.timer); clearTimeout(box.u.slow); }
    const u = box.u = { wait: true }; box.me = ''; box.deaf = false; box.play.stop(); const e = $('#tfacts'); if (e) e.innerHTML = ''; cap(''); state('Thinking\u2026', 'think');
    u.job = wordsOf(pcm).then(q => { if (box.off) return ''; if (!q) { if (u === box.u && !u.got) { u.wait = false; u.done = true; clearTimeout(u.timer); clearTimeout(u.slow); box.deaf = true; listen(); } return ''; } if (u === box.u && !u.got) cap('You: ' + q); return work(u, q); }).catch(() => null);
    if (box.up && !box.byHand && box.ws.readyState === 1) { try { send([{ inlineData: { mimeType: 'audio/pcm;rate=16000', data: b64(new Uint8Array(pcm.buffer)) } }]); } catch { return byHand(u); } u.slow = setTimeout(() => u === box.u && u.wait && state('Looking it up\u2026', 'think'), 4500); /* a search takes the voice a few seconds. Once the written answer is ready, the wait is short */ const at = Date.now(); await1(u, 13000); u.job.then(t => { if (t?.ai && u.wait && !u.hand) await1(u, Math.max(1200, 6500 - (Date.now() - at))); }); } else byHand(u);
  }
  const piece = p => {
    let s = 0; for (const v of p) s += v * v; const r = Math.sqrt(s / p.length) / 32768, i = $('#tlevel i'); if (i) i.style.width = Math.min(100, box.mute ? 0 : r * 900) + '%'; if (box.mute || box.aloud) { pre = []; loud = []; return; }
    if (!box.heard && r > .0008) box.heard = true; box.quiet = (box.quiet || 0) + 1; if (!box.heard && box.quiet === 60) state('No sound is coming from your microphone. Check that it is switched on and not used by another app', 'sad');
    const busy = box.play.busy(), thr = Math.max(busy ? .03 : .008, floor * (busy ? 4 : 2.5)), hi = r > thr; if (!box.talking) { floor = r < floor ? r : floor * .97 + Math.min(r, .03) * .03; pre.push(p); if (pre.length > 5) pre.shift(); loud.push(hi); if (loud.length > 3) loud.shift(); if (loud.filter(Boolean).length < (busy ? 3 : 2)) return; box.talking = true; take = pre; voiced = 2; still = 0; hush(); if (busy) { box.play.stop(); box.deaf = true; } state('I hear you\u2026', 'curious'); const b = $('#tdone'); if (b) b.hidden = false; return; }
    take.push(p); if (r > thr * .8) { voiced++; still = 0; } else still++; if (still >= 9 || take.length > 450) finish();
  };
  try {
    const src = ctx.createMediaStreamSource(box.mic), url = URL.createObjectURL(new Blob(['registerProcessor("mic",class extends AudioWorkletProcessor{process(i){if(i[0][0])this.port.postMessage(i[0][0].slice(0));return true}})'], { type: 'text/javascript' })); await ctx.audioWorklet.addModule(url); URL.revokeObjectURL(url); if (box.off) return;
    const w = new AudioWorkletNode(ctx, 'mic'), step = ctx.sampleRate / 16000; let buf = [], pos = 0; src.connect(w);
    /* The microphone runs at 44 or 48 thousand samples a second. Google wants 16 thousand. Pieces of a tenth of a second */
    w.port.onmessage = e => { if (box.off) return; for (const v of e.data) buf.push(v); while (Math.floor((buf.length - pos) / step) >= 1600) { const out = new Int16Array(1600); for (let i = 0; i < 1600; i++) { const a = Math.floor(pos + i * step), z = Math.max(a + 1, Math.floor(pos + (i + 1) * step)); let s = 0; for (let k = a; k < z; k++) s += buf[k] || 0; out[i] = Math.max(-1, Math.min(1, s / (z - a))) * 32767; } const used = pos + 1600 * step, cut = Math.floor(used); buf = buf.slice(cut); pos = used - cut; if (box.ready) piece(out); } };
    const old = T.turns.slice(-8).map(t => `He: ${t.q}\nYou: ${t.ai ? [t.ai.tell, ...(t.web?.list || []), ...t.ai.ways.map(w => w[1])].join(' ') : t.r.say || ''}`).join('\n').slice(-4000); rules = talkRules() + (old ? `\n\nEarlier in this chat:\n${old}` : '');
    const hello = box.u = { hello: true, wait: true }; try { await open1(); } catch (e) { if (box.off) return; if (e.bad) return state('Your key has stopped working. Close this and add a new key', 'sad'); box.byHand = true; box.miss = 2; }
    box.ready = true; if (box.byHand) { box.u = { wait: false, done: true }; aloud('Hello! Who are you meeting today?'); } else { send([{ text: old ? '(He has just called you to carry on this chat aloud. Pick it up in one short, natural sentence.)' : '(He has just called you. Say a short, friendly hello and ask who he is meeting.)' }]); await1(hello, 6500); }
  } catch (e) { if (!box.off) state('The microphone did not start. Close this and try again', 'sad'); }
}
document.head.insertAdjacentHTML('beforeend', '<style>#tlevel{height:6px;border-radius:3px;background:var(--line);width:150px;margin:0 auto 12px;overflow:hidden}#tlevel i{display:block;height:100%;width:0;border-radius:3px;background:#2f6fd6;transition:width .1s linear}#talk #tcap{min-height:3em}</style>');
if ($('#call')) $('#call').onclick = startTalk;
/* The Listen button: if Gemini's voice says nothing within nine seconds, the device's own voice reads the reply */
const hearTalk = hear; hear = async (t, b) => { hearTalk(t, b); await new Promise(r => setTimeout(r, 9000)); if (!b.isConnected || !b.textContent.startsWith('Getting') || VX.s?.btn !== b || !window.speechSynthesis) return; stopAll(); const V1 = speechSynthesis.getVoices(), v = V1.find(x => /en.IN/i.test(x.lang)) || V1.find(x => /^en/i.test(x.lang)), u = new SpeechSynthesisUtterance([t.ai ? t.ai.tell : t.r.tell, ...waysOf(t).map(w => w[1])].filter(Boolean).join('. ')); if (v) u.voice = v; u.rate = .97; note('Gemini\'s voice did not answer, so this is your device\'s own voice.'); speechSynthesis.cancel(); speechSynthesis.speak(u); };
document.addEventListener('click', e => { if (!e.target.closest('.hear')) return; if (window.speechSynthesis?.speaking && !VX.s) speechSynthesis.cancel(); }, true);
