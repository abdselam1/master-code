/**
 * اللباس — الدرّاعة الشنقيطية والعمامة واللثام.
 * 🅰️ الوكيل ١
 *
 * الضوابط التي لا تُخترق:
 *  · **بلا ملامح وجه** إطلاقًا. ما بين العمامة واللثام ظلٌّ لا وجه.
 *  · الدرّاعة واسعة تخفي القوام كلَّه — لا يُبرَز جسد.
 *  · الألوان من `PALETTE` وحدها (تأتي في المواد الممرَّرة).
 *
 * كل قماش هنا يحمل السمة `aCloth`، فيتموّج في الشادر بلا حساب على المعالج.
 */

import * as THREE from 'three';
import { bakeClothWeight, ClothStrand } from './cloth';
import { P, ROBE_PROFILE } from './proportions';
import { GeoLedger, type Rig } from './skeleton';

export interface GarmentResult {
  /** ذيل اللثام — يتأخّر عن حركة الرأس */
  tail: ClothStrand;
  geometries: THREE.BufferGeometry[];
  triangles: number;
}

/**
 * يُلبس الهيكل. الدرّاعة تتعلّق بأسفل الظهر لا بالحوض، فتتبع ميل الجذع
 * ولا تدور مع الساقين — وهذا ما يجعلها تبدو معلَّقة على البدن لا مرسومة عليه.
 */
export function buildGarment(
  rig: Rig,
  cloth: THREE.MeshStandardMaterial,
  shade: THREE.MeshStandardMaterial
): GarmentResult {
  const led = new GeoLedger();

  // ارتفاعا المفصلين في العالم — مرجعا كل الإزاحات
  const torsoY = P.hipY + P.torsoOff;
  const chestY = torsoY + P.chestOff;

  // ── ١) الدرّاعة ───────────────────────────
  // ثوب واحد مُدار (lathe) من الذيل إلى الياقة. الأوزان مخبوزة بارتفاع
  // العالم مباشرة، ثم تُزاح الشبكة إلى فضاء أسفل الظهر.
  const profile = ROBE_PROFILE.map(([r, y]) => new THREE.Vector2(r, y));
  const robeGeo = led.keep(new THREE.LatheGeometry(profile, 14));
  bakeClothWeight(robeGeo, P.robeTop, P.robeTop - P.robeHem, 2);
  const robe = new THREE.Mesh(robeGeo, cloth);
  robe.position.y = -torsoY;
  robe.castShadow = true;
  rig.torso.add(robe);

  // غطاء الكتف — يسدّ فوّهة الدرّاعة عند الياقة فلا يُرى جوفها
  const yokeGeo = led.keep(new THREE.CylinderGeometry(0.115, 0.222, 0.15, 12, 1, false));
  bakeClothWeight(yokeGeo, 0.075, 0.4, 3);
  const yoke = new THREE.Mesh(yokeGeo, cloth);
  yoke.position.y = 1.49 - chestY;
  yoke.castShadow = true;
  rig.chest.add(yoke);

  // ── ٢) الكمّان الواسعان ───────────────────
  // يتعلّقان بالكتف فيتأرجحان مع العضد، والذراع تسبح داخلهما
  const SLEEVE_H = 0.6;
  for (const side of [rig.left, rig.right]) {
    const geo = led.keep(new THREE.CylinderGeometry(0.15, 0.235, SLEEVE_H, 8, 3, true));
    bakeClothWeight(geo, SLEEVE_H / 2, SLEEVE_H, 2);
    const sleeve = new THREE.Mesh(geo, cloth);
    sleeve.position.y = 0.05 - SLEEVE_H / 2;
    sleeve.scale.z = 1.12; // الكمّ يتدلّى أعمق ممّا يتّسع جانبًا
    sleeve.castShadow = true;
    side.shoulder.add(sleeve);
  }

  // ── ٣) العمامة ───────────────────────────
  // قلنسوة تغطّي القمّة، ولفّة حولها
  const crownGeo = led.keep(
    new THREE.SphereGeometry(P.headR + 0.016, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.56)
  );
  bakeClothWeight(crownGeo, P.headR, 0.4, 3);
  const crown = new THREE.Mesh(crownGeo, cloth);
  crown.position.y = 0.012;
  crown.scale.set(1, 1.05, 0.98);
  crown.castShadow = true;
  rig.head.add(crown);

  const wrapGeo = led.keep(new THREE.TorusGeometry(P.headR + 0.012, 0.046, 6, 14));
  bakeClothWeight(wrapGeo, 0.046, 0.35, 2);
  const wrap = new THREE.Mesh(wrapGeo, cloth);
  wrap.rotation.x = Math.PI / 2;
  wrap.position.y = 0.055;
  wrap.castShadow = true;
  rig.head.add(wrap);

  // ── ٤) اللثام ────────────────────────────
  // شريط يلفّ أسفل الرأس فيغطّي الأنف والفم والذقن.
  // ما فوقه إلى العمامة ظلٌّ خالص — **لا عين تُرسم هناك ولا تُلمَّح**.
  const lithamGeo = led.keep(
    new THREE.SphereGeometry(P.headR + 0.011, 12, 4, 0, Math.PI * 2, 1.02, 1.3)
  );
  bakeClothWeight(lithamGeo, -P.headR * 0.2, 0.5, 2);
  const litham = new THREE.Mesh(lithamGeo, cloth);
  litham.scale.set(1, 1.06, 0.97);
  rig.head.add(litham);

  // حاشية الظلّ بين العمامة واللثام — تعمّق العتمة حيث يُتوقّع الوجه،
  // وهي سطح أملس بلا أيّ ملمح.
  const browGeo = led.keep(
    new THREE.SphereGeometry(P.headR + 0.004, 12, 3, 0, Math.PI * 2, 0.72, 0.34)
  );
  const brow = new THREE.Mesh(browGeo, shade);
  rig.head.add(brow);

  // ── ٥) ذيل اللثام ────────────────────────
  // خمس حلقات نابضة تتدلّى من الصدغ الأيسر إلى الظهر.
  // تأخّرها عن الرأس هو ما يوحي بأن هذا كائن يمشي لا دمية تنزلق.
  const tail = new ClothStrand(5, 0.15, (i, len) => {
    const w = 0.175 - i * 0.022;
    const geo = led.keep(new THREE.PlaneGeometry(w, len, 1, 2));
    bakeClothWeight(geo, len / 2, len * 3, 1);
    const panel = new THREE.Mesh(geo, cloth);
    panel.position.y = -len / 2;
    // انفتال خفيف يزداد نزولًا — القماش لا يبقى مستويًا
    panel.rotation.y = i * 0.16;
    return panel;
  });
  tail.root.position.set(0.055, 0.02, -0.085);
  rig.head.add(tail.root);

  return { tail, geometries: led.list, triangles: led.triangles };
}
