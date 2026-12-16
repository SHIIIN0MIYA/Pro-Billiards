const SONGS = {
  'george-street-shuffle': 'A · George Street Shuffle',
  'bossa-antigua': 'B · Bossa Antigua',
  'backbay-lounge': 'C · Backbay Lounge',
  'chill-wave': 'D · Chill Wave',
  'night-in-venice': 'E · Night in Venice',
  'acid-trumpet': 'F · Acid Trumpet',
};
type Song = keyof typeof SONGS;
const order = Object.keys(SONGS) as Song[];
export const BGM_TRACK_LABELS = { ...SONGS, all: '全部轮播', off: '关闭' };
export type BgmTrack = keyof typeof BGM_TRACK_LABELS;

export function restoreBgmTrack(saved: string | null): BgmTrack {
  if (saved && Object.prototype.hasOwnProperty.call(BGM_TRACK_LABELS, saved)) return saved as BgmTrack;
  if (saved === 'lofi-chill') return 'chill-wave';
  if (saved === 'crucible-focus') return 'night-in-venice';
  return 'all';
}

interface Deck {
  audio: HTMLAudioElement;
  gain: GainNode;
  song?: Song;
  pauseTimer?: number;
}

// Stream two tracks at most. Decoding six full stereo songs would use over 500 MB.
export class BgmEngine {
  public track: BgmTrack = 'all';
  public volume = 0.3;
  public onSongChange?: (title: string) => void;
  private master?: GainNode;
  private duck?: GainNode;
  private decks: Deck[] = [];
  private current?: Deck;
  private pending?: Deck;
  private generation = 0;
  private muted = false;
  private suspended = false;

  public attach(ctx: AudioContext): void {
    if (!this.master) {
      this.master = ctx.createGain();
      this.duck = ctx.createGain();
      this.duck.connect(this.master).connect(ctx.destination);
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.decks = [0, 1].map(() => {
        const audio = new Audio();
        const gain = ctx.createGain();
        gain.gain.value = 0;
        ctx.createMediaElementSource(audio).connect(gain).connect(this.duck!);
        const deck: Deck = { audio, gain };
        audio.ontimeupdate = audio.onended = () => {
          if (this.current !== deck || this.pending || this.suspended || this.track === 'off') return;
          const remaining = audio.duration - audio.currentTime;
          if (remaining <= 3.2 || audio.ended) {
            const next = this.track === 'all' ? order[(order.indexOf(deck.song!) + 1) % order.length] : this.track;
            this.transition(next, true);
          }
        };
        return deck;
      });
    }
    if (!this.current && !this.pending) this.startSelection();
  }

  private startSelection(): void {
    if (!this.master || this.suspended || this.track === 'off') return;
    const song = this.track === 'all' ? this.current?.song ?? 'backbay-lounge' : this.track;
    if (this.current?.song === song && !this.current.audio.ended) {
      if (this.current.audio.paused) void this.current.audio.play().catch(() => {});
      return;
    }
    this.transition(song, false);
  }

  private transition(song: Song, automatic: boolean): void {
    const next = this.decks.find(d => d !== this.current)!;
    const id = ++this.generation;
    this.pending = next;
    clearTimeout(next.pauseTimer);
    next.audio.pause();
    next.gain.gain.cancelScheduledValues(0);
    next.gain.gain.value = 0;
    next.song = song;
    next.audio.src = './audio/' + song + '.mp3';
    // Keep the old track audible until the new decoder has actually started.
    next.audio.play().then(() => {
      if (id !== this.generation) return;
      const old = this.current;
      const seconds = automatic && old
        ? Math.max(0.25, Math.min(3, old.audio.duration - old.audio.currentTime - 0.1))
        : 0.85;
      this.pending = undefined;
      this.current = next;
      if (old) this.fade(old, false, seconds);
      this.fade(next, true, seconds);
      this.onSongChange?.(SONGS[song]);
    }).catch(() => {
      if (id === this.generation) this.pending = undefined;
    });
  }

  private fade(deck: Deck, entering: boolean, seconds: number): void {
    clearTimeout(deck.pauseTimer);
    const gain = deck.gain.gain;
    const now = deck.gain.context.currentTime;
    const start = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(start, now);
    // Equal-power crossfade, with interruptible ramps for rapid song changes.
    for (let i = 1; i <= 16; i++) {
      const angle = i * Math.PI / 32;
      const value = entering ? Math.sin(angle) : start * Math.cos(angle);
      gain.linearRampToValueAtTime(value, now + seconds * i / 16);
    }
    if (!entering) deck.pauseTimer = window.setTimeout(() => deck.audio.pause(), seconds * 1000 + 50);
  }

  private cancelPending(): void {
    this.generation++;
    this.pending?.audio.pause();
    this.pending = undefined;
  }

  public setTrack(track: BgmTrack): void {
    this.cancelPending();
    this.track = track;
    if (track === 'off') {
      for (const deck of this.decks) {
        if (!deck.audio.paused) this.fade(deck, false, 0.35);
      }
      this.current = undefined;
      this.onSongChange?.('');
    } else {
      this.startSelection();
    }
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.master.context.currentTime, 0.055);
  }

  public setGlobalMuted(muted: boolean): void {
    this.muted = muted;
    this.setVolume(this.volume);
  }

  private finale=false;
  private reaction=false;
  duckForFinale(active:boolean){this.finale=active;this.duckForReaction(this.reaction)}
  public duckForReaction(active: boolean): void {
    this.reaction=active;
    if (!this.duck) return;
    const now = this.duck.context.currentTime;
    this.duck.gain.cancelScheduledValues(now);
    this.duck.gain.setTargetAtTime(this.finale?.12:active ? 0.58 : 1, now, active ? 0.065 : 0.19);
  }

  public setAppSuspended(suspended: boolean): void {
    this.suspended = suspended;
    if (suspended) {
      this.cancelPending();
      for (const d of this.decks) d.audio.pause();
    } else {
      this.startSelection();
    }
  }

  public dispose(): void {
    this.cancelPending();
    for (const d of this.decks) {
      clearTimeout(d.pauseTimer);
      d.audio.ontimeupdate = d.audio.onended = null;
      d.audio.pause();
      d.audio.removeAttribute('src');
      d.audio.load();
      d.gain.disconnect();
    }
    this.decks = [];
    this.current = undefined;
    this.master?.disconnect();
    this.duck?.disconnect();
    this.master = this.duck = undefined;
  }
}
