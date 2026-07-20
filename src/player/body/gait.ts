/**
 * دورة المشي — كل زوايا المفاصل في إطار واحد.
 * 🅰️ الوكيل ١
 *
 * لا يعرف هذا الملف عن three شيئًا: يدخله `BodyState` ويخرج منه أعداد.
 * فائدة الفصل: تُعاير المشية بتغيير ثابت واحد هنا، بلا لمس الهيكل.
 *
 * اصطلاح الإشارات (والأمام +Z):
 *  · `rotation.x` موجب يُرجِع الطرفَ المتدلّي إلى الخلف (−Z).
 *    فتقدُّم الساق يحتاج قيمة **سالبة**.
 *  · انثناء الركبة يرجع القصبة للخلف ⇒ قيمة **موجبة**.
 *  · انثناء المرفق يقدّم الكفّ ⇒ قيمة **سالبة**.
 */

import type { BodyState } from '../seams';

const TAU = Math.PI * 2;

/** ضجيج رخيص متعدّد الترددات — لتمايل الوقوف، بلا جدول ولا تخصيص. */
export function wobble(t: number, seed: number): number {
  return (
    Math.sin(t * 0.37 + seed * 1.7) * 0.6 +
    Math.sin(t * 0.83 + seed * 4.1) * 0.3 +
    Math.sin(t * 1.71 + seed * 9.3) * 0.1
  );
}

/** زوايا جانب واحد من البدن. */
export interface SideAngles {
  hip: number;
  knee: number;
  ankle: number;
  shoulder: number;
  elbow: number;
}

/** الوضعية المحسوبة لهذا الإطار. */
export interface GaitPose {
  /** ارتفاع الحوض عن وضع الراحة (متر) — سالب عند التلامس المزدوج */
  bobY: number;
  /** ميل الحوض الجانبي (z) */
  pelvisRoll: number;
  /** التفاف الحوض حول العمود (y) */
  pelvisYaw: number;
  /** انحناء الجذع للأمام (x) */
  lean: number;
  /** الميل داخل المنعطف ومع الانتقال الجانبي */
  bank: number;

  left: SideAngles;
  right: SideAngles;

  /** فتح الفخذين جانبًا — عرض الوقفة */
  hipSplay: number;
  /** إبعاد العضدين عن الجذع — يخرجهما من تحت الدرّاعة */
  armSplay: number;

  chestYaw: number;
  chestRoll: number;
  headYaw: number;
  headPitch: number;

  /** ٠…١ — سعة التنفّس، تعلو في الوقوف وتخفت في الركض */
  breath: number;
  /** سعة تموّج القماش بالمتر */
  sway: number;
  /** دفع خيوط القماش جانبيًّا — من الالتفات والتمايل */
  drive: number;
  /** ٠ عند الوقوف، ١ عند أقصى مشي، حتى ١٫٤٥ ركضًا */
  amp: number;
  /** طور الدورة بالراديان — ليوافق القماشُ الخطوة */
  phase: number;
}

const zeroSide = (): SideAngles => ({ hip: 0, knee: 0, ankle: 0, shoulder: 0, elbow: 0 });

/**
 * مولّد الدورة. يحتفظ بالطور وبقيم مُنعَّمة عبر الإطارات،
 * فالاستدعاء يجب أن يكون مرّة واحدة لكل إطار.
 */
export class Gait {
  /** طور الدورة: ٠ = تلامس القدم اليسرى */
  private phase = 0;
  /** سعة مُنعَّمة — تمنع القفز المفاجئ بين الوقوف والمشي */
  private amp = 0;
  /** عامل الركض المُنعَّم */
  private run = 0;
  /** معدّل الالتفات المُنعَّم */
  private turn = 0;
  /** طور مناوبة القدمين عند الالتفات في المكان */
  private pivot = 0;

  private readonly pose: GaitPose = {
    bobY: 0,
    pelvisRoll: 0,
    pelvisYaw: 0,
    lean: 0,
    bank: 0,
    left: zeroSide(),
    right: zeroSide(),
    hipSplay: 0,
    armSplay: 0,
    chestYaw: 0,
    chestRoll: 0,
    headYaw: 0,
    headPitch: 0,
    breath: 0,
    sway: 0,
    drive: 0,
    amp: 0,
    phase: 0,
  };

