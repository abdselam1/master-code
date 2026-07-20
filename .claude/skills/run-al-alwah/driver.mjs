#!/usr/bin/env node
/**
 * الأَلْواح — مشغّل التشغيل والفحص
 * AL-ALWAH run driver.
 *
 * No dependencies. Node 18+ (uses global fetch). Works on Windows and Linux.
 *
 *   node .claude/skills/run-al-alwah/driver.mjs smoke   # start, probe, assert, stop
 *   node .claude/skills/run-al-alwah/driver.mjs serve   # start and stay up
 *   node .claude/skills/run-al-alwah/driver.mjs check   # typecheck + build only
 *
 * Run it from the repo root (the directory holding package.json).
 *
 * Why this exists: `npm run dev` prints a URL and blocks forever. An agent
 * needs something that starts the server, proves the world actually loads,
 * and exits with a status code. That is this file.
 */

import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = process.cwd();
const PORT = Number(process.env.ALWAH_PORT ?? 5173);
const BASE = `http://127.0.0.1:${PORT}`;
const IS_WIN = process.platform === 'win32';

/** Entry points, most interesting first. */
const ENTRIES = [
  { path: '/world-dev.html', label: 'لوحة اختبار العالم (مؤقّتة — فرع agent/1-world)' },
  { path: '/index.html',     label: 'نقطة الدخول الرسمية (src/main.ts)' },
];

const log  = (m) => console.log(m);
const ok   = (m) => console.log(`  ✓ ${m}`);
const bad  = (m) => console.log(`  ✗ ${m}`);
const head = (m) => console.log(`\n── ${m}`);

function die(msg) {
  console.error(`\n✗ ${msg}`);
  process.exit(1);
}

function sh(cmd, args) {
  return new Promise((res) => {
    const p = spawn(cmd, args, { cwd: ROOT, shell: IS_WIN, stdio: 'pipe' });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => res({ code, out }));
  });
}

function preflight() {
  if (!existsSync(resolve(ROOT, 'package.json'))) {
    die('لا يوجد package.json هنا. شغّل المشغّل من جذر المستودع.');
  }
  const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8'));
  if (pkg.name !== 'al-ruqam') {
    die(`هذا ليس مستودع الأَلْواح (package.json name = ${pkg.name}).`);
  }
  if (!existsSync(resolve(ROOT, 'node_modules'))) {
    die('node_modules غير موجود. شغّل: npm install');
  }
}

