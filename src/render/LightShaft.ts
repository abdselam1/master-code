/**
 * أعمدة الضوء — «شعاع نافذ من سقف منهار يساوي مئة مصباح».
 * 🅰️ الوكيل ١ — docs/01-ART-DIRECTION.md §3
 *
 * وظيفتها ليست الإضاءة بل **التوجيه**: اللاعب يمشي نحو الضوء بلا سهم ولا خريطة.
 */

import * as THREE from 'three';
import { PALETTE } from './palette';

export interface ShaftOpts {
  /** نصف قطر الفتحة في السقف */
  topRadius: number;
  /** نصف قطر بقعة الضوء على الأرض */
  bottomRadius: number;
  height: number;
  /** ميل العمود مع اتجاه الشمس */
  tilt?: number;
  intensity?: number;
}

export class LightShaft {
  readonly group = new THREE.Group();
  private readonly mat: THREE.ShaderMaterial;
  private readonly pool: THREE.Mesh;
  private time = 0;

  constructor(o: ShaftOpts) {
    const tilt = o.tilt ?? 0.18;
    const intensity = o.intensity ?? 1;

    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
      uniforms: {
        uColor: { value: new THREE.Color(PALETTE.sand).lerp(new THREE.Color(PALETTE.glow), 0.35) },
        uIntensity: { value: intensity },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying float vY;
        varying vec3 vPos;
        void main() {
          vY = uv.y;
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision mediump float;
        uniform vec3 uColor;
        uniform float uIntensity;
        uniform float uTime;
        varying float vY;
        varying vec3 vPos;
        void main() {
          // يقوى عند الفتحة ويذوب قبل أن يبلغ الأرض
          float fall = pow(clamp(vY, 0.0, 1.0), 1.35);
          // تموّج بطيء جدًا — غبار يمرّ في الشعاع
          float flick = 0.9 + 0.1 * sin(uTime * 0.6 + vPos.y * 0.35);
          float a = fall * 0.14 * uIntensity * flick;
          gl_FragColor = vec4(uColor, a);
        }
      `,
    });

    // مخروط مقلوب: ضيّق عند السقف، واسع عند الأرض
    const geo = new THREE.CylinderGeometry(o.topRadius, o.bottomRadius, o.height, 18, 4, true);
    this.pool = new THREE.Mesh(geo, this.mat);
    this.pool.position.y = o.height / 2;
    this.pool.rotation.z = tilt;
    this.pool.renderOrder = 5;
    this.pool.frustumCulled = true;
    this.group.add(this.pool);

    // بقعة الضوء على الرمل — هي التي تقنع العين أن الشعاع حقيقي
    const disc = new THREE.CircleGeometry(o.bottomRadius * 0.95, 24);
    disc.rotateX(-Math.PI / 2);
    const discMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(PALETTE.sand).multiplyScalar(1.5),
      transparent: true,
      opacity: 0.3 * intensity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      fog: true,
    });
    const spot = new THREE.Mesh(disc, discMat);
    spot.position.set(Math.sin(tilt) * o.height * -0.5, 0.06, 0);
    spot.renderOrder = 4;
    this.group.add(spot);

    this.group.name = 'amood-daw';
  }

  update(dt: number): void {
    this.time += dt;
    this.mat.uniforms['uTime']!.value = this.time;
  }

  dispose(): void {
    this.pool.geometry.dispose();
    this.mat.dispose();
    for (const c of this.group.children) {
      if (c instanceof THREE.Mesh) {
        c.geometry.dispose();
        (c.material as THREE.Material).dispose();
      }
    }
  }
}
