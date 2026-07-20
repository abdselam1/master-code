/**
 * سجلّ الكيانات — يربط `what: string` بشكل وسلوك.
 * 🅰️ الوكيل ١
 *
 * قاعدة ملزمة: **بلا افتراضات.** مُنفِّذ الآثار لا يعرف أن `place` يعني حجرًا.
 * `what` سلسلة نصية تُترجَم هنا فقط.
 *
 * قاعدة ثانية: **قابل للتوسّع بالبيانات لا بالكود.** يستطيع وكيل آخر أن يضيف
 * كيانًا جديدًا عبر `defineFromData()` بملف بيانات، بلا لمس سطر من هذا الملف.
 */

import * as THREE from 'three';
import type { Materials } from '../render/materials';
import type { PropParts } from '../render/props/chinguetti';
import {
  buildAmood, buildBawwaba, buildBayt, buildBir, buildHajar,
  buildJidar, buildJisr, buildKhatm, buildManara, buildMisbah, buildNakhla,
} from '../render/props/chinguetti';

export interface EntityDef {
  kind: string;
  /** وسوم تُنشَر في لقطة العالم — يقرؤها غيرك ولا يقرأ شكلك */
  tags: string[];
  /** هل يخرج من الرمل عند التجسّد؟ (الأبنية نعم، الضوء لا) */
  emerges: boolean;
  /** هل يمنع المرور؟ */
  solid: boolean;
  build(props: Record<string, unknown>): PropParts;
}

/** كيان حيّ في المشهد. */
export interface LiveEntity {
  id: string;
  kind: string;
  def: EntityDef;
  object: THREE.Group;
  parts: PropParts;
  props: Record<string, unknown>;
  /** حالة الصحة الرمزية — «الضَّوء». صفر ⇒ ينطفئ كرماد */
  light: number;
  maxLight: number;
  /** أنشأه أثر نقش (فيُزال عند الرجوع) أم هو من صلب المنطقة؟ */
  transient: boolean;
  open: boolean;
}

