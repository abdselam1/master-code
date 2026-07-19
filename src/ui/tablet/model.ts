/**
 * نموذج اللوح — 🅴 الوكيل ٥
 *
 * مصدر الحقيقة الوحيد للحل هو `source` (نص الشيفرة الحرفي).
 * الطبقات الثلاث «مناظر» فوق هذا النص:
 *   - الطبقة ١ تفكّه إلى صفوف بلاطات وتعيد تسلسله عند كل تعديل.
 *   - الطبقة ٢ تطابقه مع القالب وتملأ الفراغات.
 *   - الطبقة ٣ تحرّره مباشرة.
 *
 * القاعدة الذهبية: الطبقة لا تكتب في النموذج إلا عند تعديل فعلي من
 * اللاعب داخلها. لهذا التبديل بين الطبقات **لا يفقد الحل أبدًا**.
 */

import type { Layer, TileDef } from '@contracts';

export const INDENT = '    '; // أربع مسافات — نقش بايثون القياسي

// ── بنية الطبقة ١ ─────────────────────────────────────────────

/** قطعة في سطر: إما بلاطة معروفة أو نص حرفي (من كتابة حرة في الطبقة ٣) */
export interface Piece {
  tile: TileDef | null;
  text: string;
}

export interface Row {
  indent: number;
  pieces: Piece[];
}

/** فكّ نص إلى صفوف — تفكيك عكوس تمامًا: التسلسل يعيد النص حرفيًا */
export function parseRows(source: string, tiles: TileDef[]): Row[] {
  if (source === '') return [];
  // الأطول أولًا كي يفوز أطول تطابق
  const sorted = [...tiles].sort((a, b) => b.emit.length - a.emit.length);
  return source.split('\n').map((line) => {
    let indent = 0;
    let rest = line;
    while (rest.startsWith(INDENT)) {
      indent++;
      rest = rest.slice(INDENT.length);
    }
    const pieces: Piece[] = [];
    let raw = '';
    const flushRaw = (): void => {
      if (raw !== '') {
        pieces.push({ tile: null, text: raw });
        raw = '';
      }
    };
    while (rest !== '') {
      const hit = sorted.find((td) => rest.startsWith(td.emit) && td.emit !== '');
      if (hit) {
        flushRaw();
        pieces.push({ tile: hit, text: hit.emit });
        rest = rest.slice(hit.emit.length);
      } else {
        raw += rest[0];
        rest = rest.slice(1);
      }
    }
    flushRaw();
    return { indent, pieces };
  });
}

/** أعد التسلسل إلى نص — عكس `parseRows` حرفيًا */
export function serializeRows(rows: Row[]): string {
  return rows
    .map((r) => INDENT.repeat(r.indent) + r.pieces.map((p) => p.text).join(''))
    .join('\n');
}

// ── النموذج ──────────────────────────────────────────────────

export type SourceListener = (source: string, editedBy: Layer | 'external') => void;
export type LayerListener = (layer: Layer) => void;

export class TabletModel {
  private source = '';
  private layer: Layer = 1;
  private sourceListeners = new Set<SourceListener>();
  private layerListeners = new Set<LayerListener>();

  getSource(): string {
    return this.source;
  }

  getLayer(): Layer {
    return this.layer;
  }

  /** تعديل النص — يذكر من عدّل كي لا تعيد الطبقةُ المعدِّلةُ رسمَ نفسها */
  setSource(source: string, editedBy: Layer | 'external'): void {
    if (source === this.source) return;
    this.source = source;
    for (const fn of [...this.sourceListeners]) fn(source, editedBy);
  }

  setLayer(layer: Layer): void {
    if (layer === this.layer) return;
    this.layer = layer;
    for (const fn of [...this.layerListeners]) fn(layer);
  }

  onSource(fn: SourceListener): () => void {
    this.sourceListeners.add(fn);
    return () => this.sourceListeners.delete(fn);
  }

  onLayer(fn: LayerListener): () => void {
    this.layerListeners.add(fn);
    return () => this.layerListeners.delete(fn);
  }
}
