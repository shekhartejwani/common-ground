/* Original illustrated guides, drawn for this app. */
const GUIDES = {
 tara: { name: 'Tara', hair: `<path d="M62 118C52 52 84 26 121 26s70 26 59 94c10 34 4 62-6 78-14 10-92 10-106 0-12-18-14-50-6-80z" fill="url(#hr)"/>`,
  top: `<path d="M70 96C70 58 94 42 122 43c30 0 51 20 50 54-10-6-22-20-28-32-14 18-46 28-74 31z" fill="url(#hr)"/><path d="M88 62c10-12 26-16 40-14" stroke="#8a6a66" stroke-width="3" fill="none" stroke-linecap="round" opacity=".55"/>`,
  ear: `<circle cx="70" cy="132" r="4.5" fill="#f4c65d"/><circle cx="172" cy="132" r="4.5" fill="#f4c65d"/>`, coat: ['#6fb7b0', '#3f8a8b'], shirt: '#fff4ea', extra: `<path d="M121 82.500a2.600 2.600 0 1 0 .1 0z" fill="#b2384e"/>`, lash: 1 },
 kabir: { name: 'Kabir', hair: '', top: `<path d="M66 104C58 60 84 32 118 32c12-8 58-2 57 44 2 12 0 22-3 30-4-12-8-20-14-26-22 6-50 4-66-6-12 6-20 16-26 30z" fill="url(#hr)"/><path d="M92 50c14-8 34-9 48-3" stroke="#7b6b72" stroke-width="3" fill="none" stroke-linecap="round" opacity=".6"/>`,
  ear: '', coat: ['#7f97d8', '#4a62ad'], shirt: '#f3f8ff', extra: `<path d="M84 146c4 34 20 44 37 44s33-10 37-44c-6 12-12 15-20 14-8-4-26-4-34 0-8 1-14-2-20-14z" fill="#3a2a2c" opacity=".22"/>`, lash: 0 }
};
function face(id, cls = '') {
  const g = GUIDES[id] || GUIDES.tara, u = 'g' + Math.random().toString(36).slice(2, 7), k = s => s.replace(/url\(#/g, 'url(#' + u);
  return `<svg class="face ${cls}" viewBox="0 0 242 262" role="img" aria-label="${g.name}, your guide"><defs>
  <radialGradient id="${u}sk" cx=".42" cy=".34" r=".8"><stop offset="0" stop-color="#f3c6a0"/><stop offset=".65" stop-color="#dfa179"/><stop offset="1" stop-color="#c48059"/></radialGradient>
  <linearGradient id="${u}hr" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#5a4145"/><stop offset="1" stop-color="#281c21"/></linearGradient>
  <linearGradient id="${u}ct" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${g.coat[0]}"/><stop offset="1" stop-color="${g.coat[1]}"/></linearGradient></defs>
  ${k(g.hair)}<path d="M100 172h42v34c0 12-42 12-42 0z" fill="#c98960"/>
  <path d="M22 262c2-44 34-56 76-64l23 20 23-20c42 8 74 20 76 64z" fill="url(#${u}ct)"/><path d="M98 198l23 26 23-26 8 4-20 60h-22l-20-60z" fill="${g.shirt}"/><path d="M98 197l-12 6 14 34 21-16zM144 197l12 6-14 34-21-16z" fill="${g.coat[1]}" opacity=".85"/>
  <ellipse cx="70" cy="122" rx="9" ry="13" fill="#d1906a"/><ellipse cx="172" cy="122" rx="9" ry="13" fill="#d1906a"/>
  <path d="M72 104c0-36 22-52 49-52s49 16 49 52c0 44-18 84-49 84s-49-40-49-84z" fill="url(#${u}sk)"/>${k(g.extra)}
  <ellipse cx="90" cy="142" rx="11" ry="7" fill="#e8755f" opacity=".22"/><ellipse cx="152" cy="142" rx="11" ry="7" fill="#e8755f" opacity=".22"/>
  <g class="eyes"><ellipse cx="100" cy="118" rx="9.500" ry="10.500" fill="#fff"/><ellipse cx="142" cy="118" rx="9.500" ry="10.500" fill="#fff"/><circle cx="101" cy="119" r="6.600" fill="#3b2724"/><circle cx="143" cy="119" r="6.600" fill="#3b2724"/><circle cx="103.500" cy="116" r="2.200" fill="#fff"/><circle cx="145.500" cy="116" r="2.200" fill="#fff"/>${g.lash ? '<path d="M89 113c3-6 17-8 21-1M132 112c4-7 18-5 21 1" stroke="#2c1d20" stroke-width="3" fill="none" stroke-linecap="round"/>' : ''}</g>
  <path class="brow" d="M88 100c7-6 16-6 22-2M132 98c6-4 15-4 22 2" stroke="#3a282b" stroke-width="${g.lash ? 3.2 : 5}" fill="none" stroke-linecap="round"/>
  <path d="M120 126c-4 9-5 14 2 15" stroke="#b9764f" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path class="smile" d="M103 156c10 10 26 10 36 0" stroke="#8f3f3a" stroke-width="3.600" fill="none" stroke-linecap="round"/><path class="open" d="M104 154c10 3 24 3 34 0-1 13-8 18-17 18s-16-5-17-18z" fill="#8a3238"/><path class="open" d="M107 155.500c9 2 19 2 28 0l-2 5h-24z" fill="#fff"/>
  ${k(g.top)}${g.ear}</svg>`;
}
const guide = () => GUIDES[store.get('guide', 'tara')] ? store.get('guide', 'tara') : 'tara';
function speak(ms = 1500) { document.querySelectorAll('.face.on').forEach(f => { f.classList.add('talks'); setTimeout(() => f.classList.remove('talks'), ms); }); }
