/**
 * حاكم الأداء — يخفض الجودة تلقائيًا على الأجهزة الضعيفة.
 * 🅰️ الوكيل ١
 *
 * ثلاث درجات: 2 = كامل · 1 = متوسط · 0 = خفيف.
 * الهبوط سريع (كي لا يتقطّع اللعب)، والصعود بطيء ومتردّد (كي لا يتذبذب).
 */

import type { SignalHub } from './Signals';

export type QualityTier = 0 | 1 | 2;

export interface QualityProfile {
  tier: QualityTier;
  /** كثافة الغبار العائم */
  dustCount: number;
  /** أقصى عدد جسيمات في انفجار واحد */
  burstCount: number;
  shadows: boolean;
  shadowMapSize: number;
  /** ما بعد المعالجة (توهّج) */
  bloom: boolean;
  /** مسافة الرؤية بالأمتار */
  viewDistance: number;
  pixelRatioCap: number;
}

const PROFILES: Record<QualityTier, QualityProfile> = {
  2: { tier: 2, dustCount: 2600, burstCount: 90, shadows: true,  shadowMapSize: 2048, bloom: true,  viewDistance: 620, pixelRatioCap: 2 },
  1: { tier: 1, dustCount: 1100, burstCount: 48, shadows: true,  shadowMapSize: 1024, bloom: true,  viewDistance: 460, pixelRatioCap: 1.5 },
  0: { tier: 0, dustCount: 380,  burstCount: 22, shadows: false, shadowMapSize: 512,  bloom: false, viewDistance: 320, pixelRatioCap: 1 },
};

export class PerfGovernor {
  private tier: QualityTier;
  private badFrames = 0;
  private goodFrames = 0;
  private cooldown = 3;
  private readonly signals: SignalHub;
  private readonly onChange: (p: QualityProfile) => void;

  constructor(signals: SignalHub, onChange: (p: QualityProfile) => void, start?: QualityTier) {
    this.signals = signals;
    this.onChange = onChange;
    this.tier = start ?? detectStartTier();
  }

  get profile(): QualityProfile {
    return PROFILES[this.tier];
  }

  /** يُستدعى كل ثانية تقريبًا. */
  sample(fps: number, dtSeconds: number): void {
    if (this.cooldown > 0) {
      this.cooldown -= dtSeconds;
      return;
    }
    const floor = isHandheld() ? 26 : 50;
    const ceiling = isHandheld() ? 40 : 58;

    if (fps < floor) {
      this.badFrames++;
      this.goodFrames = 0;
    } else if (fps > ceiling) {
      this.goodFrames++;
      this.badFrames = 0;
    } else {
      this.badFrames = 0;
      this.goodFrames = 0;
    }

    if (this.badFrames > 45 && this.tier > 0) {
      this.set((this.tier - 1) as QualityTier, fps);
    } else if (this.goodFrames > 420 && this.tier < 2) {
      this.set((this.tier + 1) as QualityTier, fps);
    }
  }

  private set(tier: QualityTier, fps: number): void {
    this.tier = tier;
    this.badFrames = 0;
    this.goodFrames = 0;
    this.cooldown = 4;
    this.onChange(this.profile);
    this.signals.emit({ s: 'quality.changed', tier, fps: Math.round(fps) });
  }
}

export function isHandheld(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

function detectStartTier(): QualityTier {
  if (isHandheld()) return 1;
  const cores = typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency ?? 4) : 4;
  return cores >= 8 ? 2 : 1;
}

export { PROFILES };
