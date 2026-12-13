// Real rendered screenshots via CDP: launch headless Chrome, open each
// staged shot, wait for __shotReady, save JPEG under the 256 KiB gate.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/makefun/tools/pwtest/node_modules/playwright-core');
const PORT = 9343;
const here = new URL('.', import.meta.url).pathname;
async function launchChrome() {
  const { execSync } = await import('node:child_process');
  const sha = execSync('sha256sum /var/lib/hatch-browser/rootfs-base/usr/share/hatch/chromium/webgl-allowed-domains.txt').toString().split(' ')[0];
  const proc = spawn('/opt/meta-chromium/chrome', [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
    '--no-first-run', '--disable-extensions', '--allow-file-access-from-files',
    '--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests',
    '--user-data-dir=/tmp/chrome-profile-tactics-20261213',
    '--hatch-webgl-allowed-domains-file=/var/lib/hatch-browser/rootfs-base/usr/share/hatch/chromium/webgl-allowed-domains.txt',
    `--hatch-webgl-allowed-domains-sha256=${sha}`,
    `--remote-debugging-port=${PORT}`, '--remote-debugging-address=127.0.0.1', 'about:blank',
  ], { stdio: 'ignore' });
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (r.ok) return proc;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('chrome did not start');
}
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg' };
const server = createServer((req, res) => {
  const path = join(here, decodeURIComponent(req.url.split('?')[0]));
  try {
    const body = readFileSync(path);
    res.writeHead(200, { 'content-type': MIME[extname(path)] || 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(18101, '127.0.0.1', r));
const shots = JSON.parse(readFileSync(here + 'shots.json', 'utf8'));
mkdirSync(here + 'screenshots', { recursive: true });
const proc = await launchChrome();
try {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`);
  const ctx = browser.contexts()[0] || await browser.newContext();
  const page = ctx.pages()[0] || await ctx.newPage();
  await page.setViewportSize({ width: 1280, height: 720 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  for (const shot of shots) {
    await page.goto(`file://${here}game/index.html${shot.query}`);
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 10000 });
    await page.waitForTimeout(350);
    let quality = 88, buf;
    do {
      buf = await page.screenshot({ type: 'jpeg', quality });
      quality -= 8;
    } while (buf.length > 262144 && quality >= 50);
    writeFileSync(here + 'screenshots/' + shot.name, buf);
    console.log(shot.name, buf.length, 'bytes q', quality + 8);
  }
  if (errors.length) { console.error('PAGE ERRORS', errors); process.exitCode = 1; }
  await browser.close();
} finally {
  proc.kill();
  server.close();
}
