/**
 * الرمل — شبكة ارتفاعات قابلة للتشكيل وقت التشغيل.
 * 🅰️ الوكيل ١
 *
 * أثر `shape` يرفع الأرض ويخفضها ويسوّيها أمام عيني اللاعب.
 * كل تعديل يُسجَّل كي يعيده `resetGate()` فورًا — اللاعب سيجرّب عشرات المرات.
 */

import * as THREE from 'three';
import { PALETTE } from '../render/palette';
import { duneField } from './noise';

export interface TerrainOptions {
  /** طول الضلع بالأمتار */
  size: number;
  /** عدد الخلايا على الضلع */
  segments: number;
  seed: number;
  /** ارتفاع أعلى كثيب */
  amplitude: number;
}

const DEFAULTS: TerrainOptions = {
  size: 460,
  segments: 184,
  seed: 20260719,
  amplitude: 13,
};

export class Terrain {
  readonly mesh: THREE.Mesh;
  readonly opts: TerrainOptions;

  private readonly geometry: THREE.PlaneGeometry;
  private readonly base: Float32Array;
  private readonly heights: Float32Array;
  private readonly cols: number;
  private readonly step: number;
  private readonly half: number;
  private dirty = false;

  constructor(options: Partial<TerrainOptions> = {}) {
    this.opts = { ...DEFAULTS, ...options };
    const { size, segments } = this.opts;

    this.cols = segments + 1;
    this.step = size / segments;
    this.half = size / 2;

    this.geometry = new THREE.PlaneGeometry(size, size, segments, segments);
    this.geometry.rotateX(-Math.PI / 2);

    const count = this.cols * this.cols;
    this.base = new Float32Array(count);
    this.heights = new Float32Array(count);

    for (let r = 0; r < this.cols; r++) {
      for (let c = 0; c < this.cols; c++) {
        const x = -this.half + c * this.step;
        const z = -this.half + r * this.step;
        const h = duneField(x, z, this.opts.seed) * this.opts.amplitude;
        const i = r * this.cols + c;
        this.base[i] = h;
        this.heights[i] = h;
      }
    }

    const colors = new Float32Array(count * 3);
    this.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1,
      metalness: 0,
      dithering: true,
    });

    this.mesh = new THREE.Mesh(this.geometry, mat);
    this.mesh.name = 'raml';
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.updateMatrix();

    this.writeGeometry();
  }

  // ── قراءة ─────────────────────────────

  /** ارتفاع الرمل عند نقطة — استيفاء ثنائي بين أربع عُقَد. */
  heightAt(x: number, z: number): number {
    const fc = (x + this.half) / this.step;
    const fr = (z + this.half) / this.step;
    const c0 = Math.floor(fc);
    const r0 = Math.floor(fr);
    if (c0 < 0 || r0 < 0 || c0 >= this.cols - 1 || r0 >= this.cols - 1) return 0;
    const tx = fc - c0;
    const tz = fr - r0;

    const h00 = this.heights[r0 * this.cols + c0] ?? 0;
    const h10 = this.heights[r0 * this.cols + c0 + 1] ?? 0;
    const h01 = this.heights[(r0 + 1) * this.cols + c0] ?? 0;
    const h11 = this.heights[(r0 + 1) * this.cols + c0 + 1] ?? 0;

    const top = h00 + (h10 - h00) * tx;
    const bot = h01 + (h11 - h01) * tx;
    return top + (bot - top) * tz;
  }

  /** ميل السطح — يُستعمل لتلوين الوجوه الحادّة بلون الظل. */
  normalAt(x: number, z: number, out = new THREE.Vector3()): THREE.Vector3 {
    const d = this.step;
    const hl = this.heightAt(x - d, z);
    const hr = this.heightAt(x + d, z);
    const hd = this.heightAt(x, z - d);
    const hu = this.heightAt(x, z + d);
    return out.set(hl - hr, 2 * d, hd - hu).normalize();
  }

  // ── تشكيل ─────────────────────────────

  /**
   * تشكيل دائري بسقوط ناعم.
   * `raise` يرفع · `lower` يخفض · `flatten` يسوّي نحو متوسط المنطقة.
   */
  shape(kind: 'raise' | 'lower' | 'flatten', x: number, z: number, radius: number, amount: number): void {
    const r = Math.max(this.step, radius);
    const c0 = Math.max(0, Math.floor((x - r + this.half) / this.step));
    const c1 = Math.min(this.cols - 1, Math.ceil((x + r + this.half) / this.step));
    const r0 = Math.max(0, Math.floor((z - r + this.half) / this.step));
    const r1 = Math.min(this.cols - 1, Math.ceil((z + r + this.half) / this.step));
    if (c1 < c0 || r1 < r0) return;

    let target = 0;
    if (kind === 'flatten') target = this.heightAt(x, z) + amount;

    for (let row = r0; row <= r1; row++) {
      const wz = -this.half + row * this.step;
      for (let col = c0; col <= c1; col++) {
        const wx = -this.half + col * this.step;
        const dist = Math.hypot(wx - x, wz - z);
        if (dist > r) continue;
        const t = 1 - dist / r;
        const fall = t * t * (3 - 2 * t); // سقوط ناعم
        const i = row * this.cols + col;
        const cur = this.heights[i] ?? 0;
        if (kind === 'raise') this.heights[i] = cur + amount * fall;
        else if (kind === 'lower') this.heights[i] = cur - amount * fall;
        else this.heights[i] = cur + (target - cur) * fall;
      }
    }
    this.dirty = true;
  }

  /**
   * تسوية مستطيل إلى منسوب محدَّد مع حافّة متدرّجة.
   * تستعملها المناطق عند التركيب: أرض القاعة مستوية، والرمل يزحف على أطرافها.
   */
  levelArea(minX: number, maxX: number, minZ: number, maxZ: number, y: number, feather = 8): void {
    const c0 = Math.max(0, Math.floor((minX - feather + this.half) / this.step));
    const c1 = Math.min(this.cols - 1, Math.ceil((maxX + feather + this.half) / this.step));
    const r0 = Math.max(0, Math.floor((minZ - feather + this.half) / this.step));
    const r1 = Math.min(this.cols - 1, Math.ceil((maxZ + feather + this.half) / this.step));

    for (let row = r0; row <= r1; row++) {
      const wz = -this.half + row * this.step;
      for (let col = c0; col <= c1; col++) {
        const wx = -this.half + col * this.step;
        // المسافة خارج المستطيل (صفر داخله)
        const dx = Math.max(minX - wx, 0, wx - maxX);
        const dz = Math.max(minZ - wz, 0, wz - maxZ);
        const dist = Math.hypot(dx, dz);
        if (dist > feather) continue;
        const t = 1 - dist / feather;
        const w = t * t * (3 - 2 * t);
        const i = row * this.cols + col;
        const cur = this.heights[i] ?? 0;
        this.heights[i] = cur + (y - cur) * w;
      }
    }
    this.dirty = true;
  }

  /** يعيد الرمل إلى صورته الأولى — نفس البذرة، نفس الكثبان. */
  reset(): void {
    this.heights.set(this.base);
    this.dirty = true;
    this.flush();
  }

  /** يكتب ما تغيّر إلى بطاقة العرض. يُستدعى مرّة كل إطار لا مرّة كل تعديل. */
  flush(): void {
    if (!this.dirty) return;
    this.dirty = false;
    this.writeGeometry();
  }

  private writeGeometry(): void {
    const pos = this.geometry.getAttribute('position') as THREE.BufferAttribute;
    const col = this.geometry.getAttribute('color') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const carr = col.array as Float32Array;

    const lit = new THREE.Color(PALETTE.sand);
    const shade = new THREE.Color(PALETTE.sandShadow);
    const tmp = new THREE.Color();

    const n = this.cols * this.cols;
    for (let i = 0; i < n; i++) {
      const h = this.heights[i] ?? 0;
      arr[i * 3 + 1] = h;

      // الحوافّ المائلة أغمق — يوهم بإضاءة مخبوزة بلا كلفة
      const c = i % this.cols;
      const r = (i - c) / this.cols;
      const hl = this.heights[r * this.cols + Math.max(0, c - 1)] ?? h;
      const hr = this.heights[r * this.cols + Math.min(this.cols - 1, c + 1)] ?? h;
      const slope = Math.min(1, Math.abs(hr - hl) / (this.step * 1.15));
      const crest = THREE.MathUtils.clamp((h / this.opts.amplitude) * 0.5 + 0.5, 0, 1);
      tmp.copy(shade).lerp(lit, THREE.MathUtils.clamp(crest * 0.85 + (1 - slope) * 0.35, 0, 1));

      carr[i * 3] = tmp.r;
      carr[i * 3 + 1] = tmp.g;
      carr[i * 3 + 2] = tmp.b;
    }

    pos.needsUpdate = true;
    col.needsUpdate = true;
    this.geometry.computeVertexNormals();
    this.geometry.computeBoundingSphere();
  }

  dispose(): void {
    this.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
