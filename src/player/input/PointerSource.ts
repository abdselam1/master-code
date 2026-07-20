/**
 * مصدر الفأرة واللمس — نظر وتحديد.
 * 🅲 الوكيل ٣
 *
 * كما في مصدر لوحة المفاتيح: كل ما يخرج من هنا `InputIntent` من العقود.
 * على الجوال: النصف الأيسر عصا افتراضية، والنصف الأيمن عصا نظر، والنقرة تفاعل.
 *
 * ثلاث طرق للنظر بالفأرة، لا واحدة:
 *   ١) قفل المؤشّر — للّاعب الذي يعرف.
 *   ٢) **السحب بالزرّ الأيسر بلا قفل** — للّاعب الذي لا يعرف. يعمل من أول لمسة.
 *   ٣) الزرّ الأيمن سحبًا — عادةُ كثير من الألعاب.
 * والنقرة القصيرة تطلب القفل، فيبقى الطريق القديم مفتوحًا لمن أراده.
 *
 * ⚠️ لا يُنشئ هذا الملف أي عنصر DOM مرئي — الواجهة ملك الوكيل ٤.
 * ما نعطيه للواجهة: `onState` تخبرها متى تعرض «انقر للنظر».
 */

import type { IntentSink, LookReason, LookState } from './types';
import { deadZone } from './types';

/** حسّاسية الفأرة الأساسية — تُضرب في حسّاسية اللاعب داخل الموجّه. */
const MOUSE_LOOK = 0.0022;
/** السحب بلا قفل أبطأ قليلًا: اليد تتحرّك مسافة محدودة على الشاشة. */
const DRAG_LOOK = 0.0030;
const TOUCH_LOOK = 0.0042;
const STICK_RADIUS = 64;
/** منطقة العصا الميتة — بلا هذه ترتجف الشخصية تحت إصبع ساكن. */
const STICK_DEAD = 0.16;
/** أقلّ إزاحة لمس تُعدّ نظرًا — دون ذلك رجفة إصبع لا نيّة. */
const TOUCH_DEAD_PX = 0.6;

interface Touch2 { id: number; x: number; y: number; ox: number; oy: number; moved: boolean; started: number }

export class PointerSource {
  private readonly sink: IntentSink;
  private readonly el: HTMLElement | null;
  private attached = false;
  private locked = false;
  private dragging = false;
  private dragId = 0;

  /** عصا الجوال الافتراضية — يقرؤها الموجّه كل إطار */
  stick = { x: 0, z: 0 };

  /** تُخبر الواجهةَ (الوكيل ٤) بحال النظر. لا نرسم نحن شيئًا. */
  onState: ((s: LookState) => void) | null = null;

  private stickTouch: Touch2 | null = null;
  private lookTouch: Touch2 | null = null;

  constructor(sink: IntentSink, el: HTMLElement | null) {
    this.sink = sink;
    this.el = el;
  }

  attach(): void {
    if (this.attached || !this.el) return;
    this.attached = true;
    this.el.addEventListener('pointerdown', this.onDown);
    this.el.addEventListener('pointermove', this.onMove);
    this.el.addEventListener('pointerup', this.onUp);
    this.el.addEventListener('pointercancel', this.onUp);
    this.el.addEventListener('contextmenu', preventDefault);
    if (typeof document !== 'undefined') {
      document.addEventListener('pointerlockchange', this.onLockChange);
      document.addEventListener('pointerlockerror', this.onLockError);
      document.addEventListener('visibilitychange', this.onVisibility);
      // الفأرة قد تُرفَع خارج اللوحة — بلا هذا يبقى السحب عالقًا إلى الأبد
      document.addEventListener('pointerup', this.onGlobalUp);
      document.addEventListener('pointercancel', this.onGlobalUp);
    }
    if (typeof window !== 'undefined') window.addEventListener('blur', this.onBlur);
  }

