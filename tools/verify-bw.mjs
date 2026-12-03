import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ROOT = process.cwd();
const OUT_DIR = path.resolve(ROOT, 'tools/shots/bw');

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

const BW_SHOTS = [
  { name: 'bw-01-title', query: '?game=breakwater&seed=4207&dt=0.016667&noaudio=1&q=test', locale: 'zh-CN' },
  { name: 'bw-02-deck', query: '?game=breakwater&shot=1&seed=4207&dt=0.016667&noaudio=1&q=test&cam=0,2.2,24,0,2.4,-10', locale: 'zh-CN' },
  { name: 'bw-03-turbine', query: '?game=breakwater&shot=1&seed=4207&dt=0.016667&noaudio=1&q=test&cam=5.5,3.6,-2,-10,2.5,-4', locale: 'zh-CN' },
  { name: 'bw-04-pier', query: '?game=breakwater&shot=1&seed=4207&dt=0.016667&noaudio=1&q=test&cam=3,2.6,-14,0,1.2,-35', locale: 'zh-CN' },
  { name: 'bw-05-props', query: '?game=breakwater&show=props&seed=4207&dt=0.016667&noaudio=1&q=test', locale: 'zh-CN' },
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
  console.log(`  [${errTotal === 0 ? 'PASS' : 'FAIL'}] ${shot.name.padEnd(14)} err=${errTotal} (${res.stats ? `calls=${res.stats.calls} tris=${res.stats.tris}` : 'no-stats'})`);
  return errTotal === 0;
}

async function runBwChecks(browser, baseUrl) {
  // 1) zh-CN auto detection + deploy + audio check
  const ctxZh = await browser.newContext({ viewport: { width: 960, height: 540 }, locale: 'zh-CN', deviceScaleFactor: 1 });
  const pZh = await ctxZh.newPage();
  const errsZh = [];
  await pZh.route('**/*', FONT_BLOCK);
  pZh.on('pageerror', (e) => errsZh.push(e.message));
  await pZh.goto(`${baseUrl}/?game=breakwater&seed=4207&q=test`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await pZh.waitForFunction(() => window.__ready === true && document.querySelector('#boot')?.hidden === true, null, { timeout: 60000 });
  const zhTitle = await pZh.evaluate(() => ({
    lang: document.documentElement.lang,
    deploy: document.querySelector('[data-act="deploy"]')?.textContent?.trim() || '',
    audioStub: !!window.__G?.audio?.stub,
  }));
  await pZh.locator('[data-act="deploy"]').click();
  await pZh.waitForFunction(() => window.__bwState?.().state === 'playing', null, { timeout: 15000 });
  const zhPlay = await pZh.evaluate(() => ({
    state: window.__bwState?.().state,
    errors: window.__errors || [],
  }));
  await ctxZh.close();

  // 2) en-US auto detection + live switch to zh-CN
  const ctxEn = await browser.newContext({ viewport: { width: 960, height: 540 }, locale: 'en-US', deviceScaleFactor: 1 });
  const pEn = await ctxEn.newPage();
  const errsEn = [];
  await pEn.route('**/*', FONT_BLOCK);
  pEn.on('pageerror', (e) => errsEn.push(e.message));
  await pEn.goto(`${baseUrl}/?game=breakwater&seed=4207&q=test&noaudio=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await pEn.waitForFunction(() => window.__ready === true && document.querySelector('#boot')?.hidden === true, null, { timeout: 60000 });
  const enTitle = await pEn.evaluate(() => ({
    lang: document.documentElement.lang,
    deploy: document.querySelector('[data-act="deploy"]')?.textContent?.trim() || '',
  }));
  await pEn.locator('.m-title [data-act="settings"]').click();
  await pEn.locator('[data-lang="zh-CN"]').click();
  const live = await pEn.evaluate(() => ({
    lang: document.documentElement.lang,
    deploy: document.querySelector('[data-act="deploy"]')?.textContent?.trim() || '',
    saved: localStorage.getItem('breakwater-09.lang.v1'),
    errors: window.__errors || [],
  }));
  await ctxEn.close();

  const errs = errsZh.length + errsEn.length + zhPlay.errors.length + live.errors.length;
  const ok =
    errs === 0 &&
    !zhTitle.audioStub &&
    zhTitle.lang === 'zh-CN' &&
    zhTitle.deploy.includes('登上巨坝') &&
    zhPlay.state === 'playing' &&
    enTitle.lang === 'en' &&
    enTitle.deploy === 'Board Dam' &&
    live.lang === 'zh-CN' &&
    live.deploy.includes('登上巨坝') &&
    live.saved === 'zh-CN';
  console.log(
    `  [${ok ? 'PASS' : 'FAIL'}] bw-smoke       zh=${zhTitle.lang}(${zhTitle.deploy}) en=${enTitle.lang}(${enTitle.deploy}) live=${live.lang} audioStub=${zhTitle.audioStub} err=${errs}`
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
    console.log(`[verify-bw] url=${baseUrl}`);
    for (const shot of BW_SHOTS) {
      if (!(await captureShot(browser, baseUrl, shot))) ok = false;
    }
    if (!(await runBwChecks(browser, baseUrl))) ok = false;
  } finally {
    await browser.close();
    server.close();
  }
  if (!ok) process.exit(1);
  console.log('[verify-bw] ALL CHECKS PASSED');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
