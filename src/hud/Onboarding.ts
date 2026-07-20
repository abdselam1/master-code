/**
 * التعليم التدريجي — خطوةٌ خطوة، ولا تظهر التالية حتى ينفّذ اللاعب الحاليّة.
 * 🅳 الوكيل ٤
 *
 * لماذا الانتظار الفعلي؟ لأن الشرح المكتوب يُقرأ ولا يُتعلَّم. اللاعب لا يعرف
 * أنه يعرف حتى يمشي فعلًا. فكل خطوة تُغلَق بفعلٍ مقيس لا بزرّ «فهمت».
 * وللمستعجل زرُّ تخطٍّ ظاهر دائمًا — لا نحبس أحدًا في درس.
 */

import { el, setShown } from './theme';

export interface TeachSense {
  /** المسافة المقطوعة في هذا الإطار بالأمتار */
  movedM: number;
  /** تغيّر زاوية النظر في هذا الإطار بالرادِيان (مطلق) */
  turnedRad: number;
  /** سرعة اللاعب الأفقية م/ث */
  speed: number;
  /** مضغوط مفتاح الركض */
  hastened: boolean;
  /** المسافة إلى أقرب خَتْم، أو `null` إن لم يوجد */
  nearestKhatmM: number | null;
}

interface Step {
  id: string;
  /** نصّ الخطوة — ما بين نجمتين يصير مفتاحًا مطبوعًا */
  textAr: string;
  textTouchAr: string;
  /** تُتخطّى على الجوال (كالركض: لا مفتاح Shift في اليد) */
  skipOnTouch?: boolean;
  /** المقدار المطلوب لإتمامها */
  goal: number;
  /** كم أُنجز من الهدف في هذا الإطار */
  gain(s: TeachSense, dt: number): number;
  /** أو إتمام لحظي (بلوغ مسافة مثلًا) */
  done?(s: TeachSense): boolean;
}

const STEPS: Step[] = [
  {
    id: 'move',
    textAr: 'تحرّك بـ **W** **A** **S** **D**',
    textTouchAr: 'اسحب إصبعك في نصف الشاشة الأيسر لتمشي',
    goal: 3.2,
    gain: (s) => s.movedM,
  },
  {
    id: 'look',
    textAr: 'التفِت بالسهمين **←** **→** أو بسحب الفأرة',
    textTouchAr: 'اسحب في النصف الأيمن من الشاشة لتنظر حولك',
    goal: 1.3,
    gain: (s) => s.turnedRad,
  },
  {
    id: 'run',
    textAr: 'اركض بـ **Shift**',
    textTouchAr: '',
    skipOnTouch: true,
    goal: 0.9,
    gain: (s, dt) => (s.hastened && s.speed > 1.2 ? dt : 0),
  },
  {
    id: 'approach',
    textAr: 'اقترب من الخَتْم — السهم أعلى الشاشة يدلّك عليه',
    textTouchAr: 'اقترب من الخَتْم — السهم أعلى الشاشة يدلّك عليه',
    goal: 1,
    gain: () => 0,
    done: (s) => s.nearestKhatmM !== null && s.nearestKhatmM < 6,
  },
  {
    id: 'interact',
    textAr: 'تفاعل بـ **مسافة**',
    textTouchAr: 'اِنقُر نقرة واحدة لتتفاعل مع الخَتْم',
    goal: 1,
    gain: () => 0,
  },
];

const DONE_TEXT = 'تمّ. أنت الآن تعرف كيف تلعب — امْضِ إلى البوّابة.';
/** كم تبقى بطاقة «تمّ» قبل أن تذهب، بالثواني. */
const DONE_HOLD = 3.2;
/** أقلّ زمن تُعرض فيه الخطوة قبل أن يُقبَل إتمامها — كي تُقرأ. */
const MIN_READ = 0.7;
/** فاصل بين الخطوات كي تُرى الخضرة قبل النصّ التالي. */
const GAP = 0.55;

export interface Onboarding {
  root: HTMLElement;
  readonly active: boolean;
  start(): void;
  /** يُستدعى كل إطار. */
  update(dt: number, sense: TeachSense): void;
  /** رُصدت نيّة تفاعل — تُتمّ الخطوة الأخيرة. */
  noteInteract(): void;
  skip(): void;
  dispose(): void;
}

