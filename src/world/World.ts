/**
 * العالم — تركيب كل ما سبق في شيء واحد يمشي فيه اللاعب.
 * 🅰️ الوكيل ١
 *
 * يحقّق `WorldApi` (الواجهة التي يعتمد عليها الجميع) و`EffectTarget`
 * (ما يحتاجه مُنفِّذ الآثار). لا يعرف شيئًا عن اللسان ولا عن المنهج ولا الواجهة.
 */

import * as THREE from 'three';
import type { Vec3, WorldEffect, WorldEntitySnapshot, WorldSnapshot } from '@contracts';
import { Bus } from '../core/Bus';
import { SignalHub } from '../core/Signals';
import { Loop } from '../core/Loop';
import { PerfGovernor, type QualityProfile } from '../core/PerfGovernor';
import { Stage } from '../render/Stage';
import { Materials } from '../render/materials';
import { BurstPool, DustField, type BurstKind } from '../render/Particles';
import { LightShaft } from '../render/LightShaft';
import { PALETTE } from '../render/palette';
import { InputRouter } from '../player/input/InputRouter';
import { Scribe } from '../player/Scribe';
import { Terrain } from './Terrain';
import { EntityRegistry, type LiveEntity } from './EntityRegistry';
import { WorldColliders } from './Colliders';
import { EffectRunner, type EffectTarget, type RunOpts } from './EffectRunner';
import { TweenList, easeOutCubic, easeOutSettle, easeInOut, timed } from './Tweens';
import type { GateBuild } from './gates/types';

const MAX_TEMP_LIGHTS = 6;
/** لا أثر احتكاك أكثر من مرّة كل ٠٫٤ ثانية. */
const BUMP_THROTTLE = 0.4;

export class World implements EffectTarget {
  readonly bus = new Bus();
  readonly signals = new SignalHub();
  readonly stage: Stage;
  readonly terrain: Terrain;
  readonly materials = new Materials();
  readonly registry: EntityRegistry;
  /** 🅱️ حواجز العالم — الحجر يصدّ. تُملأ من الكيانات الصلبة ومن المنطقة. */
  readonly colliders = new WorldColliders();
  readonly bursts = new BurstPool();
  readonly dust: DustField;
  readonly scribe: Scribe;
  readonly runner: EffectRunner;
  readonly input: InputRouter;

  private readonly loop: Loop;
  private readonly perf: PerfGovernor;
  private readonly tweens = new TweenList();
  private readonly entities = new Map<string, LiveEntity>();
  private readonly shafts: LightShaft[] = [];
  /** ما تضيفه المنطقة من زينة (سقف، حطام، سرد بيئي) — يُتلَف عند التفريغ */
  private readonly decor: THREE.Object3D[] = [];
  private readonly tempLights: THREE.PointLight[] = [];
  private readonly gates = new Map<string, GateBuild>();

  private gateId = 'none';
  private currentGate: GateBuild | null = null;
  private tick = 0;
  private idSeq = 0;
  private perfClock = 0;
  /** ساعة الخطوات الثابتة — لخنق أثر الاحتكاك بالجدار */
  private bumpClock = 0;
  private lastBump = -1;
  private timeScale = 1;
  private targetTimeScale = 1;
  private kasrTint = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.perf = new PerfGovernor(this.signals, (p) => this.applyQuality(p));
    const profile = this.perf.profile;

    this.stage = new Stage(canvas, profile);
    this.terrain = new Terrain();
    this.registry = new EntityRegistry(this.materials);
    this.dust = new DustField(2600, 46);
    this.scribe = new Scribe(this.terrain);
    this.runner = new EffectRunner(this, this.signals);

    this.stage.scene.add(this.terrain.mesh);
    this.stage.scene.add(this.dust.points);
    this.stage.scene.add(this.bursts.points);
    this.stage.scene.add(this.scribe.object);

    this.dust.setDensity(profile.dustCount);
    this.bursts.setBudget(profile.burstCount);

    this.input = new InputRouter(canvas, (intent) => this.onIntent(intent));
    this.input.attach();

    this.scribe.onFootstep = (at) => {
      this.signals.cue('raml.slide', { x: at.x, y: at.y, z: at.z }, 0.25);
    };

    // الحجر يصدّ — ومن هنا يعرف النَّاقِش ذلك
    this.scribe.setCollider(this.colliders);

