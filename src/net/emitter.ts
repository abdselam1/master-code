/**
 * مُرسِل أحداث مُعمَّم داخل طبقة الشبكة.
 * 🅴 الوكيل ٥ — خاصّ بـ src/net/. ناقل أحداث اللعبة (`EventBus`) شيء آخر
 * تمامًا، ولا يُخلط به: هذا يحمل رسائل سلك، وذاك يحمل أحداث لعبة.
 */

export type Unsubscribe = () => void;

export class Mursil<M> {
  private readonly map = new Map<keyof M, Set<(p: never) => void>>();

  on<K extends keyof M>(type: K, fn: (payload: M[K]) => void): Unsubscribe {
    let set = this.map.get(type);
    if (!set) {
      set = new Set<(p: never) => void>();
      this.map.set(type, set);
    }
    const h = fn as (p: never) => void;
    set.add(h);
    return () => {
      set?.delete(h);
    };
  }

  emit<K extends keyof M>(type: K, payload: M[K]): void {
    const set = this.map.get(type);
    if (!set || set.size === 0) return;
    for (const fn of Array.from(set)) {
      try {
        (fn as unknown as (p: M[K]) => void)(payload);
      } catch (err) {
        // مستمع واحد معطوب لا يقطع الاتصال.
        console.error('[net] مستمع أخفق على', String(type), err);
      }
    }
  }

  clear(): void {
    this.map.clear();
  }
}
