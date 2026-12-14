import { BgmEngine, BgmTrack } from './BgmEngine';

const REACTIONS = ['cheer', 'boo-light', 'boo-strong', 'laugh'] as const;
type Reaction = typeof REACTIONS[number];

/**
 * Procedural Web Audio API sound synthesizer for crisp, dry billiards acoustics:
 * - Clean phenolic ball-ball clacks, leather cue strikes, cushion thuds, pocket drops
 * - Escalating pentatonic combo chimes on legal pots + subtle foul tone
 * - Paired with switchable studio-warm Billiards Club BGM engine
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public readonly bgm = new BgmEngine();
  private _muted = false;
  private appSuspended = false;
  private lastClackTime = 0;
  private lastCushionTime = 0;

  constructor() {
    this.bindLifecycleListeners();
  }

  public get muted(): boolean {
    return this._muted;
  }

  public set muted(val: boolean) {
    this._muted = val;
    if (val) {
      this.stopShowcaseCheer();
      this.stopJudgeReaction();
    }
    this.bgm.setGlobalMuted(val);
  }

  private onVisibilityChange = (): void => {
    this.setAppSuspended(document.hidden);
  };

  private onPageHide = (): void => {
    this.setAppSuspended(true);
  };

  private onPageShow = (): void => {
    if (!document.hidden) {
      this.setAppSuspended(false);
    }
  };

  private onNativePause = (): void => {
    this.setAppSuspended(true);
  };

  private onNativeResume = (): void => {
    if (!document.hidden) {
      this.setAppSuspended(false);
    }
  };

  private onCustomAppState = (e: Event): void => {
    const active = Boolean((e as CustomEvent<{ active?: boolean }>).detail?.active);
    this.setAppSuspended(!active);
  };

  private bindLifecycleListeners(): void {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('pause', this.onNativePause);
    document.addEventListener('resume', this.onNativeResume);
    window.addEventListener('pagehide', this.onPageHide);
    window.addEventListener('pageshow', this.onPageShow);
    window.addEventListener('freeze', this.onPageHide);
    window.addEventListener('probilliards-app-state', this.onCustomAppState);
  }

  public setAppSuspended(suspended: boolean): void {
    if (this.appSuspended === suspended) return;
    this.appSuspended = suspended;
    this.bgm.setAppSuspended(suspended);
    if (!this.ctx) return;
    if (suspended) {
      this.stopShowcaseCheer();
      this.stopJudgeReaction();
      if (this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
  }

  public unlock(): void {
    if (this.appSuspended || (typeof document !== 'undefined' && document.hidden)) return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      void this.prepareJudgeReactions(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.bgm.attach(this.ctx);
  }

  public setBgmTrack(track: BgmTrack): void {
    this.bgm.setTrack(track);
    if (track !== 'off') {
      this.unlock();
    }
  }

  public setBgmVolume(vol01: number): void {
    this.bgm.setVolume(vol01);
  }

  public judgeSounds = true;
  private readonly reactions = new Map<Reaction, AudioBuffer>();
  private reaction?: { key: Reaction; source: AudioBufferSourceNode; gain: GainNode; start: number };

  private async prepareJudgeReactions(ctx: AudioContext): Promise<void> {
    await Promise.all(REACTIONS.map(async key => {
      try {
        const response = await fetch('./audio/' + key + '.mp3');
        if (response.ok) this.reactions.set(key, await ctx.decodeAudioData(await response.arrayBuffer()));
      } catch {
        // A missing clip must never delay a score or interrupt the other sounds.
      }
    }));
  }

  public playJudgeReaction(score: number): void {
    const ctx = this.ctx;
    if (!ctx || this.muted || this.appSuspended || !this.judgeSounds) return;
    const key = score >= 9 ? 'cheer' : score === 6 ? 'boo-light' :
      score === 3 ? 'boo-strong' : score === 0 ? 'laugh' : null;
    if (!key) return;
    const buffer = this.reactions.get(key);
    if (!buffer) return;
    const now = ctx.currentTime;
    // Several spectators reacting to one shot should sound like one audience.
    if (this.reaction?.key === key && now - this.reaction.start < 0.85) return;
    this.stopJudgeReaction();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = 0.8;
    source.connect(gain).connect(ctx.destination);
    this.reaction = { key, source, gain, start: now };
    this.bgm.duckForReaction(true);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      if (this.reaction?.source === source) {
        this.reaction = undefined;
        this.bgm.duckForReaction(false);
      }
    };
    source.start(now + 0.13);
  }

  public stopJudgeReaction(): void {
    if (!this.reaction || !this.ctx) return;
    const { source, gain } = this.reaction;
    const now = this.ctx.currentTime;
    gain.gain.setTargetAtTime(0, now, 0.022);
    source.stop(now + 0.12);
    this.reaction = undefined;
    this.bgm.duckForReaction(false);
  }

  private cheerBuffer: AudioBuffer | null = null;
  private cheer: AudioBufferSourceNode | null = null;
  private loadingApplause = false;
  private applauseEnabled = true;

  public get openingApplause(): boolean {
    return this.applauseEnabled;
  }

  public set openingApplause(enabled: boolean) {
    this.applauseEnabled = enabled;
    if (!enabled) this.stopShowcaseCheer();
  }

  // CC0 hall recording by eXpl0it3r, trimmed, equalized and faded before packaging.
  // https://opengameart.org/content/applause-in-a-large-hall-or-church
  public async prepareOpeningApplause(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx || !this.applauseEnabled || this.cheerBuffer || this.loadingApplause) return;
    this.loadingApplause = true;
    try {
      const response = await fetch(new URL('./opening-applause.mp3', import.meta.url));
      if (response.ok) this.cheerBuffer = await ctx.decodeAudioData(await response.arrayBuffer());
    } catch {
      // Keep the intro silent if decoding fails. Retry on the next lobby visit.
    } finally {
      this.loadingApplause = false;
    }
  }

  public playShowcaseCheer(): void {
    this.stopShowcaseCheer();
    if (!this.ctx || this._muted || this.appSuspended || !this.applauseEnabled || !this.cheerBuffer) return;
    this.cheer = this.ctx.createBufferSource();
    this.cheer.buffer = this.cheerBuffer;
    this.cheer.connect(this.ctx.destination);
    this.cheer.start();
  }

  public stopShowcaseCheer(): void {
    this.cheer?.stop();
    this.cheer?.disconnect();
    this.cheer = null;
  }

  public dispose(): void {
    this.stopShowcaseCheer();
    this.stopJudgeReaction();
    if (typeof document !== 'undefined' && typeof window !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
      document.removeEventListener('pause', this.onNativePause);
      document.removeEventListener('resume', this.onNativeResume);
      window.removeEventListener('pagehide', this.onPageHide);
      window.removeEventListener('pageshow', this.onPageShow);
      window.removeEventListener('freeze', this.onPageHide);
      window.removeEventListener('probilliards-app-state', this.onCustomAppState);
    }
    this.bgm.dispose();
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * 0.35);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /**
   * Leather tip & maple shaft striking the phenolic cue ball.
   */
  public playCueStrike(power01: number): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.noiseBuffer) return;

    const safePower = Number.isFinite(power01) ? Math.max(0.05, Math.min(1, power01)) : 0.5;
    const now = this.ctx.currentTime;
    const gainScale = Math.max(0.12, Math.min(1, Math.pow(safePower, 0.85)));

    // 1. Crisp leather-tip transient click
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1650 + safePower * 900, now);
    filter.Q.setValueAtTime(2.4, now);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(gainScale * 0.65, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.ctx.destination);
    noise.start(now);
    noise.stop(now + 0.032);

    // 2. Warm wooden shaft thump resonance
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(215 + safePower * 55, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.048);

    const oGain = this.ctx.createGain();
    oGain.gain.setValueAtTime(gainScale * 0.42, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(oGain);
    oGain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /**
   * Signature sharp phenolic-on-phenolic billiard ball clack.
   */
  public playBallClack(impactSpeed: number): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.noiseBuffer) return;

    const now = this.ctx.currentTime;
    if (now - this.lastClackTime < 0.012) return;
    this.lastClackTime = now;

    const norm = Math.min(1, impactSpeed / 5.2);
    const vol = Math.max(0.04, Math.pow(norm, 0.72) * 0.75);
    const pitchJitter = 0.95 + Math.random() * 0.1;

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(2420 * pitchJitter, now);
    osc1.frequency.exponentialRampToValueAtTime(1950 * pitchJitter, now + 0.022);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(4920 * pitchJitter, now);
    osc2.frequency.exponentialRampToValueAtTime(3800 * pitchJitter, now + 0.014);

    const g1 = this.ctx.createGain();
    g1.gain.setValueAtTime(vol * 0.55, now);
    g1.gain.exponentialRampToValueAtTime(0.0008, now + 0.028);

    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(vol * 0.32, now);
    g2.gain.exponentialRampToValueAtTime(0.0008, now + 0.016);

    osc1.connect(g1).connect(this.ctx.destination);
    osc2.connect(g2).connect(this.ctx.destination);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.032);
    osc2.stop(now + 0.02);

    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(3400 * pitchJitter, now);
    hp.Q.setValueAtTime(1.6, now);

    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(vol * 0.85, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.012);

    crack.connect(hp).connect(cg).connect(this.ctx.destination);
    crack.start(now);
    crack.stop(now + 0.015);
  }

  /**
   * Muffled rubber cushion rebound thud.
   */
  public playCushionHit(impactSpeed: number, isJaw: boolean): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    if (now - this.lastCushionTime < 0.025) return;
    this.lastCushionTime = now;

    const norm = Math.min(1, impactSpeed / 4.5);
    const vol = Math.max(0.04, Math.pow(norm, 0.78) * 0.52);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isJaw ? 145 : 108, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.075);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /**
   * Hollow pocket leather drop & ball-return rattle.
   */
  public playPocketDrop(isCueScratch: boolean): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const offsets = [0, 0.075, 0.14];
    const freqs = isCueScratch ? [210, 150, 115] : [310, 240, 185];

    offsets.forEach((delay, idx) => {
      if (!this.ctx) return;
      const t = now + delay;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freqs[idx], t);
      osc.frequency.exponentialRampToValueAtTime(freqs[idx] * 0.52, t + 0.08);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.24 / (idx + 1), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.095);
    });
  }

  /**
   * Bright ascending pentatonic chime when potting balls (pitch climbs with consecutive streak!).
   */
  public playPotChime(comboStep: number): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const idx = Math.max(0, Math.min(scale.length - 1, comboStep - 1));
    const rootFreq = scale[idx];
    const fifthFreq = rootFreq * 1.498;

    const now = this.ctx.currentTime;
    const notes = [
      { freq: rootFreq, delay: 0.02, dur: 0.30, amp: 0.13 },
      { freq: fifthFreq, delay: 0.085, dur: 0.34, amp: 0.09 },
    ];

    for (const n of notes) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.delay);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + n.delay);
      g.gain.linearRampToValueAtTime(n.amp, now + n.delay + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, now + n.delay + n.dur);

      osc.connect(g).connect(this.ctx.destination);
      osc.start(now + n.delay);
      osc.stop(now + n.delay + n.dur + 0.02);
    }
  }

  /**
   * Subtle low descending notification tone on fouls.
   */
  public playFoulTone(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = [
      { freq: 240, delay: 0, dur: 0.15 },
      { freq: 185, delay: 0.13, dur: 0.24 },
    ];

    for (const n of notes) {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, now + n.delay);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12, now + n.delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + n.delay + n.dur);

      osc.connect(g).connect(this.ctx.destination);
      osc.start(now + n.delay);
      osc.stop(now + n.delay + n.dur + 0.02);
    }
  }

  /**
   * Crisp, dry leather-tip chalking rub (3 rapid light powdery strokes — zero reverb or rolling noise).
   */
  public playChalkRub(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.noiseBuffer) return;

    const now = this.ctx.currentTime;
    const strokes = [
      { delay: 0.0, dur: 0.068, freq: 2950, gain: 0.22 },
      { delay: 0.088, dur: 0.064, freq: 3350, gain: 0.20 },
      { delay: 0.172, dur: 0.072, freq: 2750, gain: 0.18 },
    ];

    for (const s of strokes) {
      const t = now + s.delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(s.freq, t);
      bp.frequency.linearRampToValueAtTime(s.freq * 1.18, t + s.dur);
      bp.Q.setValueAtTime(2.6, t);

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1600, t);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(s.gain, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.001, t + s.dur);

      src.connect(bp).connect(hp).connect(g).connect(this.ctx.destination);
      src.start(t, Math.random() * 0.15, s.dur + 0.01);
      src.stop(t + s.dur + 0.012);
    }
  }

  /**
   * Sparkling metallic gold-coin shower chime when earning reward coins!
   */
  public playCoinReward(amount = 50): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const clinks = amount >= 100
      ? [
          { freq: 1318.5, delay: 0.0, dur: 0.20, vol: 0.13 },
          { freq: 1568.0, delay: 0.065, dur: 0.22, vol: 0.14 },
          { freq: 1975.5, delay: 0.13, dur: 0.24, vol: 0.15 },
          { freq: 2637.0, delay: 0.20, dur: 0.36, vol: 0.16 },
          { freq: 3136.0, delay: 0.28, dur: 0.38, vol: 0.12 },
        ]
      : [
          { freq: 1318.5, delay: 0.0, dur: 0.18, vol: 0.12 },
          { freq: 1760.0, delay: 0.075, dur: 0.22, vol: 0.14 },
          { freq: 2637.0, delay: 0.155, dur: 0.32, vol: 0.15 },
        ];

    for (const c of clinks) {
      const t = now + c.delay;
      // Primary crisp coin ping
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(c.freq, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(c.vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, t + c.dur);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + c.dur + 0.02);

      // Metallic harmonic overtone (2.01x shimmer)
      const over = this.ctx.createOscillator();
      over.type = 'triangle';
      over.frequency.setValueAtTime(c.freq * 2.01, t);
      const og = this.ctx.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.linearRampToValueAtTime(c.vol * 0.36, t + 0.006);
      og.gain.exponentialRampToValueAtTime(0.0005, t + c.dur * 0.65);
      over.connect(og).connect(this.ctx.destination);
      over.start(t);
      over.stop(t + c.dur * 0.7 + 0.02);
    }
  }
}
