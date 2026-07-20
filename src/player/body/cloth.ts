/**
 * القماش — تموّج الدرّاعة وتأخّر ذيل اللثام.
 * 🅰️ الوكيل ١
 *
 * فكرتان لا ثالث لهما:
 *  ١) **إزاحة قمم في الشادر**: الدرّاعة تُموَّج على وحدة المعالجة الرسومية،
 *     بوزن يزداد كلّما نزلنا نحو الذيل. لا حساب على المعالج، ولا عظام.
 *  ٢) **خيط متأخّر**: سلسلة مفاصل كل واحد نابض مخمّد يتبع أباه بتأخّر.
 *     تأخّر ذيل اللثام عن حركة الرأس هو أكثر ما يوحي بالحياة.
 */

import * as THREE from 'three';

/** المتغيّرات المشتركة التي يقودها البدن كلّ إطار. */
export interface ClothUniforms {
  uTime: { value: number };
  /** سعة التموّج بالمتر */
  uSway: { value: number };
  /** طور الخطوة — ليوافق التموّج المشية */
  uPhase: { value: number };
  /** جرّ الذيل إلى الخلف عند الاندفاع (سالب = يتأخّر خلف الجسد) */
  uDrag: { value: number };
}

export function makeClothUniforms(): ClothUniforms {
  return {
    uTime: { value: 0 },
    uSway: { value: 0.02 },
    uPhase: { value: 0 },
    uDrag: { value: 0 },
  };
}

/**
 * يخبز «وزن التحرّر» في الشكل: ٠ حيث يُمسك القماشُ بالبدن (الياقة، الكتف)،
 * و١ عند الطرف الحرّ (الذيل). خبزه في الشكل — لا في متغيّر موحَّد —
 * يتيح لمادّة واحدة أن تخدم الدرّاعة والكمّ واللثام معًا.
 *
 * @param top  أعلى y في فضاء الشكل نفسه (قبل إزاحة الشبكة)
 * @param span المدى الرأسي للقماش
 */
export function bakeClothWeight(
  geo: THREE.BufferGeometry,
  top: number,
  span: number,
  power = 2
): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const w = new Float32Array(pos.count);
  const denom = Math.max(1e-4, span);
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, (top - pos.getY(i)) / denom));
    w[i] = Math.pow(t, power);
  }
  geo.setAttribute('aCloth', new THREE.BufferAttribute(w, 1));
  return geo;
}

/**
 * يحقن إزاحة القمم في مادّة قياسية. المادّة تبقى `MeshStandardMaterial`
 * فتستقبل الضوء والظلّ والضباب كسائر المشهد.
 *
 * الوزن يأتي من السمة `aCloth` المخبوزة في الشكل: ٠ عند الياقة و١ عند الذيل.
 */
export function attachClothShader(
  material: THREE.MeshStandardMaterial,
  u: ClothUniforms
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = u.uTime;
    shader.uniforms.uSway = u.uSway;
    shader.uniforms.uPhase = u.uPhase;
    shader.uniforms.uDrag = u.uDrag;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        attribute float aCloth;
        uniform float uTime;
        uniform float uSway;
        uniform float uPhase;
        uniform float uDrag;
        `
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        // وزن التحرّر مخبوز في الشكل: صفر عند الياقة، واحد عند الذيل
        float w2 = aCloth;
        float ang = atan(transformed.x, transformed.z);
        // موجتان متعاكستان حول المحيط + موجة خطوة تتبع المشية
        float fold = sin(ang * 4.0 + uTime * 1.9) * 0.6
                   + sin(ang * 7.0 - uTime * 1.3 + 2.1) * 0.4;
        float gaitFold = sin(uPhase + ang) * 0.75;
        transformed.x += (fold + gaitFold) * uSway * w2;
        transformed.z += (sin(ang * 3.0 - uTime * 1.6) * 0.8) * uSway * w2;
        // الاندفاع يجرّ الذيل خلف صاحبه — الأمام +Z فالجرّ سالب
        transformed.z += uDrag * w2;
        transformed.y -= abs(uDrag) * w2 * 0.25;
        `
      );
  };
  // مفتاح تخزين ثابت — نسخة واحدة من المادّة، فلا حاجة لتفريق البرامج
  material.customProgramCacheKey = () => 'naqish-cloth';
}

// ── الخيط المتأخّر ─────────────────────────────

interface Link {
  group: THREE.Group;
  /** الزاوية حول المحور الجانبي (تمايل أمام/خلف) */
  a: number;
  va: number;
  /** الزاوية حول المحور الأمامي (تمايل يمين/يسار) */
  b: number;
  vb: number;
}

/**
 * خيط قماش: سلسلة مجموعات متداخلة، كلّ حلقة نابض مخمّد.
 * الدفع يأتي من حركة الأب (الرأس)، فيصل إلى الحلقة الأولى ثم يسري نزولًا
 * بتأخّر — وهذا بالضبط ما يجعل ذيل اللثام يبدو قماشًا لا عصا.
 */
export class ClothStrand {
  /** جذر الخيط — يُضاف إلى المفصل الذي يتدلّى منه */
  readonly root = new THREE.Group();

  private readonly links: Link[] = [];
  private readonly stiffness: number;
  private readonly damping: number;

  constructor(
    segments: number,
    segLen: number,
    build: (index: number, length: number) => THREE.Object3D,
    stiffness = 46,
    damping = 7.5
  ) {
    this.stiffness = stiffness;
    this.damping = damping;

    let parent: THREE.Object3D = this.root;
    for (let i = 0; i < segments; i++) {
      const g = new THREE.Group();
      g.position.y = i === 0 ? 0 : -segLen;
      parent.add(g);
      g.add(build(i, segLen));
      this.links.push({ group: g, a: 0, va: 0, b: 0, vb: 0 });
      parent = g;
    }
  }

  /**
   * @param drive قوّة الدفع الجانبية (من الالتفات والمشي)
   * @param push  قوّة الدفع للأمام/الخلف (من الاندفاع)
   */
  update(dt: number, drive: number, push: number): void {
    // خطوة ثابتة تمنع انفجار النابض عند تعثّر الإطارات
    const h = Math.min(dt, 1 / 45);
    let carry = drive;
    let carryPush = push;
    let i = 0;
    for (const l of this.links) {
      // الحلقات الأدنى أليَن فتتأخّر أكثر عن الجذر
      const k = this.stiffness * (1 - i * 0.14);
      i++;
      l.va += (-l.a * k - l.va * this.damping + carryPush * 26) * h;
      l.vb += (-l.b * k - l.vb * this.damping + carry * 26) * h;
      l.a += l.va * h;
      l.b += l.vb * h;
      l.a = clamp(l.a, -0.75, 0.75);
      l.b = clamp(l.b, -0.75, 0.75);
      l.group.rotation.set(l.a, 0, l.b);
      // ما وصل إلى هذه الحلقة يخفّ قبل أن يصل التي تحتها — هذا هو التأخّر
      carry *= 0.62;
      carryPush *= 0.62;
    }
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
