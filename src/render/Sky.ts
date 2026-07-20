/**
 * قبّة السماء — تدرّج رملي يذوب في الأفق، وقرص شمس باهت خلف الغبار.
 * 🅰️ الوكيل ١
 *
 * لا نستعمل صورة سماء (HDRI) — تدرّج محسوب أرخص وأدقّ لوحةً،
 * ويطابق قاعدة «لوحة ضيقة» في التوجيه الفني.
 */

import * as THREE from 'three';
import { FOG_COLOR, PALETTE } from './palette';

const VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_Position.z = gl_Position.w; // دائمًا في أقصى العمق
  }
`;

const FRAG = /* glsl */ `
  precision mediump float;
  varying vec3 vDir;
  uniform vec3 uHorizon;
  uniform vec3 uZenith;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uHaze;

  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
    // تدرّج غير خطّي: الأفق يبقى محتقنًا بالغبار طويلًا
    float t = pow(clamp(h * 1.15 - 0.05, 0.0, 1.0), 1.9);
    vec3 col = mix(uHorizon, uZenith, t);

    // هالة الشمس خلف الغبار — بلا قرص حادّ
    float sd = max(dot(d, normalize(uSunDir)), 0.0);
    float halo = pow(sd, 6.0) * 0.55 + pow(sd, 60.0) * 0.9;
    col += uSunColor * halo * uHaze;

    // شحوب عند خطّ الأفق تمامًا كي يلتحم بالضباب
    float band = 1.0 - smoothstep(0.0, 0.16, abs(d.y));
    col = mix(col, uHorizon, band * 0.85);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export class Sky {
  readonly mesh: THREE.Mesh;
  private readonly mat: THREE.ShaderMaterial;

  constructor() {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uHorizon: { value: new THREE.Color(FOG_COLOR) },
        uZenith: { value: new THREE.Color(PALETTE.night).lerp(new THREE.Color(FOG_COLOR), 0.42) },
        uSunColor: { value: new THREE.Color(PALETTE.glow) },
        uSunDir: { value: new THREE.Vector3(0.42, 0.16, -0.9).normalize() },
        uHaze: { value: 1.0 },
      },
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1000;
    this.mesh.name = 'sama';
  }

  setSunDirection(dir: THREE.Vector3): void {
    (this.mat.uniforms['uSunDir']!.value as THREE.Vector3).copy(dir).normalize();
  }

  /** كثافة الغبار المعلّق: 0 صافية · 1 عاصفة */
  setHaze(v: number): void {
    this.mat.uniforms['uHaze']!.value = THREE.MathUtils.clamp(v, 0, 2);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}
