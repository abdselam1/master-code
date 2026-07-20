/**
 * مصدر لوحة المفاتيح.
 * 🅲 الوكيل ٣
 *
 * ⚠️ هذا **الملف الوحيد** في المشروع كلّه المسموح له بقراءة أحداث لوحة المفاتيح.
 * كل ما يخرج منه هو `InputIntent` من العقود. هذا شرط جاهزية الواقع الافتراضي:
 * يوم نضع اللعبة في نظّارة، نستبدل هذا الملف وحده ولا يتغيّر سطر في منطق اللعب.
 *
 * الالتفات هنا **اتّجاه خام** (−١…+١) لا سرعةً نهائية: التنعيم والتسارع
 * في `InputRouter` وحده، حتى تشترك المفاتيح والمقبض واللمس في منحنى واحد.
 */

import type { InputIntent } from '@contracts';
import type { Binding, EventTargetLike, IntentSink } from './types';
import { windowTarget } from './types';

export type { IntentSink } from './types';

/** محاور مستمرّة — تُقرأ كل إطار، لا تُبثّ كنيّة لحظية. */
type Axis = 'axis+z' | 'axis-z' | 'axis+x' | 'axis-x' | 'turn+' | 'turn-';

/** خريطة المفاتيح — بيانات لا كود، سهلة التغيير. */
const BINDINGS: Record<string, InputIntent | Axis> = {
  KeyW: 'axis-z', KeyS: 'axis+z',
  KeyA: 'axis-x', KeyD: 'axis+x',
  // الأسهم يمينًا ويسارًا **تلتفت** لا تتزحلق — هذا ما كان ناقصًا،
  // ومن غيره لا يستطيع اللاعب الالتفات إلّا بقفل المؤشّر.
  ArrowUp: 'axis-z', ArrowDown: 'axis+z',
  ArrowLeft: 'turn-', ArrowRight: 'turn+',
  KeyQ: 'turn-', KeyE: 'turn+',
  Enter: { i: 'confirm' },
  Escape: { i: 'cancel' },
  KeyF: { i: 'interact' },
  Space: { i: 'interact' },
  KeyT: { i: 'openTablet' },
  Digit1: { i: 'useSlot', slot: 1 },
  Digit2: { i: 'useSlot', slot: 2 },
  Digit3: { i: 'useSlot', slot: 3 },
  Digit4: { i: 'useSlot', slot: 4 },
};

/** التسميات العربية لتلميح التحكّم — يعرضها الوكيل ٤، ولا يعرف بها هذا الملف شيئًا آخر. */
export const KEY_BINDINGS_AR: Binding[] = [
  { keys: ['W', 'A', 'S', 'D'], labelAr: 'المشي' },
  { keys: ['↑', '↓'], labelAr: 'أمام وخلف' },
  { keys: ['←', '→'], labelAr: 'الالتفات' },
  { keys: ['Q', 'E'], labelAr: 'الالتفات' },
  { keys: ['Shift'], labelAr: 'الرَّكْض' },
  { keys: ['F', 'مسافة'], labelAr: 'التفاعل' },
  { keys: ['T'], labelAr: 'فتح اللوح' },
  { keys: ['١', '٢', '٣', '٤'], labelAr: 'نقش مُجهَّز' },
  { keys: ['Enter'], labelAr: 'التأكيد' },
  { keys: ['Esc'], labelAr: 'الإلغاء وفكّ النظر' },
];

export class KeyboardSource {
  private readonly held = new Set<string>();
  private readonly sink: IntentSink;
  private readonly target: EventTargetLike;
  private attached = false;
  /** ركض — يضاعف السرعة */
  hastened = false;

  constructor(sink: IntentSink, target: EventTargetLike = windowTarget()) {
    this.sink = sink;
    this.target = target;
  }

  attach(): void {
    if (this.attached) return;
    this.attached = true;
    this.target.addEventListener('keydown', this.onDown);
    this.target.addEventListener('keyup', this.onUp);
    this.target.addEventListener('blur', this.onBlur);
  }

  detach(): void {
    if (!this.attached) return;
    this.attached = false;
    this.target.removeEventListener('keydown', this.onDown);
    this.target.removeEventListener('keyup', this.onUp);
    this.target.removeEventListener('blur', this.onBlur);
    this.held.clear();
    this.hastened = false;
  }

  /** محور الحركة المستمرّ — يقرؤه الموجّه كل إطار. */
  axis(): { x: number; z: number } {
    let x = 0;
    let z = 0;
    for (const code of this.held) {
      const b = BINDINGS[code];
      if (b === 'axis+x') x += 1;
      else if (b === 'axis-x') x -= 1;
      else if (b === 'axis+z') z += 1;
      else if (b === 'axis-z') z -= 1;
    }
    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    return { x, z };
  }

  /** اتّجاه الالتفات الخام: +١ يمينًا، −١ يسارًا، ٠ سكون. */
  turnDir(): number {
    let t = 0;
    for (const code of this.held) {
      const b = BINDINGS[code];
      if (b === 'turn+') t += 1;
      else if (b === 'turn-') t -= 1;
    }
    return t > 1 ? 1 : t < -1 ? -1 : t;
  }

  /** نسيان كل ما هو مضغوط — عند فقدان التركيز أو فتح لوح الواجهة. */
  releaseAll(): void {
    this.held.clear();
    this.hastened = false;
  }

  private readonly onDown = (ev: Event): void => {
    const code = codeOf(ev);
    if (!code) return;
    if (code === 'ShiftLeft' || code === 'ShiftRight') this.hastened = true;
    if (this.held.has(code)) return;
    this.held.add(code);
    const b = BINDINGS[code];
    if (b && typeof b !== 'string') {
      preventIfPossible(ev);
      this.sink(b);
    }
  };

  private readonly onUp = (ev: Event): void => {
    const code = codeOf(ev);
    if (!code) return;
    if (code === 'ShiftLeft' || code === 'ShiftRight') this.hastened = false;
    this.held.delete(code);
  };

  private readonly onBlur = (): void => {
    this.releaseAll();
  };
}

/** الاستخراج الوحيد لخصائص حدث المفاتيح — محصور هنا عمدًا. */
function codeOf(ev: Event): string | null {
  const k = ev as { code?: unknown; repeat?: unknown };
  if (k.repeat === true) return null;
  return typeof k.code === 'string' ? k.code : null;
}

function preventIfPossible(ev: Event): void {
  const e = ev as { preventDefault?: unknown };
  if (typeof e.preventDefault === 'function') ev.preventDefault();
}
