/**
 * الطبقة ١ — نَقْش بالرُّقُم (بلاطات مسحوبة) — 🅴 الوكيل ٥
 *
 * - البلاطة داخل حلقة تُزاح لليمين تلقائيًا مع خط ربط مضيء
 *   (المسافة البادئة بصرية — اللاعب يفهم التداخل عينًا).
 * - قواعد الالتصاق تمنع أشهر التراكيب المكسورة (أقواس، بدايات سطور).
 * - كل تعديل يعيد التسلسل فورًا إلى النموذج، فيتحدث شريط النص الحي.
 * - اللمس أولًا: النقر يضيف ويحذف — السحب تحسين لسطح المكتب.
 */

import type { Layer, TileDef } from '@contracts';
import { t } from '../i18n';
import { parseRows, serializeRows, TabletModel, type Row } from './model';

const LAYER: Layer = 1;
const MAX_INDENT = 4;

export interface Layer1View {
  el: HTMLElement;
  destroy(): void;
}

export interface Layer1Options {
  model: TabletModel;
  tiles: TileDef[];
  /** يُستدعى عند وضع بلاطة — للصوت */
  onTilePlaced?(): void;
  /** يُستدعى عند رفض وضع بلاطة */
  onTileRejected?(): void;
}

/** عدّ الأقواس المفتوحة غير المغلقة في صف */
function openParens(row: Row): number {
  let n = 0;
  for (const p of row.pieces) {
    for (const ch of p.text) {
      if (ch === '(' || ch === '[') n++;
      else if (ch === ')' || ch === ']') n--;
    }
  }
  return n;
}

