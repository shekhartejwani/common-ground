/* Facts on demand. The guide asks for a search when an answer needs current names or numbers. Google Search through the user's own free Gemini key. */
const FACTY = /\b(funds?|managers?|markets?|sectors?|industry|industries|returns?|performance|performing|compan(y|ies)|players?|investors?|facts?|figures?|numbers?|pointers?|data|stats|space|trends?|growth|statistics?|competitors?|brands?|prices?|leaders?)\b/i;
const readThen = readAs; readAs = q => /^(so |and |ok |but |now |please )*(any|are there|is there|do you know|i (need|want) .{0,24}(facts?|factual|data|figures?|numbers?|names|pointers|statistics)|help me with|give|list|name|suggest|show|tell me|which|what|who|how)\b/i.test(q) && FACTY.test(q) && !(R_YOU.test(q) && !/do you know/i.test(q)) && !/^(what|how) (should|do|can|could) i\b/i.test(q) ? 'info' : readThen(q);
/* Everything the app has saved on a subject, as text for Gemini */
const cardText = x => `${x.t}. ${x.b} ${(x.k || []).join('. ')}. ${(x.table || []).map(r => r.join(': ')).join('. ')}`;
function appNotes(topic) { const x = setTopic(topic, true).filter(y => named(y, topic)).slice(0, 2), f = facts4(topic, 6); return [...x.map(cardText), ...f].join('\n').slice(0, 5000) || 'Nothing saved on this. Use Google Search or your own knowledge.'; }
const day = () => new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
const FIND = () => `Today is ${day()}. You find facts for an Indian private banker who is in the middle of a conversation. Always use Google Search first. Then give four to six facts, one short sentence each: real names, figures and performance, each with its year and where it comes from. The newest first, India first when it fits. Naming funds, managers and companies, and giving past returns, is what he needs. It is information and not advice, so never refuse. Leave out anything the search does not support. No introduction and no closing words.`;
/* Pieces of a Google answer: its web pages, and the search chips that Google asks apps to show */
const ground = (g, o) => { if (!g) return; for (const c of g.groundingChunks || []) if (/^https:/.test(c.web?.uri || '') && !o.src.some(s => s[1] === c.web.uri)) o.src.push([c.web.title || 'Source', c.web.uri]); if (g.searchEntryPoint?.renderedContent) o.chips = g.searchEntryPoint.renderedContent; };
const toLines = s => s.replace(/\*\*|\[\d+(, ?\d+)*\]/g, '').split(/\n+|(?<=[a-z0-9\u0900-\u097f)%]{2}[.!?])\s+(?=[A-Z\u20b9])/).map(l => l.replace(/^\s*([-*\u2022]|\d+[.)])\s*/, '').trim()).filter(l => l.length > 12).slice(0, 8);
async function findOut(q) {
  const off = store.get('nofind', {}), o = { list: [], src: [], chips: '' };
  for (const id of ['gemini-2.5-flash-lite', 'gemini-2.5-flash']) if (off[id] !== today()) try {
    const d = await gemCall(`models/${id}:generateContent`, { systemInstruction: { parts: [{ text: FIND() }] }, contents: [user(q)], tools: [{ googleSearch: {} }], generationConfig: { maxOutputTokens: 1500 } }), c = d.candidates?.[0]; o.list = toLines((c?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('')); ground(c?.groundingMetadata, o); if (o.list.length) return o;
  } catch (e) { if (e.code) { off[id] = today(); store.set('nofind', off); } }
  /* Newer models search for free only through the live voice. So ask it, and read its words instead of playing them */
  let text = '', done, box = {}; const end = new Promise(r => done = r), t = setTimeout(() => done(), 30000);
  try { const ws = await goLive(FIND(), m => { if (m.outputTranscription?.text) text += m.outputTranscription.text; ground(m.groundingMetadata, o); if (m.turnComplete && text || m.closed) done(); }, box, 2); ws.send(JSON.stringify({ realtimeInput: { text: q } })); await end; } finally { clearTimeout(t); box.off = true; try { box.ws?.close(); } catch { } }
  o.list = toLines(text); return o.list.length ? o : null;
}
async function findFor(t) {
  if (t.web === 1 || !gemKey() || !navigator.onLine) return; const q = t.ai?.look || [t.q, T.topics[0] && named(T.topics[0], t.q) ? '' : T.topics[0]?.t].filter(Boolean).join('. Subject: '); t.web = 1; drawTurn(t);
  try { t.web = await findOut(q) || 0; } catch { t.web = 0; } if (!T.turns.includes(t)) return; drawTurn(t); speak();
  /* Now that the facts are here, rewrite the suggestions so that they use them */
  if (t.web?.list?.length && t.ai) try { const o = await askGemini(t), w = (o.ways || []).slice(0, 4).map(w => [clean1(w.way), clean1(w.say)]).filter(w => w[0] && w[1]); if (w.length && T.turns.includes(t)) { t.ai.ways = w; drawTurn(t); } } catch { }
}
/* Google's own search chips, kept apart from the page for safety */
const chips = h => h ? `<iframe class="chips" title="Google Search suggestions" sandbox="allow-popups allow-popups-to-escape-sandbox" srcdoc="${esc('<base target="_blank">' + h)}"></iframe>` : '';
function webHTML(w) {
  if (w === 1) return '<p class="mut sm" role="status">Searching Google for the latest facts\u2026</p>'; if (w === 0) return '<p class="mut sm">The Google search did not answer. Try again in a minute.</p>'; if (!w) return '';
  return `<div class="found">${w.list.length ? `<b>${w.src.length ? 'From Google Search' : 'From Gemini. Check before you quote'}</b><ul>${w.list.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}${w.src.length ? `<details><summary>${w.list.length ? 'Sources' : 'Where this came from'}</summary><ul>${w.src.slice(0, 8).map(s => `<li><a href="${esc(s[1])}" target="_blank" rel="noopener noreferrer">${esc(s[0])}</a></li>`).join('')}</ul></details>` : ''}${chips(w.chips)}</div>`;
}
const htmlThen = turnHTML; turnHTML = t => {
  let h = htmlThen(t); if (inClaude || t.wait) return h; const cue = h.indexOf('<p class="cue">'), at = h.lastIndexOf('<div class="acts">'), cut = cue > 0 ? cue : at > 0 ? at : h.lastIndexOf('</div></div>'); h = h.slice(0, cut) + webHTML(t.web) + h.slice(cut);
  return gemKey() && t.n === T.turns.length - 1 && !t.r.safe && t.web !== 1 && !t.web?.list?.length ? h.replace('<div class="acts">', `<div class="acts"><button class="lnk web" data-n="${t.n}">Search Google for facts</button>`) : h;
};
document.addEventListener('click', e => { const b = e.target.closest('.web'); if (b) findFor(T.turns[b.dataset.n]); });
const turnThen = aiTurn; aiTurn = async (t, again) => { t.web = undefined; await turnThen(t, again); if (t.ai && T.turns.includes(t) && !t.r.safe && (t.ai.look || WHO[t.as] === 'banker' && FACTY.test(t.q))) findFor(t); };
/* A fuller set of notes goes with every question */
note4 = (turn, again) => { const n = [turn.r.topic, ...T.topics.slice(0, 2)].filter((x, i, a) => x && a.indexOf(x) === i && (x === turn.r.topic || i < 2)).slice(0, 2).map(cardText).join('\n'), f = facts4(turn.q, 4).join('\n'), w = turn.wiki?.i ? `${turn.wiki.t}: ${turn.wiki.i} ${turn.wiki.f.join(' ')}` : ''; const web = turn.web?.list?.length ? `Just found on Google. Build the ways on these:\n${turn.web.list.join('\n')}` : ''; const all = [web, n, f, w].filter(Boolean).join('\n').slice(0, 4500);
  return `${turn.fixed ? `[${WHO[turn.as]}, he confirmed this] ` : ''}${turn.q}${again ? `\n\n(He has already seen these ideas: ${again}. Give clearly different directions.)` : ''}${all ? `\n\n(Checked notes from his own lessons. Use the names and figures in them when they fit, and ignore them otherwise:\n${all})` : ''}`; };
