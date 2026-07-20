/**
 * هيئة النَّاقِش.
 * 🅰️ **الوكيل ١ يملك هذا الملف** (ومجلّد `src/player/body/` كلّه).
 *
 * الحالة الآن: هيئة مؤقّتة من كتل هندسية — وهي سبب شكوى «تبدو كقطعة شطرنج».
 * المطلوب: بدن آدمي حقيقي بأطراف وهيكل ومشية.
 *
 * الضوابط التي لا تتغيّر:
 *  · درّاعة شنقيطية واسعة تخفي القوام، ولثام يغطّي الوجه.
 *  · **بلا ملامح وجه** — لا عينان ولا فم.
 *  · المقياس واقعي: الطول ١٫٧٥ م، وارتفاع العين ١٫٦ م.
 */

import * as THREE from 'three';
import { PALETTE } from '../../render/palette';
import type { BodyState, PlayerBody } from '../seams';

const EYE_HEIGHT = 1.6;

export class NaqishBody implements PlayerBody {
  readonly object = new THREE.Group();

  private readonly cloth: THREE.MeshStandardMaterial;
  private readonly dark: THREE.MeshStandardMaterial;
  private bobPhase = 0;
  private bobY = 0;

  constructor() {
    this.object.name = 'naqish';

    this.cloth = new THREE.MeshStandardMaterial({
      color: new THREE.Color(PALETTE.sand).lerp(new THREE.Color(0xffffff), 0.28),
      roughness: 0.95,
      metalness: 0,
      flatShading: true,
    });
    this.dark = new THREE.MeshStandardMaterial({
      color: new THREE.Color(PALETTE.stoneShadow).multiplyScalar(0.85),
      roughness: 1,
      metalness: 0,
      flatShading: true,
    });

    this.build();
  }

  update(state: BodyState, dt: number): void {
    // تمايل مشي بدائي — يستبدله الوكيل ١ بمشية حقيقية على هيكل
    if (state.speed > 0.25) {
      this.bobPhase += state.speed * dt * 2.4;
      this.bobY = Math.abs(Math.sin(this.bobPhase)) * 0.035;
    } else {
      this.bobY += (0 - this.bobY) * Math.min(1, 8 * dt);
    }
    this.object.position.y = this.bobY;
  }

  eyeHeight(): number {
    return EYE_HEIGHT + this.bobY;
  }

  dispose(): void {
    this.object.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    this.cloth.dispose();
    this.dark.dispose();
  }

  private build(): void {
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.62, 1.36, 9, 1), this.cloth);
    robe.position.y = 0.68;
    robe.castShadow = true;
    this.object.add(robe);

    const shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.34, 9), this.cloth);
    shoulders.position.y = 1.42;
    shoulders.castShadow = true;
    this.object.add(shoulders);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), this.dark);
    head.position.y = 1.66;
    head.castShadow = true;
    this.object.add(head);

    const turban = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.075, 6, 12), this.cloth);
    turban.rotation.x = Math.PI / 2;
    turban.position.y = 1.72;
    turban.castShadow = true;
    this.object.add(turban);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, 0.03), this.cloth);
    tail.position.set(0.1, 1.36, 0.16);
    tail.rotation.z = 0.18;
    tail.castShadow = true;
    this.object.add(tail);
  }
}

export { EYE_HEIGHT };
