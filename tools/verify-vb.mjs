import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ROOT = process.cwd();
const OUT_DIR = path.resolve(ROOT, 'tools/shots/vb');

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

const VB_SHOTS = [
  { name: 'vb-01-quarry', query: '?shot=1&seed=4207&dt=0.016667&noaudio=1&q=test' },
  { name: 'vb-02-cavern', query: '?shot=1&seed=4207&dt=0.016667&noaudio=1&q=test&cam=11,2.4,0,22,1.6,0' },
  { name: 'vb-03-weapons', query: '?show=weapon&seed=4207&dt=0.016667&noaudio=1&q=test' },
  { name: 'vb-04-enemies', query: '?show=enemies&seed=4207&dt=0.016667&noaudio=1&q=test' },
];

async function captureShot(browser, baseUrl, shot) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const pageErrs = [];
  await page.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith('https://fonts.googleapis.com') || u.startsWith('https://fonts.gstatic.com')) {
      return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
    }
    return route.continue();
  });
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

async function runVbSmoke(browser, baseUrl) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const pageErrs = [];
  await page.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith('https://fonts.googleapis.com') || u.startsWith('https://fonts.gstatic.com')) {
      return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
    }
    return route.continue();
  });
  page.on('pageerror', (e) => pageErrs.push(e.message));

  await page.goto(`${baseUrl}/?seed=4207&q=test`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.__ready === true && document.querySelector('#boot')?.hidden === true, null, { timeout: 60000 });

  await page.locator('[data-act="deploy"]').click();
  await page.waitForFunction(() => window.__vbState?.().state === 'playing', null, { timeout: 15000 });

  // Aim straight toward outdoor crystal/rock outcrop & fire weapon 0 -> switch 1 (Seismic Cannon) -> fire -> switch 2 (Plasma Cutter)
  await page.evaluate(() => {
    if (window.__G?.player) {
      window.__G.player.pos.set(-9.5, 0, 2);
      window.__G.player.yaw = -Math.PI / 2;
      window.__G.player.pitch = -0.08;
    }
  });

  // Switch to [1] Seismic Cannon and blast outcrop blocks -> position facing breach crystal wall & blast again to capture vb-05-blast-fx!
  await page.evaluate(() => window.__vbSelectWeapon?.(1));
  await page.keyboard.down('Enter');
  await page.waitForFunction(() => (window.__vbState?.().brokenBlocks ?? 0) >= 3, null, { timeout: 10000 });
  await page.keyboard.up('Enter');

  // Aim at crystal breach seam & fire Seismic Cannon, capture live HDR fireball + crater FX frame-synced
  await page.evaluate(() => {
    if (window.__G?.player) {
      window.__G.player.pos.set(1.2, 0, 0);
      window.__G.player.yaw = -Math.PI / 2;
      window.__G.player.pitch = 0.04;
    }
  });
  await page.waitForTimeout(1150);
  const beforeBlast = await page.evaluate(() => window.__vbState?.().brokenBlocks ?? 0);
  await page.keyboard.down('Enter');
  await page.waitForFunction((prev) => (window.__vbState?.().brokenBlocks ?? 0) > prev, beforeBlast, { timeout: 10000 });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.screenshot({ path: path.join(OUT_DIR, 'vb-05-blast-fx.png') });
  await page.keyboard.up('Enter');

  // Switch to [2] Plasma Cutter and carve toward breach crystal wall
  await page.evaluate(() => {
    window.__vbSelectWeapon?.(2);
    if (window.__G?.player) {
      window.__G.player.pos.set(2.2, 0, 0);
      window.__G.player.yaw = -Math.PI / 2;
      window.__G.player.pitch = 0.05;
    }
  });
  await page.keyboard.down('Enter');
  await page.waitForTimeout(450);
  await page.keyboard.up('Enter');

  const st = await page.evaluate(() => ({
    vb: window.__vbState?.(),
    audioStub: !!window.__G?.audio?.stub,
    errors: window.__errors || [],
    fatal: window.__fatal ?? null,
  }));
  await ctx.close();

  const errs = (st.errors?.length || 0) + pageErrs.length + (st.fatal ? 1 : 0);
  const ok =
    errs === 0 &&
    !st.audioStub &&
    st.vb?.state === 'playing' &&
    st.vb?.weaponIndex === 2 &&
    (st.vb?.brokenBlocks ?? 0) >= 5;
  console.log(
    `  [${ok ? 'PASS' : 'FAIL'}] vb-smoke       state=${st.vb?.state} w=${st.vb?.weaponIndex}(${st.vb?.weaponName}) broken=${st.vb?.brokenBlocks} crystal=${st.vb?.shardsFired} audioStub=${st.audioStub} err=${errs}`
  );
  return ok;
}

