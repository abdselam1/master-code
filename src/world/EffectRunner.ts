/**
 * مُنفِّذ الآثار — الجسر بيني وبين من يكتب النقوش.
 * 🅰️ الوكيل ١
 *
 * ⚠️ هذا الملف **لا يعرف** ما الذي ولّد هذه الآثار، ولا بأي لسان كُتب النقش،
 * ولا ما هو النقش أصلًا. يستقبل `WorldEffect[]` وينفّذها. لا أكثر.
 * بفضل هذه العزلة يُضاف لسان جديد لاحقًا بلا لمس سطر هنا.
 *
 * القواعد الأربع الملزمة:
 *  ١. **التنفيذ متسلسل ومُمَسرَح.** اثنا عشر أثرًا لا تظهر دفعة واحدة؛ تظهر
 *     واحدًا تلو الآخر بفاصل محسوس. اللاعب يجب أن **يرى التكرار يدور**.
 *     هذا ليس تجميلًا — هذا هو الفهم البصري للتكرار.
 *  ٢. **قابلية الإلغاء.** أي دفعة تتوقّف فورًا.
 *  ٣. **الرجوع.** المنطقة تعود إلى حالتها الأولى فورًا — سيجرّب عشرات المرّات.
 *  ٤. **الحماية.** دفعة هاربة لا تجمّد المتصفح أبدًا.
 */

import type { Vec3, WorldEffect } from '@contracts';
import type { SignalHub } from '../core/Signals';

/** سقف الآثار في الدفعة الواحدة. ما زاد يُهمَل وتُرفع إشارة. */
export const EFFECT_CEILING = 200;

/** الفاصل الافتراضي بين أثرين — محسوس بلا بطء. */
export const DEFAULT_STAGGER = 80;

/**
 * الفاصل يضيق كلما كثرت الآثار كي لا تطول الدفعة أكثر من ثلاث ثوانٍ،
 * ولا ينزل عن ١٦ﻡ.ث كي يبقى التتابع مرئيًا.
 */
export function staggerFor(count: number, base = DEFAULT_STAGGER): number {
  if (count <= 1) return 0;
  const total = count * base;
  if (total <= 3000) return base;
  return Math.max(16, Math.floor(3000 / count));
}

export interface RunOpts {
  /** الفاصل بين أثرين بالمللي ثانية. الصفر = دفعة واحدة (للرجوع والبناء الأوّلي). */
  stagger?: number;
  signal?: AbortSignal;
}

/**
 * ما يستطيع المُنفِّذ فعله بالعالم. العالم يحقّقها؛ المُنفِّذ لا يعرف كيف.
 * كل دالّة تعيد وعدًا كي يستطيع العالم أن يُمسرِح التجسّد إن شاء.
 */
export interface EffectTarget {
  place(what: string, at: Vec3, id: string | undefined, meta: Record<string, unknown> | undefined): Promise<void>;
  remove(id: string): Promise<void>;
  move(id: string, to: Vec3, ms: number): Promise<void>;
  setOpen(id: string, open: boolean): Promise<void>;
  emit(fx: string, at: Vec3, meta: Record<string, unknown> | undefined): Promise<void>;
  strike(targetId: string, amount: number, element: string | undefined): Promise<void>;
  mend(targetId: string, amount: number): Promise<void>;
  speak(textAr: string, speaker: string | undefined): Promise<void>;
  light(at: Vec3, radius: number, ms: number): Promise<void>;
  shape(kind: 'raise' | 'lower' | 'flatten', at: Vec3, radius: number, amount: number): Promise<void>;
}

export class EffectRunner {
  private readonly target: EffectTarget;
  private readonly signals: SignalHub;
  private current: AbortController | null = null;
  private busy = false;

  constructor(target: EffectTarget, signals: SignalHub) {
    this.target = target;
    this.signals = signals;
  }

  get running(): boolean {
    return this.busy;
  }

  /** يوقف الدفعة الجارية فورًا. */
  abort(): void {
    this.current?.abort();
    this.current = null;
  }

  async run(effects: WorldEffect[], opts: RunOpts = {}): Promise<void> {
    // دفعة جديدة تلغي ما قبلها — آخر أمر هو المسموع
    this.abort();

    const produced = effects.length;
    let batch = effects;
    let runaway = false;
    if (produced > EFFECT_CEILING) {
      batch = effects.slice(0, EFFECT_CEILING);
      runaway = true;
    }

    const ctrl = new AbortController();
    this.current = ctrl;
    const external = opts.signal;
    const onExternalAbort = (): void => ctrl.abort();
    external?.addEventListener('abort', onExternalAbort, { once: true });

    const stagger = opts.stagger ?? staggerFor(batch.length);
    this.busy = true;
    this.signals.emit({ s: 'effects.batchStart', count: batch.length });

    let executed = 0;
    let aborted = false;

    try {
      for (const fx of batch) {
        if (ctrl.signal.aborted) {
          aborted = true;
          break;
        }
        try {
          await this.one(fx);
        } catch (err) {
          // أثر واحد معطوب لا يوقف الدفعة كلها
          console.error('[آثار] أثر أخفق', fx, err);
        }
        executed++;
        if (stagger > 0 && executed < batch.length) {
          const ok = await sleep(stagger, ctrl.signal);
          if (!ok) {
            aborted = true;
            break;
          }
        }
      }
    } finally {
      external?.removeEventListener('abort', onExternalAbort);
      this.busy = false;
      if (this.current === ctrl) this.current = null;
      this.signals.emit({ s: 'effects.batchEnd', executed, aborted });
      if (runaway) {
        // «اللانهاية»: النقش لم يقف. نُظهر ما بلغناه ونمسك العالم.
        this.signals.emit({ s: 'effects.runaway', produced, executed });
      }
    }
  }

  private one(fx: WorldEffect): Promise<void> {
    switch (fx.t) {
      case 'place':
        return this.target.place(fx.what, fx.at, fx.id, fx.meta);
      case 'remove':
        return this.target.remove(fx.id);
      case 'move':
        return this.target.move(fx.id, fx.to, fx.ms);
      case 'open':
        return this.target.setOpen(fx.id, true);
      case 'close':
        return this.target.setOpen(fx.id, false);
      case 'emit':
        return this.target.emit(fx.fx, fx.at, fx.meta);
      case 'strike':
        return this.target.strike(fx.targetId, fx.amount, fx.element);
      case 'mend':
        return this.target.mend(fx.targetId, fx.amount);
      case 'speak':
        return this.target.speak(fx.textAr, fx.speaker);
      case 'light':
        return this.target.light(fx.at, fx.radius, fx.ms);
      case 'shape':
        return this.target.shape(fx.kind, fx.at, fx.radius, fx.amount);
      default: {
        // أثر لا نعرفه: نتجاهله بهدوء ولا نكسر الدفعة.
        const unknown: never = fx;
        console.warn('[آثار] أثر مجهول', unknown);
        return Promise.resolve();
      }
    }
  }
}

/** نوم قابل للإلغاء. يعيد false إن أُلغي. */
function sleep(ms: number, signal: AbortSignal): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    if (signal.aborted) {
      resolve(false);
      return;
    }
    const t = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve(true);
    }, ms);
    function onAbort(): void {
      clearTimeout(t);
      resolve(false);
    }
    signal.addEventListener('abort', onAbort, { once: true });
  });
}
