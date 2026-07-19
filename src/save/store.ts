/**
 * الحفظ — 🅴 الوكيل ٥
 *
 * «الديوان مقدّس: رُقى اللاعب لا تُفقد أبدًا.»
 *
 * المرحلة الحالية: localStorage بمخطط مُصدَّر (v1) — يكفي لدورة اللوح.
 * التالي (نفس الواجهة، بلا تغيير على المستهلكين):
 *   - IndexedDB + نسخة احتياطية مكرّرة
 *   - تصدير/استيراد يدوي كملف
 *   - تصدير `.py` حقيقي للحظة الكشف
 * الواجهة async من اليوم الأول كي يكون التبديل صامتًا.
 */

import type { GrimoireEntry, Spell } from '@contracts';

const KEY = 'ruqam.save.v1';
const SCHEMA_VERSION = 1;

interface SaveFileV1 {
  v: typeof SCHEMA_VERSION;
  grimoire: GrimoireEntry[];
  savedAt: number;
}

export interface SaveStore {
  loadGrimoire(): Promise<GrimoireEntry[]>;
  saveGrimoire(entries: GrimoireEntry[]): Promise<void>;
  /** صدّر رقية كنص ملف بايثون حقيقي (للحظة الكشف لاحقًا) */
  exportSpellAsPy(spell: Spell): string;
}

/** هجرة المخططات القديمة — تُوسَّع مع كل إصدار */
function migrate(raw: unknown): SaveFileV1 | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const file = raw as Partial<SaveFileV1>;
  if (file.v === SCHEMA_VERSION && Array.isArray(file.grimoire)) {
    return file as SaveFileV1;
  }
  return null;
}

export function createSaveStore(): SaveStore {
  return {
    async loadGrimoire(): Promise<GrimoireEntry[]> {
      try {
        const raw = localStorage.getItem(KEY);
        if (!raw) return [];
        const file = migrate(JSON.parse(raw));
        return file ? file.grimoire : [];
      } catch {
        return [];
      }
    },

    async saveGrimoire(entries: GrimoireEntry[]): Promise<void> {
      const file: SaveFileV1 = { v: SCHEMA_VERSION, grimoire: entries, savedAt: Date.now() };
      try {
        localStorage.setItem(KEY, JSON.stringify(file));
      } catch (err) {
        console.error('[save] failed to persist grimoire', err);
      }
    },

    exportSpellAsPy(spell: Spell): string {
      // ترويسة تعريف بسيطة ثم الشيفرة كما هي — تعمل في أي بايثون
      return `# ${spell.nameAr}\n${spell.source}\n`;
    },
  };
}
