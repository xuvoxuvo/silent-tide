import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { PNG } from 'pngjs';

const CHROME_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ROOT = process.cwd();
const SHOTS_ROOT = path.resolve(ROOT, 'tools/shots');
const BASELINE_DIR = path.join(SHOTS_ROOT, 'baseline');
const CURRENT_DIR = path.join(SHOTS_ROOT, 'current');
const DIFF_DIR = path.join(SHOTS_ROOT, 'diff');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

const SHOTS = [
  { name: '01-title', query: '?game=saltline&seed=4207&dt=0.016667&noaudio=1&q=test' },
  { name: '02-apron', query: '?game=saltline&shot=1&seed=4207&dt=0.016667&noaudio=1&q=test&cam=-26,2.2,12,8,2,2' },
  { name: '03-puddle', query: '?game=saltline&shot=1&seed=4207&dt=0.016667&noaudio=1&q=test&cam=-8,1.5,14,10,1.2,4' },
  { name: '04-weapon', query: '?game=saltline&shot=1&seed=4207&dt=0.016667&noaudio=1&q=test' },
  { name: 'show-render', query: '?game=saltline&show=render&seed=4207&dt=0.016667&noaudio=1&q=test' },
  { name: 'show-mats', query: '?game=saltline&show=mats&seed=4207&dt=0.016667&noaudio=1&q=test' },
  { name: 'show-props', query: '?game=saltline&show=props&seed=4207&dt=0.016667&noaudio=1&q=test' },
  { name: 'show-level', query: '?game=saltline&show=level&seed=4207&dt=0.016667&noaudio=1&q=test' },
  { name: 'show-backdrop', query: '?game=saltline&show=backdrop&seed=4207&dt=0.016667&noaudio=1&q=test' },
  { name: 'show-ground', query: '?game=saltline&show=ground&seed=4207&dt=0.016667&noaudio=1&q=test' },
  { name: 'show-fx', query: '?game=saltline&show=fx&seed=4207&dt=0.016667&noaudio=1&q=test', seedRandom: true },
  { name: 'show-weapon', query: '?game=saltline&show=weapon&seed=4207&dt=0.016667&noaudio=1&q=test' },
  { name: 'show-enemies', query: '?game=saltline&show=enemies&seed=4207&dt=0.016667&noaudio=1&q=test' },
];

function parseArgs(argv) {
  const args = { baseline: false, url: null, dir: null, smoke: true, only: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--baseline') args.baseline = true;
    else if (a === '--no-smoke') args.smoke = false;
    else if (a === '--url' && argv[i + 1]) args.url = argv[++i];
    else if (a === '--dir' && argv[i + 1]) args.dir = argv[++i];
    else if (a === '--only' && argv[i + 1]) args.only = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
  }
  return args;
}

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
      if (reqPath === '/favicon.ico') {
        res.writeHead(204);
        res.end();
        return;
      }
      const rel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
      const fullPath = path.resolve(rootDir, rel);
      if (!fullPath.startsWith(path.resolve(rootDir))) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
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
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function comparePng(basePath, curPath, diffPath) {
  const base = PNG.sync.read(fs.readFileSync(basePath));
  const cur = PNG.sync.read(fs.readFileSync(curPath));
  if (base.width !== cur.width || base.height !== cur.height) {
    return {
      diffPct: 100,
      rmse: 255,
      mismatch: `size ${cur.width}x${cur.height} != ${base.width}x${base.height}`,
    };
  }
  const { width, height } = base;
  const totalPixels = width * height;
  const diffPng = new PNG({ width, height });
  let diffPixels = 0;
  let sqErr = 0;

  for (let i = 0; i < totalPixels; i++) {
    const idx = i * 4;
    const dr = Math.abs(base.data[idx] - cur.data[idx]);
    const dg = Math.abs(base.data[idx + 1] - cur.data[idx + 1]);
    const db = Math.abs(base.data[idx + 2] - cur.data[idx + 2]);
    const maxD = Math.max(dr, dg, db);
    sqErr += (dr * dr + dg * dg + db * db) / 3;
    if (maxD > 6) {
      diffPixels++;
      diffPng.data[idx] = 255;
      diffPng.data[idx + 1] = 48;
      diffPng.data[idx + 2] = 48;
      diffPng.data[idx + 3] = 255;
    } else {
      diffPng.data[idx] = Math.round(cur.data[idx] * 0.25);
      diffPng.data[idx + 1] = Math.round(cur.data[idx + 1] * 0.25);
      diffPng.data[idx + 2] = Math.round(cur.data[idx + 2] * 0.25);
      diffPng.data[idx + 3] = 255;
    }
  }

  const diffPct = (diffPixels / totalPixels) * 100;
  const rmse = Math.sqrt(sqErr / totalPixels);
  if (diffPixels > 0) {
    fs.mkdirSync(path.dirname(diffPath), { recursive: true });
    fs.writeFileSync(diffPath, PNG.sync.write(diffPng));
  } else if (fs.existsSync(diffPath)) {
    fs.unlinkSync(diffPath);
  }
  return { diffPct, rmse, diffPixels, totalPixels };
}