export interface OnboardingOpts {
  touch: boolean;
  /** انتهى التعليم أو تُخطّي — يُحفظ في `localStorage` */
  onFinish(): void;
}

/** يبني نصّ الخطوة: ما بين نجمتين يصير مفتاحًا مطبوعًا. */
function renderStepText(node: HTMLElement, text: string): void {
  node.textContent = '';
  const parts = text.split('**');
  parts.forEach((part, i) => {
    if (part === '') return;
    if (i % 2 === 1) node.appendChild(el('b', undefined, part));
    else node.appendChild(document.createTextNode(part));
  });
}

export function mountOnboarding(host: HTMLElement, opts: OnboardingOpts): Onboarding {
  const steps = STEPS.filter((s) => !(opts.touch && s.skipOnTouch));

  const root = el('aside', 'alw-panel alw-teach alw-hide');
  root.setAttribute('aria-live', 'polite');

  const label = el('div', 'alw-teach__step', '');
  const text = el('div', 'alw-teach__text', '');
  const bar = el('div', 'alw-teach__bar');
  const fill = el('div', 'alw-teach__fill');
  bar.appendChild(fill);

  const foot = el('div', 'alw-teach__foot');
  const dots = el('div', 'alw-teach__dots');
  for (let i = 0; i < steps.length; i++) dots.appendChild(el('i'));
  const skipBtn = el('button', 'alw-btn alw-btn--ghost', 'تخطَّ التعليم');
  skipBtn.type = 'button';
  foot.appendChild(dots);
  foot.appendChild(skipBtn);

  root.appendChild(label);
  root.appendChild(text);
  root.appendChild(bar);
  root.appendChild(foot);
  root.addEventListener('pointerdown', (ev) => ev.stopPropagation());
  host.appendChild(root);

  let index = -1;
  let progress = 0;
  let shownFor = 0;
  let gap = 0;
  let doneClock = 0;
  let running = false;
  let interactSeen = false;

  function paint(): void {
    const step = steps[index];
    if (!step) return;
    label.textContent = `الخطوة ${index + 1} من ${steps.length}`;
    renderStepText(text, opts.touch && step.textTouchAr ? step.textTouchAr : step.textAr);
    fill.style.width = '0%';
    root.classList.remove('alw-teach--done');
    Array.from(dots.children).forEach((d, i) => d.classList.toggle('on', i <= index));
  }

  function advance(): void {
    index++;
    progress = 0;
    shownFor = 0;
    interactSeen = false;
    if (index >= steps.length) {
      // بطاقة الختام
      label.textContent = 'انتهى التعليم';
      text.textContent = DONE_TEXT;
      fill.style.width = '100%';
      root.classList.add('alw-teach--done');
      Array.from(dots.children).forEach((d) => d.classList.add('on'));
      doneClock = DONE_HOLD;
      return;
    }
    paint();
  }

  function finish(): void {
    if (!running) return;
    running = false;
    setShown(root, false);
    opts.onFinish();
  }

  const api: Onboarding = {
    root,
    get active(): boolean {
      return running;
    },
    start(): void {
      if (running) return;
      running = true;
      index = -1;
      doneClock = 0;
      gap = 0;
      setShown(root, true);
      advance();
    },
    noteInteract(): void {
      interactSeen = true;
    },
    skip(): void {
      finish();
    },
    update(dt: number, sense: TeachSense): void {
      if (!running) return;

      if (doneClock > 0) {
        doneClock -= dt;
        if (doneClock <= 0) finish();
        return;
      }
      if (gap > 0) {
        gap -= dt;
        if (gap <= 0) advance();
        return;
      }

      const step = steps[index];
      if (!step) return;

      shownFor += dt;
      if (step.id === 'interact' && interactSeen) progress = step.goal;
      else if (step.done) progress = step.done(sense) ? step.goal : 0;
      else progress = Math.min(step.goal, progress + step.gain(sense, dt));

      fill.style.width = `${Math.round((progress / step.goal) * 100)}%`;

      if (progress >= step.goal && shownFor >= MIN_READ) {
        root.classList.add('alw-teach--done');
        gap = GAP;
      }
    },
    dispose(): void {
      running = false;
      root.remove();
    },
  };

  skipBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    api.skip();
  });

  return api;
}
