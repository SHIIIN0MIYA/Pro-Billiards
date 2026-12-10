export type BgmTrack = 'jazz-lounge' | 'lofi-chill' | 'crucible-focus' | 'off';

export const BGM_TRACK_LABELS: Record<BgmTrack, string> = {
  'jazz-lounge': '🎷 爵士厅',
  'lofi-chill': '🌙 Lo-Fi',
  'crucible-focus': '🎻 专注',
  off: '🔇 关闭',
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface BarPattern {
  chords: number[][]; // 4-bar or 8-bar MIDI chord voicings
  bass: number[][];   // 4 quarter-note bass MIDI notes per bar
  melody: Array<number | null>[]; // 8 eighth-note gentle melody hits per bar
}

// 1. Smoky Championship Jazz Billiards Lounge (Fm9 - Bb13 - Ebmaj9 - C7#9)
const JAZZ_LOUNGE: BarPattern = {
  chords: [
    [53, 56, 60, 63, 67], // Fm9
    [58, 62, 65, 68, 72], // Bb13
    [51, 55, 58, 62, 65], // Ebmaj9
    [48, 52, 58, 63, 67], // C7#9
    [53, 56, 60, 63, 67], // Fm9
    [49, 53, 56, 59, 63], // Db9
    [55, 59, 62, 65, 68], // G7b9
    [48, 52, 55, 58, 62], // C9
  ],
  bass: [
    [41, 44, 48, 46],
    [46, 50, 53, 51],
    [39, 43, 46, 48],
    [36, 40, 43, 42],
    [41, 44, 48, 45],
    [37, 41, 44, 42],
    [43, 47, 50, 48],
    [36, 40, 43, 40],
  ],
  melody: [
    [null, 72, null, 75, null, 72, 70, null],
    [68, null, null, 72, null, 70, null, null],
    [67, null, 70, null, 74, null, 70, null],
    [null, 67, null, 63, null, null, 67, null],
    [72, null, 75, null, 77, null, 75, null],
    [72, null, null, 68, null, 65, null, null],
    [null, 67, 71, null, 74, null, 71, null],
    [72, null, null, null, 67, null, null, null],
  ],
};

// 2. Late-Night Velvet Lo-Fi Chill (Dm9 - G13 - Cmaj9 - A7b13)
const LOFI_CHILL: BarPattern = {
  chords: [
    [50, 53, 57, 60, 64], // Dm9
    [55, 59, 62, 64, 69], // G13
    [48, 52, 55, 59, 62], // Cmaj9
    [45, 49, 55, 57, 60], // A7#9
    [50, 53, 57, 60, 64], // Dm9
    [53, 57, 60, 64, 67], // Fmaj9
    [52, 55, 59, 62, 67], // Em9
    [45, 49, 52, 55, 61], // A7
  ],
  bass: [
    [38, 38, 45, 41],
    [43, 43, 47, 45],
    [36, 36, 43, 40],
    [33, 33, 40, 37],
    [38, 41, 45, 43],
    [41, 41, 45, 48],
    [40, 40, 43, 47],
    [33, 37, 40, 36],
  ],
  melody: [
    [69, null, 72, null, 76, null, 74, null],
    [71, null, null, 74, null, 72, null, null],
    [67, null, 71, null, 72, null, null, null],
    [null, 69, null, 67, null, 64, null, null],
    [69, null, 74, null, 76, null, 72, null],
    [69, null, null, 72, null, 67, null, null],
    [64, null, 67, null, 71, null, 69, null],
    [null, 64, null, null, 61, null, null, null],
  ],
};

// 3. Crucible Tournament Focus (Am9 - Fmaj7 - Cmaj9 - G6 serene felt piano & warm strings)
const CRUCIBLE_FOCUS: BarPattern = {
  chords: [
    [57, 60, 64, 67, 71], // Am9
    [53, 57, 60, 64, 67], // Fmaj9
    [48, 52, 55, 59, 62], // Cmaj9
    [55, 59, 62, 64, 67], // G6
    [57, 60, 64, 67, 71], // Am9
    [50, 53, 57, 60, 64], // Dm9
    [52, 55, 59, 64, 67], // Em7
    [52, 56, 59, 62, 64], // E7
  ],
  bass: [
    [45, 45, 52, 48],
    [41, 41, 48, 45],
    [36, 36, 43, 40],
    [43, 43, 47, 50],
    [45, 45, 52, 48],
    [38, 38, 45, 41],
    [40, 40, 47, 43],
    [40, 44, 47, 44],
  ],
  melody: [
    [64, 67, 71, 72, 71, 67, 64, null],
    [60, 64, 67, 69, 67, 64, 60, null],
    [62, 64, 67, 71, 67, 64, 62, null],
    [62, 64, 67, 74, 71, 67, 64, null],
    [64, 67, 71, 76, 72, 71, 67, null],
    [62, 65, 69, 72, 69, 65, 62, null],
    [64, 67, 71, 74, 71, 67, 64, null],
    [64, 68, 71, 76, 71, 68, null, null],
  ],
};

/**
 * Studio-grade zero-dependency Web Audio procedural Billiards Club BGM Engine:
 * - 3 switchable relaxing tracks (Jazz Lounge / Lo-Fi Chill / Crucible Focus) + Off
 * - Smooth master volume slider (defaults to 30%) & automatic low-pass warmth so SFX clacks stay crisp
 */
export class BgmEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private warmthFilter: BiquadFilterNode | null = null;

  public track: BgmTrack = 'jazz-lounge';
  public volume = 0.3; // Default 30%
  private globalMuted = false;
  private appSuspended = false;

  private timerId: number | null = null;
  private stepIndex = 0; // Eighth-note step counter
  private nextNoteTime = 0;

  public attach(ctx: AudioContext, noiseBuffer: AudioBuffer): void {
    if (this.ctx === ctx) {
      this.syncGain();
      this.ensureScheduler();
      return;
    }
    this.ctx = ctx;
    this.noiseBuffer = noiseBuffer;

    this.warmthFilter = ctx.createBiquadFilter();
    this.warmthFilter.type = 'lowpass';
    this.warmthFilter.frequency.setValueAtTime(2800, ctx.currentTime);
    this.warmthFilter.Q.setValueAtTime(0.6, ctx.currentTime);

    this.masterGain = ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);

    this.warmthFilter.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    this.syncGain();
    this.ensureScheduler();
  }

  public setTrack(track: BgmTrack): void {
    this.track = track;
    this.stepIndex = 0;
    if (this.ctx) {
      this.nextNoteTime = this.ctx.currentTime + 0.08;
    }
    this.syncGain();
    if (track === 'off') {
      this.stopScheduler();
    } else {
      this.ensureScheduler();
    }
  }

  public setVolume(vol01: number): void {
    this.volume = Math.max(0, Math.min(1, vol01));
    this.syncGain();
  }

  public setGlobalMuted(muted: boolean): void {
    this.globalMuted = muted;
    this.syncGain();
  }

  public setAppSuspended(suspended: boolean): void {
    if (this.appSuspended === suspended) return;
    this.appSuspended = suspended;
    if (suspended) {
      this.stopScheduler();
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(0.0001, now);
      }
    } else {
      if (this.ctx) {
        this.nextNoteTime = this.ctx.currentTime + 0.08;
      }
      this.syncGain();
      this.ensureScheduler();
    }
  }

  private syncGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const effective =
      this.appSuspended || this.globalMuted || this.track === 'off' ? 0 : this.volume * 0.44;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(Math.max(0.0001, effective), now, 0.08);
  }

  private ensureScheduler(): void {
    if (!this.ctx || this.track === 'off' || this.appSuspended) return;
    if (this.timerId !== null) return;
    this.nextNoteTime = Math.max(this.ctx.currentTime + 0.06, this.nextNoteTime);
    this.timerId = window.setInterval(() => this.scheduleAhead(), 110);
  }

  private stopScheduler(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  public dispose(): void {
    this.stopScheduler();
  }

  private getStepDuration(): number {
    const bpm =
      this.track === 'jazz-lounge' ? 84 : this.track === 'lofi-chill' ? 74 : 68;
    return 60 / bpm / 2; // Eighth note duration
  }

  private scheduleAhead(): void {
    if (!this.ctx || !this.warmthFilter || this.track === 'off' || this.appSuspended) return;
    if (this.ctx.state !== 'running') return;
    if (this.globalMuted || this.volume <= 0.005) {
      // Keep playhead fresh without wasting oscillator nodes while muted
      this.nextNoteTime = this.ctx.currentTime + 0.1;
      return;
    }

    const lookAhead = 0.28;
    const stepDur = this.getStepDuration();
    // Prevent huge catch-up bursts after tab backgrounding
    if (this.nextNoteTime < this.ctx.currentTime - 0.5) {
      this.nextNoteTime = this.ctx.currentTime + 0.05;
    }

    while (this.nextNoteTime < this.ctx.currentTime + lookAhead) {
      const swing =
        this.track === 'jazz-lounge' && this.stepIndex % 2 === 1 ? stepDur * 0.14 : 0;
      this.triggerStep(this.stepIndex, this.nextNoteTime + swing, stepDur);
      this.nextNoteTime += stepDur;
      this.stepIndex++;
    }
  }

  private triggerStep(step: number, time: number, stepDur: number): void {
    const pattern =
      this.track === 'jazz-lounge'
        ? JAZZ_LOUNGE
        : this.track === 'lofi-chill'
          ? LOFI_CHILL
          : CRUCIBLE_FOCUS;

    const barIdx = Math.floor(step / 8) % pattern.chords.length;
    const subStep = step % 8; // 0..7 eighth notes within bar
    const chord = pattern.chords[barIdx];

    // 1. Warm Electric Piano / Pad Chord on beat 1 (and subtle comp hit on beat 3.5 in Jazz/Lo-Fi)
    if (subStep === 0) {
      const chordDur = stepDur * 7.6;
      if (this.track === 'crucible-focus') {
        this.playPadChord(chord, time, chordDur, 0.12);
      } else {
        this.playRhodesChord(chord, time, chordDur * 0.85, 0.16);
      }
    } else if (this.track === 'jazz-lounge' && subStep === 5) {
      this.playRhodesChord(chord, time, stepDur * 2.4, 0.085);
    } else if (this.track === 'lofi-chill' && subStep === 4) {
      this.playRhodesChord(chord, time, stepDur * 3.4, 0.09);
    }

    // 2. Upright / Sub Bass on quarter beats
    if (subStep % 2 === 0) {
      const beatIdx = subStep / 2;
      const bassNote = pattern.bass[barIdx][beatIdx];
      if (bassNote !== undefined) {
        const bassVol = this.track === 'crucible-focus' ? (beatIdx === 0 ? 0.22 : 0.11) : 0.26;
        this.playWarmBass(bassNote, time, stepDur * 1.85, bassVol);
      }
    }

    // 3. Gentle Melody / Felt Piano Arpeggio
    const mel = pattern.melody[barIdx][subStep];
    if (mel !== null && mel !== undefined) {
      const melVol = this.track === 'crucible-focus' ? 0.13 : 0.105;
      const melDur = this.track === 'crucible-focus' ? stepDur * 2.4 : stepDur * 2.1;
      this.playSoftBellKey(mel, time, melDur, melVol);
    }

    // 4. Subtle Brushed Jazz Ride / Lo-Fi Soft Pulse (omitted in serene Crucible Focus)
    if (this.track === 'jazz-lounge') {
      if (subStep === 0 || subStep === 2 || subStep === 3 || subStep === 4 || subStep === 6 || subStep === 7) {
        const accent = subStep === 2 || subStep === 6 ? 0.055 : 0.03;
        this.playBrushTick(time, accent, 5200, 0.055);
      }
    } else if (this.track === 'lofi-chill') {
      if (subStep === 0 || subStep === 5) {
        this.playSoftKick(time, 0.16);
      }
      if (subStep === 2 || subStep === 6) {
        this.playBrushTick(time, 0.048, 2200, 0.045);
      }
    }
  }

  private playRhodesChord(notes: number[], time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.warmthFilter) return;
    const perNote = vol / Math.max(1, notes.length);
    for (let i = 0; i < notes.length; i++) {
      const freq = midiToFreq(notes[i]);
      const strum = i * 0.016;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time + strum);

      const tine = this.ctx.createOscillator();
      tine.type = 'sine';
      tine.frequency.setValueAtTime(freq * 2, time + strum);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, time + strum);
      g.gain.linearRampToValueAtTime(perNote, time + strum + 0.025);
      g.gain.exponentialRampToValueAtTime(perNote * 0.35, time + strum + dur * 0.55);
      g.gain.exponentialRampToValueAtTime(0.0001, time + strum + dur);

      const tg = this.ctx.createGain();
      tg.gain.setValueAtTime(0.0001, time + strum);
      tg.gain.linearRampToValueAtTime(perNote * 0.22, time + strum + 0.012);
      tg.gain.exponentialRampToValueAtTime(0.0001, time + strum + Math.min(0.28, dur * 0.3));

      osc.connect(g).connect(this.warmthFilter);
      tine.connect(tg).connect(this.warmthFilter);
      osc.start(time + strum);
      osc.stop(time + strum + dur + 0.04);
      tine.start(time + strum);
      tine.stop(time + strum + Math.min(0.32, dur));
    }
  }

  private playPadChord(notes: number[], time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.warmthFilter) return;
    const perNote = vol / Math.max(1, notes.length);
    for (const n of notes) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(n), time);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(perNote, time + dur * 0.25);
      g.gain.setValueAtTime(perNote * 0.85, time + dur * 0.7);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      osc.connect(g).connect(this.warmthFilter);
      osc.start(time);
      osc.stop(time + dur + 0.05);
    }
  }

  private playWarmBass(midi: number, time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.warmthFilter) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiToFreq(midi), time);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, time);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(lp).connect(g).connect(this.warmthFilter);
    osc.start(time);
    osc.stop(time + dur + 0.04);
  }

  private playSoftBellKey(midi: number, time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.warmthFilter) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(midiToFreq(midi), time);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(g).connect(this.warmthFilter);
    osc.start(time);
    osc.stop(time + dur + 0.04);
  }

  private playBrushTick(time: number, vol: number, freq: number, dur: number): void {
    if (!this.ctx || !this.noiseBuffer || !this.warmthFilter) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freq, time);
    bp.Q.setValueAtTime(1.8, time);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    src.connect(bp).connect(g).connect(this.warmthFilter);
    src.start(time);
    src.stop(time + dur + 0.01);
  }

  private playSoftKick(time: number, vol: number): void {
    if (!this.ctx || !this.warmthFilter) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(105, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.09);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);

    osc.connect(g).connect(this.warmthFilter);
    osc.start(time);
    osc.stop(time + 0.16);
  }
}