/** هل يجوز إلصاق هذه البلاطة بنهاية هذا الصف؟ */
function canAppend(row: Row | null, tile: TileDef): boolean {
  const closes = /^[)\]]/.test(tile.emit);
  if (!row || row.pieces.length === 0) {
    // بداية سطر: لا إغلاق قوس، ولا قيمة/اسم معلّق
    return !closes && tile.category !== 'value' && tile.category !== 'name';
  }
  if (closes) return openParens(row) > 0;
  // بلاطة تبدأ جملة (طواف/فعل) لا تلتصق وسط سطر إلا داخل قوس مفتوح
  if ((tile.category === 'rune' || tile.category === 'action') && /\($/.test(tile.emit)) {
    const last = row.pieces[row.pieces.length - 1];
    if (last && !/[(,\s]$/.test(last.text) && openParens(row) === 0) return false;
  }
  return true;
}

export function createLayer1(opts: Layer1Options): Layer1View {
  const { model, tiles } = opts;

  const el = document.createElement('div');
  el.className = 'tablet-layer1';

  const board = document.createElement('div');
  board.className = 'tablet-layer1__board';

  const tray = document.createElement('div');
  tray.className = 'tablet-layer1__tray';
  tray.setAttribute('aria-label', t('tablet.tilesTray'));

  el.append(board, tray);

  let rows: Row[] = [];
  let activeRow = -1;
  let suppress = false;

  function commit(): void {
    suppress = true;
    model.setSource(serializeRows(rows), LAYER);
    suppress = false;
    render();
  }

  function newRowAfter(index: number): void {
    const prev = rows[index];
    const indent = prev
      ? Math.min(
          prev.indent + (serializeRows([prev]).trimEnd().endsWith(':') ? 1 : 0),
          MAX_INDENT
        )
      : 0;
    rows.splice(index + 1, 0, { indent, pieces: [] });
    activeRow = index + 1;
  }

  function placeTile(tile: TileDef): void {
    if (rows.length === 0) newRowAfter(-1);
    if (activeRow < 0 || activeRow >= rows.length) activeRow = rows.length - 1;
    const row = rows[activeRow] ?? null;
    if (!canAppend(row, tile)) {
      opts.onTileRejected?.();
      shake(tray);
      return;
    }
    row?.pieces.push({ tile, text: tile.emit });
    opts.onTilePlaced?.();
    // بعد «):» افتح صفًا جديدًا مزاحًا — التداخل يُرى عينًا
    if (/:$/.test(tile.emit)) newRowAfter(activeRow);
    commit();
  }

  function shake(node: HTMLElement): void {
    node.classList.remove('is-rejected');
    void node.offsetWidth; // إعادة تشغيل الحركة
    node.classList.add('is-rejected');
  }

  // ── الرسم ────────────────────────────────────────────────

  function render(): void {
    board.replaceChildren();

    if (rows.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'tablet-layer1__empty';
      empty.textContent = t('tablet.emptyLayer1');
      board.append(empty);
    }

    rows.forEach((row, ri) => {
      const rowEl = document.createElement('div');
      rowEl.className = 'tablet-layer1__row';
      if (ri === activeRow) rowEl.classList.add('is-active');
      rowEl.style.setProperty('--row-indent', String(row.indent));
      if (row.indent > 0) rowEl.classList.add('is-nested');

      rowEl.addEventListener('click', () => {
        activeRow = ri;
        render();
      });
      rowEl.addEventListener('dragover', (ev) => ev.preventDefault());
      rowEl.addEventListener('drop', (ev) => {
        ev.preventDefault();
        const id = ev.dataTransfer?.getData('text/tile-id');
        const tile = tiles.find((td) => td.id === id);
        if (tile) {
          activeRow = ri;
          placeTile(tile);
        }
      });

      for (const piece of row.pieces) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'tablet-tile is-placed';
        chip.classList.add(`tablet-tile--${piece.tile?.category ?? 'raw'}`);
        chip.title = t('tablet.tileRemove');
        if (piece.tile) {
          chip.textContent = piece.tile.labelAr;
          const code = document.createElement('code');
          code.dir = 'ltr';
          code.textContent = piece.text;
          chip.append(code);
        } else {
          // نص حر قادم من الطبقة ٣ — يُعرض كما هو
          const code = document.createElement('code');
          code.dir = 'ltr';
          code.textContent = piece.text;
          chip.append(code);
          chip.classList.add('tablet-tile--raw');
        }
        chip.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const idx = row.pieces.indexOf(piece);
          if (idx >= 0) row.pieces.splice(idx, 1);
          if (row.pieces.length === 0 && rows.length > 1) {
            rows.splice(ri, 1);
            if (activeRow >= rows.length) activeRow = rows.length - 1;
          }
          commit();
        });
        rowEl.append(chip);
      }

      // أدوات الصف: إزاحة يمينًا/يسارًا وسطر جديد
      const ctrl = document.createElement('span');
      ctrl.className = 'tablet-layer1__rowctrl';

      const indentBtn = document.createElement('button');
      indentBtn.type = 'button';
      indentBtn.className = 'tablet-layer1__ctrlbtn';
      indentBtn.textContent = '⇥';
      indentBtn.title = t('tablet.indent');
      indentBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        // يزيح صفًا واحدًا في كل نقرة ويعود إلى الصفر بعد الأقصى
        row.indent = (row.indent + 1) % (MAX_INDENT + 1);
        commit();
      });

      const newBtn = document.createElement('button');
      newBtn.type = 'button';
      newBtn.className = 'tablet-layer1__ctrlbtn';
      newBtn.textContent = '⏎';
      newBtn.title = t('tablet.newLine');
      newBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        newRowAfter(ri);
        commit();
      });

      ctrl.append(indentBtn, newBtn);
      rowEl.append(ctrl);
      board.append(rowEl);
    });

    // منطقة إسقاط لسطر جديد
    const dropNew = document.createElement('div');
    dropNew.className = 'tablet-layer1__dropnew';
    dropNew.addEventListener('dragover', (ev) => ev.preventDefault());
    dropNew.addEventListener('drop', (ev) => {
      ev.preventDefault();
      const id = ev.dataTransfer?.getData('text/tile-id');
      const tile = tiles.find((td) => td.id === id);
      if (tile) {
        newRowAfter(rows.length - 1);
        placeTile(tile);
      }
    });
    board.append(dropNew);
  }

  function renderTray(): void {
    tray.replaceChildren();
    for (const tile of tiles) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `tablet-tile tablet-tile--${tile.category}`;
      b.draggable = true;
      b.textContent = tile.labelAr;
      const code = document.createElement('code');
      code.dir = 'ltr';
      code.textContent = tile.emit;
      b.append(code);
      b.addEventListener('click', () => placeTile(tile));
      b.addEventListener('dragstart', (ev) => {
        ev.dataTransfer?.setData('text/tile-id', tile.id);
      });
      tray.append(b);
    }
  }

  function syncFromModel(): void {
    rows = parseRows(model.getSource(), tiles);
    if (activeRow >= rows.length) activeRow = rows.length - 1;
    render();
  }

  const offSource = model.onSource((_src, editedBy) => {
    if (suppress || editedBy === LAYER) return;
    syncFromModel();
  });

  renderTray();
  syncFromModel();

  return {
    el,
    destroy(): void {
      offSource();
    },
  };
}
