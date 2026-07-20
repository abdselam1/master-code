/**
 * المواد المشتركة — قليلة ومتقنة، تُركَّب بذكاء.
 * 🅰️ الوكيل ١
 *
 * قاعدة الأداء: كل ما يمكن أن يشترك في مادة واحدة يشترك فيها.
 * التنويع يأتي من ألوان الرؤوس المخبوزة في الشكل، لا من مواد جديدة.
 */

import * as THREE from 'three';
import { PALETTE } from './palette';

export class Materials {
  /** الحجر المشقوق المرصوف جافًّا — أساس عمارة شنقيط كلها */
  readonly stone = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.97,
    metalness: 0,
    flatShading: true,
    dithering: true,
  });

  /** خشب النخل — الجذوع الحاملة للأسقف والأبواب */
  readonly wood = new THREE.MeshStandardMaterial({
    color: PALETTE.palmWood,
    vertexColors: true,
    roughness: 0.9,
    metalness: 0,
    flatShading: true,
  });

  /** السعف */
  readonly frond = new THREE.MeshStandardMaterial({
    color: PALETTE.palmFrond,
    vertexColors: true,
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide,
    flatShading: true,
  });

  /** وهج النقش — اللون البطل. يتوهّج فوق العتبة فيلتقطه التوهّج. */
  readonly glow = new THREE.MeshBasicMaterial({
    color: new THREE.Color(PALETTE.glow).multiplyScalar(2.6),
    toneMapped: false,
    fog: true,
  });

  /** وهج خافت — الأختام النائمة */
  readonly emberGlow = new THREE.MeshBasicMaterial({
    color: new THREE.Color(PALETTE.glow).multiplyScalar(0.75),
    toneMapped: false,
    fog: true,
  });

  /** الخَلَل — بارد مطفأ، نقيض الوهج تمامًا */
  readonly khalal = new THREE.MeshBasicMaterial({
    color: new THREE.Color(PALETTE.khalal).multiplyScalar(1.4),
    toneMapped: false,
    fog: true,
  });

  /** عمود الضوء النافذ من السقف المنهار */
  readonly shaft = new THREE.MeshBasicMaterial({
    color: new THREE.Color(PALETTE.sand),
    transparent: true,
    opacity: 0.085,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
    fog: false,
  });

  dispose(): void {
    this.stone.dispose();
    this.wood.dispose();
    this.frond.dispose();
    this.glow.dispose();
    this.emberGlow.dispose();
    this.khalal.dispose();
    this.shaft.dispose();
  }
}
