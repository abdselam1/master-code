/**
 * الدِّيوان — 🅴 الوكيل ٥ — مكان الفخر.
 *
 * رفّ مخطوطات: كل رقية صنعها اللاعب لفافة تُقرأ وتُجهَّز.
 * ست خانات تجهيز في أعلى الرف — الرقية المجهَّزة تُستدعى من شريط
 * الرُّقى بضغطة (أو نيّة `castSlot`).
 */

import type { GrimoireEntry, Spell } from '@contracts';
import { nf, t } from '../i18n';
import './grimoire.css';

const SLOT_COUNT = 6;

export interface Grimoire {
  el: HTMLElement;
  open(): void;
  close(): void;
  isOpen(): boolean;
  addSpell(spell: Spell): void;
  getEntries(): GrimoireEntry[];
  /** الرقية المجهَّزة في خانة (لنيّة castSlot) */
  spellInSlot(slot: number): Spell | null;
  /** سجّل نقشًا ناجحًا لرقية محفوظة (يغذّي الوهج والمراجعة لاحقًا) */
  recordCast(spellId: string): void;
  destroy(): void;
}

export interface GrimoireOptions {
  initialEntries: GrimoireEntry[];
  onChanged(entries: GrimoireEntry[]): void;
  onEquipTap?(): void;
}

export function createGrimoire(opts: GrimoireOptions): Grimoire {
  let entries: GrimoireEntry[] = [...opts.initialEntries];
  let openState = false;

  const el = document.createElement('aside');
  el.className = 'grimoire';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', t('grimoire.title'));

  const panel = document.createElement('div');
  panel.className = 'grimoire__panel';

  const header = document.createElement('header');
  header.className = 'grimoire__header';

  const title = document.createElement('h2');
  title.className = 'grimoire__title';
  title.textContent = t('grimoire.title');

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'grimoire__close';
  closeBtn.textContent = '✕';
  closeBtn.setAttribute('aria-label', t('grimoire.close'));
  closeBtn.addEventListener('click', () => close());

  header.append(title, closeBtn);

  // خانات التجهيز الست
  const slotsBar = document.createElement('div');
  slotsBar.className = 'grimoire__slots';

  const shelf = document.createElement('div');
  shelf.className = 'grimoire__shelf';

  panel.append(header, slotsBar, shelf);
  el.append(panel);

  function commit(): void {
    opts.onChanged([...entries]);
    render();
  }

  function firstFreeSlot(): number | null {
    for (let s = 0; s < SLOT_COUNT; s++) {
      if (!entries.some((en) => en.equippedSlot === s)) return s;
    }
    return null;
  }

  function render(): void {
    // الخانات
    slotsBar.replaceChildren();
    for (let s = 0; s < SLOT_COUNT; s++) {
      const slotEl = document.createElement('div');
      slotEl.className = 'grimoire__slot';
      const occupant = entries.find((en) => en.equippedSlot === s);
      const num = document.createElement('span');
      num.className = 'grimoire__slotnum';
      num.textContent = nf(s + 1);
      slotEl.append(num);
      if (occupant) {
        slotEl.classList.add('is-filled');
        const name = document.createElement('span');
        name.className = 'grimoire__slotname';
        name.textContent = occupant.spell.nameAr;
        slotEl.append(name);
        slotEl.title = `${t('grimoire.slot')} ${nf(s + 1)} — ${occupant.spell.nameAr}`;
      } else {
        slotEl.title = `${t('grimoire.slot')} ${nf(s + 1)}`;
      }
      slotsBar.append(slotEl);
    }

    // الرف
    shelf.replaceChildren();
    if (entries.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'grimoire__empty';
      empty.textContent = t('grimoire.empty');
      shelf.append(empty);
      return;
    }

    for (const entry of entries) {
      const scroll = document.createElement('article');
      scroll.className = 'grimoire__scroll';
      scroll.style.setProperty('--glow', String(entry.glow));

      const head = document.createElement('div');
      head.className = 'grimoire__scrollhead';

      const name = document.createElement('h3');
      name.className = 'grimoire__scrollname';
      name.textContent = entry.spell.nameAr;

      const stats = document.createElement('span');
      stats.className = 'grimoire__scrollstats';
      stats.textContent = `${t('grimoire.timesCast')}: ${nf(entry.timesCast)}`;

      head.append(name, stats);

      const code = document.createElement('pre');
      code.className = 'grimoire__scrollcode';
      code.dir = 'ltr';
      code.textContent = entry.spell.source;

      const actions = document.createElement('div');
      actions.className = 'grimoire__scrollactions';

      const equipBtn = document.createElement('button');
      equipBtn.type = 'button';
      equipBtn.className = 'grimoire__equip';
      if (entry.equippedSlot === null) {
        equipBtn.textContent = t('grimoire.equip');
        equipBtn.addEventListener('click', () => {
          const slot = firstFreeSlot();
          if (slot === null) return;
          entry.equippedSlot = slot;
          opts.onEquipTap?.();
          commit();
        });
        if (firstFreeSlot() === null) equipBtn.disabled = true;
      } else {
        equipBtn.textContent = `${t('grimoire.unequip')} (${nf(entry.equippedSlot + 1)})`;
        equipBtn.classList.add('is-equipped');
        equipBtn.addEventListener('click', () => {
          entry.equippedSlot = null;
          opts.onEquipTap?.();
          commit();
        });
      }

      actions.append(equipBtn);
      scroll.append(head, code, actions);
      shelf.append(scroll);
    }
  }

  function open(): void {
    openState = true;
    el.classList.add('is-open');
    render();
  }

  function close(): void {
    openState = false;
    el.classList.remove('is-open');
  }

  render();

  return {
    el,
    open,
    close,
    isOpen: () => openState,
    addSpell(spell: Spell): void {
      entries = [
        ...entries,
        { spell, glow: 1, timesCast: 0, lastCastAt: 0, equippedSlot: null },
      ];
      commit();
    },
    getEntries: () => [...entries],
    spellInSlot(slot: number): Spell | null {
      return entries.find((en) => en.equippedSlot === slot)?.spell ?? null;
    },
    recordCast(spellId: string): void {
      const entry = entries.find((en) => en.spell.id === spellId);
      if (!entry) return;
      entry.timesCast++;
      entry.lastCastAt = Date.now();
      entry.glow = 1;
      commit();
    },
    destroy(): void {
      el.remove();
    },
  };
}
