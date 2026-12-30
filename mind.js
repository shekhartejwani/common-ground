/* Works out what a note means (the client's words, a question to the guide, or a description) and writes a natural reply. Runs offline. */
const S = { ill: false, sad: false, food: '', kin: '', kid: '', last: null, tips: new Set() };
const resetMind = () => Object.assign(S, { ill: false, sad: false, food: '', kin: '', kid: '', last: null, tips: new Set() });
/* a few more things people say; these are checked first */
LINES.unshift(['gave', /\b(gave|gifted|bought) (it|this|that|me|them)\b.*|\b(a|the) (gift|present) from\b/i, { r: [`What a thoughtful choice.`, `Somebody knows you well.`], q: [`Was it a surprise?`, `Is there a story behind it?`, `What was the occasion?`], l: [`Does that person take requests?`], d: [`Which gift has meant the most to you over the years?`] }],
  ['trust', /\b(does ?n'?o?t|doesn't|did ?n'?t|not|no) trust\b/i, LINES.find(l => l[0] === 'trust')[2]], ['invite', /\bcome (home|by|round|along|sometime)\b/i, LINES.find(l => l[0] === 'invite')[2]]);
const TERMS = { demurrage: 'Demurrage is the daily penalty a shipowner charges when loading or unloading takes longer than agreed. On a big ship it can run to thousands of dollars a day.', laytime: 'Laytime is the number of days a charterer is allowed for loading and unloading. Go over it and demurrage starts.', fob: 'FOB means free on board. The seller pays until the goods are on the ship. After that, cost and risk belong to the buyer.', cif: 'CIF means cost, insurance and freight. The seller pays for all three up to the destination port.' };
const unq = s => String(s || '').trim().replace(/^"([^"]*)"$/, '$1');
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const ACT = '(also )?(say|ask|tell|reply|respond|answer|start|open|begin|end|close|finish|add|mention|bring|call|send|text|write|message|wear|give|offer|gift|shake|sit|talk|speak|discuss|change|use|joke|leave|compliment|praise|congratulate|apologi[sz]e|introduce|thank|wait|react|handle|continue|keep|steer|show|pitch|follow|invite|greet|wish)';
const R_CRAFT = [new RegExp('^(so |ok |and |but |now )?(what|how|when|where) (else )?(should|do|can|could|would|shall|must|to|am) (i |we )?(' + ACT.slice(1) + '\\b', 'i'), new RegExp('^(so |ok |and |but )?(should|can|shall|may|could|would|must) (i|we) ' + ACT + '\\b', 'i'), /^(please )?(give|suggest|write|draft|make|find|help|prepare|create|need|want)\b.*\b(line|lines|reply|response|message|note|question|questions|joke|remark|compliment|opener|opening|closing|topic|topics|something|me)\b/i, /\b(closing|opening|parting|ending|first|last|light|warm|funny|polite) (line|remark|joke|note|message|words?)\b/i, /^how to\b/i, /^(is it (ok|okay|fine|rude|polite|right)|what if)\b/i, /^(any|some) (tip|advice|suggestion|idea)/i];
const R_INFO = /^(so |ok |and |but )?(what('s|s| is| are| was| were| does| do\b| about)|who('s| is| was| are| were)|meaning|define|explain|describe|tell me (more )?about|discuss|(let'?s )?talk about|about|teach|difference|compare|why (is|do|are|does|did|was)|how (does|do|did|is|are|was|many|much|big|old)|where (is|are|was|do)|when (is|was|did)|which|is it true|history of|info\w*|details?( of| on| about)?|facts|latest|news)\b/i;
const R_SCENE = /\b(meeting|meet|client|customer|prospect|visiting|lunch with|dinner with|golf with|call with|event)\b|^(he|she|his|her|a|an|the|my client|they|who)\b|\b(who (wants|has|owns|likes|loves|collects|runs)|exporter|importer|founder|owner|businessman|businesswoman|industrialist|trader|collector|heir|widow|doctor|family from)\b/i;
const R_OTHER = /^(another|again|something else|different|other option|more|shorter|short|simpler|simple|funnier|funny|lighter|warmer|deeper|try again|not good|too (long|formal|stiff)|next( one)?|change it|one more)\b/i;
const R_YOU = /\b(you|your|yours|yourself)\b/i, R_ME = /\b(i|i'm|im|i've|i'll|my|mine|me|we|we're|we've|our|us)\b/i, R_VERB = /\b(is|are|was|were|am|has|have|had|do|does|did|will|would|can|could|went|got|said|bought|sold|came|wants?|likes?|loves?|thinks?|feels?|makes?|made|told|gave|took|started|lost|won)\b/i;
const glossOf = q => GLOSS.filter(g => g[1].test(q));
/* 'said' = the client's words. 'info' = he wants to know something. 'craft' = he wants help with what to say. 'scene' = whom he is meeting. */
function readAs(q) {
  const first = !T.turns.length, n = q.split(/\s+/).length;
  if (/^["“']/.test(q) || /^(he|she|they|client|the client|sir|madam|sir ji) (just )?(said|says|say|told|replied|answered|asks?|asked|mentioned)\b/i.test(q)) return 'said';
  if (first && /^(hi|hello|hey|namaste|good (morning|afternoon|evening)|hi tara|hi kabir)\W*$/i.test(q)) return 'hi';
  if (S.last && n <= 5 && R_OTHER.test(q) && !/\?$/.test(q)) return 'again';
  if (/^(about|around|nearly|almost|only|over|under|maybe) (a |an )?(\d|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|few|couple|half)\b/i.test(q)) return 'said';
  if (R_CRAFT.some(r => r.test(q)) && !/\bshould i (buy|sell|invest|put|hold|exit)\b/i.test(q)) return 'craft';
  if (R_INFO.test(q) && (!R_YOU.test(q) || /^tell me about/i.test(q) && !/yourself/i.test(q)) && !/^what (should|do|can) i\b/i.test(q) && !(R_ME.test(q.replace(/\btell me\b/i, '')) && !/^(explain|define|tell me)/i.test(q))) return 'info';
  if (first) return R_ME.test(q) && !/\bmy (client|meeting)\b|^i('m| am)? (am )?(meeting|have a|going to meet|will meet)/i.test(q) ? 'said' : 'scene';
  if (/^i('m| am)? (am )?(meeting|going to meet)\b|^(now )?(meeting|next client)\b/i.test(q)) return 'scene';
  if (/\?$/.test(q) || R_ME.test(q) || R_YOU.test(q)) return 'said';
  if (n <= 5 && !R_VERB.test(q) && !/\d|\b(one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand)\b|^(yes|no|ok|okay|about|around|only|maybe|not|very|too|just|nothing|fine|good|sure)\b/i.test(q) && !/\b(days?|weeks?|months?|years?|percent|crore|lakh)\b/i.test(q) && (glossOf(q).length || setTopic(q, true).length || !LINES.some(l => l[1].test(q)))) return 'info';
  return 'said';
}
const KIN = { father: 'your father', dad: 'your father', papa: 'your father', mother: 'your mother', mom: 'your mother', mum: 'your mother', mummy: 'your mother', wife: 'your wife', husband: 'your husband', brother: 'your brother', sister: 'your sister', grandfather: 'your grandfather', grandpa: 'your grandfather', dada: 'your grandfather', nana: 'your grandfather', grandmother: 'your grandmother', grandma: 'your grandmother', dadi: 'your grandmother', nani: 'your grandmother', uncle: 'your uncle', aunt: 'your aunt', parents: 'your parents' };
const HE = /\b(father|dad|papa|husband|brother|grand(father|pa)|dada|nana|uncle|son|grandson)\b/i, SHE = /\b(mother|mom|mum|mummy|wife|sister|grand(mother|ma)|dadi|nani|aunt|daughter|granddaughter)\b/i;
function sense(q) {
  const k = q.match(/\b(father|dad|papa|mother|mom|mum|mummy|wife|husband|brother|sister|grandfather|grandpa|dada|nana|grandmother|grandma|dadi|nani|uncle|aunt|parents)\b/i); if (k) S.kin = KIN[k[1].toLowerCase()];
  const c = q.match(/\b(grandson|granddaughter|grandchildren|son|daughter|kids?|children)\b/i); if (c) S.kid = /kids|children/i.test(c[1]) ? 'the ' + c[1].toLowerCase() : 'your ' + c[1].toLowerCase();
  const f = glossOf(q).filter(g => !REMEDY.test(g[0])); if (f.length) S.food = f[0][0] === 'dinner' ? (q.match(f[0][1]) || ['the food'])[0].toLowerCase() : f.slice(0, 2).map(g => g[0]).join(' and ');
}
function fill(s, q) {
  const num = (q.match(/\b(about |around |only |nearly )?(\d+([.,]\d+)?|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)\b( hundred)?\s?(%|percent|crores?|lakhs?|million|billion|days?|weeks?|months?|years?|people|tonn?e?s)?/i) || [''])[0].replace(/^(about|around|only|nearly) /i, '').trim();
  const recall = S.sad ? 'Please look after yourselves.' : S.ill && S.food ? `And be kind to that stomach. Next time the ${S.food} is on me, from somewhere we both trust.` : S.ill ? 'And please get some rest.' : S.food ? `And now I will be thinking about ${S.food} all evening.` : S.kin ? `And please give my regards to ${S.kin}.` : T.topics[0] ? 'I am going home knowing something I did not know this morning.' : 'It was a real pleasure.';
  return s.replace(/\{kin\}/g, S.kin || 'your family').replace(/\{are\}/g, /parents/.test(S.kin) ? 'are' : 'is').replace(/\{kid\}/g, S.kid || 'the young one').replace(/\{food\}/g, S.food).replace(/was \{them\}/g, HE.test(q) || /\bhe\b/i.test(q) ? 'was he' : SHE.test(q) || /\bshe\b/i.test(q) ? 'was she' : 'were they').replace(/\{them\}/g, HE.test(q) || /\bhe\b/i.test(q) ? 'him' : SHE.test(q) || /\bshe\b/i.test(q) ? 'her' : 'them').replace(/\{e\}/g, cap(num) || 'That much').replace(/\{e2\}/g, num.toLowerCase() || 'that much').replace(/\{recall\}/g, recall).trim();
}
/* does the note really name this lesson? */
const named = (x, q) => { const t = new Set(toks(x.t + ' ' + (x.s === 'places' ? (x.al || '').replace(/travel trip.*/, '') : '')).map(stem)); return toks(q).some(w => w.length > 2 && !/^(days?|time|old|new|good|best|life|home|work|house|year|years|first|next|world|talk)$/.test(w) && !STOP.has(w) && !SMALLW.has(w) && t.has(stem(w))); };
const choose = (a, q) => a && a.length ? fill(pickNew(a), q) : '';
const tipOnce = c => { if (!c || S.tips.has(c)) return ''; S.tips.add(c); return c; };
const SICKFOOD = { r: [`Oh no. So the {food} won.`, `Ah, betrayed by {food}. That hurts twice.`, `Poor you. The tastiest ones are always the most dangerous.`], q: [`How are you feeling now?`, `Was it at least worth it?`, `Was it a new place, or one you trusted?`, `Would you go back there? Be honest.`], l: [`I hope it was at least a delicious mistake.`, `So we are both off {food}. Until Friday.`], d: [`Is there one stall that has never let you down?`], c: `Offer to move the meeting if they look unwell. Do not recommend a medicine.` };
const SICKKIN = { r: [`Oh, I am sorry to hear that.`], q: [`How is {who} doing now?`, `Do you need to be at home today? We can do this any time.`], d: [`Is someone with {who} at the moment?`], c: `Family first. Offer to stop, and mean it.` };
function said(q) {
  sense(q); const gl = glossOf(q).filter(g => !REMEDY.test(g[0])), fresh = setTopic(q).filter(x => named(x, q)); let hit = LINES.find(l => l[1].test(q)) || null, id = hit?.[0], L = hit?.[2];
  const ill = LINES.find(l => l[0] === 'ill')[1].test(q); if (['died', 'serious', 'breakup', 'low'].includes(id)) S.sad = true;
  if (id === 'ill' || (ill && gl.length)) {
    const who = q.match(/\b(father|mother|wife|husband|son|daughter|brother|sister|parents|child|grand\w+)\b/i);
    if (who && !/^\s*(i|i'm|im)\b/i.test(q)) L = { ...SICKKIN, r: SICKKIN.r, q: SICKKIN.q.map(x => x.replace('{who}', 'your ' + who[1].toLowerCase())), d: SICKKIN.d.map(x => x.replace('{who}', 'your ' + who[1].toLowerCase())) };
    else { if (gl.length || (S.food && /ate|eat|food/i.test(q))) L = S.ill ? SICKFOOD : { ...SICKFOOD, q: SICKFOOD.q.slice(0, 1) }; S.ill = true; }
  } else if (gl.length && !L?.safe && !['invite', 'trust', 'unpaid', 'born', 'wedding'].includes(id)) { id = 'food'; L = LINES.find(l => l[0] === 'food')[2]; }
  const own = fresh.concat(T.topics).filter(x => x.asks || x.ask), ask = own[0] && [...(own[0].asks || []), own[0].ask].filter(Boolean).map(unq).find(a => !T.used.has(a));
  const base = L || ANY; let say; if (id === 'low') return { mode: 'said', say: L.r[0] + ' ' + L.q[0], alts: [['And', L.q[1]]], tip: L.c + ' If this is about you, please call one of these numbers now, or tell someone near you.', safe: true, id };
  if (!L && fresh.length && ask) { T.used.add(ask); say = choose(ANY.r, q) + ' ' + ask; } else say = [choose(base.r, q), choose(base.q, q)].filter(Boolean).join(' ');
  const alts = []; const l = id === 'bye' ? 'I will let you escape before I think of another question.' : choose(base.l, q), d = choose(base.d, q); if (l) alts.push(['Lighter', l]); if (d) alts.push([L?.safe ? 'Or' : 'Deeper', d]);
  if (['love', 'bought', 'gave', 'play', 'travel', 'past', 'amount', 'delay', 'expand', 'cost', 'film', 'festival', 'pet'].includes(id) && fresh[0] && ask && !say.includes(ask)) alts.push(['On ' + fresh[0].t.split(':')[0].replace(/^What.*/, 'this'), ask]);
  if (alts.length < 2 && !L?.safe) { const m = choose(base.q, q); if (m && !say.includes(m)) alts.push(['Or', m]); }
  return { mode: 'said', say, alts: alts.slice(0, 2), tip: tipOnce(L?.c), topic: fresh[0], safe: !!L?.safe, id };
}
const two = (x, n = 2) => [n < 2 ? x.b.split(/(?<=[.!?]) /).slice(0, 2).join(' ') : x.b, ...(x.k || []).slice(0, n).map(k => k.replace(/([^.!?"])$/, '$1.'))].join(' ');
function scene(q) {
  sense(q); T.set = true; const x = setTopic(q)[0], cx = x && TALK[CONVO[x.id]];
  if (!x) return { mode: 'scene', tell: 'I have no lesson on that, so let your curiosity do the work. People love explaining their world to someone who really wants to know.', say: choose([`I have been looking forward to this. How did you get into it?`, `Before anything else, how has your week been?`, `I know very little about your world. Where should I start?`], q), alts: [['Or', choose([`What is keeping you busy these days?`, `What do people usually get wrong about your work?`], q)]], miss: true };
  const say = unq(x.say) || (cx && unq(cx[1][0][1])) || 'Thank you for making the time. What would make this useful for you?', a = [...(x.asks || []), x.ask].filter(Boolean).map(unq).filter((v, i, l) => l.indexOf(v) === i && v !== say); T.used.add(say);
  return { mode: 'scene', tell: two(x, 1), say, alts: a.slice(0, 2).map((v, i) => [i ? 'Later' : 'Then ask', v]), tip: tipOnce(x.care), topic: x };
}
function info(q) {
  const c = q.replace(R_INFO, '').replace(/^\s*(about|the|a|an|on|of)\b/i, '').replace(/[?.!]+$/, '').trim() || q, gl = glossOf(c); sense(c);
  if (gl.length && gl.some(g => g[2])) {
    const rem = gl.some(g => REMEDY.test(g[0])), names = gl.map(g => g[0]).slice(0, 2).join(' and ');
    let tell = gl.filter(g => g[2]).slice(0, 2).map(g => g[2]).join(' '); if (rem) tell += ' It is a home habit, so do not suggest it as a cure. If the trouble lasts more than a day or two, or comes with fever, a doctor should see it.';
    const say = rem ? choose(S.ill ? [`In our house the answer was always ${names}. What did your grandmother swear by?`, `Has anyone at home already come running with ${names}?`] : [`What was your grandmother's remedy for everything?`], c) : choose(S.ill ? [`Once you are better, you must tell me where the good ${names} is.`, `I will not mention ${names} today. Tomorrow, though, I want your honest list.`] : [`Settle something for me. Who makes the best ${names} in this city?`, `Are you a purist about ${names}, or do you like the new versions?`], c);
    return { mode: 'info', tell, say, alts: [], topic: null };
  }
  const tm = TERMS[toks(c).find(w => TERMS[w])]; if (tm) return { mode: 'info', tell: tm, say: choose([`Who ends up paying for that, you or the other side?`, `How often does that catch you out?`], q), alts: [] };
  const x = setTopic(c).find(y => named({ ...y, al: '' }, c)); if (x) { const a = [...(x.asks || []), x.ask].filter(Boolean).map(unq); return { mode: 'info', tell: two(x), say: unq(x.say) || a[0] || choose([`I know the outline, not the details. How do you see it?`, `Have you used one, or do you stay away from them?`], q), alts: (unq(x.say) ? a : a.slice(1)).filter(v => v !== unq(x.say)).slice(0, 1).map(v => ['Or ask', v]), tip: tipOnce(x.care), topic: x }; }
  const f = facts4(c, 3); if (f.length) return { mode: 'info', tell: f.map(y => y.f.replace(/([^.!?"])$/, '$1.')).join(' '), say: choose([`I was reading about this only recently. How do you see it?`, `I know the outline, not the details. What should I know?`], q), alts: [], topic: byId[f[0].id], miss: true };
  return { mode: 'info', tell: navigator.onLine && !inClaude ? 'That is not in my saved lessons. Let me look it up.' : 'That is not in my saved lessons. You do not need to know it, though. Being curious about it works just as well.', say: choose([`I do not know much about that. What makes it special?`, `Explain it to me as if I were ten.`], q), alts: [], miss: true };
}
const CRAFT = [
  [/clos(e|ing)|\bend(ing)?\b|good ?bye|parting|last (line|word)|finish|leave\b/i, q => ({ tell: !/^(should|can|shall|may|could|is)\b/i.test(q) && !S.sad ? 'Keep it light, and make it about them.' : S.sad ? 'Keep it short and quiet.' : S.ill || S.food || S.kin ? 'Yes, do. Coming back to something they told you is the best ending there is. It shows you were listening.' : 'Keep it to one sentence. Mention something from today, then go while it is still pleasant.',
    says: S.sad ? [`Please look after yourselves. I will call next week, only to ask how you are.`] : S.ill && S.food ? [`Be kind to that stomach. Next time the ${S.food} is on me, from somewhere we both trust.`, `Get well soon. The ${S.food} will wait for you.`, `Rest up. And no ${S.food} until I am there to supervise.`] : S.ill ? [`Go and rest now. The rest of this can wait.`] : S.food ? [`Thank you. I came for a meeting and I am leaving hungry for ${S.food}.`, `Next time, we do this over ${S.food}.`] : S.kin ? [`Thank you for today. Please give my regards to ${S.kin}.`] : [`Thank you. I came to talk business and I am leaving with a better story.`, `I enjoyed this. Same place, next month?`] })],
  [/apolog|sorry|wrong thing|offend|mistake/i, () => ({ tell: 'Say it quickly and plainly, then stop. Long explanations make it about you.', says: [`That came out wrong, and I am sorry. May I try again?`, `I got that wrong. Thank you for telling me.`] })],
  [/open|start|begin|first|greet|introduc/i, q => ({ tell: 'Use something you can both see, or what brought you together. It only has to be easy to answer.' + (/quiet|shy|silent/i.test(q) ? ' With a quiet person, ask about things and work before feelings, and leave longer pauses.' : ''), says: [`I have been looking forward to this. How has your day been so far?`, `What a lovely room. Is there a story behind that painting?`] })],
  [/silen|quiet|awkward|stuck|blank|nothing to say|continue|keep (it|the|this|them)/i, () => ({ tell: 'Go back to the last thing they enjoyed and ask about one small detail of it.', says: S.food ? [`Wait, go back to the ${S.food}. Where exactly was this?`] : S.kin ? [`You mentioned ${S.kin} earlier. Tell me more.`] : [`Can I go back to something you said earlier?`, `Let me ask you something quite different. What are you looking forward to?`] })],
  [/change (the )?(subject|topic)|steer|move on/i, () => ({ tell: 'Thank them for the last point, then open a new door. You need no excuse.', says: [`That reminds me, I have been meaning to ask you something.`, `Can I take us somewhere completely different for a minute?`] })],
  [/business|pitch|product|invest|sell|account|proposal/i, () => ({ tell: 'Ask permission first. It takes the pressure away, and people nearly always say yes.', says: [`Can I put my work hat on for five minutes?`, `You mentioned something earlier that I might be able to help with. Shall I say how, or leave it for another day?`] })],
  [/meeting|appointment|next time|follow|meet again/i, () => ({ tell: 'Offer two easy choices and a reason.', says: [`I would like to come back with one clear page. Would Tuesday or Thursday suit you?`, `Same time in two weeks? I will bring the answers and you bring the stories.`] })],
  [/compliment|praise/i, () => ({ tell: 'Praise something they chose or did. Never the price, and never their looks.', says: [`I noticed how you spoke to your team. That stayed with me.`, `You remember everybody's name. I wish I could do that.`] })],
  [/message|whatsapp|text|thank you note|\bnote\b|e-?mail|sms/i, () => ({ tell: 'Three lines: thanks, one personal detail, one next step.', says: [`Thank you for today. ${S.ill ? 'I hope you are feeling better.' : S.food ? `I am still thinking about that ${S.food}.` : S.kin ? `I loved hearing about ${S.kin}.` : 'I enjoyed your story very much.'} I will send the page I promised by tomorrow evening.`] })],
  [/joke|funny|light|humou?r/i, () => ({ tell: 'A small laugh at yourself is always safe.', says: S.ill && S.food ? [`I hope it was at least a delicious mistake.`] : [`I got lost twice on the way here, and I live in this city.`, `I came early. That is how much I was looking forward to it.`] })],
  [/price|cost|salary|age|religion|caste|politic/i, () => ({ tell: 'I would not ask that directly. Let them bring it up. Ask about the story behind it instead.', says: [`How did you come to choose it?`] })],
  [/gift|flowers|sweets|bring/i, () => ({ tell: 'Something small and thoughtful is better than something costly. Check your bank\'s gift rules, and whether they are vegetarian or avoid alcohol.', says: [`You once mentioned this, and I remembered.`] })],
  [/wear|dress|clothes|suit/i, () => ({ tell: 'One step neater than they are likely to be. Plain, clean and well fitted, with polished shoes. Nothing with a large logo.', says: [] })],
  [/\bno\b|refuse|decline/i, () => ({ tell: 'Give the no, one reason, and what you can do instead.', says: [`I cannot do that one, because the rules do not allow it. Here is what I can do.`] })]
];
function craft(q) {
  const h = CRAFT.find(c => c[0].test(q)); if (h) { const o = h[1](q), say = o.says.length ? pickNew(o.says) : '', b = o.says.find(s => s !== say); return { mode: 'craft', tell: o.tell, say, alts: b ? [['Or', b]] : [] }; }
  if (S.last?.mode === 'said' && /what|how|reply|respond|answer|react/i.test(q)) { const r = said(S.last.q); return { ...r, mode: 'craft', tell: 'Answer the feeling first, then ask one thing.' }; }
  const w = toks(q).filter(t => !STOP.has(t) && !SMALLW.has(t)).map(stem), x = CARDS.filter(c => c.s === 'skills' || c.s === 'talk').map(c => ({ c, n: w.filter(y => new RegExp('\\b' + y, 'i').test(c.t + ' ' + (c.al || ''))).length })).sort((a, b) => b.n - a.n)[0];
  if (x?.n) return { mode: 'craft', tell: two(x.c), say: unq(x.c.say), alts: [], topic: x.c };
  return { mode: 'craft', tell: 'Keep it short, stay curious, and pick up one word they used. If you tell me what they said last, I can give you an exact line.', say: choose([`Tell me more about that. I want to understand it properly.`], q), alts: [] };
}
function again(q) {
  const l = S.last; if (!l) return craft(q); if (l.mode === 'craft') return craft(l.q); if (l.mode === 'scene' || l.mode === 'info') { const x = T.topics[0], a = x && [...(x.asks || []), x.ask].filter(Boolean).map(unq).find(y => !T.used.has(y)); if (a) { T.used.add(a); return { mode: 'said', say: a, alts: [] }; } }
  const r = said(l.q), pick = /fun|light/i.test(q) ? r.alts.find(a => a[0] === 'Lighter') : /deep/i.test(q) ? r.alts.find(a => a[0] === 'Deeper') : null;
  if (pick) return { ...r, say: pick[1], alts: [['Or', r.say]] }; if (/short|simpl|long/i.test(q)) return { ...r, say: r.say.split(/(?<=[.!?]) /).at(-1), alts: [] }; return r;
}
function think(q, mode) {
  const f = { said, scene, info, craft, again }[mode]; if (mode !== 'hi' && mode !== 'scene') T.set = true;
  const r = mode === 'hi' ? { mode, tell: 'Hello! Tell me who you are meeting, or type what they just said and I will give you a line. You can also ask me anything, such as "What is a hedge fund?"', say: '', alts: [] } : f(q);
  if (mode !== 'again' && mode !== 'hi') S.last = { q, mode }; return r;
}
