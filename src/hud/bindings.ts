/**
 * خريطة المفاتيح المعروضة للاعب.
 * 🅳 الوكيل ٤
 *
 * المصدر الأول هو `InputRouter.bindings()` — يعمل عليه **الوكيل ٣** الآن.
 * فإن لم يكن قد وصل بعد، أو أعاد شيئًا غير متوقّع، سقطنا إلى القائمة
 * الاحتياطية أدناه. الواجهة لا تنكسر أبدًا بسبب ملفٍّ لم يكتمل عند غيرنا.
 *
 * ⚠️ لا نقرأ `KeyboardSource` ولا نستورد شيئًا من `src/player/**` قيمةً —
 * أنواع فقط. ملكيّة ذلك المجلّد لوكلاء آخرين.
 */

import type { World } from '../world/World';

export interface BindingRow {
  /** أسماء المفاتيح كما تُطبع على اللوحة */
  keys: string[];
  /** وصف الفعل بالعربية */
  labelAr: string;
}

/**
 * القائمة الاحتياطية — مستخرجة بالقراءة من `KeyboardSource.BINDINGS`
 * يوم كُتبت هذه الواجهة. إن غيّرها الوكيل ٣ فسيصل التغيير عبر `bindings()`
 * وتُهمَل هذه.
 */
export const FALLBACK_BINDINGS: BindingRow[] = [
  { keys: ['W', 'A', 'S', 'D'], labelAr: 'المشي في الجهات الأربع' },
  { keys: ['↑', '↓'], labelAr: 'التقدّم والتراجع' },
  { keys: ['←', '→'], labelAr: 'الالتفات يمينًا ويسارًا' },
  { keys: ['Q', 'E'], labelAr: 'الالتفات كذلك' },
  { keys: ['Shift'], labelAr: 'الرَّكْض' },
  { keys: ['مسافة', 'F'], labelAr: 'التفاعل مع ما أمامك' },
  { keys: ['T'], labelAr: 'فتح اللوح' },
  { keys: ['Enter'], labelAr: 'التأكيد' },
  { keys: ['Esc'], labelAr: 'الإلغاء وتحرير المؤشّر' },
  { keys: ['١', '٢', '٣', '٤'], labelAr: 'النقوش المجهَّزة' },
  { keys: ['H'], labelAr: 'إظهار هذه اللوحة وإخفاؤها' },
];

/** تعليمات اللمس — تحلّ محلّ جدول المفاتيح على الجوال. */
export const TOUCH_HINTS: string[] = [
  'اسحب بإصبعك في **نصف الشاشة الأيسر** لتمشي.',
  'اسحب في **النصف الأيمن** لتنظر حولك.',
  'انقر نقرة خفيفة لتتفاعل مع ما أمامك.',
  'المسّ زرّ «؟» أعلى الشاشة لتعود إلى هذه التعليمات.',
];

function isBindingRow(v: unknown): v is BindingRow {
  if (!v || typeof v !== 'object') return false;
  const o = v as Partial<BindingRow>;
  return (
    Array.isArray(o.keys) &&
    o.keys.every((k) => typeof k === 'string') &&
    typeof o.labelAr === 'string' &&
    o.keys.length > 0
  );
}

/**
 * يقرأ الخريطة من موجّه المدخلات إن توفّرت، وإلّا الاحتياطية.
 * صامت تمامًا عند الفشل — لا يجوز أن يمنع خطأٌ عند غيرنا ظهورَ الشرح.
 */
export function readBindings(world: World): BindingRow[] {
  try {
    const router = world.input as unknown as { bindings?: unknown };
    if (typeof router.bindings !== 'function') return FALLBACK_BINDINGS;
    const raw: unknown = (router.bindings as () => unknown).call(world.input);
    if (!Array.isArray(raw)) return FALLBACK_BINDINGS;
    const rows = raw.filter(isBindingRow);
    return rows.length > 0 ? rows : FALLBACK_BINDINGS;
  } catch {
    return FALLBACK_BINDINGS;
  }
}

/**
 * يشترك في تغيّر حالة قفل المؤشّر إن كان الوكيل ٣ قد عرّضها.
 * يعيد دالة فكّ اشتراك (فارغة إن لم تتوفّر). المسح الدوري في `index.ts`
 * يبقى هو المرجع الأكيد، وهذا للاستجابة الفورية فقط.
 */
export function subscribeLookState(world: World, fn: (looking: boolean) => void): () => void {
  try {
    const router = world.input as unknown as { onLookStateChange?: unknown };
    const hook = router.onLookStateChange;
    if (typeof hook !== 'function') return () => {};
    const off: unknown = (hook as (cb: (v: boolean) => void) => unknown).call(world.input, fn);
    return typeof off === 'function' ? (off as () => void) : () => {};
  } catch {
    return () => {};
  }
}
