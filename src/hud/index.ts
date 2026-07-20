/**
 * الواجهة الموجِّهة — كل ما يجعل اللعبة مفهومة.
 * 🅳 الوكيل ٤ — الوضوح والتعليم
 *
 * الشكوى التي وُلد منها هذا المجلّد حرفيًّا: «اللعبة غير مفهومة، لا أعرف كيف
 * ألعبها». فُتحت اللعبة على قاعة مظلمة وشخصية تمشي، بلا هدف ولا تلميح.
 * فهذه سبع قطع تجيب سبعة أسئلة يسألها اللاعب في أوّل دقيقتين:
 *
 *   ما هذه اللعبة؟        → شاشة البداية
 *   كيف أتحكّم؟           → لوحة المفاتيح (H)
 *   ماذا أفعل الآن؟        → شريط الهدف
 *   إلى أين أذهب؟          → البوصلة والمسافة
 *   ماذا أفعل هنا؟         → تلميح التفاعل
 *   كيف أبدأ أصلًا؟        → التعليم التدريجي
 *   من يكلّمني؟            → سطر الحوار
 *
 * ⚠️ حدود الملكيّة: هذا المجلّد كلّه ملكي. لا أعدّل `src/player/**` ولا
 * `World.ts` ولا `src/ui/**` (ملك الوكيل ٥). أقرأ من العالم فقط:
 * `bus` و`signals` و`snapshot()` و`scribe` و`input` — قراءةً لا كتابة.
 */

import type { Vec3 } from '@contracts';
import type { World } from '../world/World';
import { el, injectStyle, setShown } from './theme';
import { readBindings, subscribeLookState, type BindingRow } from './bindings';
import { loadHudState, saveHudState, clearHudState } from './store';
import { objectivesFor, OBJECTIVE_DONE, INTERACTABLE_LABELS, INTERACT_RANGE, type Objective } from './objectives';
import { mountStartScreen } from './StartScreen';
import { mountControlsPanel } from './ControlsPanel';
import { mountObjectiveBar } from './ObjectiveBar';
import { mountCompass, planarDistance } from './Compass';
import { mountInteractPrompt } from './InteractPrompt';
import { mountSpeakLine } from './SpeakLine';
import { mountOnboarding, type TeachSense } from './Onboarding';
import { attachHudKeys } from './hudKeys';

export interface HudHandle {
  /** يُستدعى كل إطار بفارق الزمن بالثواني. اختياري: للواجهة حلقتها الخاصّة. */
  update(dt: number): void;
  dispose(): void;
}

/** كل كم ثانية تُقرأ لقطة العالم — بناء اللقطة يمرّ على كل الكيانات، فلا نُلحّ. */
const SNAPSHOT_EVERY = 0.16;
/** كم يمكث اللاعب عند الهدف قبل أن ينتقل الشريط إلى الهدف التالي. */
const DWELL_TO_ADVANCE = 3.5;

/**
 * اكتشاف اللمس — **باللمس لا بعرض الشاشة**: حاسوب لوحي عريض يستحقّ تعليمات
 * اللمس، وهاتفٌ موصول بلوحة مفاتيح يستحقّ الجدول. ويُصحَّح الظنّ عند أوّل لمسة.
 */
function detectTouch(): boolean {
  try {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches === true;
    const noHover = window.matchMedia?.('(hover: none)').matches === true;
    const points = typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 0;
    return points && (coarse || noHover);
  } catch {
    return false;
  }
}

/** اسم مفتاح التفاعل كما يُطبع — من خريطة الوكيل ٣ إن توفّرت. */
function interactKeyLabel(rows: BindingRow[]): string {
  const row = rows.find((r) => r.labelAr.includes('تفاعل'));
  return row?.keys[0] ?? 'مسافة';
}

