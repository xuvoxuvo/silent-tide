import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ROOT = process.cwd();
const OUT_DIR = path.resolve(ROOT, 'tools/shots/fe');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
      if (reqPath === '/favicon.ico') {
        res.writeHead(204);
        res.end();
        return;
      }
      const rel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
      const fullPath = path.resolve(rootDir, rel);
      fs.readFile(fullPath, (err, data) => {
        if (err) {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        const ext = path.extname(fullPath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

const FONT_BLOCK = (route) => {
  const u = route.request().url();
  if (u.startsWith('https://fonts.googleapis.com') || u.startsWith('https://fonts.gstatic.com')) {
    return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
  }
  return route.continue();
};

const FE_SHOTS = [
  { name: 'fe-01-title', query: '?game=fe&seed=4207&dt=0.016667&noaudio=1&q=test', locale: 'zh-CN' },
  { name: 'fe-02-valley-hero', query: '?game=fe&shot=1&seed=4207&dt=0.016667&noaudio=1&q=test&cam=0,4.0,23.5,0.4,5.4,-24', locale: 'zh-CN' },
  { name: 'fe-03-flora-closeup', query: '?game=fe&shot=1&seed=4207&dt=0.016667&noaudio=1&q=test&cam=3.4,1.65,13.8,-1.8,0.95,2.5', locale: 'zh-CN' },
  { name: 'fe-04-silent-ones', query: '?game=fe&shot=1&seed=4207&dt=0.016667&noaudio=1&q=test&cam=-6.8,2.35,-2.2,-13.6,2.1,-7.2', locale: 'zh-CN' },
  { name: 'fe-05-spirit-tree', query: '?game=fe&shot=1&seed=4207&dt=0.016667&noaudio=1&q=test&cam=4.5,2.2,-12,0,12.5,-32', locale: 'zh-CN' },
];

async function captureShot(browser, baseUrl, shot) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, locale: shot.locale, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const pageErrs = [];
  await page.route('**/*', FONT_BLOCK);
  page.on('pageerror', (e) => pageErrs.push(e.message));

  await page.goto(`${baseUrl}/${shot.query}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(
    () => (window.__ready === true && document.querySelector('#boot')?.hidden === true && (window.__frames ?? 0) >= 12) || window.__fatal,
    null,
    { timeout: 60000 }
  );
  const res = await page.evaluate(() => ({
    fatal: window.__fatal ?? null,
    errors: window.__errors || [],
    stats: window.__stats ? window.__stats() : null,
  }));
  await page.screenshot({ path: path.join(OUT_DIR, `${shot.name}.png`) });
  await ctx.close();
  const errTotal = (res.errors?.length || 0) + pageErrs.length + (res.fatal ? 1 : 0);
  console.log(`  [${errTotal === 0 ? 'PASS' : 'FAIL'}] ${shot.name.padEnd(20)} err=${errTotal} (${res.stats ? `calls=${res.stats.calls} tris=${res.stats.tris}` : 'no-stats'})`);
  return errTotal === 0;
}

async function runFeSmoke(browser, baseUrl) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, locale: 'zh-CN', deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const pageErrs = [];
  await page.route('**/*', FONT_BLOCK);
  page.on('pageerror', (e) => pageErrs.push(e.message));

  await page.goto(`${baseUrl}/?game=fe&seed=4207&q=test&noaudio=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.__ready === true && document.querySelector('#boot')?.hidden === true, null, { timeout: 60000 });
  const titleInfo = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    deploy: document.querySelector('[data-act="deploy"]')?.textContent?.trim() || '',
  }));

  await page.locator('[data-act="deploy"]').click();
  await page.waitForFunction(() => window.__feState?.().state === 'playing', null, { timeout: 15000 });
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => (window.__feState?.().interactions?.footprints ?? 0) >= 1, null, { timeout: 12000 });
  await page.keyboard.up('KeyW');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(450);

  const playInfo = await page.evaluate(() => ({
    fe: window.__feState?.(),
    errors: window.__errors || [],
  }));
  await ctx.close();

  const errs = pageErrs.length + playInfo.errors.length;
  const stats = playInfo.fe?.interactions || {};
  const ok =
    errs === 0 &&
    titleInfo.lang === 'zh-CN' &&
    titleInfo.deploy.includes('进入森林') &&
    playInfo.fe?.state === 'playing' &&
    (playInfo.fe?.singCount ?? 0) >= 1 &&
    (stats.ripples ?? 0) >= 2 &&
    (stats.footprints ?? 0) >= 1;
  console.log(
    `  [${ok ? 'PASS' : 'FAIL'}] fe-smoke             lang=${titleInfo.lang}(${titleInfo.deploy}) state=${playInfo.fe?.state} sing=${playInfo.fe?.singCount} steps=${stats.footprints} flora=${stats.floraBrushes} birds=${stats.flushedBirds} ripples=${stats.ripples} err=${errs}`
  );
  return ok;
}

async function main() {
  const distDir = path.resolve(ROOT, 'dist');
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const { server, baseUrl } = await startStaticServer(distDir);
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
  });
  let ok = true;
  try {
    console.log(`[verify-fe] url=${baseUrl}`);
    for (const shot of FE_SHOTS) {
      if (!(await captureShot(browser, baseUrl, shot))) ok = false;
    }
    if (!(await runFeSmoke(browser, baseUrl))) ok = false;
  } finally {
    await browser.close();
    server.close();
  }
  if (!ok) process.exit(1);
  console.log('[verify-fe] ALL CHECKS PASSED');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