async function runShot(browser, baseUrl, shot, outDir) {
  const context = await browser.newContext({
    viewport: { width: 960, height: 540 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];

  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith('https://fonts.googleapis.com') || url.startsWith('https://fonts.gstatic.com')) {
      return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
    }
    return route.continue();
  });

  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  if (shot.seedRandom) {
    await page.addInitScript(() => {
      let s = 4207 >>> 0;
      Math.random = () => {
        s |= 0;
        s = (s + 1831565813) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    });
  }

  await page.goto(`${baseUrl}/${shot.query}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  const info = await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const deadline = performance.now() + 55000;
        const poll = () => {
          const boot = document.querySelector('#boot');
          const bootHidden = !boot || boot.hidden === true;
          if (window.__fatal !== null && window.__fatal !== undefined) {
            return resolve({
              fatal: window.__fatal,
              errors: Array.isArray(window.__errors) ? [...window.__errors] : ['missing __errors'],
              frames: window.__frames ?? 0,
              stats: typeof window.__stats === 'function' ? window.__stats() : null,
            });
          }
          if (window.__ready === true && bootHidden && (window.__frames ?? 0) >= 16) {
            try {
              window.__G?.renderer?.setAnimationLoop(null);
            } catch {}
            return resolve({
              fatal: window.__fatal ?? null,
              errors: Array.isArray(window.__errors) ? [...window.__errors] : ['missing __errors'],
              frames: window.__frames ?? 0,
              stats: typeof window.__stats === 'function' ? window.__stats() : null,
            });
          }
          if (performance.now() > deadline) {
            return reject(new Error(`Timeout waiting for __frames>=16 (frames=${window.__frames}, ready=${window.__ready}, bootHidden=${bootHidden})`));
          }
          requestAnimationFrame(poll);
        };
        requestAnimationFrame(poll);
      })
  );

  const outPath = path.join(outDir, `${shot.name}.png`);
  await page.screenshot({ path: outPath });
  await context.close();

  const allErrors = [
    ...info.errors,
    ...pageErrors.map((e) => `[pageerror] ${e}`),
    ...consoleErrors.map((e) => `[console.error] ${e}`),
  ];

  return {
    name: shot.name,
    fatal: info.fatal,
    errors: allErrors,
    frames: info.frames,
    stats: info.stats,
    outPath,
  };
}

async function runGameplaySmoke(browser, baseUrl) {
  const context = await browser.newContext({
    viewport: { width: 960, height: 540 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const runtimeErrors = [];
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith('https://fonts.googleapis.com') || url.startsWith('https://fonts.gstatic.com')) {
      return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
    }
    return route.continue();
  });
  page.on('pageerror', (err) => runtimeErrors.push(err.message));

  await page.goto(`${baseUrl}/?game=saltline&seed=4207&q=test`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.__ready === true && document.querySelector('#boot')?.hidden === true, null, { timeout: 60000 });

  const deploy = page.getByRole('button', { name: /deploy/i });
  await deploy.click();
  await page.waitForFunction(
    () => window.__G?.game?.state === 'playing' || window.__G?.game?.state === 'intro',
    null,
    { timeout: 15000 }
  );
  // Skip the 3.5s cinematic intro under SwiftShader so we can test live firing promptly
  await page.evaluate(() => {
    if (window.__G?.game?.state !== 'playing') {
      window.__G?.game?.start({ skipIntro: true });
    }
  });
  await page.waitForFunction(() => window.__G?.game?.state === 'playing', null, { timeout: 15000 });
  const ammoBefore = await page.evaluate(() => window.__G?.weapon?.ammo ?? -1);
  await page.keyboard.down('Enter');
  await page.waitForFunction((before) => (window.__G?.weapon?.ammo ?? before) < before, ammoBefore, { timeout: 10000 });
  await page.keyboard.up('Enter');
  const result = await page.evaluate(() => ({
    state: window.__G?.game?.state,
    ammoAfter: window.__G?.weapon?.ammo ?? -1,
    audioStub: !!window.__G?.audio?.stub,
    errors: window.__errors || [],
    fatal: window.__fatal ?? null,
  }));
  await context.close();

  return {
    ...result,
    ammoBefore,
    runtimeErrors,
    ok:
      !result.fatal &&
      result.errors.length === 0 &&
      runtimeErrors.length === 0 &&
      result.state === 'playing' &&
      ammoBefore === 30 &&
      result.ammoAfter < ammoBefore,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const serveDir = args.dir
    ? path.resolve(ROOT, args.dir)
    : args.baseline
      ? path.resolve(ROOT, 'reference/saltline-fable-5.2')
      : path.resolve(ROOT, 'dist');

  if (!args.url && !fs.existsSync(serveDir)) {
    throw new Error(`Target directory does not exist: ${serveDir}`);
  }

  const outDir = args.baseline ? BASELINE_DIR : CURRENT_DIR;
  fs.mkdirSync(outDir, { recursive: true });
  if (!args.baseline) fs.mkdirSync(DIFF_DIR, { recursive: true });

  let serverHandle = null;
  let baseUrl = args.url;
  if (!baseUrl) {
    serverHandle = await startStaticServer(serveDir);
    baseUrl = serverHandle.baseUrl;
  }

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: [
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--autoplay-policy=no-user-gesture-required',
      '--disable-gpu-sandbox',
      '--mute-audio',
    ],
  });

  const results = [];
  let failed = false;

  const activeShots = args.only ? SHOTS.filter((s) => args.only.includes(s.name)) : SHOTS;
  if (activeShots.length === 0) {
    throw new Error(`No shots matched --only=${args.only.join(',')}`);
  }

  try {
    console.log(`[verify-visual] mode=${args.baseline ? 'BASELINE' : 'VERIFY'} url=${baseUrl}`);
    for (const shot of activeShots) {
      const res = await runShot(browser, baseUrl, shot, outDir);
      let cmp = null;
      if (!args.baseline) {
        const basePath = path.join(BASELINE_DIR, `${shot.name}.png`);
        if (!fs.existsSync(basePath)) {
          throw new Error(`Missing baseline screenshot: ${basePath}. Run "npm run baseline" first.`);
        }
        cmp = comparePng(basePath, res.outPath, path.join(DIFF_DIR, `${shot.name}.png`));
      }
      const errCount = res.errors.length + (res.fatal ? 1 : 0);
      const diffFail = cmp && cmp.diffPct >= 1.0;
      if (errCount > 0 || diffFail) failed = true;
      results.push({ ...res, cmp });
      const statsStr = res.stats ? `calls=${res.stats.calls ?? '?'} tris=${res.stats.tris ?? '?'}` : 'no-stats';
      const cmpStr = cmp ? `diff=${cmp.diffPct.toFixed(3)}% rmse=${cmp.rmse.toFixed(2)}` : 'baseline';
      console.log(`  [${errCount > 0 || diffFail ? 'FAIL' : 'PASS'}] ${shot.name.padEnd(14)} err=${errCount} ${cmpStr} (${statsStr})`);
      if (errCount > 0) {
        console.log(`         fatal=${res.fatal} errors=${JSON.stringify(res.errors)}`);
      }
    }

    if (!args.only) {
      fs.writeFileSync(
        path.join(outDir, 'stats.json'),
        JSON.stringify(
          results.map(({ name, fatal, errors, frames, stats, cmp }) => ({
            name,
            fatal,
            errors,
            frames,
            stats,
            diffPct: cmp?.diffPct ?? null,
            rmse: cmp?.rmse ?? null,
          })),
          null,
          2
        ),
        'utf8'
      );
    }

    if (!args.baseline && args.smoke && !args.only) {
      const smoke = await runGameplaySmoke(browser, baseUrl);
      console.log(
        `  [${smoke.ok ? 'PASS' : 'FAIL'}] gameplay-smoke state=${smoke.state} ammo=${smoke.ammoBefore}->${smoke.ammoAfter} audioStub=${smoke.audioStub} err=${smoke.errors.length + smoke.runtimeErrors.length}`
      );
      if (!smoke.ok) {
        console.log('         smoke details:', JSON.stringify(smoke));
        failed = true;
      }
    }
  } finally {
    await browser.close();
    if (serverHandle) serverHandle.server.close();
  }

  if (failed) {
    console.error('[verify-visual] FAILED');
    process.exit(1);
  }
  console.log('[verify-visual] ALL CHECKS PASSED');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
