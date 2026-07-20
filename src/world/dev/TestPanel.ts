/**
 * ⏳ **مؤقّتة** — لوحة اختبار مُنفِّذ الآثار (المهمة ٢).
 * 🅰️ الوكيل ١
 *
 * تُطلق `WorldEffect[]` **وهمية** بيدي، بلا أي نظام آخر. هذا هو المطلوب
 * حرفيًا: «اصنع لوحة اختبار (زر مؤقّت) تطلق آثارًا وهمية».
 * تُحذف يوم تصل الواجهة الحقيقية من الوكيل ٥.
 *
 * ⚠️ لا تقرأ أحداث لوحة المفاتيح — أزرار فقط. شرط جاهزية الواقع الافتراضي محفوظ.
 */

import type { WorldEffect } from '@contracts';
import type { World } from '../World';

interface Button {
  label: string;
  hint: string;
  run(world: World): void;
}

/**
 * **اللحظة.** اثنا عشر عمودًا حجريًا تتصاعد من الرمل واحدًا تلو الآخر.
 * صفٌّ واحد أمام عيني اللاعب مباشرة كي يرى التتابع من اليمين إلى اليسار،
 * فيفهم بعينه معنى «مرّة بعد مرّة» قبل أن يسمع الكلمة.
 */
function twelvePillars(): WorldEffect[] {
  const fx: WorldEffect[] = [];
  const count = 12;
  for (let i = 0; i < count; i++) {
    const x = 17.5 - (i / (count - 1)) * 35;
    fx.push({
      t: 'place',
      what: 'amood',
      at: { x, y: 0, z: 24 },
      id: `tajriba-amood-${i}`,
      meta: { height: 6.4 + (i % 3) * 0.9, width: 1.5, seed: 900 + i * 7, inscribed: i % 3 === 0 },
    });
  }
  return fx;
}

/** حلقة داخل حلقة: شبكة ٥×٥. */
function grid(): WorldEffect[] {
  const fx: WorldEffect[] = [];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      fx.push({
        t: 'place',
        what: 'hajar',
        at: { x: -8 + c * 4, y: 0, z: 30 - r * 4 },
        id: `tajriba-shabaka-${r}-${c}`,
        meta: { size: 1.5 + ((r + c) % 3) * 0.35, seed: 500 + r * 11 + c },
      });
    }
  }
  return fx;
}

/** تشكيل الأرض: تلّة تُبنى على مراحل ثم يُغرَس فوقها نخيل. */
function raiseGround(): WorldEffect[] {
  const fx: WorldEffect[] = [];
  for (let i = 0; i < 8; i++) {
    fx.push({ t: 'shape', kind: 'raise', at: { x: -16, y: 0, z: 12 }, radius: 15 - i * 1.3, amount: 0.85 });
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    fx.push({
      t: 'place', what: 'shajara',
      at: { x: -16 + Math.cos(a) * 5.5, y: 0, z: 12 + Math.sin(a) * 5.5 },
      id: `tajriba-nakhla-${i}`,
      meta: { height: 7.5 + i * 0.45, seed: 3400 + i },
    });
  }
  fx.push({ t: 'emit', fx: 'sharar', at: { x: -16, y: 4, z: 12 }, meta: { amount: 2 } });
  return fx;
}

/** جسر يُمدّ لوحًا لوحًا. */
function bridge(): WorldEffect[] {
  const fx: WorldEffect[] = [];
  for (let i = 0; i < 10; i++) {
    fx.push({
      t: 'place', what: 'jisr',
      at: { x: 18, y: 0, z: 30 - i * 3.6 },
      id: `tajriba-jisr-${i}`,
      meta: { length: 3.4, width: 3, seed: 2200 + i },
    });
  }
  return fx;
}

/** ضوء يمشي في القاعة — اختبار أثر `light`. */
function walkingLight(): WorldEffect[] {
  const fx: WorldEffect[] = [];
  for (let i = 0; i < 9; i++) {
    fx.push({ t: 'light', at: { x: 0, y: 1.4, z: 30 - i * 8 }, radius: 13, ms: 1300 });
  }
  return fx;
}

/** الحلقة الهاربة: خمسة آلاف أثر. يجب ألّا يتجمّد المتصفح أبدًا. */
function runaway(): WorldEffect[] {
  const fx: WorldEffect[] = [];
  for (let i = 0; i < 5000; i++) {
    fx.push({
      t: 'place', what: 'hajar',
      at: { x: (i % 40) - 20, y: 0, z: 34 - Math.floor(i / 40) * 2 },
      id: `hārib-${i}`,
      meta: { size: 1.1, seed: i },
    });
  }
  return fx;
}

