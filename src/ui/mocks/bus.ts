/**
 * ⚠️ بذرة وهمية — ناقل أحداث مؤقت.
 *
 * ناقل الأحداث الحقيقي ملك الوكيل ١ (`src/core/`). حين يسلّمه،
 * يستبدل `main.ts` هذا الاستيراد ويُحذف الملف. الطلب في docs/REQUESTS.md.
 *
 * التنفيذ مطابق تمامًا لعقد `EventBus` في `src/contracts/index.ts`.
 */

import type { EventBus, GameEvent } from '@contracts';

type Handler = (ev: GameEvent) => void;

export function createMockEventBus(): EventBus {
  const handlers = new Map<GameEvent['e'], Set<Handler>>();

  return {
    emit(ev: GameEvent): void {
      const set = handlers.get(ev.e);
      if (!set) return;
      for (const fn of [...set]) {
        try {
          fn(ev);
        } catch (err) {
          console.error('[bus] handler failed for', ev.e, err);
        }
      }
    },

    on<T extends GameEvent['e']>(
      type: T,
      fn: (ev: Extract<GameEvent, { e: T }>) => void
    ): () => void {
      let set = handlers.get(type);
      if (!set) {
        set = new Set();
        handlers.set(type, set);
      }
      const h = fn as Handler;
      set.add(h);
      return () => {
        set.delete(h);
      };
    },
  };
}
