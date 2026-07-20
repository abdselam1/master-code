/**
 * موجّه المدخلات — يجمع المصادر ويخرج منها تيّار `InputIntent` واحدًا.
 * 🅰️ الوكيل ١
 *
 * ما بعد هذا الملف لا يعرف أن في الدنيا لوحة مفاتيح أو شاشة لمس.
 * إضافة يد نظّارة لاحقًا = مصدر جديد هنا فقط.
 */

import type { InputIntent } from '@contracts';
import { KeyboardSource, type IntentSink } from './KeyboardSource';
import { PointerSource } from './PointerSource';

export class InputRouter {
  private readonly keyboard: KeyboardSource;
  private readonly pointer: PointerSource;
  private readonly sink: IntentSink;

  constructor(el: HTMLElement, sink: IntentSink) {
    this.sink = sink;
    this.keyboard = new KeyboardSource(sink);
    this.pointer = new PointerSource(sink, el);
  }

  attach(): void {
    this.keyboard.attach();
    this.pointer.attach();
  }

  detach(): void {
    this.keyboard.detach();
    this.pointer.detach();
  }

  /** يُستدعى كل إطار — يبثّ نيّة الحركة المستمرّة. */
  update(): void {
    const k = this.keyboard.axis();
    const s = this.pointer.stick;
    let x = k.x + s.x;
    let z = k.z + s.z;
    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    const boost = this.keyboard.hastened ? 1.85 : 1;
    const intent: InputIntent = { i: 'move', dir: { x: x * boost, y: 0, z: z * boost } };
    this.sink(intent);
  }

  requestLook(): void {
    this.pointer.requestLook();
  }

  releaseLook(): void {
    this.pointer.releaseLook();
  }

  get looking(): boolean {
    return this.pointer.isLocked;
  }

  /** لبثّ نيّة يدويًا (أزرار الواجهة لاحقًا، أو الاختبارات). */
  push(intent: InputIntent): void {
    this.sink(intent);
  }
}
