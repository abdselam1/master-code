/**
 * الغبار والجسيمات — الرمل المعلَّق، ونفثات التجسّد، ورماد الانطفاء.
 * 🅰️ الوكيل ١
 *
 * ضابط شرعي وفنّي: الخَلَل **ينطفئ كرماد يتناثر** ولا يُقتل.
 * لا دم، ولا شظايا لحم، ولا جثث. الرماد يصعد ويبرد ويختفي.
 */

import * as THREE from 'three';
import { PALETTE } from './palette';

// ─────────────────────────────────────────────
// الغبار العائم — يملأ الهواء دائمًا
// ─────────────────────────────────────────────

/**
 * ذرّات رمل معلّقة تحوم حول الكاميرا وتلتفّ حولها إن ابتعدت.
 * هي التي تجعل عمود الضوء مرئيًا وتعطي الهواء ثِقلًا.
 */
export class DustField {
  readonly points: THREE.Points;
  private readonly positions: Float32Array;
  private readonly drift: Float32Array;
  private readonly extent: number;
  private count: number;

  constructor(count = 2000, extent = 46) {
    this.count = count;
    this.extent = extent;
    this.positions = new Float32Array(count * 3);
    this.drift = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      this.positions[i * 3] = (Math.random() - 0.5) * extent * 2;
      this.positions[i * 3 + 1] = Math.random() * extent * 0.8;
      this.positions[i * 3 + 2] = (Math.random() - 0.5) * extent * 2;
      this.drift[i * 3] = 0.35 + Math.random() * 0.7;
      this.drift[i * 3 + 1] = (Math.random() - 0.35) * 0.16;
      this.drift[i * 3 + 2] = (Math.random() - 0.5) * 0.4;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setDrawRange(0, count);

    const mat = new THREE.PointsMaterial({
      color: new THREE.Color(PALETTE.sand).multiplyScalar(1.15),
      size: 0.055,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      toneMapped: false,
    });

    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.name = 'ghubar-ha2im';
  }

  setDensity(count: number): void {
    this.count = THREE.MathUtils.clamp(count, 0, this.positions.length / 3);
    this.points.geometry.setDrawRange(0, this.count);
  }

  update(dt: number, camera: THREE.Object3D): void {
    const cx = camera.position.x;
    const cy = camera.position.y;
    const cz = camera.position.z;
    const e = this.extent;
    const p = this.positions;
    const d = this.drift;

    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      p[i3] = (p[i3] ?? 0) + (d[i3] ?? 0) * dt;
      p[i3 + 1] = (p[i3 + 1] ?? 0) + (d[i3 + 1] ?? 0) * dt;
      p[i3 + 2] = (p[i3 + 2] ?? 0) + (d[i3 + 2] ?? 0) * dt;

      // التفاف حول الكاميرا — الغبار لا ينتهي أبدًا
      if ((p[i3] ?? 0) - cx > e) p[i3] = cx - e;
      else if (cx - (p[i3] ?? 0) > e) p[i3] = cx + e;
      if ((p[i3 + 2] ?? 0) - cz > e) p[i3 + 2] = cz - e;
      else if (cz - (p[i3 + 2] ?? 0) > e) p[i3 + 2] = cz + e;
      const dy = (p[i3 + 1] ?? 0) - cy;
      if (dy > e * 0.7) p[i3 + 1] = cy - e * 0.2;
      else if (dy < -e * 0.35) p[i3 + 1] = cy + e * 0.6;
    }

    (this.points.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }

  dispose(): void {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}

// ─────────────────────────────────────────────
// النفثات — غبار التجسّد، شرر النجاح، رماد الانطفاء
// ─────────────────────────────────────────────

export type BurstKind = 'ghubar' | 'sharar' | 'ramad' | 'kasr';

interface BurstStyle {
  color: THREE.Color;
  size: number;
  speed: number;
  gravity: number;
  life: number;
  drag: number;
}

const STYLES: Record<BurstKind, BurstStyle> = {
  /** غبار رملي — يتصاعد حين ينشقّ الرمل عن بناء */
  ghubar: { color: new THREE.Color(PALETTE.sand), size: 0.32, speed: 3.4, gravity: -2.1, life: 1.5, drag: 1.6 },
  /** شرر ذهبي — لحظة النجاح */
  sharar: { color: new THREE.Color(PALETTE.glow), size: 0.14, speed: 5.2, gravity: -1.2, life: 1.15, drag: 1.1 },
  /** رماد — الخَلَل ينطفئ فيصعد رماده ويبرد */
  ramad: { color: new THREE.Color(PALETTE.ash), size: 0.2, speed: 1.6, gravity: 0.55, life: 2.4, drag: 0.9 },
  /** تشقّق بارد — لحظة الكَسْر */
  kasr: { color: new THREE.Color(PALETTE.khalal), size: 0.18, speed: 4.0, gravity: -1.8, life: 1.0, drag: 1.4 },
};

const MAX = 4000;

/** مجمّع جسيمات واحد لكل المشهد — نداء رسم واحد لكل النفثات. */
export class BurstPool {
  readonly points: THREE.Points;
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly siz: Float32Array;
  private readonly vel: Float32Array;
  private readonly life: Float32Array;
  private readonly maxLife: Float32Array;
  private readonly grav: Float32Array;
  private readonly drag: Float32Array;
  private cursor = 0;
  private budget = 90;