async function waitForServer(timeoutMs = 60_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const r = await fetch(BASE + '/', { signal: AbortSignal.timeout(2000) });
      if (r.status < 500) return true;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

function startDev() {
  const p = spawn('npm', ['run', 'dev', '--', '--port', String(PORT)], {
    cwd: ROOT,
    shell: IS_WIN,
    stdio: 'pipe',
  });
  p.stdout.on('data', (d) => {
    const s = String(d).trim();
    if (s) console.log(`    [vite] ${s}`);
  });
  p.stderr.on('data', (d) => {
    const s = String(d).trim();
    if (s) console.log(`    [vite:err] ${s}`);
  });
  return p;
}

function stopDev(proc) {
  if (!proc || proc.killed) return;
  if (IS_WIN) {
    // Vite spawns children; killing the shell alone leaves the port bound.
    spawn('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    proc.kill('SIGTERM');
  }
}

const abs = (src) =>
  src.startsWith('http') ? src : BASE + (src.startsWith('/') ? src : '/' + src);

/**
 * Walk the module graph breadth-first so a broken import is caught, not just a
 * 200 on the HTML.
 *
 * Trap this exists to avoid: /@vite/client is ~137 kB on every entry, including
 * an empty one. Judging "is there a world here" by byte count alone passes on a
 * branch with no world at all. So we ignore vite internals and look for real
 * modules under /src/world/.
 */
async function probeEntry(entry, maxDepth = 3) {
  const res = await fetch(BASE + entry.path, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) return { found: false, status: res.status };

  const html = await res.text();
  const seen = new Set();
  const modules = [];
  let queue = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);

  for (let depth = 0; depth < maxDepth && queue.length; depth++) {
    const next = [];
    for (const src of queue) {
      const url = abs(src);
      if (seen.has(url) || url.includes('/@vite/') || url.includes('/@react-refresh')) continue;
      seen.add(url);

      const r = await fetch(url, { signal: AbortSignal.timeout(20_000) });
      const body = r.ok ? await r.text() : '';
      modules.push({ src, status: r.status, bytes: body.length, depth });

      if (!r.ok) continue;
      for (const m of body.matchAll(/(?:^|[\s;])(?:import|export)[^'"]*?from\s*["']([^"']+)["']/g)) {
        if (m[1].startsWith('/') || m[1].startsWith('.')) next.push(m[1]);
      }
      for (const m of body.matchAll(/import\s*\(\s*["']([^"']+)["']\s*\)/g)) {
        if (m[1].startsWith('/') || m[1].startsWith('.')) next.push(m[1]);
      }
    }
    queue = next;
  }

  const worldModules = modules.filter((m) => /\/src\/(world|core|render|player)\//.test(m.src));
  return { found: true, status: res.status, bytes: html.length, modules, worldModules };
}

async function cmdCheck() {
  head('التحقق من الأنواع (tsc --noEmit)');
  const tc = await sh('npm', ['run', 'typecheck']);
  if (tc.code !== 0) {
    console.log(tc.out);
    die('فشل التحقق من الأنواع.');
  }
  ok('الأنواع سليمة');

  head('البناء الإنتاجي (vite build)');
  const b = await sh('npm', ['run', 'build']);
  if (b.code !== 0) {
    console.log(b.out);
    die('فشل البناء.');
  }
  ok('البناء نجح');

  // Real trap: index.html is still a stub, so the production bundle is tiny
  // and contains none of the world. Say so loudly instead of implying success.
  const tiny = /index-[\w-]+\.js\s+([\d.]+) kB/.exec(b.out);
  if (tiny && Number(tiny[1]) < 50) {
    log('');
    log(`  ⚠ حزمة الإنتاج ${tiny[1]} kB فقط — src/main.ts ما زال هيكلًا فارغًا.`);
    log('    العالم يعمل عبر world-dev.html فقط حتى يربطه الوكيل ٥ بـ main.ts.');
  }
}

async function cmdSmoke({ keep }) {
  head(`تشغيل خادم التطوير على المنفذ ${PORT}`);
  const dev = startDev();
  let failed = false;

  try {
    if (!(await waitForServer())) die('لم يستجب الخادم خلال ٦٠ ثانية.');
    ok(`الخادم يعمل: ${BASE}`);

    head('فحص نقاط الدخول');
    let anyWorld = false;

    for (const entry of ENTRIES) {
      const p = await probeEntry(entry);
      if (!p.found) {
        log(`  – ${entry.path} غير موجود (${p.status}) — ${entry.label}`);
        continue;
      }
      ok(`${entry.path} → ${p.status} (${p.bytes} bytes) — ${entry.label}`);

      for (const m of p.modules) {
        if (m.status !== 200) {
          bad(`   وحدة معطوبة: ${m.src} → ${m.status}`);
          failed = true;
        }
      }

      log(`     وحدات محمَّلة: ${p.modules.length} · منها من العالم: ${p.worldModules.length}`);
      for (const m of p.worldModules.slice(0, 6)) {
        log(`       ${m.src} → ${m.status} (${m.bytes} bytes)`);
      }
      if (p.worldModules.length > 6) log(`       … و${p.worldModules.length - 6} غيرها`);
      if (p.worldModules.length) anyWorld = true;
    }

    if (!anyWorld) {
      bad('لم تُحمَّل أي وحدة من src/world — لا يوجد عالم على هذا الفرع.');
      log('    العالم موجود على الفرع agent/1-world عبر world-dev.html.');
      failed = true;
    }

    head('النتيجة');
    if (failed) {
      bad('الفحص فشل.');
    } else {
      ok('الفحص نجح — العالم يُحمَّل.');
      log('');
      log('  للتحقق البصري (لقطة شاشة) استعمل لوحة المتصفح:');
      log(`    preview_start  { url: "${BASE}/world-dev.html" }`);
      log('    computer       { action: "screenshot" }');
      log('  ثم اضغط زر «اثنا عشر عمودًا» في اللوحة وصوّر مرة أخرى.');
    }

    if (keep) {
      log('');
      log(`  الخادم باقٍ يعمل على ${BASE} — أوقفه بـ Ctrl+C.`);
      await new Promise(() => {});
    }
  } finally {
    if (!keep) stopDev(dev);
  }

  process.exit(failed ? 1 : 0);
}

async function cmdServe() {
  head(`تشغيل خادم التطوير على المنفذ ${PORT}`);
  const dev = startDev();
  if (!(await waitForServer())) {
    stopDev(dev);
    die('لم يستجب الخادم خلال ٦٠ ثانية.');
  }
  ok(`الخادم يعمل: ${BASE}`);
  log('');
  for (const e of ENTRIES) log(`  ${BASE}${e.path}  — ${e.label}`);
  log('');
  log('  أوقفه بـ Ctrl+C.');
  process.on('SIGINT', () => {
    stopDev(dev);
    process.exit(0);
  });
  await new Promise(() => {});
}

const cmd = process.argv[2] ?? 'smoke';
const keep = process.argv.includes('--keep');

preflight();

if (cmd === 'check') await cmdCheck();
else if (cmd === 'serve') await cmdServe();
else if (cmd === 'smoke') await cmdSmoke({ keep });
else die(`أمر غير معروف: ${cmd}. استعمل: smoke | serve | check`);
