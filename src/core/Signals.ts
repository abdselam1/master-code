/**
 * إشارات داخلية للمحرّك — ما لا تغطّيه عقود `GameEvent`.
 * 🅰️ الوكيل ١
 *
 * لماذا قناة ثانية؟ لأن `GameEvent` في العقود لا يحوي إشارات المحرّك:
 * الحلقة الهاربة، طلب صوت، بدء/انتهاء دفعة آثار، نصّ منطوق.
 * هذه إشارات محلّية لا تعبر حدود الأنظمة إلا عبر مشترك صريح.
 * (سُجّل الطلب في docs/CONTRACT-CHANGES.md)
 */

import type { Vec3 } from '@contracts';

export type Signal =
  /** تجاوزت دفعة الآثار الحدّ الآمن فأُوقفت — «اللانهاية» */
  | { s: 'effects.runaway'; produced: number; executed: number }
  | { s: 'effects.batchStart'; count: number }
  | { s: 'effects.batchEnd'; executed: number; aborted: boolean }
  /** طلب صوت — يلتقطه الوكيل ٥ لاحقًا */
  | { s: 'cue'; name: CueName; at?: Vec3; gain?: number }
  /** نصّ يُقال — يلتقطه الوكيل ٥ ويعرضه */
  | { s: 'speak'; textAr: string; speaker?: string }
  /** تغيّر مستوى الجودة تلقائيًا */
  | { s: 'quality.changed'; tier: 0 | 1 | 2; fps: number };

export type CueName =
  | 'hajar.rise'      // حجر يتصاعد من الرمل
  | 'hajar.settle'    // استقرار الكتلة
  | 'raml.slide'      // انزلاق رمل
  | 'ranin'           // رنين حجري — نجاح
  | 'tashaqquq'       // تشقّق — كَسْر
  | 'ramad'           // انطفاء كرماد
  | 'bab.creak'       // صرير باب خشبي
  | 'khatm.glow';     // ختم يستيقظ

type Listener = (sig: Signal) => void;

export class SignalHub {
  private readonly listeners = new Map<string, Set<Listener>>();

  emit(sig: Signal): void {
    const set = this.listeners.get(sig.s);
    if (!set) return;
    for (const fn of Array.from(set)) {
      try {
        fn(sig);
      } catch (err) {
        console.error('[signals] مستمع أخفق على', sig.s, err);
      }
    }
  }

  on<T extends Signal['s']>(
    type: T,
    fn: (sig: Extract<Signal, { s: T }>) => void
  ): () => void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set<Listener>();
      this.listeners.set(type, set);
    }
    const handler = fn as Listener;
    set.add(handler);
    return () => {
      set?.delete(handler);
    };
  }

  clear(): void {
    this.listeners.clear();
  }

  /** اختصار مريح لطلب صوت. */
  cue(name: CueName, at?: Vec3, gain?: number): void {
    this.emit({ s: 'cue', name, at, gain });
  }
}
