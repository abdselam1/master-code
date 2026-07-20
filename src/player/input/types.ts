/**
 * أنواع طبقة المدخلات المشتركة.
 * 🅲 الوكيل ٣
 *
 * كل ما يخرج من هذه الطبقة إلى بقيّة اللعبة هو `InputIntent` من العقود.
 * ما في هذا الملف أنواعُ خدمةٍ داخلية بين المصادر وموجّهها فقط،
 * عدا `LookState` و`Binding` فهما بيانات تُعرض للواجهة (الوكيل ٤).
 */

import type { InputIntent } from '@contracts';

export type IntentSink = (intent: InputIntent) => void;

/** أقلّ ما نحتاجه من هدف الأحداث — حتى تعمل الاختبارات بلا نافذة. */
export interface EventTargetLike {
  addEventListener(type: string, handler: (ev: Event) => void, options?: unknown): void;
  removeEventListener(type: string, handler: (ev: Event) => void, options?: unknown): void;
}

/** كيف ينظر اللاعب الآن. */
export type LookMode =
  | 'none'      // لا نظر بالفأرة — المفاتيح والمقبض تعمل دائمًا
  | 'locked'    // قفل المؤشّر
  | 'drag'      // سحب بالزرّ الأيسر بلا قفل
  | 'touch'     // إصبع على النصف الأيمن
  | 'pad';      // عصا مقبض الألعاب اليمنى

/** سبب آخر تغيّر — تستعمله الواجهة لتختار نصّ التلميح. */
export type LookReason =
  | 'granted'   // نجح القفل
  | 'released'  // خرج بالمشيئة (Escape أو طلب صريح)
  | 'denied'    // فشل طلب القفل — المتصفّح رفض
  | 'blur'      // فقدت النافذة التركيز
  | 'drag'      // بدأ السحب
  | 'idle';     // انتهى كل شيء

export interface LookState {
  /** هل يدور النظر بالفأرة/اللمس الآن؟ */
  looking: boolean;
  mode: LookMode;
  reason: LookReason;
}

/** ارتباط مفتاح — بيانات محضة يعرضها الوكيل ٤ في لوح التعليم. */
export interface Binding {
  keys: string[];
  labelAr: string;
}

/** هدف أحداث لا يفعل شيئًا — للبيئات بلا نافذة (الاختبارات، العامل). */
export const NULL_TARGET: EventTargetLike = {
  addEventListener(): void { /* لا شيء */ },
  removeEventListener(): void { /* لا شيء */ },
};

/** النافذة إن وُجدت، وإلّا هدف صامت. لا نلمس `window` مباشرة في أي مكان آخر. */
export function windowTarget(): EventTargetLike {
  return typeof window !== 'undefined' ? (window as unknown as EventTargetLike) : NULL_TARGET;
}

/**
 * نعومة مستقلّة عن معدّل الإطارات.
 * ⚠️ لا تستعمل `k*dt` — تختلف النتيجة بين ٣٠ و١٢٠ إطارًا. الأُسّ لا يختلف.
 */
export function smoothing(k: number, dt: number): number {
  if (!(dt > 0)) return 0;
  return 1 - Math.exp(-k * dt);
}

/** منطقة ميتة دائرية مع إعادة تمديد ما بعدها إلى ٠…١ — لا قفزة عند حافّتها. */
export function deadZone(x: number, y: number, dead: number): { x: number; y: number } {
  const len = Math.hypot(x, y);
  if (len <= dead) return { x: 0, y: 0 };
  const k = ((len - dead) / (1 - dead)) / len;
  return { x: x * k, y: y * k };
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
