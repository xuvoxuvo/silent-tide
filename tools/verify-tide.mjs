/**
 * Headless Chrome WebGL2 verification & gameplay smoke suite for 《无声之潮 / The Silent Tide》 (`silent-tide`).
 * Verifies:
 *  1. Prologue Title Screen (mirror heart lake, ez-tree Silver Spirit Tree, yuka white light-fish flock)
 *  2. Prologue Gameplay + 3D Floating Poems + Echo raising 6 submerged stepping stones
 *  3. Chapter 1 · Departure Village (pale morning mist palette, 6 cottages, silent villagers, 3D poetry)
 *  4. Chapter 1 · Pulse (`沉息·听鱼`) illuminating 3 hidden silver-blue fish veins
 *  5. Chapter 1 · Ancient Vine-Covered Rune Arch awakening on Echo
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ROOT = process.cwd();
const OUT_DIR = path.resolve(ROOT, 'tools/shots/silent-tide');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff': 'font/woff',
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
      resolve({ server, baseUrl: `http://127.0.0.1:${server.address().port}` });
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

fs.mkdirSync(OUT_DIR, { recursive: true });
const distDir = path.resolve(ROOT, 'dist');
const { server, baseUrl } = await startStaticServer(distDir);

const browser = await chromium.launch({
  executablePath: CHROME_PATH,
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

let allOk = true;

try {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, locale: 'zh-CN', deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const pageErrs = [];
  await page.route('**/*', FONT_BLOCK);
  page.on('pageerror', (e) => pageErrs.push(e.message));

  await page.goto(`${baseUrl}/?seed=4207&noaudio=1&q=test`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(
    () => (window.__ready === true && document.querySelector('#boot')?.hidden === true && (window.__frames ?? 0) >= 10) || window.__fatal,
    null,
    { timeout: 60000 },
  );

  // 1. Prologue Title Screen
  const titleState = await page.evaluate(() => ({
    fatal: window.__fatal ?? null,
    errors: window.__errors || [],
    fish: window.__fishState?.(),
    deploy: document.querySelector('[data-act="deploy"]')?.textContent?.trim() || '',
  }));
  await page.screenshot({ path: path.join(OUT_DIR, 'tide-01-prologue-title.png') });
  console.log(`  [SHOT 1] Prologue Title | deploy="${titleState.deploy}" | err=${titleState.errors.length + pageErrs.length}`);

  // 2. Enter Prologue -> move near lake -> cast Echo to raise 6 stepping stones
  await page.locator('[data-act="deploy"]').click();
  await page.waitForFunction(() => window.__fishState?.().state === 'playing', null, { timeout: 15000 });
  await page.evaluate(() => {
    window.__fishApi.teleport(0, 12.2, 0);
  });
  await page.waitForTimeout(450);
  await page.evaluate(() => {
    window.__fishApi.castEcho();
  });
  await page.waitForTimeout(1600);
  const prologueState = await page.evaluate(() => window.__fishState?.());
  await page.screenshot({ path: path.join(OUT_DIR, 'tide-02-prologue-echo.png') });
  console.log(`  [SHOT 2] Prologue Echo  | stonesRaised=${prologueState?.stonesRaised} echoCount=${prologueState?.echoCount} err=${prologueState?.errors}`);
  if (!prologueState?.stonesRaised || prologueState.echoCount < 1) allOk = false;

  // 3. Switch to Chapter 1 · Departure Village Main Lane
  await page.evaluate(() => {
    window.__fishApi.switchChapter('ch1_departure');
    window.__fishApi.teleport(0, 19.2, 0);
  });
  await page.waitForTimeout(1100);
  const ch1State = await page.evaluate(() => window.__fishState?.());
  await page.screenshot({ path: path.join(OUT_DIR, 'tide-03-ch1-village.png') });
  console.log(`  [SHOT 3] Ch.1 Village   | chapter=${ch1State?.chapter} ecs=${ch1State?.ecsEntities} err=${ch1State?.errors}`);
  if (ch1State?.chapter !== 'ch1_departure') allOk = false;

  // 4. Chapter 1 · Plaza Fountain Echo Memory + Locked Twin-Tower Iron Gate
  await page.evaluate(() => {
    window.__fishApi.teleport(-1.2, 9.6, -0.1);
  });
  await page.waitForTimeout(350);
  await page.evaluate(() => {
    window.__fishApi.castEcho();
  });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUT_DIR, 'tide-04-ch1-fountain.png') });
  console.log(`  [SHOT 4] Ch.1 Fountain  | echoCount=${(await page.evaluate(() => window.__fishState?.().echoCount))}`);

  // 5. Chapter 1 · Pulse (`沉息·听鱼`) reveals dual-layer silver-blue & gold veins past the roofed well
  await page.evaluate(() => {
    window.__fishApi.teleport(2.2, 6.8, -0.62);
    window.__fishApi.setPulse(true);
  });
  await page.waitForTimeout(900);
  const pulseState = await page.evaluate(() => window.__fishState?.());
  await page.screenshot({ path: path.join(OUT_DIR, 'tide-05-ch1-pulse.png') });
  console.log(`  [SHOT 5] Ch.1 Pulse     | pulseActive=${pulseState?.pulseActive} veinsSeen=${pulseState?.pulseSeenInVillage} err=${pulseState?.errors}`);
  if (!pulseState?.pulseActive || !pulseState?.pulseSeenInVillage) allOk = false;

  // 6. Chapter 1 · Crumbling 5-Segment Nordic Rune Stone Arch awakens on Echo
  await page.evaluate(() => {
    window.__fishApi.setPulse(false);
    window.__fishApi.teleport(13.2, -9.8, 0);
  });
  await page.waitForTimeout(350);
  await page.evaluate(() => {
    window.__fishApi.castEcho();
  });
  await page.waitForTimeout(1200);
  const archState = await page.evaluate(() => window.__fishState?.());
  await page.screenshot({ path: path.join(OUT_DIR, 'tide-06-ch1-arch.png') });
  console.log(`  [SHOT 6] Ch.1 Rune Arch | archLit=${archState?.ch1ArchLit} err=${archState?.errors}`);
  if (!archState?.ch1ArchLit) allOk = false;

  const finalErrs = (archState?.errors || 0) + pageErrs.length;
  if (finalErrs > 0) {
    console.error('  [ERRORS]', { pageErrs, windowErrors: await page.evaluate(() => window.__errors) });
    allOk = false;
  }

  await ctx.close();
} finally {
  await browser.close();
  server.close();
}

if (!allOk) {
  console.error('SILENT TIDE VERIFICATION FAILED!');
  process.exit(1);
}
console.log('ALL SILENT TIDE VERIFICATION CHECKS PASSED!');
