/* The picture beside each reply. The user can add up to four of their own and switch between them. They stay in this browser. Without one it is a plain glass orb. */
const myPics = () => { const p = store.get('pics', window.AV || []); return Array.isArray(p) ? p.filter(x => /^data:image\/(webp|jpeg|png);base64,/.test(x)) : []; };
const guide = () => { const n = store.get('guide', 0); return Number.isInteger(n) && n < myPics().length ? n : myPics().length ? 0 : -1; };
function face(id, cls = '') { const p = myPics()[id]; return `<span class="face ${p ? '' : 'orb'} ${cls}" aria-hidden="true">${p ? `<img src="${p}" alt="" draggable="false">` : ''}</span>`; }
const picHTML = () => `${myPics().map((_, i) => `<button type="button" class="gbtn" data-g="${i}" aria-pressed="${i === guide()}" aria-label="Use picture ${i + 1}">${face(i, 'mini')}</button>`).join('')}${myPics().length < 4 ? `<label class="btn2 pic">${myPics().length ? 'Add picture' : 'Add your own pictures'}<input type="file" id="pic" accept="image/*" multiple></label>` : ''}${myPics().length ? '<button type="button" class="lnk" id="picx">Remove this one</button>' : ''}<span class="mut sm" id="picsay" role="status"></span>`;
async function square(file) {
  const b = await createImageBitmap(file), n = Math.min(b.width, b.height), c = document.createElement('canvas'); c.width = c.height = 400; const k = c.getContext('2d');
  k.fillStyle = '#fff'; k.fillRect(0, 0, 400, 400); k.drawImage(b, (b.width - n) / 2, Math.max(0, (b.height - n) * .3), n, n, 0, 0, 400, 400); return c.toDataURL('image/jpeg', .86);
}
function wirePic(done) {
  const f = $('#pic'), x = $('#picx');
  document.querySelectorAll('.gbtn').forEach(b => b.onclick = () => { store.set('guide', +b.dataset.g); done(); });
  if (x) x.onclick = () => { const p = myPics(); p.splice(guide(), 1); store.set('pics', p); store.set('guide', 0); done(); };
  if (f) f.onchange = async () => { try { const add = await Promise.all([...f.files].map(square)), p = [...myPics(), ...add].slice(0, 4); store.set('guide', myPics().length); store.set('pics', p); done(); } catch { $('#picsay').textContent = 'One of those files could not be opened. Try JPG or PNG photos.'; } };
}
function speak(ms = 1500) { document.querySelectorAll('.face.on').forEach(f => { f.classList.add('talks'); setTimeout(() => f.classList.remove('talks'), ms); }); }
