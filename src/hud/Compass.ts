/**
 * مؤشّر الاتجاه — سهمٌ يدور نحو الهدف، والمسافة بالأمتار تحته.
 * 🅳 الوكيل ٤
 *
 * هذا وحده يحلّ نصف مشكلة «لا أعرف إلى أين أذهب»: أينما التفت اللاعب
 * بقي السهم يشير إلى وجهته، وإن كانت خلف ظهره دار السهم إلى أسفل.
 * يسير أفقيًّا مع الزاوية ثم يلتصق بالحافّة — ولا يقترب من وسط الشاشة أبدًا.
 */

import type { Vec3 } from '@contracts';
import { el, setShown, toArabicDigits } from './theme';

/** نصف مجال الرؤية الأفقي تقريبًا — به يُترجَم الاتجاه إلى موضع على الشاشة. */
const HALF_FOV = 0.62;
/** أقصى إزاحة أفقية عن المنتصف بالنسبة المئوية — الحافّة لا الوسط. */
const MAX_OFFSET = 42;

export interface Compass {
  root: HTMLElement;
  /** يُحدَّث كل إطار: موضع اللاعب، زاوية نظره، موضع الهدف. */
  aim(playerAt: Vec3, yaw: number, targetAt: Vec3 | null): void;
  show(shown: boolean): void;
  dispose(): void;
}

/**
 * زاوية الهدف عن اتجاه النظر بالرادِيان.
 * صفر = أمامك · موجب = يمينك · ‏±π = خلفك.
 * اصطلاح الاتجاه مأخوذ من `Scribe.step`: الأمام (−sin yaw, −cos yaw).
 */
export function bearing(playerAt: Vec3, yaw: number, targetAt: Vec3): number {
  const dx = targetAt.x - playerAt.x;
  const dz = targetAt.z - playerAt.z;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const fwd = -dx * sin - dz * cos;
  const rgt = dx * cos - dz * sin;
  return Math.atan2(rgt, fwd);
}

export function planarDistance(a: Vec3, b: Vec3): number {
  return Math.hypot(b.x - a.x, b.z - a.z);
}

export function mountCompass(host: HTMLElement): Compass {
  const root = el('div', 'alw-compass alw-hide');
  const arrow = el('div', 'alw-compass__arrow', '▲');
  const dist = el('div', 'alw-compass__dist', '');
  root.appendChild(arrow);
  root.appendChild(dist);
  host.appendChild(root);

  let lastText = '';

  return {
    root,
    aim(playerAt: Vec3, yaw: number, targetAt: Vec3 | null): void {
      if (!targetAt) {
        setShown(root, false);
        return;
      }
      setShown(root, true);

      const ang = bearing(playerAt, yaw, targetAt);
      const t = Math.max(-1, Math.min(1, ang / HALF_FOV));
      root.style.left = `${50 + t * MAX_OFFSET}%`;
      arrow.style.transform = `rotate(${(ang * 180) / Math.PI}deg)`;

      const m = Math.round(planarDistance(playerAt, targetAt));
      const text = `${toArabicDigits(m)} م`;
      if (text !== lastText) {
        lastText = text;
        dist.textContent = text;
      }
    },
    show(shown: boolean): void {
      setShown(root, shown);
    },
    dispose(): void {
      root.remove();
    },
  };
}
