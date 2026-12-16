import type { ShotRow } from '../Honors';
import type { BallState, PocketDef } from '../physics/BilliardsPhysics';
import type { RecordedShot } from '../replay/ReplayManager';
type Point = { x: number; z: number; id: number };
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
function clear(a: Point, b: Point, balls: readonly (Point & { pocketed: boolean })[]) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    ll = dx * dx + dz * dz;
  if (ll < 0.00001) return false;
  return !balls.some((c) => {
    if (!c.id || c.pocketed || c === a || c === b) return false;
    const u = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.z - a.z) * dz) / ll));
    return (c.x - a.x - u * dx) ** 2 + (c.z - a.z - u * dz) ** 2 < 0.056 ** 2;
  });
}
export interface Skill {
  pots: number;
  bank: number;
  long: number;
  blocked: boolean;
  attack: boolean;
  difficulty: number;
  position?: boolean;
  stop?: number;
  defense?: boolean;
  breakShot: boolean;
}
export function measure(
  shot: RecordedShot,
  legal: number[],
  next: number[],
  after: BallState[],
  holes: PocketDef[],
  hit: number | null,
  banks: Set<number>,
  pots: number,
  foul: boolean,
  end: boolean,
  keep: boolean,
  brk: boolean,
): Skill {
  const balls = shot.ballsBefore,
    cue = balls[0],
    b = balls.find((x) => x.id === hit);
  const blocked = !brk && legal.length > 0 && legal.every((i) => !balls[i] || !clear(cue, balls[i], balls));
  const bank = pots ? shot.pottedBallIds.filter((id) => id && banks.has(id)).length : 0;
  const valid = b && legal.includes(b.id);
  const d = valid ? dist(b, cue) : 0;
  const along = valid ? (b.x - cue.x) * shot.dirX + (b.z - cue.z) * shot.dirZ : 0;
  const off = valid ? Math.abs((b.x - cue.x) * shot.dirZ - (b.z - cue.z) * shot.dirX) : 1;
  // Geometric pot line from the ghost cue-ball centre at contact.
  const contact = along - Math.sqrt(Math.max(0, 0.05715 ** 2 - off ** 2));
  const aimed =
    valid &&
    contact > 0 &&
    off < 0.05715 &&
    holes.some((h) => {
      const x = b.x - cue.x - shot.dirX * contact,
        z = b.z - cue.z - shot.dirZ * contact;
      const u = h.x - b.x,
        v = h.z - b.z;
      return x * u + z * v > 0 && Math.abs(x * v - z * u) < 0.05715 * (0.075 + 0.07 * Math.hypot(u, v));
    });
  const attack = !brk && !!(pots || aimed || shot.calledPocket !== null);
  const skill: Skill = {
    pots,
    bank: Math.min(bank, pots),
    long: pots && d >= 1.25 && !!hit && shot.pottedBallIds.includes(hit) ? 1 : 0,
    blocked,
    attack,
    difficulty: d > 1.25 ? 2 : d > 0.65 ? 1 : 0,
    breakShot: brk,
  };
  if (!end && !foul && !brk && next.length) {
    const options = next.filter((i) => after[i] && clear(after[0], after[i], after));
    if (pots && keep)
      skill.position = options.some((i) =>
        holes.some(
          (h) =>
            clear(after[i], h, after) &&
            (after[i].x - after[0].x) * (h.x - after[i].x) + (after[i].z - after[0].z) * (h.z - after[i].z) >
              0.38 * dist(after[0], after[i]) * dist(after[i], h),
        ),
      );
    if (!keep && !attack && !blocked) skill.defense = options.length === 0;
  }
  // Only score straight stun attempts with a small amount of draw.
  if (
    !brk &&
    valid &&
    aimed &&
    off < 0.009 &&
    shot.spinY < -0.06 &&
    shot.spinY > -0.55 &&
    Math.abs(shot.spinX) < 0.12 &&
    shot.elevationDeg <= 8
  ) {
    const delta = Math.hypot(
      after[0].x - cue.x - contact * shot.dirX,
      after[0].z - cue.z - contact * shot.dirZ,
    );
    skill.stop = foul ? 0 : Math.max(0, 1 - delta / 0.38);
  }
  return skill;
}
export const axes = ['准度', '走位', '力控', '防守', '解球', '稳定'];
export const methods = [
  '可识别进攻的合法进球率，排除开球',
  '连续进攻时，下一杆有清晰进攻路线的比例',
  '近直线轻拉定杆的母球停区偏差，意图不明时跳过',
  '非进攻换手后，对手没有直线解球路线的比例',
  '没有直线球路时，合法解球的比例',
  '同一距离档每 5 次进攻的成功率波动',
];
export const zero = () => Array(28).fill(0) as number[];
export function add(a: number[], b: number[]) {
  for (let i = 0; i < a.length; i++) a[i] += b[i];
  return a;
}
export function samples(rows: ShotRow[]) {
  const data = zero();
  const push = (i: number, v: number | boolean) => {
    data[2 * i] += Number(v);
    data[2 * i + 1]++;
  };
  for (const r of rows) {
    const s = r.skill;
    if (!s || s.breakShot) continue;
    if (s.attack) {
      push(0, !!s.pots);
      push(5 + s.difficulty, !!s.pots);
    }
    if (s.position !== undefined) push(1, s.position);
    if (s.stop !== undefined) push(2, s.stop);
    if (s.defense !== undefined) push(3, s.defense);
    if (s.blocked) push(4, !r.foul);
  }
  return data;
}
export function collect(rows: ShotRow[], partial: number[]) {
  const data = samples(rows);
  for (const r of rows) {
    const s = r.skill;
    if (!s?.attack || s.breakShot) continue;
    const i = s.difficulty * 2;
    partial[i] += Number(!!s.pots);
    if (++partial[i + 1] === 5) {
      const ratio = partial[i] / 5,
        k = 16 + 3 * s.difficulty;
      data[k] += ratio;
      data[k + 1] += ratio ** 2;
      data[k + 2]++;
      partial[i] = partial[i + 1] = 0;
    }
  }
  return data;
}
export function ratings(a: number[]) {
  return axes.map((name, i) => {
    let count = a[i * 2 + 1],
      score = count >= 5 ? Math.round((a[i * 2] * 100) / count) : null;
    if (i === 5) {
      let dev = 0,
        blocks = 0;
      for (const k of [16, 19, 22]) {
        const n = a[k + 2];
        if (n < 2) continue;
        dev += Math.max(0, a[k + 1] - a[k] ** 2 / n);
        blocks += n;
      }
      count = blocks * 5;
      score = blocks >= 3 ? Math.max(0, Math.round(100 - 200 * Math.sqrt(dev / blocks))) : null;
    }
    return { name, count, score };
  });
}