  constructor() {
    this.pos = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 3);
    this.siz = new Float32Array(MAX);
    this.vel = new Float32Array(MAX * 3);
    this.life = new Float32Array(MAX);
    this.maxLife = new Float32Array(MAX);
    this.grav = new Float32Array(MAX);
    this.drag = new Float32Array(MAX);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(this.siz, 1));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      toneMapped: false,
      vertexShader: /* glsl */ `
        attribute float size;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vAlpha = clamp(size * 6.0, 0.0, 1.0);
          gl_PointSize = max(1.0, size * 320.0 / max(0.001, -mv.z));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        precision mediump float;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r = dot(d, d);
          if (r > 0.25) discard;
          float a = (1.0 - r * 4.0) * vAlpha;
          gl_FragColor = vec4(vColor, a * 0.85);
        }
      `,
      vertexColors: true,
    });

    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.name = 'nafathat';
  }

  setBudget(n: number): void {
    this.budget = Math.max(4, n);
  }

  /** نفثة عند نقطة. `spread` نصف قطر المنبع، `up` ميل الاندفاع لأعلى. */
  burst(kind: BurstKind, at: THREE.Vector3, amount = 1, spread = 0.6, up = 0.6): void {
    const st = STYLES[kind];
    const n = Math.round(this.budget * amount);
    for (let i = 0; i < n; i++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % MAX;
      const i3 = idx * 3;

      const a = Math.random() * Math.PI * 2;
      const rr = Math.sqrt(Math.random()) * spread;
      this.pos[i3] = at.x + Math.cos(a) * rr;
      this.pos[i3 + 1] = at.y + Math.random() * spread * 0.5;
      this.pos[i3 + 2] = at.z + Math.sin(a) * rr;

      const sp = st.speed * (0.35 + Math.random() * 0.9);
      this.vel[i3] = Math.cos(a) * sp * (1 - up * 0.5);
      this.vel[i3 + 1] = sp * up * (0.5 + Math.random());
      this.vel[i3 + 2] = Math.sin(a) * sp * (1 - up * 0.5);

      const c = st.color;
      const j = 0.82 + Math.random() * 0.36;
      this.col[i3] = c.r * j;
      this.col[i3 + 1] = c.g * j;
      this.col[i3 + 2] = c.b * j;

      const lf = st.life * (0.6 + Math.random() * 0.8);
      this.life[idx] = lf;
      this.maxLife[idx] = lf;
      this.siz[idx] = st.size * (0.6 + Math.random() * 0.8);
      this.grav[idx] = st.gravity;
      this.drag[idx] = st.drag;
    }
  }

  update(dt: number): void {
    for (let i = 0; i < MAX; i++) {
      const l = this.life[i] ?? 0;
      if (l <= 0) continue;
      const nl = l - dt;
      this.life[i] = nl;
      const i3 = i * 3;
      if (nl <= 0) {
        this.siz[i] = 0;
        continue;
      }
      const dg = 1 - (this.drag[i] ?? 1) * dt;
      const damp = dg < 0 ? 0 : dg;
      this.vel[i3] = (this.vel[i3] ?? 0) * damp;
      this.vel[i3 + 1] = ((this.vel[i3 + 1] ?? 0) + (this.grav[i] ?? 0) * dt) * damp;
      this.vel[i3 + 2] = (this.vel[i3 + 2] ?? 0) * damp;

      this.pos[i3] = (this.pos[i3] ?? 0) + (this.vel[i3] ?? 0) * dt;
      this.pos[i3 + 1] = (this.pos[i3 + 1] ?? 0) + (this.vel[i3 + 1] ?? 0) * dt;
      this.pos[i3 + 2] = (this.pos[i3 + 2] ?? 0) + (this.vel[i3 + 2] ?? 0) * dt;

      // الحجم يتلاشى مع العمر — لا اختفاء مفاجئ
      const t = nl / Math.max(0.001, this.maxLife[i] ?? 1);
      this.siz[i] = (this.siz[i] ?? 0) * 0.995 * (t > 0.75 ? 1 : 0.97 + t * 0.03);
    }
    const g = this.points.geometry;
    (g.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (g.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    (g.getAttribute('size') as THREE.BufferAttribute).needsUpdate = true;
  }

  clear(): void {
    this.life.fill(0);
    this.siz.fill(0);
    (this.points.geometry.getAttribute('size') as THREE.BufferAttribute).needsUpdate = true;
  }

  dispose(): void {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}
