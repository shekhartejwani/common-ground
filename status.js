/* A small light above the typing box: is Gemini connected, and is it really answering? Tap it to check. */
const GS = { s: '', t: '' };
function paintStatus() {
  if (inClaude) return; const f = $('#tf .wrap'); if (!f) return; let b = $('#gstat');
  if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'gstat'; b.setAttribute('aria-live', 'polite'); b.onclick = () => gemKey() ? checkGemini() : $('.gem')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); f.prepend(b); }
  const s = !navigator.onLine ? 'bad' : !gemKey() ? (GS.s === 'key' ? 'bad' : 'off') : GS.s || 'wait';
  b.className = 'gs-' + s; b.disabled = s === 'wait';
  b.textContent = !navigator.onLine ? 'You are offline. Using saved ideas' : s === 'off' ? 'Gemini is not connected. Tap to connect' : s === 'wait' ? 'Checking Gemini\u2026' : s === 'ok' ? `Gemini is working${GS.t}. Tap to check` : GS.s === 'key' ? 'Google did not accept the key. Tap to connect again' : `Gemini is not working. ${GS.t} Tap to check again`;
}
const setStatus = (s, t = '') => { GS.s = s; GS.t = t; paintStatus(); };
/* The key is wrong or expired: forget it, so that the box for a new key appears */
const dropKey = () => { store.set('gem', ''); store.set('gemm', []); store.set('gemhi', null); drawAI(); setStatus('key'); };
/* A real question to Gemini, as short as possible. Goes through his models until one answers. */
async function checkGemini() {
  if (!gemKey() || !navigator.onLine) return paintStatus(); const key = gemKey(), errs = []; setStatus('wait');
  for (const m of store.get('gemm', []).filter(m => m?.id).sort((a, b) => /lite/.test(b.id) - /lite/.test(a.id))) {
    const t0 = Date.now(); try { const d = await gemCall(`models/${m.id}:generateContent`, { contents: [user('Reply with the word OK.')], generationConfig: { maxOutputTokens: 200, ...(m.think ? { thinkingConfig: { thinkingLevel: m.think } } : {}) } }, key, AbortSignal.timeout(8000)); if (!d.candidates?.length) throw Error('no answer'); if (key === gemKey()) setStatus('ok', ` (${((Date.now() - t0) / 1000).toFixed(1)} seconds)`); return; } catch (e) { errs.push(e); if (e.bad) break; }
  }
  if (key !== gemKey()) return; errs.some(e => e.bad) ? dropKey() : setStatus('bad', why(errs.find(e => e.code === 429) || errs[0] || Error('no model')));
}
/* Every reply updates the light as well */
const turnFirst = aiTurn; aiTurn = async (turn, again) => { await turnFirst(turn, again); if (inClaude || !navigator.onLine) return paintStatus(); if (turn.ai) setStatus('ok'); else if (/did not accept/.test(turn.note)) dropKey(); else if (turn.note) setStatus('bad', turn.note.replace(/^.*?not from Gemini\. /, '')); };
const saveFirst = saveKey; saveKey = async k => { await saveFirst(k); if (gemKey() && $('#gemx')) setStatus('ok'); };
const drawFirst = drawAI; drawAI = () => { drawFirst(); paintStatus(); };
addEventListener('online', () => gemKey() ? checkGemini() : paintStatus()); addEventListener('offline', paintStatus);
paintStatus(); if (!inClaude && gemKey()) checkGemini();
