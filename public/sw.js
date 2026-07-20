/**
 * ═══════════════════════════════════════════════════════════════
 *  الرُّقَم — عامل الخدمة (Service Worker)
 *  🅴 الوكيل ٥. بلا أي حزمة خارجية، بلا خطوة بناء.
 * ═══════════════════════════════════════════════════════════════
 *
 *  الغرض: تُلعب اللعبة بلا اتصال بعد أوّل فتح، وتُثبَّت على الهاتف.
 *
 *  الاستراتيجية:
 *    - أصول البناء المبصومة (assets/*.js|css بأسماء تحوي بصمة) →
 *      «الذاكرة أولًا» أبديًّا: الاسم يتغيّر مع كل بناء فلا تقادُم.
 *    - التنقّل (طلب صفحة) → «الشبكة أولًا» بمهلة قصيرة ثم الصفحة المخزّنة:
 *      يضمن أن يرى اللاعب نسخة اليوم متى كان متصلًا.
 *    - باقي الأصول (svg, json, بيانات, خطوط) → «الذاكرة ثم تحديث في الخلفية».
 *    - كل ما ليس GET أو ليس من أصلنا → يمرّ بلا تدخّل.
 *
 *  ⚠️ ارفع NUSKHA عند أي تغيير في منطق هذا الملف نفسه.
 */

const NUSKHA = 'alruqam-v1';
const KHAZINA = `${NUSKHA}-assets`;
const SAHIFA = `${NUSKHA}-pages`;

/** جذر التطبيق — يُشتقّ من نطاق تسجيل عامل الخدمة، فيصحّ على Pages وعلى نطاق مخصّص. */
const JITHR = new URL('./', self.registration.scope).pathname;
const SAFHA = `${JITHR}index.html`;

/** ما يُخزَّن مسبقًا: الحدّ الأدنى الذي يجعل أوّل فتح بلا اتصال ممكنًا. */
const MUSBAQ = [JITHR, SAFHA, `${JITHR}manifest.webmanifest`, `${JITHR}lawh.svg`];

/** مهلة انتظار الشبكة قبل السقوط إلى الذاكرة (ﻡ.ث). */
const MUHLA_MS = 3000;

self.addEventListener('install', (ev) => {
  ev.waitUntil(
    (async () => {
      const cache = await caches.open(SAHIFA);
      // لا نُفشل التثبيت إن سقط أحد الملفات — نضيف كلًّا على حدة.
      await Promise.allSettled(MUSBAQ.map((u) => cache.add(new Request(u, { cache: 'reload' }))));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    (async () => {
      const asmaa = await caches.keys();
      await Promise.all(
        asmaa.filter((k) => k !== KHAZINA && k !== SAHIFA).map((k) => caches.delete(k))
      );
      if (self.registration.navigationPreload) {
        await self.registration.navigationPreload.enable();
      }
      await self.clients.claim();
    })()
  );
});

/** رسالة من الصفحة: تفعيل النسخة الجديدة فورًا دون انتظار إغلاق التبويبات. */
self.addEventListener('message', (ev) => {
  if (ev.data && ev.data.t === 'sw.skipWaiting') void self.skipWaiting();
});

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // لا نتدخّل في الاتصالات الحيّة (اللعب المشترك لاحقًا).
  if (req.headers.get('upgrade') === 'websocket') return;

  if (req.mode === 'navigate') {
    ev.respondWith(tanaqqul(ev));
    return;
  }

  if (basmatun(url.pathname)) {
    ev.respondWith(dhakiratanAwwalan(req));
    return;
  }

  ev.respondWith(dhakiratunThummaTahdith(req));
});

/** هل يحمل المسار بصمة بناء؟ مثال: index-C3f9a1B2.js */
function basmatun(pathname) {
  return /-[A-Za-z0-9_]{8,}\.(?:js|css|woff2?|wasm)$/.test(pathname);
}

/** التنقّل: الشبكة أولًا بمهلة، ثم الصفحة المخزّنة. */
async function tanaqqul(ev) {
  const cache = await caches.open(SAHIFA);
  try {
    const musbaq = await ev.preloadResponse;
    if (musbaq) {
      void cache.put(SAFHA, musbaq.clone());
      return musbaq;
    }
    const shabaka = await maaMuhla(fetch(ev.request), MUHLA_MS);
    void cache.put(SAFHA, shabaka.clone());
    return shabaka;
  } catch {
    const mukhazzan = (await cache.match(SAFHA)) || (await cache.match(JITHR));
    if (mukhazzan) return mukhazzan;
    return new Response(
      '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">' +
        '<body style="background:#0B1D3A;color:#F6C453;font:16px system-ui;display:grid;place-content:center;height:100vh;margin:0">' +
        '<p>لا اتصال، ولم يُخزَّن اللوح بعد.</p></body></html>',
      { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } }
    );
  }
}

/** أصل مبصوم: إن وُجد في الذاكرة فهو نهائي. */
async function dhakiratanAwwalan(req) {
  const cache = await caches.open(KHAZINA);
  const mukhazzan = await cache.match(req);
  if (mukhazzan) return mukhazzan;
  const radd = await fetch(req);
  if (radd.ok) void cache.put(req, radd.clone());
  return radd;
}

/** أصل غير مبصوم: يُقدَّم من الذاكرة ويُحدَّث في الخلفية. */
async function dhakiratunThummaTahdith(req) {
  const cache = await caches.open(KHAZINA);
  const mukhazzan = await cache.match(req);
  const tahdith = fetch(req)
    .then((radd) => {
      if (radd.ok) void cache.put(req, radd.clone());
      return radd;
    })
    .catch(() => undefined);
  if (mukhazzan) {
    void tahdith;
    return mukhazzan;
  }
  const radd = await tahdith;
  if (radd) return radd;
  return new Response('', { status: 504, statusText: 'لا اتصال' });
}

function maaMuhla(waad, ms) {
  return new Promise((qabil, rafid) => {
    const t = setTimeout(() => rafid(new Error('انتهت المهلة')), ms);
    waad.then(
      (v) => {
        clearTimeout(t);
        qabil(v);
      },
      (e) => {
        clearTimeout(t);
        rafid(e);
      }
    );
  });
}