  detach(): void {
    if (!this.attached || !this.el) return;
    this.attached = false;
    this.el.removeEventListener('pointerdown', this.onDown);
    this.el.removeEventListener('pointermove', this.onMove);
    this.el.removeEventListener('pointerup', this.onUp);
    this.el.removeEventListener('pointercancel', this.onUp);
    this.el.removeEventListener('contextmenu', preventDefault);
    if (typeof document !== 'undefined') {
      document.removeEventListener('pointerlockchange', this.onLockChange);
      document.removeEventListener('pointerlockerror', this.onLockError);
      document.removeEventListener('visibilitychange', this.onVisibility);
      document.removeEventListener('pointerup', this.onGlobalUp);
      document.removeEventListener('pointercancel', this.onGlobalUp);
    }
    if (typeof window !== 'undefined') window.removeEventListener('blur', this.onBlur);
    this.stick = { x: 0, z: 0 };
    this.dragging = false;
    this.stickTouch = null;
    this.lookTouch = null;
  }

  /** «ينظر» = قفلٌ أو سحبٌ أو إصبع. المفاتيح تلتفت دائمًا ولا تُحسب هنا. */
  get isLooking(): boolean {
    return this.locked || this.dragging || this.lookTouch !== null;
  }

  /** أبقيناه لأن الموجّه يبني عليه `get looking`. */
  get isLocked(): boolean {
    return this.locked;
  }

  requestLook(): void {
    if (this.locked || !this.el) return;
    const req = (this.el as { requestPointerLock?: () => unknown }).requestPointerLock;
    if (typeof req !== 'function') {
      // متصفّح بلا قفل مؤشّر — لا بأس، السحب يكفي. أخبِر الواجهة ولا تُفزِع اللاعب.
      this.emitState('denied');
      return;
    }
    try {
      const out = req.call(this.el);
      // في المتصفّحات الحديثة يُرجع وعدًا يُرفض إن مُنع الطلب (Escape قريب، أو لا إيماءة)
      if (out && typeof (out as Promise<void>).catch === 'function') {
        (out as Promise<void>).catch(() => this.emitState('denied'));
      }
    } catch {
      this.emitState('denied');
    }
  }

  releaseLook(): void {
    this.dragging = false;
    if (this.locked && typeof document !== 'undefined') document.exitPointerLock?.();
    if (!this.locked) this.emitState('released');
  }

  private emitState(reason: LookReason): void {
    const looking = this.isLooking;
    this.onState?.({
      looking,
      mode: this.locked ? 'locked' : this.dragging ? 'drag' : this.lookTouch ? 'touch' : 'none',
      reason,
    });
  }

  private readonly onLockChange = (): void => {
    const was = this.locked;
    this.locked = typeof document !== 'undefined' && document.pointerLockElement === this.el;
    if (this.locked === was) return;
    // خرج القفل: إمّا Escape وإمّا طلبُنا. لا يفرّق المتصفّح بينهما، فنقول «فُكّ».
    if (this.locked) this.dragging = false;
    this.emitState(this.locked ? 'granted' : 'released');
  };

  private readonly onLockError = (): void => {
    this.locked = false;
    this.emitState('denied');
  };

  private readonly onBlur = (): void => {
    this.dragging = false;
    this.stickTouch = null;
    this.lookTouch = null;
    this.stick = { x: 0, z: 0 };
    this.emitState('blur');
  };

  private readonly onVisibility = (): void => {
    if (typeof document !== 'undefined' && document.hidden) this.onBlur();
  };

  private readonly onGlobalUp = (ev: Event): void => {
    if (!this.dragging) return;
    const p = asPointer(ev);
    if (p && p.id !== this.dragId) return;
    this.dragging = false;
    this.emitState('idle');
  };

  private readonly onDown = (ev: Event): void => {
    const p = asPointer(ev);
    if (!p) return;

    if (p.type === 'touch') {
      const t: Touch2 = { id: p.id, x: p.x, y: p.y, ox: p.x, oy: p.y, moved: false, started: now() };
      const width = typeof window !== 'undefined' ? window.innerWidth : 1024;
      const leftHalf = p.x < width * 0.5;
      if (leftHalf && !this.stickTouch) this.stickTouch = t;
      else if (!this.lookTouch) { this.lookTouch = t; this.emitState('drag'); }
      return;
    }

    // زرّ أيسر (٠) أو أيمن (٢): ابدأ السحب فورًا. لا ننتظر قفلًا قد لا يأتي.
    if (p.button === 0 || p.button === 2) {
      this.dragging = !this.locked;
      this.dragId = p.id;
      this.downX = p.x;
      this.downY = p.y;
      this.lastX = p.x;
      this.lastY = p.y;
      if (this.dragging) this.emitState('drag');
    }
  };

