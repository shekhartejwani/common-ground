/* Offline use, home-screen icon and the Install button */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
(() => {
  /* iPhones need a PNG icon, so draw one from the SVG */
  const i = new Image();
  i.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 180; c.getContext('2d').drawImage(i, 0, 0, 180, 180); const l = document.createElement('link'); l.rel = 'apple-touch-icon'; l.href = c.toDataURL('image/png'); document.head.append(l); } catch { } };
  i.src = 'icon.svg';
  let ask = null; const b = document.createElement('button');
  b.className = 'btn2'; b.id = 'install'; b.textContent = 'Install app'; b.hidden = true;
  b.style.cssText = 'position:fixed;right:12px;top:calc(12px + env(safe-area-inset-top));z-index:6'; document.body.append(b);
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; b.hidden = false; });
  addEventListener('appinstalled', () => { b.hidden = true; });
  b.onclick = async () => { b.hidden = true; if (ask) { ask.prompt(); await ask.userChoice; ask = null; } };
})();
