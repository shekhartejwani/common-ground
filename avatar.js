/* The picture beside each reply: the user's own photo or logo if they add one, otherwise a plain glass orb. It stays in this browser. */
const myPic = () => { const p = store.get('pic', ''); return /^data:image\/(webp|jpeg|png);base64,/.test(p) ? p : ''; };
function face(id, cls = '') { const p = myPic(); return `<span class="face ${p ? '' : 'orb'} ${cls}" aria-hidden="true">${p ? `<img src="${p}" alt="" draggable="false">` : ''}</span>`; }
const guide = () => 'me';
const picHTML = () => `<label class="btn2 pic">${myPic() ? 'Change picture' : 'Add your own picture'}<input type="file" id="pic" accept="image/*"></label>${myPic() ? '<button type="button" class="lnk" id="picx">Remove</button>' : ''}<span class="mut sm" id="picsay" role="status"></span>`;
function wirePic(done) {
  const f = $('#pic'), x = $('#picx'); if (x) x.onclick = () => { store.set('pic', ''); done(); };
  if (f) f.onchange = async () => { try { const b = await createImageBitmap(f.files[0]), n = Math.min(b.width, b.height), c = document.createElement('canvas'); c.width = c.height = 480; const k = c.getContext('2d'); k.fillStyle = '#fff'; k.fillRect(0, 0, 480, 480); k.drawImage(b, (b.width - n) / 2, Math.max(0, (b.height - n) * .3), n, n, 0, 0, 480, 480); store.set('pic', c.toDataURL('image/jpeg', .88)); done(); } catch { $('#picsay').textContent = 'That file could not be opened. Try a JPG or PNG photo.'; } };
}
function speak(ms = 1500) { document.querySelectorAll('.face.on').forEach(f => { f.classList.add('talks'); setTimeout(() => f.classList.remove('talks'), ms); }); }
