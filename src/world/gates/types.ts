/**
 * وصف المنطقة — كيف تُركَّب بوابة.
 * 🅰️ الوكيل ١
 */

import type { Vec3 } from '@contracts';
import type { World } from '../World';

export interface GateBuild {
  id: string;
  nameAr: string;
  /** يركّب المنطقة داخل العالم. يُستدعى مرّة عند التحميل. */
  build(world: World): void;
  /** يُستدعى عند الرجوع — لإعادة ما لا يُعاد تلقائيًا. */
  restore?(world: World): void;
  /** نبض المنطقة الحيّ — يُستدعى كل إطار ما دامت محمَّلة. */
  update?(world: World, dt: number): void;
  spawnAt: Vec3;
  spawnFacing?: number;
  fogDensity?: number;
  /** كثافة الغبار المعلَّق في السماء: 0 صافية · 1 عادية · 2 عاصفة */
  haze?: number;
  /** أسماء الأفعال المتاحة في هذه المنطقة — يقرؤها من يؤلّف النقوش */
  actions: string[];
}
