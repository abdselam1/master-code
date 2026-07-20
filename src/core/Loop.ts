/**
 * حلقة اللعبة — خطوة ثابتة للمنطق، عرض متغيّر.
 * 🅰️ الوكيل ١
 *
 * المنطق يعمل على 60Hz ثابتة مهما كان معدّل الإطارات، والعرض يستوعب
 * الباقي بمعامل استيفاء `alpha`. `deltaTime` مقيَّد كي لا تقفز الفيزياء
 * حين يُخفى التبويب ثم يعود.
 */

const FIXED_STEP = 1 / 60;
const MAX_FRAME = 0.25; // ربع ثانية سقفًا — ما زاد يُهمَل

export interface LoopHooks {
  /** منطق بخطوة ثابتة */
  fixed(step: number): void;
  /** عرض — alpha بين 0 و1 بين خطوتين */
  frame(dt: number, alpha: number): void;
}

export class Loop {
  private running = false;
  private raf = 0;
  private last = 0;
  private accumulator = 0;
  private readonly hooks: LoopHooks;

  /** إطارات/ثانية مُنعَّمة — يقرأها حاكم الأداء */
  fps = 60;

  constructor(hooks: LoopHooks) {
    this.hooks = hooks;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.accumulator = 0;
    this.raf = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private readonly tick = (now: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.tick);

    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > MAX_FRAME) dt = MAX_FRAME;
    if (dt < 0) dt = 0;

    if (dt > 0) this.fps += ((1 / dt) - this.fps) * 0.08;

    this.accumulator += dt;
    let steps = 0;
    while (this.accumulator >= FIXED_STEP && steps < 8) {
      this.hooks.fixed(FIXED_STEP);
      this.accumulator -= FIXED_STEP;
      steps++;
    }
    if (steps === 8) this.accumulator = 0;

    this.hooks.frame(dt, this.accumulator / FIXED_STEP);
  };
}

export const FIXED = FIXED_STEP;