    // الاحتكاك بالجدار: غبار خفيف وحفيف رمل، مخنوقًا كي لا يصير ضجيجًا
    this.scribe.onBump = (at, nx, nz) => {
      if (this.bumpClock - this.lastBump < BUMP_THROTTLE) return;
      this.lastBump = this.bumpClock;
      const p = new THREE.Vector3(at.x + nx * 0.3, at.y + 0.55, at.z + nz * 0.3);
      this.bursts.burst('ghubar', p, 0.28, 0.24, 0.3);
      this.signals.cue('raml.slide', { x: p.x, y: p.y, z: p.z }, 0.3);
    };

    this.loop = new Loop({
      fixed: (step) => this.fixed(step),
      frame: (dt) => this.frame(dt),
    });

    window.addEventListener('resize', this.onResize);
    this.wireEvents();
  }

  // ── دورة الحياة ─────────────────────────────

  start(): void {
    this.loop.start();
  }

  stop(): void {
    this.loop.stop();
  }

  registerGate(gate: GateBuild): void {
    this.gates.set(gate.id, gate);
  }

  async loadGate(gateId: string): Promise<void> {
    const gate = this.gates.get(gateId);
    if (!gate) {
      console.warn('[عالم] لا بوابة باسم', gateId);
      return;
    }
    this.unloadGate();
    this.gateId = gateId;
    this.currentGate = gate;

    this.terrain.reset();
    gate.build(this);
    this.terrain.flush();

    this.scribe.teleport(gate.spawnAt, gate.spawnFacing ?? 0);
    this.stage.setFogDensity(gate.fogDensity ?? 0.0105);
    this.stage.sky.setHaze(gate.haze ?? 1);
    this.bus.emit({ e: 'gate.opened', gateId });
  }

  unloadGate(): void {
    this.runner.abort();
    this.tweens.clear();
    for (const id of Array.from(this.entities.keys())) this.hardRemove(id);
    for (const s of this.shafts) {
      this.stage.scene.remove(s.group);
      s.dispose();
    }
    this.shafts.length = 0;
    // زينة المنطقة تُتلَف حقًّا: أشكالها ومَوادّها ملك لها وحدها،
    // بخلاف أشكال الكيانات المشتركة في السجلّ. بلا هذا يتضخّم العرض
    // عند كل دخول وخروج — وهو ما يكشفه اختبار الخمسين دخولًا.
    for (const d of this.decor) {
      this.stage.scene.remove(d);
      disposeTree(d);
    }
    this.decor.length = 0;
    for (const l of this.tempLights) {
      this.stage.scene.remove(l);
      l.dispose();
    }
    this.tempLights.length = 0;
    this.bursts.clear();
    // ⚠️ لا بدّ منه: حواجز المنطقة الصريحة (جدران القاعة والحدود) ليست
    // كيانات، فلا يزيلها `hardRemove`. بلا هذا تتراكم عبر الدخولات المتكرّرة
    // حتى يمشي اللاعب في جدران غير مرئيّة — وهو ما يكشفه اختبار الخمسين دخولًا.
    this.colliders.clear();
    this.currentGate = null;
    this.gateId = 'none';
  }

  /**
   * الرجوع الفوري — أهم زر في اللعبة كلها.
   * اللاعب سيجرّب عشرات المرّات، ويجب ألّا يكلّفه الخطأ شيئًا (القانون ٤ و٦).
   */
  resetGate(): void {
    this.runner.abort();
    this.tweens.finishAll();
    this.bursts.clear();

    for (const [id, ent] of Array.from(this.entities.entries())) {
      if (ent.transient) this.hardRemove(id);
    }
    for (const l of this.tempLights) this.stage.scene.remove(l);
    this.tempLights.length = 0;

    this.terrain.reset();
    if (this.currentGate) this.currentGate.restore?.(this);

    // إعادة كل كيان دائم إلى موضعه وحالته الأولى
    for (const ent of this.entities.values()) {
      const home = ent.props['__home'] as { x: number; y: number; z: number } | undefined;
      if (home) {
        ent.object.position.set(home.x, home.y, home.z);
        this.colliders.moveTo(ent.id, home.x, home.y, home.z);
      }
      ent.object.scale.setScalar(1);
      ent.object.visible = true;
      ent.light = ent.maxLight;
      ent.open = false;
      this.applyGlow(ent, 0.55);
    }
    this.kasrTint = 0;
    this.stage.setKasrTint(0);
  }

  dispose(): void {
    this.stop();
    this.unloadGate();
    window.removeEventListener('resize', this.onResize);
    this.input.detach();
    this.scribe.dispose();
    this.dust.dispose();
    this.bursts.dispose();
    this.terrain.dispose();
    this.registry.dispose();
    this.materials.dispose();
    this.stage.dispose();
    this.bus.clear();
    this.signals.clear();
  }

  // ── واجهة العالم العامّة (WorldApi) ─────────────────────────────

  runEffects(fx: WorldEffect[], opts?: RunOpts): Promise<void> {
    return this.runner.run(fx, opts ?? {});
  }

  snapshot(): WorldSnapshot {
    const list: WorldEntitySnapshot[] = [];
    for (const ent of this.entities.values()) {
      const props: Record<string, string | number | boolean> = {
        light: ent.light,
        open: ent.open,
        height: ent.parts.height,
      };
      for (const [k, v] of Object.entries(ent.props)) {
        if (k.startsWith('__')) continue;
        if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') props[k] = v;
      }
      list.push({
        id: ent.id,
        kind: ent.kind,
        at: { x: ent.object.position.x, y: ent.object.position.y, z: ent.object.position.z },
        tags: ent.def.tags,
        props,
      });
    }
    return {
      playerAt: { x: this.scribe.position.x, y: this.scribe.position.y, z: this.scribe.position.z },
      entities: list,
      gateId: this.gateId,
      tick: this.tick,
    };
  }

  focusCameraOn(entityId: string, ms = 900): void {
    const ent = this.entities.get(entityId);
    if (!ent) return;
    const from = { yaw: this.scribe.yaw, pitch: this.scribe.pitch };
    const dx = ent.object.position.x - this.scribe.position.x;
    const dz = ent.object.position.z - this.scribe.position.z;
    const dy = ent.object.position.y + ent.parts.height * 0.55 - (this.scribe.position.y + 1.6);
    const toYaw = Math.atan2(-dx, -dz);
    const toPitch = Math.atan2(dy, Math.hypot(dx, dz));
    let delta = toYaw - from.yaw;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;

    this.tweens.add(timed(ms, (t) => {
      const e = easeInOut(t);
      this.scribe.yaw = from.yaw + delta * e;
      this.scribe.pitch = from.pitch + (toPitch - from.pitch) * e;
    }));
  }

  spawn(kind: string, at: Vec3, props: Record<string, unknown> = {}): string {
    const id = typeof props['id'] === 'string' ? (props['id'] as string) : this.nextId(kind);
    this.build(id, kind, at, props, false, true);
    return id;
  }

  despawn(id: string): void {
    void this.remove(id);
  }

  /** الأفعال المتاحة في السياق الحالي — يقرؤها من يؤلّف النقوش. */
  availableActions(): string[] {
    return this.currentGate?.actions ?? [];
  }

  entity(id: string): LiveEntity | undefined {
    return this.entities.get(id);
  }

  /** يضيف عمود ضوء إلى المشهد الحالي — تبنيه المناطق عند تركيبها. */
  addShaft(shaft: LightShaft, at: Vec3): void {
    shaft.group.position.set(at.x, at.y, at.z);
    this.stage.scene.add(shaft.group);
    this.shafts.push(shaft);
  }

  addDecor(object: THREE.Object3D): void {
    this.stage.scene.add(object);
    this.decor.push(object);
  }

  // ── تحقيق EffectTarget ─────────────────────────────

  /**
   * تجسيد شيء في العالم.
   * لا يظهر فجأة أبدًا: ينشقّ الرمل، ويتصاعد الغبار، وترتفع الكتلة
   * من تحت الأرض حتى تستقرّ بارتجاجة خفيفة. **هذه هي اللحظة.**
   */
  place(what: string, at: Vec3, id: string | undefined, meta: Record<string, unknown> | undefined): Promise<void> {
    const finalId = id ?? this.nextId(what);
    if (this.entities.has(finalId)) this.hardRemove(finalId);
    const ent = this.build(finalId, what, at, meta ?? {}, true, false);
    if (!ent) return Promise.resolve();

    const groundY = ent.object.position.y;
    const pos = { x: at.x, y: groundY, z: at.z };

    if (ent.def.emerges) {
      const depth = Math.max(1.2, ent.parts.height * 1.06);
      ent.object.position.y = groundY - depth;
      ent.object.visible = true;

      // ينشقّ الرمل قبل أن يظهر شيء — الغبار يسبق الحجر
      this.bursts.burst('ghubar', new THREE.Vector3(at.x, groundY + 0.15, at.z), 1, ent.parts.radius * 1.15, 0.75);
      this.signals.cue('hajar.rise', pos, 0.9);

      const riseMs = 620 + Math.min(420, ent.parts.height * 34);
      this.tweens.add(timed(riseMs, (t) => {
        ent.object.position.y = groundY - depth + depth * easeOutSettle(t);
      }, () => {
        ent.object.position.y = groundY;
        // الاستقرار: نفثة ثانية أوسع وأخفض + رنين الحجر
        this.bursts.burst('ghubar', new THREE.Vector3(at.x, groundY + 0.1, at.z), 0.7, ent.parts.radius * 1.5, 0.35);
        this.signals.cue('hajar.settle', pos, 0.7);
      }));
    } else {
      ent.object.scale.setScalar(0.001);
      this.bursts.burst('ghubar', new THREE.Vector3(at.x, groundY + 0.4, at.z), 0.9, ent.parts.radius, 0.6);
      this.signals.cue('hajar.settle', pos, 0.7);
      this.tweens.add(timed(520, (t) => {
        ent.object.scale.setScalar(0.001 + easeOutCubic(t) * 0.999);
      }));
    }

    // الوعد يُحلّ فورًا: الحركة تكمل وحدها كي يبقى التتابع بفاصل ٨٠ﻡ.ث
    return Promise.resolve();
  }

  remove(id: string): Promise<void> {
    const ent = this.entities.get(id);
    if (!ent) return Promise.resolve();
    const p = ent.object.position;
    this.bursts.burst('ghubar', new THREE.Vector3(p.x, p.y + ent.parts.height * 0.3, p.z), 0.8, ent.parts.radius, 0.5);
    this.signals.cue('raml.slide', { x: p.x, y: p.y, z: p.z }, 0.6);
    const startY = p.y;
    const depth = Math.max(1.2, ent.parts.height * 1.06);
    this.tweens.add(timed(460, (t) => {
      ent.object.position.y = startY - depth * easeOutCubic(t);
    }, () => this.hardRemove(id)));
    return Promise.resolve();
  }

  move(id: string, to: Vec3, ms: number): Promise<void> {
    const ent = this.entities.get(id);
    if (!ent) return Promise.resolve();
    const from = ent.object.position.clone();
    const groundY = this.terrain.heightAt(to.x, to.z);
    const target = new THREE.Vector3(to.x, ent.def.emerges ? groundY : to.y, to.z);
    this.tweens.add(timed(Math.max(60, ms), (t) => {
      ent.object.position.lerpVectors(from, target, easeInOut(t));
      // الحاجز يسير مع الحجر — وإلّا صدّ اللاعبَ حجرٌ لم يعد هناك
      const p = ent.object.position;
      this.colliders.moveTo(id, p.x, p.y, p.z);
    }, () => {
      this.colliders.moveTo(id, target.x, target.y, target.z);
    }));
    return Promise.resolve();
  }

  setOpen(id: string, open: boolean): Promise<void> {
    const ent = this.entities.get(id);
    if (!ent) return Promise.resolve();
    if (ent.open === open) return Promise.resolve();
    ent.open = open;

    const leaves = ent.object.getObjectByName('khashab');
    const p = ent.object.position;
    this.signals.cue('bab.creak', { x: p.x, y: p.y, z: p.z }, 1);

    if (leaves) {
      const from = leaves.position.y;
      const drop = ent.parts.height * 0.82;
      const to = open ? -drop : 0;
      this.tweens.add(timed(1500, (t) => {
        leaves.position.y = from + (to - from) * easeInOut(t);
      }));
      this.bursts.burst('ghubar', new THREE.Vector3(p.x, p.y + 0.3, p.z), 1.2, ent.parts.radius * 1.2, 0.4);
    }

    // الخَتْم يستيقظ حين تُفتح البوّابة
    this.applyGlow(ent, open ? 3.2 : 0.55);
    if (open) {
      this.bursts.burst('sharar', new THREE.Vector3(p.x, p.y + ent.parts.height * 0.45, p.z), 1.4, ent.parts.radius * 0.8, 0.7);
      this.signals.cue('ranin', { x: p.x, y: p.y, z: p.z }, 1);
    }
    return Promise.resolve();
  }

  emit(fx: string, at: Vec3, meta: Record<string, unknown> | undefined): Promise<void> {
    const v = new THREE.Vector3(at.x, at.y, at.z);
    const amount = typeof meta?.['amount'] === 'number' ? (meta['amount'] as number) : 1;
    const kind = FX_MAP[fx] ?? 'sharar';
    this.bursts.burst(kind, v, amount, 0.8, 0.7);
    if (kind === 'sharar') this.signals.cue('ranin', at, 0.7);
    else if (kind === 'kasr') this.signals.cue('tashaqquq', at, 0.9);
    else if (kind === 'ramad') this.signals.cue('ramad', at, 0.8);
    else this.signals.cue('raml.slide', at, 0.5);
    return Promise.resolve();
  }

  /**
   * إصابة. الضابط الشرعي: **لا دم ولا جثث.**
   * حين ينفد ضوء الخَلَل ينطفئ رمادًا يتناثر ثم يذهب.
   */
  strike(targetId: string, amount: number, _element: string | undefined): Promise<void> {
    const ent = this.entities.get(targetId);
    if (!ent) return Promise.resolve();
    ent.light = Math.max(0, ent.light - Math.abs(amount));
    const p = ent.object.position;
    const at = new THREE.Vector3(p.x, p.y + ent.parts.height * 0.5, p.z);
    this.bursts.burst('kasr', at, 0.7, ent.parts.radius * 0.7, 0.55);
    this.signals.cue('tashaqquq', { x: at.x, y: at.y, z: at.z }, 0.8);

    // ارتجاجة قصيرة تدلّ على الإصابة بلا أي أثر دموي
    const base = ent.object.position.clone();
    this.tweens.add(timed(220, (t) => {
      const k = (1 - t) * 0.12;
      ent.object.position.set(base.x + Math.sin(t * 48) * k, base.y, base.z + Math.cos(t * 41) * k);
    }, () => ent.object.position.copy(base)));

    if (ent.light <= 0) this.quench(ent);
    return Promise.resolve();
  }

  mend(targetId: string, amount: number): Promise<void> {
    const ent = this.entities.get(targetId);
    if (!ent) return Promise.resolve();
    ent.light = Math.min(ent.maxLight, ent.light + Math.abs(amount));
    const p = ent.object.position;
    this.bursts.burst('sharar', new THREE.Vector3(p.x, p.y + ent.parts.height * 0.45, p.z), 0.8, ent.parts.radius * 0.7, 0.85);
    this.signals.cue('ranin', { x: p.x, y: p.y, z: p.z }, 0.7);
    return Promise.resolve();
  }

  speak(textAr: string, speaker: string | undefined): Promise<void> {
    this.signals.emit({ s: 'speak', textAr, speaker });
    return Promise.resolve();
  }

  light(at: Vec3, radius: number, ms: number): Promise<void> {
    if (this.tempLights.length >= MAX_TEMP_LIGHTS) {
      const old = this.tempLights.shift();
      if (old) this.stage.scene.remove(old);
    }
    const l = new THREE.PointLight(PALETTE.glow, 0, Math.max(1, radius), 1.7);
    l.position.set(at.x, at.y + 0.6, at.z);
    this.stage.scene.add(l);
    this.tempLights.push(l);

    const peak = radius * 1.6;
    this.tweens.add(timed(Math.max(120, ms), (t) => {
      // إشراق سريع ثم خفوت بطيء
      l.intensity = t < 0.15 ? peak * (t / 0.15) : peak * (1 - (t - 0.15) / 0.85);
    }, () => {
      this.stage.scene.remove(l);
      const i = this.tempLights.indexOf(l);
      if (i >= 0) this.tempLights.splice(i, 1);
      l.dispose();
    }));
    this.bursts.burst('sharar', new THREE.Vector3(at.x, at.y + 0.4, at.z), 0.6, radius * 0.3, 0.8);
    return Promise.resolve();
  }

  shape(kind: 'raise' | 'lower' | 'flatten', at: Vec3, radius: number, amount: number): Promise<void> {
    const steps = 10;
    const per = amount / steps;
    let done = 0;
    this.bursts.burst('ghubar', new THREE.Vector3(at.x, this.terrain.heightAt(at.x, at.z) + 0.2, at.z), 1.1, radius * 0.75, 0.55);
    this.signals.cue('raml.slide', at, 0.9);
    this.tweens.add(timed(560, (t) => {
      const want = Math.round(t * steps);
      while (done < want) {
        this.terrain.shape(kind, at.x, at.z, radius, per);
        done++;
      }
    }, () => {
      while (done < steps) {
        this.terrain.shape(kind, at.x, at.z, radius, per);
        done++;
      }
    }));
    return Promise.resolve();
  }

  // ── الداخل ─────────────────────────────

  private build(
    id: string,
    kind: string,
    at: Vec3,
    props: Record<string, unknown>,
    transient: boolean,
    instant: boolean
  ): LiveEntity | null {
    const made = this.registry.create(kind, props);
    if (!made) {
      console.warn('[عالم] كيان مجهول:', kind);
      return null;
    }
    const groundY = made.def.emerges || at.y === 0 ? this.terrain.heightAt(at.x, at.z) : at.y;
    made.object.position.set(at.x, groundY, at.z);
    const rot = typeof props['rotY'] === 'number' ? (props['rotY'] as number) : 0;
    made.object.rotation.y = rot;

    const maxLight = typeof props['light'] === 'number' ? (props['light'] as number) : 1;
    const ent: LiveEntity = {
      id,
      kind,
      def: made.def,
      object: made.object,
      parts: made.parts,
      props: { ...props, __home: { x: at.x, y: groundY, z: at.z } },
      light: maxLight,
      maxLight,
      transient,
      open: false,
    };
    if (!instant && !made.def.emerges) made.object.scale.setScalar(0.001);
    this.entities.set(id, ent);
    this.stage.scene.add(made.object);
    this.addBlocker(ent, rot);
    this.applyGlow(ent, typeof props['glow'] === 'number' ? (props['glow'] as number) : 0.55);
    return ent;
  }

  private hardRemove(id: string): void {
    const ent = this.entities.get(id);
    if (!ent) return;
    this.stage.scene.remove(ent.object);
    // حاجزه يذهب معه، وإلّا بقي حجر غير مرئيّ يصدّ اللاعب
    this.colliders.remove(id);
    // الأشكال مشتركة في السجلّ — لا تُتلَف هنا، فقط تُفصَل
    this.entities.delete(id);
  }

  /**
   * يشتقّ حاجز الكيان من بصمته المعرّفة في السجلّ.
   * إن لم تكن له بصمة وكان صلبًا اشتُقّ صندوق من `parts.radius` — تقدير
   * خشن لكنه أفضل من المرور من الحجر.
   */
  private addBlocker(ent: LiveEntity, rotY: number): void {
    const fp = ent.def.footprint?.(ent.props, ent.parts) ?? null;
    if (!fp && !ent.def.solid) return;

    const p = ent.object.position;
    const height = fp?.hy !== undefined ? fp.hy * 2 : Math.max(0.2, ent.parts.height);
    const hy = height * 0.5;
    const walkable = fp?.walkable === true;

    if (fp?.kind === 'cylinder') {
      this.colliders.addCylinder({
        cx: p.x, cy: p.y + hy, cz: p.z,
        radius: fp.hx, hy, id: ent.id, walkable,
      });
      return;
    }
    this.colliders.addBox({
      cx: p.x, cy: p.y + hy, cz: p.z,
      hx: fp ? fp.hx : ent.parts.radius,
      hz: fp ? fp.hz : ent.parts.radius,
      hy,
      rotY,
      id: ent.id,
      walkable,
    });
  }

  /** الانطفاء كرماد — لا موت ولا جثّة. */
  private quench(ent: LiveEntity): void {
    const p = ent.object.position.clone();
    this.bursts.burst('ramad', new THREE.Vector3(p.x, p.y + ent.parts.height * 0.45, p.z), 1.6, ent.parts.radius, 0.5);
    this.signals.cue('ramad', { x: p.x, y: p.y, z: p.z }, 1);
    this.tweens.add(timed(760, (t) => {
      const k = 1 - easeOutCubic(t);
      ent.object.scale.setScalar(Math.max(0.001, k));
      ent.object.position.y = p.y + (1 - k) * 0.7;
    }, () => this.hardRemove(ent.id)));
  }

  /** شدّة وهج كيان: 0 مطفأ · 0٫55 نائم · >1٫6 مستيقظ. */
  setGlow(id: string, strength: number): void {
    const ent = this.entities.get(id);
    if (ent) this.applyGlow(ent, strength);
  }

  private applyGlow(ent: LiveEntity, strength: number): void {
    const g = ent.object.getObjectByName('wahaj');
    if (!(g instanceof THREE.Mesh)) return;
    if (g.userData['own'] === true) {
      const m = g.material as THREE.MeshBasicMaterial;
      m.color.set(PALETTE.glow).multiplyScalar(Math.max(0, strength));
    } else {
      g.material = strength > 1.6 ? this.materials.glow : this.materials.emberGlow;
    }
    g.visible = strength > 0.01;
  }

  private nextId(kind: string): string {
    this.idSeq++;
    return `${kind}-${this.idSeq}`;
  }

  private onIntent(intent: import('@contracts').InputIntent): void {
    this.scribe.applyIntent(intent);
    if (intent.i === 'cancel') {
      // «أوقِف» — إلغاء أي دفعة آثار جارية فورًا (القاعدة ٢)
      this.runner.abort();
      this.input.releaseLook();
    }
  }

  private wireEvents(): void {
    // لغة النقش البصرية — مربوطة بأحداث العقود لا بمنطق داخلي
    this.bus.on('naqsh.start', () => {
      this.targetTimeScale = 0.6;
      const e = this.scribe.eye();
      this.bursts.burst('sharar', e, 0.5, 0.3, 0.9);
    });
    this.bus.on('naqsh.done', () => {
      this.targetTimeScale = 1;
    });
    this.bus.on('kasr.raised', () => {
      this.kasrTint = 1;
      this.targetTimeScale = 1;
      const e = this.scribe.eye();
      this.bursts.burst('kasr', e, 1, 1.2, 0.5);
      this.signals.cue('tashaqquq', { x: e.x, y: e.y, z: e.z }, 1);
    });
    this.bus.on('gate.completed', () => {
      const e = this.scribe.eye();
      this.bursts.burst('sharar', e, 2, 2.5, 0.9);
      this.signals.cue('ranin', { x: e.x, y: e.y, z: e.z }, 1);
    });
  }

  private applyQuality(p: QualityProfile): void {
    this.stage.applyProfile(p);
    this.dust.setDensity(p.dustCount);
    this.bursts.setBudget(p.burstCount);
  }

  private readonly onResize = (): void => {
    this.stage.resize();
  };

  private fixed(step: number): void {
    this.tick++;
    this.bumpClock += step;
    this.input.update();
    this.scribe.hastened = this.input.hastened;
    this.scribe.turnInput = this.input.turnAxis;
    this.scribe.step(step * this.timeScale);
  }

  private frame(dt: number): void {
    const scaled = dt * this.timeScale;
    this.timeScale += (this.targetTimeScale - this.timeScale) * Math.min(1, dt * 4);

    this.tweens.update(scaled);
    this.terrain.flush();
    this.bursts.update(scaled);
    this.dust.update(scaled, this.stage.camera);
    for (const s of this.shafts) s.update(scaled);
    this.currentGate?.update?.(this, scaled);

    this.scribe.driveCamera(this.stage.camera, dt);
    this.stage.followShadow(this.scribe.position);

    if (this.kasrTint > 0) {
      this.kasrTint = Math.max(0, this.kasrTint - dt * 0.55);
      this.stage.setKasrTint(this.kasrTint * 0.8);
    }

    this.perfClock += dt;
    if (this.perfClock > 0.25) {
      this.perf.sample(this.loop.fps, this.perfClock);
      this.perfClock = 0;
    }

    this.stage.render(dt);
  }
}

/** يتلف أشكال ومواد شجرة كائنات بالكامل. */
function disposeTree(root: THREE.Object3D): void {
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o.geometry && !seenGeo.has(o.geometry)) {
      seenGeo.add(o.geometry);
      o.geometry.dispose();
    }
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (m && !seenMat.has(m)) {
        seenMat.add(m);
        m.dispose();
      }
    }
  });
}

/** ترجمة اسم الأثر البصري إلى نوع نفثة. بيانات لا كود. */
const FX_MAP: Record<string, BurstKind> = {
  ghubar: 'ghubar',
  raml: 'ghubar',
  sharar: 'sharar',
  wahaj: 'sharar',
  ranin: 'sharar',
  ramad: 'ramad',
  intifa: 'ramad',
  kasr: 'kasr',
  khalal: 'kasr',
};
