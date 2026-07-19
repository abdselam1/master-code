/**
 * جسر النصوص — 🅴 الوكيل ٥
 *
 * كل نص يراه اللاعب يمرّ من هنا. لا نص عربي مكتوب في أي ملف واجهة.
 * المصدر الحقيقي هو `src/i18n/` (ملك الوكيل ٣) — إلى أن يصل،
 * نستعمل البذرة الوهمية أدناه. التبديل = تغيير سطر الاستيراد وحده.
 */

// TODO(agent-3): استبدل بـ `import { STRINGS } from '@i18n/ui'` عند التسليم.
import { MOCK_STRINGS_AR } from './mocks/strings.ar';

const STRINGS: Record<string, string> = MOCK_STRINGS_AR;

/** نص بمفتاح. إن غاب المفتاح يظهر المفتاح نفسه بين معقوفين — عيب مرئي مقصود. */
export function t(key: string): string {
  const s = STRINGS[key];
  return s !== undefined ? s : `⟦${key}⟧`;
}

/** أرقام عربية هندية (١٢٣) للواجهة. داخل اللوح تبقى الأرقام الغربية. */
const arabicIndic = new Intl.NumberFormat('ar-EG', { useGrouping: false });

export function nf(n: number): string {
  return arabicIndic.format(n);
}
