/**
 * حركات قصيرة تُحدَّث كل إطار — التجسّد، الانتقال، الانطفاء، الضوء.
 * 🅰️ الوكيل ١
 *
 * لماذا لا نستعمل مكتبة؟ لأنّ ما نحتاجه سطران، والتكلفة صفر.
 */

export interface Tween {
  /** يعيد false إذا انتهت. */
  update(dt: number): boolean;
  /** تُستدعى عند الرجوع الفوري كي تصل الحركة إلى نهايتها فورًا. */
  finish?(): void;
}

export class TweenList {
  private items: Tween[] = [];

  add(t: Tween): void {
    this.items.push(t);
  }

  update(dt: number): void {
    if (this.items.length === 0) return;
    const keep: Tween[] = [];
    for (const t of this.items) {
      let alive = false;
      try {
        alive = t.update(dt);
      } catch (err) {
        console.error('[حركة] أخفقت', err);
      }
      if (alive) keep.push(t);
    }
    this.items = keep;
  }

  /** ينهي كل الحركات فورًا — يُستعمل عند `resetGate`. */
  finishAll(): void {
    const items = this.items;
    this.items = [];
    for (const t of items) {
      try {
        t.finish?.();
      } catch (err) {
        console.error('[حركة] أخفقت عند الإنهاء', err);
      }
    }
  }

  clear(): void {
    this.items = [];
  }

  get size(): number {
    return this.items.length;
  }
}

/** حركة زمنية بسيطة: تمرّر t من 0 إلى 1 ثم تنتهي. */
export function timed(ms: number, apply: (t: number) => void, done?: () => void): Tween {
  let elapsed = 0;
  const total = Math.max(1, ms) / 1000;
  return {
    update(dt: number): boolean {
      elapsed += dt;
      const t = Math.min(1, elapsed / total);
      apply(t);
      if (t >= 1) {
        done?.();
        return false;
      }
      return true;
    },
    finish(): void {
      apply(1);
      done?.();
    },
  };
}

// ── منحنيات ─────────────────────────────

export function easeOutCubic(t: number): number {
  const u = 1 - t;
  return 1 - u * u * u;
}

export function easeInCubic(t: number): number {
  return t * t * t;
}

/** خروج مع استقرار مرتدّ خفيف — يعطي الكتلة الحجرية ثِقلًا. */
export function easeOutSettle(t: number): number {
  const c = 1.42;
  const u = t - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
}

export function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
