/**
 * موجّه المدخلات — يجمع المصادر ويخرج منها تيّار `InputIntent` واحدًا.
 * 🅲 الوكيل ٣
 *
 * ما بعد هذا الملف لا يعرف أن في الدنيا لوحة مفاتيح أو شاشة لمس أو مقبض.
 * إضافة يد نظّارة لاحقًا = مصدر جديد هنا فقط.
 *
 * قاعدة هذا الملف بعد شكوى «لا أستطيع الالتفات»:
 *   **الالتفات لا يشترط شيئًا.** لا قفل مؤشّر، ولا نقرة أولى، ولا إذنًا.
 *   الفأرة طريقٌ من ثلاثة، والمفاتيح والمقبض واللمس طرقٌ قائمة بذاتها.
 *
 * وكل التنعيم هنا لا في المصادر: المصادر تعطي اتّجاهًا خامًا (−١…+١)،
 * والموجّه يحوّله إلى سرعة برفقٍ فلا تقفز الكاميرا ولا تتوقّف فجأة.
 */

import type { InputIntent } from '@contracts';
import { KeyboardSource, KEY_BINDINGS_AR } from './KeyboardSource';
import { PointerSource } from './PointerSource';
import { GamepadSource, PAD_BINDINGS_AR, type GamepadProvider } from './GamepadSource';
import type { Binding, EventTargetLike, IntentSink, LookState } from './types';
import { clamp, smoothing, windowTarget } from './types';

/** أقصى سرعة التفات بالمفاتيح والعصيّ — رادِيان/ثانية. */
const TURN_SPEED = 2.3;
/** حدّة التسارع والتباطؤ في الالتفات. أكبر = أقرب إلى القفزة. */
const TURN_SHARPNESS = 11;
/** حدود الحسّاسية — دونها لا يتحرّك شيء، وفوقها يدوخ اللاعب. */
const SENS_MIN = 0.15;
const SENS_MAX = 4;
const SENS_DEFAULT = 1;

export const SENSITIVITY_KEY = 'alwah.look.sensitivity';
export const INVERT_Y_KEY = 'alwah.look.invertY';

export type { LookState, LookMode, LookReason, Binding } from './types';

export interface RouterOptions {
  /** هدف أحداث المفاتيح — للاختبارات ولبيئة بلا نافذة. */
  keyTarget?: EventTargetLike;
  /** مزوّد المقابض — للاختبارات. */
  gamepads?: GamepadProvider;
}

export class InputRouter {
  private readonly keyboard: KeyboardSource;
  private readonly pointer: PointerSource;
  private readonly pad: GamepadSource;
  private readonly sink: IntentSink;

  /** سرعة الالتفات المُنعَّمة (رادِيان/ثانية) — يقرؤها `World` كل إطار. */
  private turnVel = 0;
  private lastUpdate = 0;

  private sens = SENS_DEFAULT;
  private invert = false;

  /**
   * تُخبر الواجهةَ (الوكيل ٤) متى يعرض «انقر للنظر» ومتى يخفيه.
   * ⚠️ لا يُنشئ هذا الملف ولا مصادره أي عنصر DOM مرئي.
   */
  onLookStateChange: ((s: LookState) => void) | null = null;

  constructor(el: HTMLElement | null, sink: IntentSink, opts: RouterOptions = {}) {
    this.sink = sink;
    // كل نيّة نظر تمرّ بالحسّاسية والعكس قبل أن تصل إلى اللعبة — نقطة واحدة لا ثلاث
    const inner: IntentSink = (intent) => {
      if (intent.i === 'look') this.feedLook(intent.dx, intent.dy);
      else this.sink(intent);
    };
    this.keyboard = new KeyboardSource(inner, opts.keyTarget ?? windowTarget());
    this.pointer = new PointerSource(inner, el);
    this.pad = new GamepadSource(inner, opts.gamepads);
    this.pointer.onState = (s) => this.onLookStateChange?.(s);
    this.loadPrefs();
  }

  attach(): void {
    this.keyboard.attach();
    this.pointer.attach();
    this.pad.attach();
    this.lastUpdate = 0;
    // أوّل خبر للواجهة: لا نظر بالفأرة بعدُ — فلتعرض تلميحها إن شاءت
    this.onLookStateChange?.({ looking: false, mode: 'none', reason: 'idle' });
  }

  detach(): void {
    this.keyboard.detach();
    this.pointer.detach();
    this.pad.detach();
    this.turnVel = 0;
  }

  /**
   * يُستدعى كل إطار — يبثّ نيّة الحركة المستمرّة ويُنعّم الالتفات.
   * `dt` اختياري: `World` يستدعيها بلا وسيط، فنقيس الزمن بأنفسنا.
   */
  update(dt?: number): void {
    const step = this.resolveDt(dt);

    this.pad.poll(step);

    const k = this.keyboard.axis();
    const s = this.pointer.stick;
    const g = this.pad.move;
    let x = k.x + s.x + g.x;
    let z = k.z + s.z + g.z;
    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    // ⚠️ لا مضاعفة هنا: الركض يُطبَّق في `Scribe` على سقف السرعة لا على الاتجاه،
    // وإلّا ضُوعِف مرّتين. الاتجاه يبقى مُوحَّدًا دائمًا.
    const intent: InputIntent = { i: 'move', dir: { x, y: 0, z } };
    this.sink(intent);

    // الالتفات: اتّجاه خام → سرعة، بتسارع وتباطؤ أُسّيّين مستقلّين عن الإطارات
    const dir = clamp(this.keyboard.turnDir() + this.pad.turnDir, -1, 1);
    // زيادة yaw تدير يسارًا في اصطلاح المشهد، فنعكس الإشارة هنا مرّة واحدة
    const target = -dir * TURN_SPEED;
    this.turnVel += (target - this.turnVel) * smoothing(TURN_SHARPNESS, step);
    if (Math.abs(this.turnVel) < 1e-4) this.turnVel = 0;
  }

