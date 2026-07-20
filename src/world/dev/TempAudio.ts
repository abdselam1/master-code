/**
 * ⏳ **مؤقّت** — مولّد أصوات بدائي حتى يبني الوكيل ٥ نظام الصوت في `src/audio/`.
 * 🅰️ الوكيل ١
 *
 * موجود هنا لسبب واحد: اللحظة الحاسمة في المهمة ٢ هي «تتصاعد الأعمدة
 * **بغبار وصوت**». بلا صوت لا تكتمل. يُحذف هذا الملف يوم يصل نظام الصوت،
 * ولا يتغيّر سطر في العالم — العالم لا يبثّ إلا إشارة `cue`.
 * (سُجّل الطلب في docs/REQUESTS.md)
 *
 * ضابط شرعي (الكتاب المرجعي §3 والتوجيه الفني §6):
 * **لا آلات وترية ولا نفخيّة.** كل ما هنا ضجيج مُرشَّح ورنين حجري واحتكاك رمل.
 */

import type { CueName, SignalHub } from '../../core/Signals';
import type { Vec3 } from '@contracts';

interface CueRecipe {
  /** تردّد المرشّح الابتدائي */
  freq: number;
  /** إلى أين ينزلق التردّد */
  freqTo: number;
  q: number;
  type: BiquadFilterType;
  attack: number;
  decay: number;
  gain: number;
}

const RECIPES: Record<CueName, CueRecipe> = {
  // انشقاق الرمل وصعود الكتلة — هدير منخفض ينزلق
  'hajar.rise':   { freq: 420, freqTo: 90,   q: 1.1,  type: 'lowpass',  attack: 0.02, decay: 0.62, gain: 0.5 },
  // استقرار الكتلة — دقّة ثقيلة قصيرة
  'hajar.settle': { freq: 260, freqTo: 70,   q: 1.4,  type: 'lowpass',  attack: 0.004, decay: 0.3, gain: 0.62 },
  // انزلاق الرمل — احتكاك عالٍ ناعم
  'raml.slide':   { freq: 2400, freqTo: 5200, q: 0.7, type: 'highpass', attack: 0.03, decay: 0.4, gain: 0.22 },
  // رنين حجري — نجاح
  'ranin':        { freq: 1150, freqTo: 1150, q: 22, type: 'bandpass', attack: 0.002, decay: 1.5, gain: 0.5 },
  // تشقّق — كَسْر
  'tashaqquq':    { freq: 1900, freqTo: 600,  q: 5,  type: 'bandpass', attack: 0.001, decay: 0.26, gain: 0.45 },
  // انطفاء كرماد — همسة تصعد وتبرد
  'ramad':        { freq: 900, freqTo: 3400,  q: 0.8, type: 'bandpass', attack: 0.06, decay: 0.9, gain: 0.26 },
  // صرير باب خشبي
  'bab.creak':    { freq: 640, freqTo: 240,   q: 9,  type: 'bandpass', attack: 0.08, decay: 1.4, gain: 0.4 },
  // استيقاظ ختم
  'khatm.glow':   { freq: 1800, freqTo: 2600, q: 14, type: 'bandpass', attack: 0.05, decay: 1.1, gain: 0.3 },
};

export class TempAudio {
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private master: GainNode | null = null;
  private listener: () => Vec3 = () => ({ x: 0, y: 0, z: 0 });
  private unsubscribe: (() => void) | null = null;
  private lastAt = new Map<CueName, number>();

  attach(signals: SignalHub, listener: () => Vec3): void {
    this.listener = listener;
    this.unsubscribe = signals.on('cue', (sig) => this.play(sig.name, sig.at, sig.gain ?? 1));
    // متصفّحات اليوم لا تشغّل صوتًا قبل لمسة من المستخدم.
    // ننبّه بلمسة المؤشّر فقط: قراءة أحداث لوحة المفاتيح ممنوعة خارج
    // `src/player/input/` — شرط جاهزية الواقع الافتراضي، ولا استثناء له
    // حتى في ملفّ مؤقّت. ما بقي يُنبَّه من داخل `play()` عند أوّل صوت.
    window.addEventListener('pointerdown', () => { void this.ensure()?.resume(); }, { once: true });
  }

  detach(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
    void this.ctx?.close();
    this.ctx = null;
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    const ctx = new Ctor();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.42;
    master.connect(ctx.destination);
    this.master = master;

    // ضجيج بنّي — أقرب إلى الحجر والرمل من الأبيض
    const len = Math.floor(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    this.noise = buf;
    return ctx;
  }

  private play(name: CueName, at: Vec3 | undefined, gain: number): void {
    const ctx = this.ensure();
    if (!ctx || !this.noise || !this.master) return;
    if (ctx.state === 'suspended') {
      // إن جاء الصوت من ضغطة زرّ فالمتصفّح يسمح بالإيقاظ هنا
      void ctx.resume();
      return;
    }

    // خنق التكرار: نفس الصوت مرّتين في ٢٥ﻡ.ث يصير طقطقة
    const now = ctx.currentTime;
    const prev = this.lastAt.get(name) ?? -1;
    if (now - prev < 0.025) return;
    this.lastAt.set(name, now);

    const r = RECIPES[name];
    let vol = gain;
    if (at) {
      const p = this.listener();
      const d = Math.hypot(at.x - p.x, at.y - p.y, at.z - p.z);
      vol *= 1 / (1 + (d / 14) * (d / 14));
      if (vol < 0.012) return;
    }

    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.7 + Math.random() * 0.6;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = r.type;
    filter.Q.value = r.q;
    filter.frequency.setValueAtTime(r.freq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(30, r.freqTo), now + r.decay);

    const env = ctx.createGain();
    const peak = Math.max(0.0001, r.gain * vol);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(peak, now + r.attack);
    env.gain.exponentialRampToValueAtTime(0.0001, now + r.attack + r.decay);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.master);
    src.start(now);
    src.stop(now + r.attack + r.decay + 0.05);
  }
}
