/**
 * بذور عشوائية محدَّدة — نفس البذرة تعطي نفس العالم دائمًا.
 * 🅰️ الوكيل ١
 */

export type Rng = () => number;

/** مولّد mulberry32 — سريع، محدَّد، يكفي للتشكيل البصري. */
export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return function next(): number {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** عدد بين حدّين. */
export function between(rng: Rng, lo: number, hi: number): number {
  return lo + (hi - lo) * rng();
}

/** اختيار عنصر — يعيد العنصر الأول إن كانت القائمة فارغة الاحتمال. */
export function pick<T>(rng: Rng, items: readonly T[], fallback: T): T {
  if (items.length === 0) return fallback;
  const i = Math.min(items.length - 1, Math.floor(rng() * items.length));
  return items[i] ?? fallback;
}

/** تجزئة ثابتة لنصّ إلى بذرة. */
export function seedFrom(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
