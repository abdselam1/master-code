/**
 * اللوحة اللونية المعتمدة — أربعة ألوان لا أكثر في المشهد الواحد.
 * 🅰️ الوكيل ١ — مرجعها docs/01-ART-DIRECTION.md §3
 *
 * قاعدة: لا يكتب أحد رقمًا لونيًا في مكان آخر. كل لون يمرّ من هنا.
 */

export const PALETTE = {
  /** حجر شنقيط — الحجر المشقوق تحت الشمس */
  stone: 0xa9784f,
  /** الحجر في الظل */
  stoneShadow: 0x4a3728,
  /** رمل تحت الشمس */
  sand: 0xd9b382,
  /** رمل في الظل */
  sandShadow: 0x8a6a48,
  /** سماء / ليل عميق */
  night: 0x0b1d3a,
  /** وهج النقش — اللون البطل. يظهر حيث يهمّ فقط. */
  glow: 0xf6c453,
  /** الخَلَل — بارد مطفأ، نقيض الوهج */
  khalal: 0x2e4756,
  /** رماد الانطفاء */
  ash: 0x6b6258,
  /** خشب النخل — الجذوع والأبواب */
  palmWood: 0x5c4327,
  /** سعف النخل */
  palmFrond: 0x6b7248,
} as const;

/** لون الضباب — رمل معلَّق يبتلع الأفق. */
export const FOG_COLOR = 0xc9a578;
/** كثافة الضباب الأساسية (FogExp2). */
export const FOG_DENSITY = 0.0105;

/** لون الشمس المنخفضة. */
export const SUN_COLOR = 0xffd9a6;

export type PaletteKey = keyof typeof PALETTE;
