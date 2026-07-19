/**
 * الرُّقَم — نقطة الدخول والتركيب
 * 🅴 ملك الوكيل ٥. لا يعدّله غيره.
 *
 * مسؤولية هذا الملف: تهيئة الأنظمة الخمسة بالترتيب وربطها بناقل الأحداث.
 * يجب أن يبقى نظيفًا وقابلًا للقراءة — هو خريطة اللعبة.
 */

// الخطوط (مستضافة محليًا — تعمل بلا إنترنت)
import '@fontsource/amiri/400.css';
import '@fontsource/amiri/700.css';
import '@fontsource/noto-kufi-arabic/400.css';
import '@fontsource/noto-kufi-arabic/700.css';
import '@fontsource/jetbrains-mono/400.css';

// الأساس البصري
import './ui/shell/tokens.css';
import './ui/shell/base.css';

import { showLoadingScreen } from './ui/shell/loading';
import { createIntentDispatcher } from './ui/input/intents';

// ⚠️ بذور وهمية — تُستبدل عند تسليم الوكلاء الآخرين (docs/REQUESTS.md)
import { createMockEventBus } from './ui/mocks/bus';

async function boot(): Promise<void> {
  const wajiha = document.getElementById('wajiha');
  if (!wajiha) throw new Error('missing #wajiha root');

  const loading = showLoadingScreen(wajiha);

  // 1. ناقل الأحداث — الرابط الوحيد بين الأنظمة (مؤقتًا: بذرة وهمية)
  const bus = createMockEventBus();

  // 2. المدخلات المجرّدة — كل تفاعل يمر عبر InputIntent (جاهزية VR)
  const intents = createIntentDispatcher();

  // 3. العالم والمحرك                 (الوكيل ١ — لاحقًا)
  // 4. سِجِلّ الألسِنة                 (الوكيل ٢ — لاحقًا)
  // 5. المنهج والنصوص                 (الوكيل ٣ — لاحقًا)
  // 6. القتال والتقدّم                (الوكيل ٤ — لاحقًا)

  // 7. الواجهة والصوت                 (الوكيل ٥)
  const { mountInterface } = await import('./ui/mount');
  await mountInterface({ root: wajiha, bus, intents });

  loading.done();
}

void boot();
