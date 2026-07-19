/**
 * تركيب الواجهة — 🅴 الوكيل ٥
 * يجمع مكوّنات الواجهة ويربطها بناقل الأحداث وموزّع النوايا.
 *
 * كل تفاعل لُعبي يمرّ عبر `InputIntent` (فتح اللوح، النقش، الإلغاء) —
 * الأزرار نفسها تُرسل نوايا ولا تنفّذ مباشرة. شرط جاهزية VR.
 */

import type { EventBus, Spell, WorldSnapshot } from '@contracts';
import type { IntentDispatcher } from './input/intents';
import { t } from './i18n';
import { createTablet } from './tablet/tablet';
import { createSfx } from '../audio/sfx';

// ⚠️ بذور وهمية — تُستبدل عند تسليم الوكلاء (docs/REQUESTS.md)
import { createMockBayanTongue } from './mocks/tongue';
import { createMockPuzzle } from './mocks/puzzle';

export interface InterfaceContext {
  root: HTMLElement;
  bus: EventBus;
  intents: IntentDispatcher;
}

/** لقطة عالم وهمية إلى أن يصل عالم الوكيل ١ */
function emptySnapshot(gateId: string): WorldSnapshot {
  return { playerAt: { x: 0, y: 0, z: 0 }, entities: [], gateId, tick: 0 };
}

export function mountInterface(ctx: InterfaceContext): void {
  const { root, bus, intents } = ctx;

  const sfx = createSfx();
  const tongue = createMockBayanTongue();
  const puzzle = createMockPuzzle();
  void tongue.boot();

  // ── اللوح ────────────────────────────────────────────────
  const tablet = createTablet({
    puzzle,
    tongueId: tongue.id,
    analyzeRunes: (src) => tongue.analyzeRunes(src),
    completions: () => [...puzzle.worldApi],
    onCastRequested: () => intents.dispatch({ i: 'confirm' }),
    onSaveRequested: (spell) => saveSpell(spell),
    onEditingFocusChange: (focused) => intents.setKeyboardCaptureEnabled(!focused),
    onTilePlaced: () => sfx.stoneClick(),
    onTileRejected: () => sfx.tap(),
  });
  root.append(tablet.el);

  // زر فتح اللوح — مؤقت حتى يصل عالم الوكيل ١ (النقر على اللوح المجسّم)
  const openBtn = document.createElement('button');
  openBtn.type = 'button';
  openBtn.className = 'hud-open-tablet';
  openBtn.textContent = t('tablet.title');
  openBtn.addEventListener('click', () => intents.dispatch({ i: 'openTablet' }));
  root.append(openBtn);

  // ── النقش ────────────────────────────────────────────────
  let casting = false;

  async function cast(spell: Spell): Promise<void> {
    if (casting) return;
    casting = true;
    tablet.setBusy(true);
    bus.emit({ e: 'spell.cast.start', spellId: spell.id });
    try {
      const result = await tongue.cast({
        spell,
        worldApi: puzzle.worldApi,
        limits: puzzle.limits,
        snapshot: emptySnapshot(puzzle.gateId),
      });
      bus.emit({ e: 'spell.cast.done', result });
      if (result.ok) {
        sfx.castChime();
      } else if (result.wasm) {
        bus.emit({ e: 'wasm.raised', wasm: result.wasm });
      }
    } finally {
      casting = false;
      tablet.setBusy(false);
    }
  }

  function saveSpell(spell: Spell): void {
    // المهمة ٣: الحفظ في الديوان — يُستكمل هناك
    bus.emit({ e: 'spell.saved', spellId: spell.id });
    sfx.tap();
    void spell;
  }

  // ── النوايا ──────────────────────────────────────────────
  intents.onIntent((intent) => {
    switch (intent.i) {
      case 'openTablet':
        tablet.open();
        break;
      case 'cancel':
        if (tablet.isOpen()) tablet.close();
        break;
      case 'confirm':
        if (tablet.isOpen() && tablet.getSource().trim() !== '') {
          void cast(tablet.buildSpell());
        }
        break;
    }
  });

  // ── الصوت المرتبط بالأحداث ───────────────────────────────
  bus.on('wasm.raised', () => sfx.crack());
}
