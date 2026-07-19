/**
 * تركيب الواجهة — 🅴 الوكيل ٥
 * يجمع مكوّنات الواجهة ويربطها بناقل الأحداث وموزّع النوايا.
 *
 * كل تفاعل لُعبي يمرّ عبر `InputIntent` (فتح اللوح، النقش، الإلغاء،
 * النقش من خانة) — الأزرار تُرسل نوايا ولا تنفّذ مباشرة. شرط جاهزية VR.
 *
 * الدورة الكاملة: اكتب ← أخطئ ← افهم ← أصلح ← احفظ ← جهّز.
 */

import type { EventBus, Spell, WorldSnapshot } from '@contracts';
import type { IntentDispatcher } from './input/intents';
import { t } from './i18n';
import { createTablet } from './tablet/tablet';
import { createWasmDisplay } from './wasm/wasm-card';
import { createGrimoire } from './grimoire/grimoire';
import { createSfx } from '../audio/sfx';
import { createSaveStore } from '../save/store';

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

export async function mountInterface(ctx: InterfaceContext): Promise<void> {
  const { root, bus, intents } = ctx;

  const sfx = createSfx();
  const save = createSaveStore();
  const tongue = createMockBayanTongue();
  const puzzle = createMockPuzzle();
  void tongue.boot();

  // ── الديوان ──────────────────────────────────────────────
  const grimoire = createGrimoire({
    initialEntries: await save.loadGrimoire(),
    onChanged: (entries) => void save.saveGrimoire(entries),
    onEquipTap: () => sfx.tap(),
  });
  root.append(grimoire.el);

  // ── اللوح ────────────────────────────────────────────────
  const tablet = createTablet({
    puzzle,
    tongueId: tongue.id,
    analyzeRunes: (src) => tongue.analyzeRunes(src),
    completions: () => [
      ...puzzle.worldApi,
      ...grimoire.getEntries().map((en) => en.spell.nameAr),
    ],
    onCastRequested: () => intents.dispatch({ i: 'confirm' }),
    onSaveRequested: (spell) => saveSpell(spell),
    onEditingFocusChange: (focused) => intents.setKeyboardCaptureEnabled(!focused),
    onTilePlaced: () => sfx.stoneClick(),
    onTileRejected: () => sfx.tap(),
    onSourceChanged: () => wasmDisplay.hide(), // الإصلاح يلأم الشق
  });
  root.append(tablet.el);

  // ── الوَصْم ──────────────────────────────────────────────
  const wasmDisplay = createWasmDisplay({
    host: tablet.body,
    lineElementFor: (lineNo) => tablet.lineElement(lineNo),
    onDismissed: () => sfx.tap(),
  });

  bus.on('wasm.raised', (ev) => {
    sfx.crack();
    wasmDisplay.show(ev.wasm);
  });

  // ── أزرار الواجهة المؤقتة (تزول مع عالم الوكيل ١) ────────
  const openTabletBtn = document.createElement('button');
  openTabletBtn.type = 'button';
  openTabletBtn.className = 'hud-open-tablet';
  openTabletBtn.textContent = t('tablet.title');
  openTabletBtn.addEventListener('click', () => intents.dispatch({ i: 'openTablet' }));

  const openGrimoireBtn = document.createElement('button');
  openGrimoireBtn.type = 'button';
  openGrimoireBtn.className = 'hud-open-grimoire';
  openGrimoireBtn.textContent = t('grimoire.title');
  openGrimoireBtn.addEventListener('click', () => {
    grimoire.open();
    sfx.tap();
  });

  root.append(openTabletBtn, openGrimoireBtn);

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
        wasmDisplay.hide();
        grimoire.recordCast(spell.id);
      } else if (result.wasm) {
        bus.emit({ e: 'wasm.raised', wasm: result.wasm });
      }
    } finally {
      casting = false;
      tablet.setBusy(false);
    }
  }

  function saveSpell(spell: Spell): void {
    if (spell.source.trim() === '') return;
    grimoire.addSpell(spell);
    bus.emit({ e: 'spell.saved', spellId: spell.id });
    sfx.castChime();
  }

  // ── النوايا ──────────────────────────────────────────────
  intents.onIntent((intent) => {
    switch (intent.i) {
      case 'openTablet':
        tablet.open();
        break;
      case 'cancel':
        if (grimoire.isOpen()) grimoire.close();
        else if (tablet.isOpen()) tablet.close();
        break;
      case 'confirm':
        if (tablet.isOpen() && tablet.getSource().trim() !== '') {
          void cast(tablet.buildSpell());
        }
        break;
      case 'castSlot': {
        const spell = grimoire.spellInSlot(intent.slot);
        if (spell) void cast(spell);
        break;
      }
    }
  });
}