  private readonly onMove = (ev: Event): void => {
    const p = asPointer(ev);
    if (!p) return;

    if (p.type === 'touch') {
      if (this.stickTouch && this.stickTouch.id === p.id) {
        const dx = p.x - this.stickTouch.ox;
        const dy = p.y - this.stickTouch.oy;
        const len = Math.hypot(dx, dy);
        const k = len > STICK_RADIUS ? STICK_RADIUS / len : 1;
        const raw = deadZone((dx * k) / STICK_RADIUS, (dy * k) / STICK_RADIUS, STICK_DEAD);
        this.stick = { x: raw.x, z: raw.y };
        this.stickTouch.moved = true;
      } else if (this.lookTouch && this.lookTouch.id === p.id) {
        const dx = p.x - this.lookTouch.x;
        const dy = p.y - this.lookTouch.y;
        if (Math.hypot(dx, dy) < TOUCH_DEAD_PX) return;
        this.lookTouch.x = p.x;
        this.lookTouch.y = p.y;
        this.lookTouch.moved = true;
        this.emitLook(-dx * TOUCH_LOOK, -dy * TOUCH_LOOK);
      }
      return;
    }

    if (this.locked) {
      this.emitLook(-p.mx * MOUSE_LOOK, -p.my * MOUSE_LOOK);
      return;
    }
    if (this.dragging && p.id === this.dragId) {
      // بلا قفل لا يعطينا المتصفّح movement موثوقًا في كل مكان — نأخذ الفرق بأيدينا
      const dx = p.mx !== 0 || p.my !== 0 ? p.mx : p.x - this.lastX;
      const dy = p.mx !== 0 || p.my !== 0 ? p.my : p.y - this.lastY;
      this.emitLook(-dx * DRAG_LOOK, -dy * DRAG_LOOK);
    }
    this.lastX = p.x;
    this.lastY = p.y;
  };

  private lastX = 0;
  private lastY = 0;
  private downX = 0;
  private downY = 0;

  private readonly onUp = (ev: Event): void => {
    const p = asPointer(ev);
    if (!p) return;

    if (p.type === 'touch') {
      if (this.stickTouch?.id === p.id) {
        this.stickTouch = null;
        this.stick = { x: 0, z: 0 };
      } else if (this.lookTouch?.id === p.id) {
        const quick = now() - this.lookTouch.started < 260;
        const tapped = !this.lookTouch.moved && quick;
        this.lookTouch = null;
        this.emitState('idle');
        if (tapped) this.sink({ i: 'interact' });
      }
      return;
    }

    const wasDragging = this.dragging;
    this.dragging = false;
    if (p.button === 0 && !this.locked) {
      // نقرة قصيرة بلا سحب تُذكّر أنّ القفل موجود لمن أراد راحة اليد
      const moved = Math.hypot(p.x - this.downX, p.y - this.downY) > 4;
      if (!moved) this.requestLook();
    }
    if (wasDragging) this.emitState('idle');
  };

  private emitLook(dx: number, dy: number): void {
    if (dx === 0 && dy === 0) return;
    this.sink({ i: 'look', dx, dy });
  }
}

function preventDefault(ev: Event): void {
  ev.preventDefault();
}

function now(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

/** الاستخراج الوحيد لخصائص أحداث المؤشّر — محصور هنا عمدًا. */
function asPointer(ev: Event): { id: number; x: number; y: number; mx: number; my: number; type: string; button: number } | null {
  const p = ev as {
    pointerId?: unknown; clientX?: unknown; clientY?: unknown;
    movementX?: unknown; movementY?: unknown; pointerType?: unknown; button?: unknown;
  };
  if (typeof p.clientX !== 'number' || typeof p.clientY !== 'number') return null;
  return {
    id: typeof p.pointerId === 'number' ? p.pointerId : 0,
    x: p.clientX,
    y: p.clientY,
    mx: typeof p.movementX === 'number' ? p.movementX : 0,
    my: typeof p.movementY === 'number' ? p.movementY : 0,
    type: typeof p.pointerType === 'string' ? p.pointerType : 'mouse',
    button: typeof p.button === 'number' ? p.button : 0,
  };
}
