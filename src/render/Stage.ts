/**
 * المسرح — العارض، المشهد، الكاميرا، الإضاءة، الضباب، ما بعد المعالجة.
 * 🅰️ الوكيل ١
 *
 * المبدأ (docs/01-ART-DIRECTION.md §3):
 *   الضباب هو البطل · أعمدة الضوء توجّه · لوحة ضيقة · إضاءة تُشبه المخبوزة.
 * لا إضاءة عامة لحظية ثقيلة: شمس واحدة + نصف كرة + ما تحمله المصابيح.
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

import { FOG_COLOR, FOG_DENSITY, PALETTE, SUN_COLOR } from './palette';
import { GradeShader } from './GradePass';
import { Sky } from './Sky';
import type { QualityProfile } from '../core/PerfGovernor';

/** اتجاه الشمس: منخفضة جدًا — ظلال طويلة تصنع نصف المهابة مجانًا. */
const SUN_DIR = new THREE.Vector3(0.46, 0.30, -0.84).normalize();

export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly sun: THREE.DirectionalLight;
  readonly sky = new Sky();

  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private grade: ShaderPass | null = null;
  private profile: QualityProfile;
  private readonly hemi: THREE.HemisphereLight;
  private elapsed = 0;

  constructor(canvas: HTMLCanvasElement, profile: QualityProfile) {
    this.profile = profile;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: profile.tier > 0,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, profile.pixelRatioCap));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.shadowMap.enabled = profile.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.camera = new THREE.PerspectiveCamera(
      54,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      profile.viewDistance
    );
    this.camera.position.set(0, 1.6, 0);

    this.scene.fog = new THREE.FogExp2(FOG_COLOR, FOG_DENSITY);
    this.scene.background = null;
    this.scene.add(this.sky.mesh);
    this.sky.setSunDirection(SUN_DIR);

    // نصف الكرة: سماء رملية فوق، حجر ظليل تحت. يقوم مقام الإضاءة المخبوزة.
    // شدّتها منخفضة عمدًا: الضوء الشحيح هو ما يجعل عمود الشمس حدثًا.
    // اللون السفلي هو ما يضيء الظلال والوجوه المقلوبة. لا يُترك مظلمًا تمامًا:
    // «الأزقّة ضيقة ومظلّلة» لا سوداء — يجب أن يبقى الحجر مقروءًا في الظل.
    this.hemi = new THREE.HemisphereLight(FOG_COLOR, new THREE.Color(PALETTE.stone).multiplyScalar(0.42), 0.85);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(SUN_COLOR, 3.4);
    this.sun.position.copy(SUN_DIR).multiplyScalar(120);
    this.sun.castShadow = profile.shadows;
    this.configureSunShadow();
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.buildComposer();
    this.resize();
  }

  // ── ما بعد المعالجة ─────────────────────────────

  private buildComposer(): void {
    this.composer?.dispose();
    this.composer = null;
    this.bloom = null;
    this.grade = null;

    const c = new EffectComposer(this.renderer);
    c.addPass(new RenderPass(this.scene, this.camera));

    if (this.profile.bloom) {
      const b = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.42, // قوّة — خفيفة. التوهّج يخدم الذهبي لا يغرق المشهد.
        0.85, // نصف قطر
        0.86  // عتبة — لا يتوهّج إلا ما تجاوز الرمل سطوعًا
      );
      c.addPass(b);
      this.bloom = b;
    }

    c.addPass(new OutputPass());

    const g = new ShaderPass(GradeShader);
    g.renderToScreen = true;
    c.addPass(g);
    this.grade = g;

    this.composer = c;
  }

  applyProfile(p: QualityProfile): void {
    this.profile = p;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, p.pixelRatioCap));
    this.renderer.shadowMap.enabled = p.shadows;
    this.sun.castShadow = p.shadows;
    this.configureSunShadow();
    this.camera.far = p.viewDistance;
    this.camera.updateProjectionMatrix();
    this.buildComposer();
    this.resize();
  }

  private configureSunShadow(): void {
    const s = this.sun.shadow;
    s.mapSize.set(this.profile.shadowMapSize, this.profile.shadowMapSize);
    const cam = s.camera;
    // مساحة الظلال تغطّي القاعة كلها — العمارة هنا ضخمة (٣–٥ أضعاف البشر)
    cam.left = -95;
    cam.right = 95;
    cam.top = 95;
    cam.bottom = -95;
    cam.near = 1;
    cam.far = 340;
    cam.updateProjectionMatrix();
    s.bias = -0.0009;
    s.normalBias = 0.35;
    if (s.map) {
      s.map.dispose();
      s.map = null;
    }
  }

  /** الظلال تتبع اللاعب كي تبقى حادّة رغم اتّساع العالم. */
  followShadow(target: THREE.Vector3): void {
    this.sun.target.position.copy(target);
    this.sun.target.updateMatrixWorld();
    this.sun.position.copy(target).addScaledVector(SUN_DIR, 150);
  }

  /** صبغة الكَسْر: 0 عادي · 1 العالم بارد شاحب. */
  setKasrTint(v: number): void {
    if (this.grade) this.grade.uniforms['uKasr']!.value = v;
  }

  setFogDensity(v: number): void {
    const f = this.scene.fog;
    if (f instanceof THREE.FogExp2) f.density = v;
  }

  // ── الإطار ─────────────────────────────

  render(dt: number): void {
    this.elapsed += dt;
    if (this.grade) this.grade.uniforms['uTime']!.value = this.elapsed;
    this.sky.mesh.position.copy(this.camera.position);
    if (this.composer) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
  }

  resize(): void {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.composer?.setSize(w, h);
    this.bloom?.setSize(w, h);
  }

  dispose(): void {
    this.composer?.dispose();
    this.sky.dispose();
    this.renderer.dispose();
  }
}

export { SUN_DIR };
