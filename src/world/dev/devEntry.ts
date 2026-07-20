/**
 * ⏳ **مؤقّت** — مدخل تجريبي للعالم وحده.
 * 🅰️ الوكيل ١
 *
 * لماذا ملف مستقلّ؟ لأن `src/main.ts` و`index.html` **ملك الوكيل ٥** ولا أعدّلهما.
 * هذا المدخل يفتح العالم وحده كي يُرى ويُصوَّر ويُختبر قبل أن تكتمل بقيّة الأنظمة.
 * يُحذف يوم يستدعي الوكيل ٥ `createWorld()` من التركيب الحقيقي.
 * (سُجّل الطلب في docs/REQUESTS.md)
 */

import { World } from '../World';
import { kahfAlSada } from '../gates/kahfAlSada';
import { mountTestPanel } from './TestPanel';
import { TempAudio } from './TempAudio';
import { mountHud } from '../../hud';

export async function bootWorldDev(canvas: HTMLCanvasElement, host: HTMLElement): Promise<World> {
  const world = new World(canvas);
  world.registerGate(kahfAlSada);

  const audio = new TempAudio();
  audio.attach(world.signals, () => world.scribe.position);

  await world.loadGate(kahfAlSada.id);
  world.start();
  mountTestPanel(world, host);
  // 🅳 الوكيل ٤ — الواجهة الموجِّهة (هدف، بوصلة، تعليم). لها حلقتها الخاصّة.
  mountHud(world, host);

  return world;
}

/** نقطة الدخول الفعلية للصفحة التجريبية. */
export async function main(): Promise<void> {
  const canvas = document.getElementById('alam');
  const host = document.getElementById('wajiha') ?? document.body;
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('لا لوحة رسم في الصفحة');
  }
  const world = await bootWorldDev(canvas, host);
  (window as unknown as { alwah?: World }).alwah = world;
}
