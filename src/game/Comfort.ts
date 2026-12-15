const defaults = {
  adaptive: true,
  hold: true,
  indicator: true,
  aim: 100,
  fine: 20,
  wheel: 30,
  strength: 2,
  strike: true,
  collision: true,
  pot: true,
  special: true,
};
export type Comfort = typeof defaults;
const key = 'pb_comfort_v1';
export const comfort = { ...defaults };
try {
  const saved = JSON.parse(localStorage.getItem(key) || '{}');
  for (const k of Object.keys(defaults) as (keyof Comfort)[]) {
    const v = saved?.[k];
    if (typeof v !== typeof defaults[k]) continue;
    if (
      typeof v === 'number' &&
      (!Number.isInteger(v) ||
        v < (k === 'strength' ? 0 : 5) ||
        v > (k === 'strength' ? 3 : k === 'aim' ? 200 : 100))
    )
      continue;
    Object.assign(comfort, { [k]: v });
  }
} catch {}
export function saveComfort() {
  try {
    localStorage.setItem(key, JSON.stringify(comfort));
  } catch {}
}

// One-second windows. Require two slow windows to degrade, five good ones to recover.
export class FrameBudget {
  level = 0;
  private ms = 0;
  private count = 0;
  private streak = 0;
  sample(delta: number) {
    if (!Number.isFinite(delta) || delta <= 0 || delta > 250) {
      this.ms = this.count = this.streak = 0;
      return this.level;
    }
    this.ms += delta;
    this.count++;
    if (this.ms >= 1000) {
      const mean = this.ms / this.count;
      const wanted = mean > 33.34 ? 3 : mean > 25 ? 2 : mean > 20 ? 1 : 0;
      this.ms = this.count = 0;
      if (wanted > this.level) this.streak = Math.max(0, this.streak) + 1;
      else if (wanted < this.level && mean < [0, 18.5, 22, 29][this.level])
        this.streak = Math.min(0, this.streak) - 1;
      else this.streak = 0;
      if (this.streak >= 2 || this.streak <= -5) {
        this.level += Math.sign(this.streak);
        this.streak = 0;
      }
    }
    return this.level;
  }
}
