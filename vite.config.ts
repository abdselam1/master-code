import { defineConfig } from 'vite';
import { resolve } from 'node:path';

/**
 * إعداد البناء — 🅴 الوكيل ٥.
 *
 * المسار الأساس (base):
 *   - افتراضيًّا './' — مسارات نسبية، تعمل في التطوير المحلّي ومن ملفّ محلّي.
 *   - على GitHub Pages تحت مستودع فرعي يجب أن يكون '/master-code/'،
 *     ويُضبط عبر متغيّر البيئة APP_BASE في سير عمل النشر.
 *   - على نطاق مخصّص (مثال: alwah.example.com) اضبط APP_BASE=/
 *
 *   مثال:  APP_BASE=/master-code/ npm run build
 */
const APP_BASE = process.env.APP_BASE && process.env.APP_BASE.length > 0
  ? process.env.APP_BASE
  : './';

export default defineConfig(({ mode }) => {
  const isProd = mode === 'production';

  return {
    base: APP_BASE,
    resolve: {
      alias: {
        '@contracts': resolve(__dirname, 'src/contracts/index.ts'),
        '@core': resolve(__dirname, 'src/core'),
        '@world': resolve(__dirname, 'src/world'),
        '@tongues': resolve(__dirname, 'src/tongues'),
        '@spellsys': resolve(__dirname, 'src/spellsys'),
        '@curriculum': resolve(__dirname, 'src/curriculum'),
        '@combat': resolve(__dirname, 'src/combat'),
        '@ui': resolve(__dirname, 'src/ui'),
        '@i18n': resolve(__dirname, 'src/i18n'),
        '@net': resolve(__dirname, 'src/net'),
      },
    },
    server: { port: 5173, host: true },
    worker: { format: 'es' },
    build: {
      target: 'es2022',
      // خرائط المصدر في التطوير فقط — لا تُشحن للإنتاج (حجم وخصوصية).
      sourcemap: !isProd,
      minify: 'esbuild',
      cssMinify: true,
      // three حزمة ضخمة وثابتة: تُفصل لتُخزَّن في ذاكرة المتصفّح عبر الإصدارات.
      chunkSizeWarningLimit: 1200,
      // في بناء الملفّ الواحد (scripts/build-standalone.mjs) لا تقسيم البتّة:
      // rollup يرفض اجتماع `manualChunks` مع `inlineDynamicImports`.
      rollupOptions: process.env.STANDALONE === '1' ? {} : {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules/three')) return 'three';
            if (id.includes('node_modules')) return 'vendor';
            return undefined;
          },
        },
      },
    },
    test: {
      globals: true,
      environment: 'node',
    },
  };
}) as never;
