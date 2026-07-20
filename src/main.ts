/**
 * الأَلْواح — نقطة الدخول والتركيب.
 *
 * هذا الملف هو **خريطة اللعبة**: من هنا وحده تُركَّب الأنظمة بالترتيب.
 * كان هيكلًا فارغًا لا يشغّل شيئًا، فكانت اللعبة لا تعمل إلّا على الصفحة
 * التجريبية `world-dev.html` — وهو ما جعلها تبدو للاعب صامتة لا تُفهم.
 *
 * ما يُركَّب اليوم:
 *   ١) العالم والمحرّك ومنطقة «كهف الصَّدى»   (الوكيل ١ و٢)
 *   ٢) الصوت المؤقّت                          (الوكيل ١)
 *   ٣) الواجهة الموجِّهة: هدف وبوصلة وتعليم    (الوكيل ٤)
 *
 * وما لم يُركَّب بعد: اللسان (٢) والمنهج (٣) والقتال (٤) واللوح (٥).
 */

import { World } from './world/World';
import { kahfAlSada } from './world/gates/kahfAlSada';
import { TempAudio } from './world/dev/TempAudio';
import { mountHud } from './hud';

/** يُخفي شاشة التحميل البدائية التي في `index.html`. */
function hideLoader(): void {
  const el = document.getElementById('tahmil');
  if (!el) return;
  el.classList.add('ghab');
  // يُزال بعد انتهاء الانتقال حتى لا يبقى في الشجرة يلتقط النقرات
  window.setTimeout(() => el.remove(), 500);
}

/** رسالة صريحة بدل شاشة زرقاء صامتة حين يفشل الإقلاع. */
function showFailure(message: string): void {
  const el = document.getElementById('tahmil');
  if (!el) return;
  el.innerHTML = '';
  const p = document.createElement('p');
  p.textContent = 'تعذّر أن يستيقظ اللوح.';
  const s = document.createElement('small');
  s.textContent = message;
  el.append(p, s);
}

async function boot(): Promise<void> {
  const canvas = document.getElementById('alam');
  const host = document.getElementById('wajiha') ?? document.body;
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('لا لوحة رسم في الصفحة');
  }

  const world = new World(canvas);
  world.registerGate(kahfAlSada);

  const audio = new TempAudio();
  audio.attach(world.signals, () => world.scribe.position);

  await world.loadGate(kahfAlSada.id);
  world.start();

  // الواجهة الموجِّهة: بلا هذه لا يعرف اللاعب أين هو ولا ما المطلوب منه
  mountHud(world, host);

  hideLoader();

  // مقبض للتصحيح من وحدة التحكّم — في التطوير وحده
  if (import.meta.env.DEV) {
    (window as unknown as { alwah?: World }).alwah = world;
  }
}

void boot().catch((err: unknown) => {
  console.error('[الألواح] فشل الإقلاع', err);
  showFailure(err instanceof Error ? err.message : String(err));
});
