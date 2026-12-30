// Phones need the icon as a picture. Drawn from icon.svg whenever that changes, with the Chrome that GitHub's machines already have.
import { readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
export async function icons() {
  const data = f => new URL('../data/' + f, import.meta.url), svg = await readFile(new URL('../icon.svg', import.meta.url), 'utf8'), h = createHash('sha256').update(svg).digest('hex').slice(0, 16); if (await readFile(data('icon.txt'), 'utf8').catch(() => '') === h) return 1;
  for (const n of [180, 192, 512]) { const page = `${tmpdir()}/icon-${n}.html`; await writeFile(page, `<body style="margin:0;overflow:hidden"><div style="width:${n}px;height:${n}px">${svg.replace(/width="512" height="512"/, 'width="100%" height="100%"')}</div>`); execFileSync('google-chrome', ['--headless', '--no-sandbox', '--hide-scrollbars', `--window-size=${n},${n}`, '--force-device-scale-factor=1', `--screenshot=${data(`icon-${n}.png`).pathname}`, 'file://' + page], { timeout: 60000, stdio: 'ignore' }); }
  await writeFile(data('icon.txt'), h); return 1;
}