  /** هل ضغط الركض؟ يقرؤه `World` كل إطار. */
  get hastened(): boolean {
    return this.keyboard.hastened || this.pad.hastened;
  }

  /** سرعة الالتفات (رادِيان/ثانية) — تعمل بلا فأرة ولا قفل مؤشّر. */
  get turnAxis(): number {
    return this.turnVel;
  }

  // ── النظر ─────────────────────────────

  requestLook(): void {
    this.pointer.requestLook();
  }

  releaseLook(): void {
    this.pointer.releaseLook();
  }

  /** هل المؤشّر مقفول؟ (`World` يبني عليه سلوك الإلغاء) */
  get looking(): boolean {
    return this.pointer.isLocked;
  }

  /** هل يدور النظر بأي وسيلة — قفلًا كان أو سحبًا أو إصبعًا؟ */
  get lookActive(): boolean {
    return this.pointer.isLooking;
  }

  get lookState(): LookState {
    return {
      looking: this.pointer.isLooking,
      mode: this.pointer.isLocked ? 'locked' : this.pointer.isLooking ? 'drag' : 'none',
      reason: 'idle',
    };
  }

  /**
   * نظرٌ خام قبل الحسّاسية — تستعمله المصادر، وتستعمله الواجهة لأزرار النظر.
   * (وتستعمله الاختبارات، فهو الطريق الوحيد الذي تمرّ منه الحسّاسية.)
   */
  feedLook(dx: number, dy: number): void {
    const ax = dx * this.sens;
    const ay = dy * this.sens * (this.invert ? -1 : 1);
    if (ax === 0 && ay === 0) return;
    this.sink({ i: 'look', dx: ax, dy: ay });
  }

  // ── الإعدادات ─────────────────────────────

  get sensitivity(): number {
    return this.sens;
  }

  /** يضبط الحسّاسية ويحفظها. يُرجع القيمة بعد القصّ على الحدود. */
  setSensitivity(v: number): number {
    const next = Number.isFinite(v) ? clamp(v, SENS_MIN, SENS_MAX) : SENS_DEFAULT;
    this.sens = next;
    writePref(SENSITIVITY_KEY, String(next));
    return next;
  }

  get invertY(): boolean {
    return this.invert;
  }

  setInvertY(on: boolean): void {
    this.invert = !!on;
    writePref(INVERT_Y_KEY, this.invert ? '1' : '0');
  }

  /** الحدود — لتبني عليها الواجهة مِزلاجًا صحيحًا بلا تخمين. */
  static readonly sensitivityRange = { min: SENS_MIN, max: SENS_MAX, def: SENS_DEFAULT };

  private loadPrefs(): void {
    const s = readPref(SENSITIVITY_KEY);
    const n = s === null ? NaN : Number(s);
    this.sens = Number.isFinite(n) ? clamp(n, SENS_MIN, SENS_MAX) : SENS_DEFAULT;
    this.invert = readPref(INVERT_Y_KEY) === '1';
  }

  // ── تلميح التحكّم ─────────────────────────────

  /**
   * الارتباطات الحالية كبيانات محضة — يعرضها الوكيل ٤ في لوح التعليم.
   * لا نصّ هنا إلّا بالعربية، ولا HTML البتّة.
   */
  bindings(): Binding[] {
    const list: Binding[] = [
      ...KEY_BINDINGS_AR,
      { keys: ['سحب بالفأرة'], labelAr: 'النظر بلا قفل' },
      { keys: ['نقرة'], labelAr: 'قفل المؤشّر للنظر' },
      { keys: ['عجلة الفأرة'], labelAr: 'تقريب الكاميرا وإبعادها' },
      { keys: ['النصف الأيسر'], labelAr: 'عصا المشي (لمسًا)' },
      { keys: ['النصف الأيمن'], labelAr: 'النظر (لمسًا)' },
    ];
    if (this.pad.connected) list.push(...PAD_BINDINGS_AR);
    return list;
  }

  /** لبثّ نيّة يدويًا (أزرار الواجهة، أو الاختبارات). */
  push(intent: InputIntent): void {
    this.sink(intent);
  }

  private resolveDt(dt?: number): number {
    if (typeof dt === 'number' && dt > 0) return Math.min(dt, 0.05);
    const t = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (this.lastUpdate === 0) {
      this.lastUpdate = t;
      return 1 / 60;
    }
    const step = (t - this.lastUpdate) / 1000;
    this.lastUpdate = t;
    return clamp(step, 1 / 240, 0.05);
  }
}

/** المخزن المحلّي قد يكون ممنوعًا (تصفّح خاص) — لا نُسقِط اللعبة لأجل إعداد. */
function readPref(key: string): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writePref(key: string, value: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, value);
  } catch {
    /* لا شيء */
  }
}
