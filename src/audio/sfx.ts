/**
 * البصمة الصوتية — 🅴 الوكيل ٥
 *
 * مؤثرات مولَّدة إجرائيًا بـ WebAudio — صفر أصول، صفر حقوق.
 * (howler موجود في التبعيات للموسيقى والأصول الملفية لاحقًا.)
 *
 * البصمات (ملف المهمة §4.4):
 *  - النقش الناجح: رنين بلوري صاعد
 *  - وضع بلاطة: نقرة حجرية
 *  - الوَصْم: تشقّق زجاجي منخفض
 */

export interface Sfx {
  /** رنين بلوري صاعد — نجاح النقش */
  castChime(): void;
  /** نقرة حجرية — التصاق بلاطة */
  stoneClick(): void;
  /** تشقّق منخفض — ظهور الوَصْم */
  crack(): void;
  /** نقرة واجهة خفيفة */
  tap(): void;
}

export function createSfx(): Sfx {
  let ctx: AudioContext | null = null;

  function ac(): AudioContext | null {
    try {
      ctx ??= new AudioContext();
      if (ctx.state === 'suspended') void ctx.resume();
      return ctx;
    } catch {
      return null; // بيئة بلا صوت — صمت رشيق
    }
  }

  function tone(
    a: AudioContext,
    opts: {
      freq: number;
      freqEnd?: number;
      type: OscillatorType;
      at: number;
      dur: number;
      gain: number;
    }
  ): void {
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = opts.type;
    osc.frequency.setValueAtTime(opts.freq, a.currentTime + opts.at);
    if (opts.freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(opts.freqEnd, a.currentTime + opts.at + opts.dur);
    }
    g.gain.setValueAtTime(0, a.currentTime + opts.at);
    g.gain.linearRampToValueAtTime(opts.gain, a.currentTime + opts.at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + opts.at + opts.dur);
    osc.connect(g).connect(a.destination);
    osc.start(a.currentTime + opts.at);
    osc.stop(a.currentTime + opts.at + opts.dur + 0.05);
  }

  function noise(a: AudioContext, at: number, dur: number, gain: number, lowpass: number): void {
    const len = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, len, a.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = a.createBufferSource();
    src.buffer = buf;
    const filter = a.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = a.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(a.destination);
    src.start(a.currentTime + at);
  }

  return {
    castChime(): void {
      const a = ac();
      if (!a) return;
      // ثلاث نغمات بلورية صاعدة (خماسية صحراوية)
      tone(a, { freq: 660, freqEnd: 672, type: 'sine', at: 0, dur: 0.35, gain: 0.12 });
      tone(a, { freq: 880, freqEnd: 896, type: 'sine', at: 0.09, dur: 0.4, gain: 0.1 });
      tone(a, { freq: 1188, freqEnd: 1210, type: 'sine', at: 0.18, dur: 0.55, gain: 0.08 });
      tone(a, { freq: 2376, type: 'sine', at: 0.18, dur: 0.3, gain: 0.02 });
    },

    stoneClick(): void {
      const a = ac();
      if (!a) return;
      tone(a, { freq: 190, freqEnd: 70, type: 'triangle', at: 0, dur: 0.09, gain: 0.22 });
      noise(a, 0, 0.06, 0.1, 1400); // طبقة رملية خفيفة
    },

    crack(): void {
      const a = ac();
      if (!a) return;
      tone(a, { freq: 140, freqEnd: 46, type: 'sawtooth', at: 0, dur: 0.5, gain: 0.1 });
      noise(a, 0, 0.28, 0.16, 900);
      noise(a, 0.12, 0.18, 0.1, 500);
    },

    tap(): void {
      const a = ac();
      if (!a) return;
      tone(a, { freq: 520, freqEnd: 430, type: 'sine', at: 0, dur: 0.06, gain: 0.07 });
    },
  };
}