const BUTTONS: Button[] = [
  {
    label: '⬛ اثنا عشر عمودًا',
    hint: 'تتصاعد من الرمل واحدًا تلو الآخر',
    run: (w) => void w.runEffects(twelvePillars()),
  },
  { label: '▦ شبكة ٥×٥', hint: 'حلقة داخل حلقة', run: (w) => void w.runEffects(grid()) },
  { label: '⛰ ارفع الأرض', hint: 'تشكيل التضاريس ثم غرس', run: (w) => void w.runEffects(raiseGround()) },
  { label: '▬ امدد جسرًا', hint: 'لوحًا بعد لوح', run: (w) => void w.runEffects(bridge()) },
  { label: '✦ ضوء يمشي', hint: 'أثر الضوء المؤقّت', run: (w) => void w.runEffects(walkingLight()) },
  {
    label: '⌾ افتح البوّابة',
    hint: 'المصراعان يهبطان والخَتْم يستيقظ',
    run: (w) => void w.runEffects([
      { t: 'speak', textAr: 'الخَتْم يعرف اسمه الآن.' },
      { t: 'open', id: 'bab.ism' },
      { t: 'emit', fx: 'sharar', at: { x: 0, y: 6, z: -48 }, meta: { amount: 2.5 } },
    ]),
  },
  {
    label: '☄ حلقة هاربة (٥٠٠٠)',
    hint: 'الحماية: ٢٠٠ ثم توقّف',
    run: (w) => void w.runEffects(runaway()),
  },
  { label: '■ أوقِف', hint: 'إلغاء الدفعة الجارية', run: (w) => w.runner.abort() },
  { label: '↺ رجوع', hint: 'المنطقة كما كانت', run: (w) => w.resetGate() },
];

export function mountTestPanel(world: World, host: HTMLElement): () => void {
  const box = document.createElement('div');
  box.dir = 'rtl';
  box.style.cssText = [
    'position:fixed', 'inset-inline-end:14px', 'inset-block-start:14px', 'z-index:40',
    'display:flex', 'flex-direction:column', 'gap:5px', 'width:200px',
    'font:13px/1.5 system-ui,sans-serif', 'color:#F3E3C6',
    'background:rgba(20,13,8,.62)', 'backdrop-filter:blur(7px)',
    'border:1px solid rgba(246,196,83,.22)', 'border-radius:10px', 'padding:10px',
    'user-select:none',
  ].join(';');

  const title = document.createElement('div');
  title.textContent = 'لوحة اختبار مؤقّتة';
  title.style.cssText = 'font-size:11px;opacity:.55;letter-spacing:.5px;margin-bottom:2px';
  box.appendChild(title);

  for (const b of BUTTONS) {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = b.label;
    el.title = b.hint;
    el.style.cssText = [
      'all:unset', 'cursor:pointer', 'padding:7px 9px', 'border-radius:7px',
      'background:rgba(246,196,83,.09)', 'border:1px solid rgba(246,196,83,.16)',
      'text-align:start', 'transition:background .12s',
    ].join(';');
    el.addEventListener('pointerenter', () => { el.style.background = 'rgba(246,196,83,.2)'; });
    el.addEventListener('pointerleave', () => { el.style.background = 'rgba(246,196,83,.09)'; });
    el.addEventListener('click', (ev) => {
      ev.stopPropagation();
      b.run(world);
    });
    // اللوحة لا تسرق النظر من المشهد
    el.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    box.appendChild(el);
  }

  const status = document.createElement('div');
  status.style.cssText = 'font-size:11px;opacity:.62;min-height:2.6em;margin-top:3px';
  status.textContent = 'اسحب بالفأرة للنظر · WASD للمشي';
  box.appendChild(status);

  const offStart = world.signals.on('effects.batchStart', (s) => {
    status.textContent = `دفعة: ${s.count} أثرًا…`;
  });
  const offEnd = world.signals.on('effects.batchEnd', (s) => {
    status.textContent = s.aborted ? `أُوقفت بعد ${s.executed}` : `تمّ ${s.executed} أثرًا`;
  });
  const offRun = world.signals.on('effects.runaway', (s) => {
    status.textContent = `لا نهاية لها: ${s.produced} أثرًا. نُفِّذ ${s.executed} وأُمسك العالم.`;
  });
  const offSpeak = world.signals.on('speak', (s) => {
    status.textContent = s.textAr;
  });

  host.appendChild(box);
  return () => {
    offStart();
    offEnd();
    offRun();
    offSpeak();
    box.remove();
  };
}
