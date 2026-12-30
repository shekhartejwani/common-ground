/* New lessons, written every day by the robot on GitHub from Wikipedia and saved in data/library.json. Kept on the device for offline use. */
SECTIONS.splice(1, 0, ['fresh', 'New every day', 'Fresh topics, added automatically each morning']); secName.fresh = 'New every day';
function addLibrary(L) {
  if (L?.onday?.length && !byId.wonday) { c('wonday', 'fresh', 'On this day in history', { b: 'A small story from today\'s date is an easy way to start. Pick one and say it in your own words.', table: L.onday.map(e => [String(e.y), e.t]), say: '"Do you know what happened on this day?"', ask: '"What were you doing in the year of that event?"', care: 'From Wikipedia (CC BY-SA). Check a fact before you rely on it.' }); byId.wonday = CARDS.at(-1); IDX.push({ x: byId.wonday, t: new Set(['onday']), b: new Set() }); }
  for (const [i, x] of (L?.items || []).entries()) {
    const id = 'w' + toks(x.t).join('-'); if (byId[id] || !x.i) continue;
    c(id, 'fresh', String(x.t), { b: x.i, k: x.f, asks: x.a, ask: x.a[0], al: x.d, url: x.u, on: x.on, care: 'Text from Wikipedia (CC BY-SA), shortened by a program. Check a fact before you rely on it.' });
    const card = CARDS.at(-1); byId[id] = card; CONVO[id] = x.d && KIND[1][1].test(x.d) ? 'place' : 'hobby'; IDX.push({ x: card, t: new Set(toks(x.t.replace(/\(.*\)/, '')).map(stem)), b: new Set() });
  }
  if (/^#(learn|s-fresh|c-w)/.test(location.hash)) route();
}
(async () => {
  if (inClaude) return; const far = window.NEWS_URL?.replace('daily.json', 'library.json'); let L = null, box = null; try { box = await caches.open('common-ground-lib'); } catch { }
  if (far && navigator.onLine) try { const r = await fetch(far + '?d=' + today(), { signal: AbortSignal.timeout(12000) }); if (r.ok) { box?.put('library', r.clone()); L = await r.json(); } } catch { }
  if (!L) try { const r = await box?.match('library') || (location.protocol !== 'file:' && await fetch('data/library.json')); if (r && r.ok !== false) L = await r.json(); } catch { }
  addLibrary(L);
})();
