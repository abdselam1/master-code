/**
 * أدوات بناء الأشكال — حجارة غير منتظمة تُدمَج في شكل واحد.
 * 🅰️ الوكيل ١
 *
 * لماذا الدمج؟ جدار شنقيطي واحد فيه مئتا حجر. لو كان كل حجر شكلًا مستقلًا
 * لانهار الأداء. ندمجها في شكل واحد ونخبز التنويع في ألوان الرؤوس.
 * النتيجة: جدار كامل = نداء رسم واحد.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rng } from '../../core/rng';

/**
 * حجر مشقوق: مكعّب أُزيحت زواياه إزاحة محدَّدة فصار غير منتظم.
 * الإزاحة مبنية على موضع الزاوية نفسها، فتتفق الرؤوس المتطابقة ويبقى الحجر مصمتًا.
 */
export function irregularStone(w: number, h: number, d: number, rough = 0.16): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const arr = pos.array as Float32Array;
  const n = pos.count;
  for (let i = 0; i < n; i++) {
    const x = arr[i * 3] ?? 0;
    const y = arr[i * 3 + 1] ?? 0;
    const z = arr[i * 3 + 2] ?? 0;
    const k = cornerHash(x, y, z);
    arr[i * 3] = x + (k.a - 0.5) * w * rough;
    arr[i * 3 + 1] = y + (k.b - 0.5) * h * rough;
    arr[i * 3 + 2] = z + (k.c - 0.5) * d * rough;
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

function cornerHash(x: number, y: number, z: number): { a: number; b: number; c: number } {
  const qx = Math.round(x * 1000);
  const qy = Math.round(y * 1000);
  const qz = Math.round(z * 1000);
  let h = Math.imul(qx ^ 0x9e3779b9, 374761393) ^ Math.imul(qy ^ 0x85ebca6b, 668265263) ^ Math.imul(qz ^ 0xc2b2ae35, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  const a = ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  h = Math.imul(h ^ 0x27d4eb2f, 1597334677);
  const b = ((h ^ (h >>> 15)) >>> 0) / 4294967296;
  h = Math.imul(h ^ 0x165667b1, 2654435761);
  const c = ((h ^ (h >>> 14)) >>> 0) / 4294967296;
  return { a, b, c };
}

/** يلوّن شكلًا كاملًا بلون واحد — شرط الدمج أن تتفق السمات. */
export function paint(g: THREE.BufferGeometry, color: THREE.Color): THREE.BufferGeometry {
  const count = g.getAttribute('position').count;
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = color.r;
    arr[i * 3 + 1] = color.g;
    arr[i * 3 + 2] = color.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (!g.getAttribute('uv')) {
    const uv = new Float32Array(count * 2);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  return g;
}

/**
 * لون حجر شنقيطي: بين الحجر المضيء والحجر الظليل، مع انزياح مغرة/حُمرة.
 * `up` كم يضربه الضوء (0..1).
 */
export function stoneColor(rng: Rng, lit: THREE.Color, shade: THREE.Color, up = 0.5): THREE.Color {
  const t = THREE.MathUtils.clamp(up * 0.62 + rng() * 0.5 - 0.06, 0, 1);
  const c = shade.clone().lerp(lit, t);
  const warm = (rng() - 0.5) * 0.09;
  c.r = THREE.MathUtils.clamp(c.r + warm, 0, 1);
  c.b = THREE.MathUtils.clamp(c.b - warm * 0.7, 0, 1);
  return c;
}

export interface Placed {
  geo: THREE.BufferGeometry;
  m: THREE.Matrix4;
}

/** يدمج قائمة أشكال موضوعة في شكل واحد ويتخلّص من الأصول. */
export function mergePlaced(items: Placed[]): THREE.BufferGeometry {
  if (items.length === 0) return new THREE.BufferGeometry();
  const parts: THREE.BufferGeometry[] = [];
  for (const it of items) {
    const g = it.geo.clone();
    g.applyMatrix4(it.m);
    parts.push(g);
    it.geo.dispose();
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  const out = merged ?? new THREE.BufferGeometry();
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

/** مصفوفة وضع سريعة. */
export function place(
  x: number, y: number, z: number,
  ry = 0, rx = 0, rz = 0
): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1));
  return m;
}
