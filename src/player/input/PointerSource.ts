/**
 * مصدر الفأرة واللمس — نظر وتحديد.
 * 🅰️ الوكيل ١
 *
 * كما في مصدر لوحة المفاتيح: كل ما يخرج من هنا `InputIntent` من العقود.
 * على الجوال: النصف الأيمن نظر، والنصف الأيسر عصا افتراضية، والنقرة تفاعل.
 */

import type { InputIntent } from '@contracts';
import type { IntentSink } from './KeyboardSource';

const LOOK_SPEED = 0.0022;
const TOUCH_LOOK_SPEED = 0.0042;
const STICK_RADIUS = 64;

interface Touch2 { id: number; x: number; y: number; ox: number; oy: number; moved: boolean; started: number }

export class PointerSource {
  private readonly sink: IntentSink;
  private readonly el: HTMLElement;
  private attached = false;
  private locked = false;

  /** عصا الجوال الافتراضية — يقرؤها الموجّه كل إطار */
  stick = { x: 0, z: 0 };

  private stickTouch: Touch2 | null = null;
  private lookTouch: Touch2 | null = null;

  constructor(sink: IntentSink, el: HTMLElement) {
    this.sink = sink;
    this.el = el;
  }

  attach(): void {
    if (this.attached) return;
    this.attached = true;
    this.el.addEventListener('pointerdown', this.onDown);
    this.el.addEventListener('pointermove', this.onMove);
    this.el.addEventListener('pointerup', this.onUp);
    this.el.addEventListener('pointercancel', this.onUp);
    document.addEventListener('pointerlockchange', this.onLockChange);
    this.el.addEventListener('contextmenu', preventDefault);
  }

  detach(): void {
    if (!this.attached) return;
    this.attached = false;
    this.el.removeEventListener('pointerdown', this.onDown);
    this.el.removeEventListener('pointermove', this.onMove);
    this.el.removeEventListener('pointerup', this.onUp);
    this.el.removeEventListener('pointercancel', this.onUp);
    document.removeEventListener('pointerlockchange', this.onLockChange);
    this.el.removeEventListener('contextmenu', preventDefault);
    this.stick = { x: 0, z: 0 };
  }

  get isLocked(): boolean {
    return this.locked;
  }

  requestLook(): void {
    if (!this.locked) void this.el.requestPointerLock?.();
  }

  releaseLook(): void {
    if (this.locked) document.exitPointerLock?.();
  }

  private readonly onLockChange = (): void => {
    this.locked = document.pointerLockElement === this.el;
  };

  private readonly onDown = (ev: Event): void => {
    const p = asPointer(ev);
    if (!p) return;
    if (p.type === 'touch') {
      const t: Touch2 = { id: p.id, x: p.x, y: p.y, ox: p.x, oy: p.y, moved: false, started: performance.now() };
      const leftHalf = p.x < window.innerWidth * 0.5;
      if (leftHalf && !this.stickTouch) this.stickTouch = t;
      else if (!this.lookTouch) this.lookTouch = t;
      return;
    }
    this.requestLook();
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
        this.stick = { x: (dx * k) / STICK_RADIUS, z: (dy * k) / STICK_RADIUS };
        this.stickTouch.moved = true;
      } else if (this.lookTouch && this.lookTouch.id === p.id) {
        const dx = p.x - this.lookTouch.x;
        const dy = p.y - this.lookTouch.y;
        this.lookTouch.x = p.x;
        this.lookTouch.y = p.y;
        if (Math.hypot(dx, dy) > 1.5) this.lookTouch.moved = true;
        this.emitLook(-dx * TOUCH_LOOK_SPEED, -dy * TOUCH_LOOK_SPEED);
      }
      return;
    }

    if (this.locked) this.emitLook(-p.mx * LOOK_SPEED, -p.my * LOOK_SPEED);
  };

  private readonly onUp = (ev: Event): void => {
    const p = asPointer(ev);
    if (!p) return;
    if (p.type === 'touch') {
      if (this.stickTouch?.id === p.id) {
        this.stickTouch = null;
        this.stick = { x: 0, z: 0 };
      } else if (this.lookTouch?.id === p.id) {
        const quick = performance.now() - this.lookTouch.started < 260;
        const tapped = !this.lookTouch.moved && quick;
        this.lookTouch = null;
        if (tapped) this.sink({ i: 'interact' });
      }
    }
  };

  private emitLook(dx: number, dy: number): void {
    if (dx === 0 && dy === 0) return;
    const intent: InputIntent = { i: 'look', dx, dy };
    this.sink(intent);
  }
}

function preventDefault(ev: Event): void {
  ev.preventDefault();
}

/** الاستخراج الوحيد لخصائص أحداث المؤشّر — محصور هنا عمدًا. */
function asPointer(ev: Event): { id: number; x: number; y: number; mx: number; my: number; type: string } | null {
  const p = ev as {
    pointerId?: unknown; clientX?: unknown; clientY?: unknown;
    movementX?: unknown; movementY?: unknown; pointerType?: unknown;
  };
  if (typeof p.clientX !== 'number' || typeof p.clientY !== 'number') return null;
  return {
    id: typeof p.pointerId === 'number' ? p.pointerId : 0,
    x: p.clientX,
    y: p.clientY,
    mx: typeof p.movementX === 'number' ? p.movementX : 0,
    my: typeof p.movementY === 'number' ? p.movementY : 0,
    type: typeof p.pointerType === 'string' ? p.pointerType : 'mouse',
  };
}