async function runI18nChecks(browser, baseUrl) {
  const fontRoute = (route) => {
    const u = route.request().url();
    if (u.startsWith('https://fonts.googleapis.com') || u.startsWith('https://fonts.gstatic.com')) {
      return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
    }
    return route.continue();
  };

  // Case A: zh-CN browser locale auto-detects Chinese title & HUD
  const ctxZh = await browser.newContext({ viewport: { width: 960, height: 540 }, locale: 'zh-CN', deviceScaleFactor: 1 });
  const pZh = await ctxZh.newPage();
  const errsZh = [];
  await pZh.route('**/*', fontRoute);
  pZh.on('pageerror', (e) => errsZh.push(e.message));
  await pZh.goto(`${baseUrl}/?seed=4207&q=test&noaudio=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await pZh.waitForFunction(() => window.__ready === true && document.querySelector('#boot')?.hidden === true, null, { timeout: 60000 });
  const zhTitle = await pZh.evaluate(() => ({
    lang: document.documentElement.lang,
    deploy: document.querySelector('[data-act="deploy"]')?.textContent?.trim() || '',
    errors: window.__errors || [],
  }));
  await pZh.screenshot({ path: path.join(OUT_DIR, 'vb-06-zh-ui.png') });
  await pZh.locator('[data-act="deploy"]').click();
  await pZh.waitForFunction(() => window.__vbState?.().state === 'playing', null, { timeout: 15000 });
  const zhHud = await pZh.evaluate(() => ({
    threatLbl: document.querySelector('#vb-threat-lbl')?.textContent?.trim() || '',
    locale: window.__vbState?.().locale,
    errors: window.__errors || [],
  }));

  // Case C2: ?lang=en overrides zh-CN browser locale
  await pZh.goto(`${baseUrl}/?seed=4207&q=test&noaudio=1&lang=en`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await pZh.waitForFunction(() => window.__ready === true && document.querySelector('#boot')?.hidden === true, null, { timeout: 60000 });
  const zhOverrideEn = await pZh.evaluate(() => ({
    lang: document.documentElement.lang,
    deploy: document.querySelector('[data-act="deploy"]')?.textContent?.trim() || '',
  }));
  await ctxZh.close();

  // Case B & C1: en-US browser locale auto-detects English + live switch to zh-CN without reload
  const ctxEn = await browser.newContext({ viewport: { width: 960, height: 540 }, locale: 'en-US', deviceScaleFactor: 1 });
  const pEn = await ctxEn.newPage();
  const errsEn = [];
  await pEn.route('**/*', fontRoute);
  pEn.on('pageerror', (e) => errsEn.push(e.message));
  await pEn.goto(`${baseUrl}/?seed=4207&q=test&noaudio=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await pEn.waitForFunction(() => window.__ready === true && document.querySelector('#boot')?.hidden === true, null, { timeout: 60000 });
  const enTitle = await pEn.evaluate(() => ({
    lang: document.documentElement.lang,
    deploy: document.querySelector('[data-act="deploy"]')?.textContent?.trim() || '',
  }));
  await pEn.locator('.m-title [data-act="settings"]').click();
  await pEn.locator('[data-lang="zh-CN"]').click();
  const liveSwitched = await pEn.evaluate(() => ({
    lang: document.documentElement.lang,
    deploy: document.querySelector('[data-act="deploy"]')?.textContent?.trim() || '',
    saved: localStorage.getItem('vein-breaker.lang.v1'),
    errors: window.__errors || [],
  }));
  await ctxEn.close();

  const totalErrs = errsZh.length + errsEn.length + zhTitle.errors.length + zhHud.errors.length + liveSwitched.errors.length;
  const ok =
    totalErrs === 0 &&
    zhTitle.lang === 'zh-CN' &&
    zhTitle.deploy.includes('开始下潜') &&
    zhHud.threatLbl === '地震威胁' &&
    zhHud.locale === 'zh-CN' &&
    enTitle.lang === 'en' &&
    enTitle.deploy === 'Deploy' &&
    liveSwitched.lang === 'zh-CN' &&
    liveSwitched.deploy.includes('开始下潜') &&
    liveSwitched.saved === 'zh-CN' &&
    zhOverrideEn.lang === 'en' &&
    zhOverrideEn.deploy === 'Deploy';
  console.log(
    `  [${ok ? 'PASS' : 'FAIL'}] vb-i18n        zh=${zhTitle.lang}(${zhTitle.deploy}/${zhHud.threatLbl}) en=${enTitle.lang}(${enTitle.deploy}) live=${liveSwitched.lang} override=${zhOverrideEn.lang} err=${totalErrs}`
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
    console.log(`[verify-vb] url=${baseUrl}`);
    for (const shot of VB_SHOTS) {
      if (!(await captureShot(browser, baseUrl, shot))) ok = false;
    }
    if (!(await runVbSmoke(browser, baseUrl))) ok = false;
    if (!(await runI18nChecks(browser, baseUrl))) ok = false;
  } finally {
    await browser.close();
    server.close();
  }
  if (!ok) process.exit(1);
  console.log('[verify-vb] ALL CHECKS PASSED');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