export function mountHud(world: World, host: HTMLElement): HudHandle {
  const dropStyle = injectStyle();

  const root = el('div', 'alw-root');
  root.dir = 'rtl';
  root.lang = 'ar';
  host.appendChild(root);

  let touch = detectTouch();
  const rows = readBindings(world);
  const saved = loadHudState();

  // ── القطع ─────────────────────────────
  const goal = mountObjectiveBar(root);
  const compass = mountCompass(root);
  const speak = mountSpeakLine(root);

  const prompt = mountInteractPrompt(root, {
    touch,
    keyLabel: interactKeyLabel(rows),
    onTap: () => {
      // زرّ اللمس يبثّ نيّة لعب حقيقية عبر الموجّه — لا يقلّد لوحة مفاتيح
      world.input.push({ i: 'interact' });
      onInteract();
    },
  });

  const teach = mountOnboarding(root, {
    touch,
    onFinish: () => {
      saveHudState({ taught: true });
      refreshVisibility();
    },
  });

  const panel = mountControlsPanel(root, {
    rows,
    touch,
    onOpen: () => {
      // بلا تحرير المؤشّر لا تُنقر أزرار اللوحة أصلًا
      world.input.releaseLook();
      refreshVisibility();
    },
    onClose: () => {
      if (!touch && !start.isOpen) world.input.requestLook();
      refreshVisibility();
    },
    onReplayTeaching: () => {
      clearHudState();
      saveHudState({ started: true, taught: false });
      teach.start();
      refreshVisibility();
    },
  });

  const start = mountStartScreen(root, {
    rows,
    touch,
    returning: saved.started,
    onStart: () => {
      saveHudState({ started: true });
      if (!touch) world.input.requestLook();
      if (!loadHudState().taught) teach.start();
      refreshVisibility();
    },
  });

  // زرّ الشرح الدائم — الطريق الوحيد إلى اللوحة على الجوال
  const helpBtn = el('button', 'alw-btn alw-help', '؟');
  helpBtn.type = 'button';
  helpBtn.title = 'كيف تلعب (H)';
  helpBtn.setAttribute('aria-label', 'كيف تلعب');
  helpBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    panel.toggle();
  });
  root.appendChild(helpBtn);

  // تلميح استئناف النظر بعد أن يفكّ Escape قفل المؤشّر
  const resume = el('div', 'alw-panel alw-resume alw-hide');
  resume.appendChild(el('span', undefined, 'تحرّر المؤشّر.'));
  const resumeBtn = el('button', 'alw-btn alw-btn--ghost', 'استأنف النظر');
  resumeBtn.type = 'button';
  resumeBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    world.input.requestLook();
    refreshVisibility();
  });
  resume.appendChild(resumeBtn);
  root.appendChild(resume);

  // ── حالة الأهداف ─────────────────────────────
  let gateId = safeGateId(world);
  let chain: Objective[] = objectivesFor(gateId);
  let objIndex = 0;
  let dwell = 0;
  let interactedHere = false;
  let finished = false;

  function currentObjective(): Objective | null {
    if (finished) return null;
    return chain[objIndex] ?? null;
  }

  function applyObjectiveText(): void {
    const obj = currentObjective();
    goal.set(obj ? obj.textAr : OBJECTIVE_DONE);
  }

  function advanceObjective(): void {
    dwell = 0;
    interactedHere = false;
    if (objIndex < chain.length - 1) objIndex++;
    else finished = true;
    applyObjectiveText();
  }

  applyObjectiveText();

  // ── الاشتراكات ─────────────────────────────
  const offs: Array<() => void> = [];

  offs.push(
    world.bus.on('gate.opened', (ev) => {
      if (ev.gateId === gateId) return;
      gateId = ev.gateId;
      chain = objectivesFor(gateId);
      objIndex = 0;
      finished = false;
      dwell = 0;
      applyObjectiveText();
    })
  );
  offs.push(world.bus.on('puzzle.solved', () => advanceObjective()));
  offs.push(
    world.bus.on('gate.completed', () => {
      finished = true;
      applyObjectiveText();
    })
  );
  offs.push(world.signals.on('speak', (s) => speak.say(s.textAr, s.speaker)));

  let looking = false;
  offs.push(
    subscribeLookState(world, (v) => {
      looking = v;
      refreshVisibility();
    })
  );

  function onInteract(): void {
    interactedHere = true;
    teach.noteInteract();
  }

  offs.push(
    attachHudKeys({
      toggleHelp: () => {
        if (start.isOpen) return;
        panel.toggle();
      },
      closePanels: () => panel.close(),
      interactSeen: () => onInteract(),
    })
  );

  // أوّل لمسة تصحّح الظنّ: هذا جهاز لمس فعلًا
  const onFirstTouch = (ev: Event): void => {
    const t = ev as { pointerType?: unknown };
    if (t.pointerType !== 'touch' || touch) return;
    touch = true;
    panel.refresh(rows, true);
  };
  window.addEventListener('pointerdown', onFirstTouch, { passive: true });
  offs.push(() => window.removeEventListener('pointerdown', onFirstTouch));

  // ── ما يُقرأ من العالم بتباطؤ ─────────────────
  let snapClock = SNAPSHOT_EVERY;
  let targetAt: Vec3 | null = null;
  let nearestKhatmM: number | null = null;
  let promptLabel: string | null = null;

  function pollWorld(): void {
    let snap;
    try {
      snap = world.snapshot();
    } catch {
      return;
    }
    const me = snap.playerAt;

    const obj = currentObjective();
    targetAt = obj ? obj.fallbackAt : null;
    nearestKhatmM = null;
    let bestPrompt: { label: string; d: number } | null = null;

    for (const e of snap.entities) {
      if (obj && e.id === obj.targetId) targetAt = e.at;

      const d = planarDistance(me, e.at);
      if (e.kind === 'khatm' && (nearestKhatmM === null || d < nearestKhatmM)) nearestKhatmM = d;

      const range = INTERACT_RANGE[e.kind];
      const label = INTERACTABLE_LABELS[e.kind];
      if (range !== undefined && label !== undefined && d < range) {
        if (!bestPrompt || d < bestPrompt.d) bestPrompt = { label, d };
      }
    }

    promptLabel = bestPrompt ? bestPrompt.label : null;
  }

  pollWorld();

  // ── الظهور والإخفاء ─────────────────────────────
  function refreshVisibility(): void {
    const busy = start.isOpen || panel.isOpen;
    goal.show(!busy);
    compass.show(!busy && targetAt !== null);
    setShown(helpBtn, !start.isOpen);
    setShown(resume, !busy && !touch && !looking);
    if (busy) prompt.showFor(null);
  }

  refreshVisibility();

  // ── الحلقة ─────────────────────────────
  let lastX = world.scribe.position.x;
  let lastZ = world.scribe.position.z;
  let lastYaw = world.scribe.yaw;
  let visClock = 0;

  function tick(dt: number): void {
    const step = Math.min(0.1, Math.max(0, dt));
    const p = world.scribe.position;
    const yaw = world.scribe.yaw;

    const movedM = Math.hypot(p.x - lastX, p.z - lastZ);
    let dYaw = yaw - lastYaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    lastX = p.x;
    lastZ = p.z;
    lastYaw = yaw;

    snapClock += step;
    if (snapClock >= SNAPSHOT_EVERY) {
      snapClock = 0;
      pollWorld();
    }

    const busy = start.isOpen || panel.isOpen;

    if (!busy) {
      compass.aim({ x: p.x, y: p.y, z: p.z }, yaw, targetAt);
      prompt.showFor(promptLabel);
    }

    // بلوغ الهدف: مكوثٌ قصير أو تفاعل، ثم ينتقل الشريط إلى ما بعده
    const obj = currentObjective();
    if (obj && targetAt) {
      const d = planarDistance({ x: p.x, y: p.y, z: p.z }, targetAt);
      if (d <= obj.arriveRadius) {
        dwell += step;
        if (interactedHere || dwell >= DWELL_TO_ADVANCE) advanceObjective();
      } else {
        dwell = 0;
        interactedHere = false;
      }
    }

    speak.update(step);

    if (teach.active && !busy) {
      const sense: TeachSense = {
        movedM,
        turnedRad: Math.abs(dYaw),
        speed: world.scribe.planarSpeed,
        hastened: world.input.hastened === true,
        nearestKhatmM,
      };
      teach.update(step, sense);
    }

    // حالة قفل المؤشّر: المسح الدوري هو المرجع الأكيد ولو تأخّر الاشتراك
    visClock += step;
    if (visClock >= 0.3) {
      visClock = 0;
      const now = world.input.looking === true;
      if (now !== looking) {
        looking = now;
        refreshVisibility();
      } else {
        refreshVisibility();
      }
    }
  }

  // حلقة داخلية حتى يقودها أحد من الخارج — الواجهة تعمل وحدها بلا انتظار
  let raf = 0;
  let driven = false;
  let last = performance.now();

  const frame = (now: number): void => {
    raf = requestAnimationFrame(frame);
    const dt = (now - last) / 1000;
    last = now;
    if (!driven) tick(dt);
  };
  raf = requestAnimationFrame(frame);

  return {
    update(dt: number): void {
      if (!driven) {
        driven = true;
        cancelAnimationFrame(raf);
        raf = 0;
      }
      tick(dt);
    },
    dispose(): void {
      if (raf) cancelAnimationFrame(raf);
      for (const off of offs) {
        try {
          off();
        } catch {
          /* لا شيء */
        }
      }
      teach.dispose();
      panel.dispose();
      start.dispose();
      prompt.dispose();
      speak.dispose();
      compass.dispose();
      goal.dispose();
      root.remove();
      dropStyle();
    },
  };
}

function safeGateId(world: World): string {
  try {
    return world.snapshot().gateId;
  } catch {
    return 'gate.ism';
  }
}
