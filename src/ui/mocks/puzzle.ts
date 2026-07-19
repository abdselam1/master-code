/**
 * ⚠️ بذرة وهمية — لغز «جسر الهاوية» المؤقت.
 *
 * الألغاز الحقيقية ملك الوكيل ٣ (`src/curriculum/`). هذا اللغز يجرّب
 * اللوح بطبقاته الثلاث (docs/REQUESTS.md بند 4).
 *
 * اصطلاح فراغات الطبقة ٢ المقترح على الوكيل ٣: `___` (ثلاث شرطات سفلية).
 */

import type { Puzzle, TileDef } from '@contracts';
import { t } from '../i18n';

/** فعل العالم المتاح في هذا اللغز — هوية بايثون عربية صحيحة */
export const PLACE_STONE = 'ضع_حجرا';

export function createMockPuzzle(): Puzzle {
  const tiles: TileDef[] = [
    { id: 'tile.for', emit: 'for i in range(', labelAr: t('mock.tile.for'), runeId: 'rune.for', category: 'rune' },
    { id: 'tile.twelve', emit: '12', labelAr: t('mock.tile.twelve'), category: 'value' },
    { id: 'tile.closeColon', emit: '):', labelAr: t('mock.tile.closeColon'), category: 'rune' },
    { id: 'tile.place', emit: `${PLACE_STONE}(`, labelAr: t('mock.tile.placeStone'), category: 'action' },
    { id: 'tile.i', emit: 'i', labelAr: t('mock.tile.i'), category: 'name' },
    { id: 'tile.close', emit: ')', labelAr: t('mock.tile.close'), category: 'rune' },
    { id: 'tile.print', emit: 'print(', labelAr: t('mock.tile.print'), runeId: 'rune.print', category: 'rune' },
  ];

  return {
    id: 'mock.bridge',
    gateId: 'gate.tawaf',
    order: 1,
    briefAr: t('mock.puzzle.brief'),
    runes: ['rune.for', 'rune.range'],
    layer1Tiles: tiles,
    layer2Template: `for i in range(___):\n    ${PLACE_STONE}(___)`,
    worldApi: [PLACE_STONE],
    limits: { ms: 2000, ops: 10_000, memMb: 64 },
    hintsAr: [t('mock.puzzle.hint1'), t('mock.puzzle.hint2'), t('mock.puzzle.hint3')],
    verify(result, _world) {
      const stones = result.effects.filter((e) => e.t === 'place').length;
      if (result.ok && stones >= 12) return { pass: true, grade: 'perfect' };
      if (result.ok && stones > 0) return { pass: false, reasonAr: t('mock.puzzle.hint1') };
      return { pass: false, reasonAr: t('mock.puzzle.hint2') };
    },
  };
}