function num(props: Record<string, unknown>, key: string, fallback: number): number {
  const v = props[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function bool(props: Record<string, unknown>, key: string, fallback: boolean): boolean {
  const v = props[key];
  return typeof v === 'boolean' ? v : fallback;
}

export class EntityRegistry {
  private readonly defs = new Map<string, EntityDef>();
  private readonly cache = new Map<string, PropParts>();
  private readonly materials: Materials;

  constructor(materials: Materials) {
    this.materials = materials;
    this.installCore();
  }

  define(def: EntityDef): void {
    this.defs.set(def.kind, def);
  }

  /**
   * تعريف كيان من بيانات محضة — بلا كود.
   * `base` اسم كيان معروف، و`props` تُدمَج فوق ما يُطلب.
   */
  defineFromData(kind: string, base: string, props: Record<string, unknown>, tags: string[] = []): void {
    const parent = this.defs.get(base);
    if (!parent) {
      console.warn('[سجل الكيانات] لا أصل باسم', base);
      return;
    }
    this.define({
      kind,
      tags: [...parent.tags, ...tags],
      emerges: parent.emerges,
      solid: parent.solid,
      build: (p) => parent.build({ ...props, ...p }),
    });
  }

  has(kind: string): boolean {
    return this.defs.has(kind);
  }

  get(kind: string): EntityDef | undefined {
    return this.defs.get(kind);
  }

  kinds(): string[] {
    return Array.from(this.defs.keys());
  }

  /**
   * يبني الكيان كائنًا في المشهد.
   * الأشكال المتطابقة تتشارك الهندسة عبر ذاكرة مؤقّتة — عشرة أعمدة متطابقة
   * لا تُبنى عشر مرّات.
   */
  create(kind: string, props: Record<string, unknown> = {}): { object: THREE.Group; parts: PropParts; def: EntityDef } | null {
    const def = this.defs.get(kind);
    if (!def) return null;

    const key = kind + '|' + stableKey(props);
    let parts = this.cache.get(key);
    if (!parts) {
      parts = def.build(props);
      this.cache.set(key, parts);
    }

    const g = new THREE.Group();
    g.name = kind;
    if (parts.stone) {
      const m = this.mesh(parts.stone, this.materials.stone, true);
      m.name = 'hajar';
      g.add(m);
    }
    if (parts.wood) {
      const m = this.mesh(parts.wood, this.materials.wood, true);
      m.name = 'khashab';
      g.add(m);
    }
    if (parts.frond) {
      const m = this.mesh(parts.frond, this.materials.frond, false);
      m.name = 'saaf';
      g.add(m);
    }
    if (parts.glow) {
      // كيان يريد وهجًا خاصًّا به (نبض، صدى ضوئي) يأخذ نسخة مادّة مستقلّة
      const own = props['ownGlow'] === true;
      const mat = own ? this.materials.emberGlow.clone() : this.materials.emberGlow;
      const m = this.mesh(parts.glow, mat, false);
      m.name = 'wahaj';
      m.userData['own'] = own;
      g.add(m);
    }
    return { object: g, parts, def };
  }

  private mesh(geo: THREE.BufferGeometry, mat: THREE.Material, shadow: boolean): THREE.Mesh {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    return m;
  }

  dispose(): void {
    for (const p of this.cache.values()) {
      p.stone?.dispose();
      p.wood?.dispose();
      p.frond?.dispose();
      p.glow?.dispose();
    }
    this.cache.clear();
  }

  // ── النواة: الكيانات الأساسية ─────────────────────────────

  private installCore(): void {
    this.define({
      kind: 'hajar', tags: ['stone'], emerges: true, solid: true,
      build: (p) => buildHajar({ size: num(p, 'size', 1.5), seed: num(p, 'seed', 909) }),
    });
    this.define({
      kind: 'amood', tags: ['stone', 'tall'], emerges: true, solid: true,
      build: (p) => buildAmood({
        height: num(p, 'height', 9),
        width: num(p, 'width', 1.9),
        inscribed: bool(p, 'inscribed', false),
        seed: num(p, 'seed', 1301),
      }),
    });
    this.define({
      kind: 'jidar', tags: ['stone', 'wall'], emerges: true, solid: true,
      build: (p) => buildJidar({
        length: num(p, 'length', 14),
        height: num(p, 'height', 7),
        thickness: num(p, 'thickness', 1.3),
        seed: num(p, 'seed', 4001),
      }),
    });
    this.define({
      kind: 'jisr', tags: ['stone', 'walkable'], emerges: true, solid: false,
      build: (p) => buildJisr({ length: num(p, 'length', 4), width: num(p, 'width', 2.4), seed: num(p, 'seed', 2222) }),
    });
    this.define({
      kind: 'misbah', tags: ['light'], emerges: true, solid: false,
      build: (p) => buildMisbah({ seed: num(p, 'seed', 4242) }),
    });
    this.define({
      kind: 'khatm', tags: ['seal', 'puzzle'], emerges: true, solid: false,
      build: (p) => buildKhatm({ seed: num(p, 'seed', 1717) }),
    });
    this.define({
      kind: 'bawwaba', tags: ['gate', 'huge'], emerges: false, solid: true,
      build: (p) => buildBawwaba({ height: num(p, 'height', 12), seed: num(p, 'seed', 7007) }),
    });
    this.define({
      kind: 'shajara', tags: ['palm', 'life'], emerges: true, solid: false,
      build: (p) => buildNakhla({ height: num(p, 'height', 8.5), seed: num(p, 'seed', 3311) }),
    });
    this.define({
      kind: "bi'r", tags: ['water', 'rest'], emerges: false, solid: false,
      build: (p) => buildBir({ seed: num(p, 'seed', 6060) }),
    });
    this.define({
      kind: 'manara', tags: ['stone', 'landmark', 'huge'], emerges: false, solid: true,
      build: (p) => buildManara({ height: num(p, 'height', 24), seed: num(p, 'seed', 5150) }),
    });
    this.define({
      kind: 'bayt', tags: ['stone', 'ruin'], emerges: false, solid: true,
      build: (p) => buildBayt({
        width: num(p, 'width', 9),
        depth: num(p, 'depth', 7.5),
        height: num(p, 'height', 5.4),
        seed: num(p, 'seed', 8123),
      }),
    });
  }
}

/** مفتاح ثابت لخصائص الكيان — لتشارك الأشكال المتطابقة. */
function stableKey(props: Record<string, unknown>): string {
  const keys = Object.keys(props).sort();
  const bits: string[] = [];
  for (const k of keys) {
    const v = props[k];
    if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') {
      bits.push(k + '=' + String(v));
    }
  }
  return bits.join(',');
}
