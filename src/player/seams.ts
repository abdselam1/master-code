/**
 * الفواصل — العقود الداخلية بين النَّاقِش وما يُركَّب فيه.
 *
 * الغرض: أن يعمل خمسة وكلاء متوازين بلا تصادم. كل واجهة هنا يملك تنفيذَها
 * وكيلٌ واحد في ملف واحد، و`Scribe.ts` لا يعرف عن التنفيذ شيئًا.
 *
 * ⚠️ هذا الملف عقد مشترك. لا يعدّله وكيل بمفرده — التغيير يُطلب في
 * docs/CONTRACT-CHANGES.md.
 */

import type * as THREE from 'three';

// ── ١) الهيئة ─────────────────────────────

/** ما يعرفه الجسد عن حاله هذا الإطار. كله مشتقّ، لا قرار فيه. */
export interface BodyState {
  /** السرعة الأفقية بالمتر/الثانية */
  speed: number;
  /** أقصى سرعة مشي (للمعايرة بين مشي وركض) */
  maxSpeed: number;
  /** هل يركض؟ */
  hastened: boolean;
  /** الإدخال المحلّي بعد الدوران: +١ أمام، −١ خلف */
  forward: number;
  /** الإدخال الجانبي: +١ يمين، −١ يسار */
  strafe: number;
  /** سرعة دوران البدن رادِيان/ثانية — للالتفات في المكان */
  turnRate: number;
  /** هل قدماه على الأرض؟ */
  grounded: boolean;
  /** الزمن المتراكم منذ بدء اللعب (ثانية) — لدورات المشي */
  clock: number;
}

/**
 * هيئة اللاعب المرئية. 🅰️ **الوكيل ١ يملك التنفيذ** في `src/player/body/`.
 * الشرط الشرعي والفنّي باقٍ: درّاعة شنقيطية واسعة ولثام، **بلا ملامح وجه**.
 */
export interface PlayerBody {
  readonly object: THREE.Object3D;
  /** يُستدعى كل إطار بعد تحديث الموضع. مسؤول عن المشي والالتفات والقماش. */
  update(state: BodyState, dt: number): void;
  /** ارتفاع العين الفعلي بالمتر — قد يهبط قليلًا مع تمايل المشي. */
  eyeHeight(): number;
  dispose(): void;
}

// ── ٢) الاصطدام ─────────────────────────────

export interface SlideResult {
  x: number;
  z: number;
  /** هل لامس شيئًا صلبًا في هذه الخطوة؟ */
  hit: boolean;
  /** طبيعي السطح الذي لامسه (أفقي، مُوحَّد) — للأصوات والغبار */
  nx: number;
  nz: number;
}

/**
 * حاجز العالم. 🅱️ **الوكيل ٢ يملك التنفيذ** في `src/world/Colliders.ts`.
 *
 * القاعدة: لا يمرّ اللاعب من الحجر أبدًا، ولا يعلق في الزوايا.
 * الحلّ المطلوب: كبسولة اللاعب ضدّ صناديق/أسطوانات محاذية، مع انزلاق
 * على السطح لا توقّف تامّ.
 */
export interface Collider {
  /** يحلّ خطوة أفقية من (fx,fz) إلى (tx,tz) بنصف قطر اللاعب. */
  resolveXZ(fx: number, fz: number, tx: number, tz: number, radius: number, y: number): SlideResult;
  /**
   * أقصى مسافة تستطيع الكاميرا التراجعَ إليها من العين في اتجاه dir
   * قبل أن تدخل في حجر. تُرجع `want` إن كان الطريق خاليًا.
   */
  cameraDistance(eye: THREE.Vector3, dir: THREE.Vector3, want: number): number;
  /** أعلى سطح صلب يمكن الوقوف عليه عند (x,z) تحت السقف — أو null. */
  standHeight?(x: number, z: number, y: number): number | null;
}

// ── ٣) الكاميرا ─────────────────────────────

/** ما تحتاجه الكاميرا من النَّاقِش. قراءة فقط. */
export interface CameraSubject {
  readonly position: THREE.Vector3;
  readonly yaw: number;
  readonly pitch: number;
  readonly view: 'first' | 'third';
  readonly orbit: number;
  /** السرعة الأفقية — لتوسيع مجال الرؤية عند الركض */
  readonly planarSpeed: number;
  eye(out?: THREE.Vector3): THREE.Vector3;
}

/**
 * حامل الكاميرا. 🅲 **الوكيل ٣ يملك التنفيذ** في `src/player/CameraRig.ts`.
 * مسؤول عن النعومة، والاصطدام مع الحجر عبر `Collider.cameraDistance`،
 * ومجال الرؤية، والاهتزاز الخفيف.
 */
export interface CameraRig {
  drive(camera: THREE.PerspectiveCamera, subject: CameraSubject, dt: number): void;
  setCollider(collider: Collider | null): void;
}
