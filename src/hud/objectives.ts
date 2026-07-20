/**
 * سلسلة الأهداف — «إلى أين أذهب الآن؟» في جملة واحدة.
 * 🅳 الوكيل ٤
 *
 * بيانات محضة، لا منطق. مواضع الأختام مأخوذة قراءةً من
 * `src/world/gates/kahfAlSada.ts` (لا استيراد: ذلك الملف ملك الوكيل ١):
 *   القاعة من ز=+٤٦ (المدخل) إلى ز=−٥٢ (البوّابة)، والأختام عند ٢٢ و−٢ و−٢٦.
 * الموضع الاحتياطي يُستعمل فقط إن لم يوجد الكيان في لقطة العالم.
 */

import type { Vec3 } from '@contracts';

export interface Objective {
  id: string;
  /** الهدف بجملة قصيرة — أمر مباشر لا وصف */
  textAr: string;
  /** اسم الشيء في البوصلة */
  labelAr: string;
  /** معرّف الكيان في العالم — مصدر الموضع الحقيقي */
  targetId: string;
  /** موضع احتياطي إن غاب الكيان */
  fallbackAt: Vec3;
  /** نصف قطر البلوغ بالأمتار */
  arriveRadius: number;
}

/** أهداف بوّابة الاسم — كهف الصَّدى. */
export const KAHF_OBJECTIVES: Objective[] = [
  {
    id: 'khatm-1',
    textAr: 'اِمْضِ إلى الخَتْم الأوّل تحت عمود الضوء',
    labelAr: 'الخَتْم الأوّل',
    targetId: 'khatm-1',
    fallbackAt: { x: 0, y: 0, z: 22 },
    arriveRadius: 4.5,
  },
  {
    id: 'khatm-2',
    textAr: 'اِمْضِ إلى الخَتْم الثاني في وسط القاعة',
    labelAr: 'الخَتْم الثاني',
    targetId: 'khatm-2',
    fallbackAt: { x: -3, y: 0, z: -2 },
    arriveRadius: 4.5,
  },
  {
    id: 'khatm-3',
    textAr: 'اِمْضِ إلى الخَتْم الثالث قبل البوّابة',
    labelAr: 'الخَتْم الثالث',
    targetId: 'khatm-3',
    fallbackAt: { x: 2, y: 0, z: -26 },
    arriveRadius: 4.5,
  },
  {
    id: 'bab',
    textAr: 'اِبلُغ البوّابة المختومة في آخر القاعة',
    labelAr: 'البوّابة المختومة',
    targetId: 'bab.ism',
    fallbackAt: { x: 0, y: 0, z: -48 },
    arriveRadius: 7,
  },
];

/** ما يُقال حين تُفتح البوّابة ولا هدف بعدها في هذه المنطقة. */
export const OBJECTIVE_DONE = 'فُتِحت البوّابة. امْضِ إلى ما وراءها.';

/** أهداف كل منطقة. المناطق القادمة تُضاف هنا لا في الكود. */
const BY_GATE: Record<string, Objective[]> = {
  'gate.ism': KAHF_OBJECTIVES,
};

export function objectivesFor(gateId: string): Objective[] {
  return BY_GATE[gateId] ?? KAHF_OBJECTIVES;
}

/** أسماء ما يُتفاعل معه — للتلميح العائم. */
export const INTERACTABLE_LABELS: Record<string, string> = {
  khatm: 'الخَتْم',
  bawwaba: 'البوّابة المختومة',
  lawh: 'اللوح',
  misbah: 'المصباح',
  "bi'r": 'البئر',
};

/** إلى أيّ بُعد يظهر تلميح التفاعل، بالأمتار، حسب نوع الشيء. */
export const INTERACT_RANGE: Record<string, number> = {
  khatm: 4.5,
  bawwaba: 8,
  lawh: 3.5,
  misbah: 3,
  "bi'r": 3.5,
};
