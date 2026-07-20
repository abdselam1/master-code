/**
 * يبني نسخة **ملفّ واحد** تُفتح بنقرتين بلا خادم ولا نافذة أوامر.
 *
 * لماذا؟ لأن مُشغِّل سطح المكتب يعتمد على ثلاثة أشياء قد ينكسر أيّها:
 * Node، وخادم محلّي، ونافذة أوامر تبقى مفتوحة. أما هذا الملفّ فيحمل اللعبة
 * كلَّها في جوفه — يعمل من `file://` ومن مفتاح USB ومن أي مكان.
 *
 * الحيلة: البناء بصيغة `iife` لا `esm`. وحدات ES تُمنع من `file://` بسبب
 * سياسة المصدر الواحد، أمّا نصّ برمجي عاديّ مضمَّن فلا يُمنع.
 *
 *   node scripts/build-standalone.mjs
 */

import { build } from 'vite';
import { readFile, writeFile, rm, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, '.standalone');
const target = resolve(root, 'dist-app', 'الألواح.html');

async function main() {
  // يقرؤه vite.config فيُلغي تقسيم الحزم — لا بدّ منه قبل تحميل الإعداد
  process.env.STANDALONE = '1';

  if (existsSync(outDir)) await rm(outDir, { recursive: true, force: true });

  await build({
    root,
    // مسارات نسبية — الملفّ قد يُفتح من أي مجلّد
    base: './',
    logLevel: 'warn',
    build: {
      outDir,
      emptyOutDir: true,
      target: 'es2022',
      sourcemap: false,
      // لا تقسيم: كل شيء في حزمة واحدة تُضمَّن في الصفحة
      cssCodeSplit: false,
      modulePreload: false,
      rollupOptions: {
        output: {
          format: 'iife',
          // يُلغي تقسيم `three` الذي في vite.config — لا يجتمع مع التضمين
          manualChunks: undefined,
          inlineDynamicImports: true,
          entryFileNames: 'app.js',
          assetFileNames: 'app.[ext]',
        },
      },
    },
  });

  let html = await readFile(resolve(outDir, 'index.html'), 'utf8');
  const js = await readFile(resolve(outDir, 'app.js'), 'utf8');

  // ١) تُنزع كل النصوص البرمجية الخارجية من مواضعها.
  //    ⚠️ لا يُوضع النصّ مكانها: vite يضع وسمه في `<head>` وهو `type=module`
  //    فيُؤجَّل تلقائيًّا حتى يجهز المستند. أمّا النصّ العاديّ المضمَّن فلا
  //    يُؤجَّل، فلو تُرك في الرأس لعمل قبل وجود `<canvas>` وفشل الإقلاع
  //    برسالة «لا لوحة رسم في الصفحة». لذا يُحقن قبل `</body>` وحده.
  html = html.replace(/<script[^>]*src="[^"]*app\.js"[^>]*><\/script>\s*/g, '');

  // ٢) عامل الخدمة لا يعمل من `file://` — يُنزع أيّ نصّ يذكره.
  html = html.replace(
    /<script\b[^>]*>[\s\S]*?serviceWorker[\s\S]*?<\/script>\s*/g,
    ''
  );

  // ٣) البيان والأيقونات الخارجية: لا مصدر لها في ملفّ واحد.
  html = html
    .replace(/<link[^>]+rel="manifest"[^>]*>\s*/g, '')
    .replace(/<link[^>]+rel="(icon|apple-touch-icon)"[^>]*>\s*/g, '');

  // ٤) الحقن دفعةً واحدة، بالقصّ لا بالاستبدال.
  //
  //    ⚠️ درسٌ دفعتُ ثمنه: استبدالان متتاليان على `'</body>'` يتنازعان،
  //    فيُصيب الثاني `</body>` أدخلَه الأول أو واحدًا داخل نصّ اللعبة نفسه،
  //    فينحشر الكود خارج وسمه ولا يعمل شيء. القصّ عند **آخر** `</body>` قاطع.
  //
  //    وكذلك `</script>` داخل الكود: لو وردت حرفيًّا لأنهى المتصفّحُ الوسمَ
  //    عندها ولانقطعت اللعبة في منتصفها. تُهرَّب بشرطة مائلة عكسية.
  const safeJs = js.replace(/<\/script/gi, '<\\/script');

  const tail = `
    <script>
      (function () {
        var c = document.createElement('canvas');
        if (c.getContext('webgl2') || c.getContext('webgl')) return;
        var t = document.getElementById('tahmil');
        if (t) t.innerHTML =
          '<p>متصفّحك لا يدعم الرسم ثلاثي الأبعاد.</p>' +
          '<small>افتح هذا الملفّ بكروم أو إيدج حديث.</small>';
      })();
    </script>
    <script>
${safeJs}
    </script>
`;

  const cut = html.lastIndexOf('</body>');
  if (cut < 0) throw new Error('لا وسم </body> في صفحة البناء');
  html = html.slice(0, cut) + tail + html.slice(cut);

  // ٥) تحقّق قاطع قبل الكتابة: البنية صحيحة أم لا نكتب شيئًا.
  const openTags = (html.match(/<script\b/gi) ?? []).length;
  const closeTags = (html.match(/<\/script>/gi) ?? []).length;
  const canvasAt = html.indexOf('<canvas');
  const gameAt = html.indexOf(safeJs.slice(0, 80));
  if (openTags !== closeTags) throw new Error(`وسوم النصّ غير متوازنة: ${openTags} مقابل ${closeTags}`);
  if (canvasAt < 0) throw new Error('لا لوحة رسم في الصفحة المبنيّة');
  if (gameAt < canvasAt) throw new Error('كود اللعبة يسبق لوحة الرسم — سيفشل الإقلاع');
  if (html.lastIndexOf('</body>') < gameAt) throw new Error('كود اللعبة خارج الجسد');

  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, html, 'utf8');
  await rm(outDir, { recursive: true, force: true });

  const kb = Math.round(Buffer.byteLength(html, 'utf8') / 1024);
  console.log(`\n  ✅ ${target}`);
  console.log(`     ملفّ واحد، ${kb} ك.ب — انقره نقرتين ليعمل.\n`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