  update(state: BodyState, dt: number): GaitPose {
    const p = this.pose;
    const L = p.left;
    const R = p.right;
    const t = state.clock;
    const speed = Math.max(0, state.speed);
    const walkMax = Math.max(0.001, state.maxSpeed);

    // ── ١) المعايرة ──────────────────────────
    // طول الخطوة يطول مع السرعة — وإلّا صارت الأرجل تدور كالمروحة
    const stride = Math.min(3.1, 1.35 + 0.3 * speed + (state.hastened ? 0.45 : 0));
    // دورة كاملة = خطوتان
    this.phase = (this.phase + (speed / stride) * TAU * dt) % TAU;

    // سعة الحركة: ٠ واقف، ١ عند أقصى مشي، حتى ١٫٤٥ ركضًا
    const rawAmp = Math.min(1.45, speed / walkMax);
    this.amp += (rawAmp - this.amp) * smooth(9, dt);
    const rawRun = state.hastened && speed > walkMax * 0.75 ? 1 : 0;
    this.run += (rawRun - this.run) * smooth(4.5, dt);
    this.turn += (clamp(state.turnRate, -3, 3) - this.turn) * smooth(7, dt);

    const a = this.amp;
    const moving = Math.min(1, a * 2.2); // بوّابة ناعمة: مشي أم وقوف
    const still = 1 - moving;
    const ph = this.phase;
    const opp = ph + Math.PI;
    p.phase = ph;
    p.amp = a;

    // ── ٢) الحوض ────────────────────────────
    // البدن أعلى ما يكون في منتصف الوقفة، وأخفض عند التلامس المزدوج
    const bobAmp = (0.026 + 0.022 * this.run) * a;
    p.bobY = -bobAmp * Math.cos(2 * ph);
    p.pelvisRoll = Math.sin(ph) * 0.075 * a;
    p.pelvisYaw = Math.sin(ph) * 0.11 * a;

    // ── ٣) الجذع ────────────────────────────
    // ميل للأمام يزيد بالسرعة — هذا وحده يفرّق بين المشي والركض بصريًّا
    p.lean = 0.035 * a + 0.19 * this.run + 0.012 * wobble(t, 3.1) * still;
    p.bank = clamp(this.turn * 0.075, -0.19, 0.19) + state.strafe * 0.03 * moving;
    p.chestYaw = -Math.sin(ph) * 0.13 * a;
    p.chestRoll = -Math.sin(ph) * 0.035 * a;

    // ── ٤) الساقان ──────────────────────────
    const hipAmp = 0.4 * a;
    L.hip = -Math.sin(ph) * hipAmp;
    R.hip = -Math.sin(opp) * hipAmp;

    // الركبة تنثني في طور المرجحة فقط، وتبقى شبه ممدودة في الوقفة
    const kneeAmp = (0.85 + 0.5 * this.run) * a;
    L.knee = 0.06 + kneeAmp * bump(ph - 0.55);
    R.knee = 0.06 + kneeAmp * bump(opp - 0.55);

    // الكاحل يحفظ القدم أفقية تقريبًا، مع دفعة عند نهاية الوقفة
    L.ankle = -(L.hip * 0.35 + L.knee * 0.55) + bump(opp - 0.2) * 0.3 * a;
    R.ankle = -(R.hip * 0.35 + R.knee * 0.55) + bump(ph - 0.2) * 0.3 * a;

    p.hipSplay = 0.02 + 0.015 * still;

    // ── ٥) الذراعان — معاكستان للساقين ──────
    const armAmp = (0.34 + 0.22 * this.run) * a;
    L.shoulder = Math.sin(ph) * armAmp;
    R.shoulder = Math.sin(opp) * armAmp;
    // المرفق ينثني دائمًا قليلًا، وأكثر حين تتقدّم اليد
    const elbowBase = 0.16 + 0.4 * this.run;
    L.elbow = -(elbowBase + 0.34 * a * bump(opp - 0.3));
    R.elbow = -(elbowBase + 0.34 * a * bump(ph - 0.3));
    // الإبعاد يُخرج الكفّين من ظلّ الدرّاعة الواسعة
    p.armSplay = 0.2 + 0.05 * a;

    // ── ٦) الرأس يستقرّ ─────────────────────
    // يعاكس التفاف الحوض والصدر ليبقى النظر ثابتًا — علامة الكائن الحيّ
    p.headYaw = -(p.pelvisYaw + p.chestYaw) * 0.65 - clamp(this.turn * 0.05, -0.14, 0.14);
    p.headPitch = -p.lean * 0.55 + Math.sin(2 * ph) * 0.012 * a;

    // ── ٧) الوقوف الحيّ ─────────────────────
    // تنفّس + تمايل بطيء لا يتوقّف أبدًا. الشخصية لا تتجمّد قطّ.
    p.breath = (0.55 + 0.45 * Math.sin(t * 1.15)) * (0.35 + 0.65 * still);
    p.pelvisRoll += wobble(t, 1.3) * 0.022 * still;
    p.pelvisYaw += wobble(t, 5.9) * 0.03 * still;
    p.headYaw += wobble(t, 8.2) * 0.05 * still;
    p.headPitch += wobble(t, 2.4) * 0.03 * still;
    p.bobY += Math.sin(t * 1.15) * 0.006 * still;

    // ── ٨) الالتفات في المكان ───────────────
    // خطوة قصيرة مناوبة: قدم تنقر الأرض والأخرى ترتكز
    if (still > 0.15 && Math.abs(this.turn) > 0.25) {
      this.pivot = (this.pivot + Math.abs(this.turn) * 1.5 * dt) % TAU;
      const s = still * Math.min(1, Math.abs(this.turn) / 1.6);
      const dir = Math.sign(this.turn);
      const step = Math.sin(this.pivot) * s;
      L.hip += -step * 0.16 * dir;
      R.hip += step * 0.16 * dir;
      L.knee += Math.max(0, step * dir) * 0.3;
      R.knee += Math.max(0, -step * dir) * 0.3;
      p.pelvisYaw += step * 0.06;
    } else {
      this.pivot += dt * 0.4;
    }

    // ── ٩) القماش ───────────────────────────
    p.sway = 0.012 + 0.05 * a + 0.02 * this.run;
    // ما يدفع خيوط اللثام: تسارع الالتفات + تمايل المشي + همسة ريح
    p.drive =
      -this.turn * 0.55 + Math.sin(ph) * 0.9 * a + wobble(t * 1.6, 6.7) * (0.1 + 0.25 * still);

    return p;
  }
}

// ── أدوات ─────────────────────────────

/** معامل تنعيم مستقلّ عن معدّل الإطارات */
function smooth(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * dt);
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * نتوء نصف-جيبي في [٠،١]: صفر في نصف الدورة، وقوس ناعم في النصف الآخر.
 * هذا ما يجعل الركبة تنثني في المرجحة فقط لا في الوقفة.
 */
function bump(x: number): number {
  const s = Math.sin(x);
  return s > 0 ? s * s : 0;
}
