/**
 * ناقل الأحداث — العصب المركزي للعبة.
 * 🅰️ الوكيل ١ — تنفيذ `EventBus` من العقود.
 *
 * قاعدة: لا يعرف هذا الملف شيئًا عن أي نظام آخر. أنواعه كلها من العقود.
 */

import type { EventBus, GameEvent } from '@contracts';

type AnyHandler = (ev: GameEvent) => void;

export class Bus implements EventBus {
  private readonly handlers = new Map<string, Set<AnyHandler>>();
  /** أحداث وقعت أثناء البثّ تُؤجَّل لتفادي التعديل أثناء التكرار. */
  private depth = 0;
  private readonly queued: GameEvent[] = [];

  emit(ev: GameEvent): void {
    if (this.depth > 0) {
      this.queued.push(ev);
      return;
    }
    this.depth++;
    try {
      this.dispatch(ev);
      while (this.queued.length > 0) {
        const next = this.queued.shift();
        if (next) this.dispatch(next);
      }
    } finally {
      this.depth--;
    }
  }

  on<T extends GameEvent['e']>(
    type: T,
    fn: (ev: Extract<GameEvent, { e: T }>) => void
  ): () => void {
    let set = this.handlers.get(type);
    if (!set) {
      set = new Set<AnyHandler>();
      this.handlers.set(type, set);
    }
    const handler = fn as AnyHandler;
    set.add(handler);
    return () => {
      set?.delete(handler);
    };
  }

  /** لاختبارات دورة حياة المشاهد: تفريغ كامل بلا تسريب. */
  clear(): void {
    this.handlers.clear();
    this.queued.length = 0;
  }

  private dispatch(ev: GameEvent): void {
    const set = this.handlers.get(ev.e);
    if (!set || set.size === 0) return;
    for (const fn of Array.from(set)) {
      try {
        fn(ev);
      } catch (err) {
        // مستمع واحد معطوب لا يوقف العالم كله.
        console.error('[bus] مستمع أخفق على الحدث', ev.e, err);
      }
    }
  }
}
