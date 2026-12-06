import { TABLE } from '../constants';
import { BallState, BilliardsPhysics } from '../physics/BilliardsPhysics';
import { AIDifficulty, EightBallRules } from '../rules/EightBallRules';

export interface AIShotDecision {
  dirX: number;
  dirZ: number;
  power: number;
  spinX: number;
  spinY: number;
  placeCue?: { x: number; z: number };
  targetPocket?: number;
  declarePushOut?: boolean;
}

export class BilliardsAI {
  public difficulty: AIDifficulty = 'normal';

  public chooseShot(
    physics: BilliardsPhysics,
    rules: EightBallRules,
    hasBallInHand: boolean,
    behindHeadString: boolean
  ): AIShotDecision {
    const balls = physics.balls;

    // 1. Break shot
    if (rules.isBreakShot) {
      const apex = balls[1] && !balls[1].pocketed ? balls[1] : { x: TABLE.FOOT_SPOT_X, z: 0 };
      const cuePos = hasBallInHand
        ? { x: TABLE.HEAD_STRING_X - 0.04, z: (Math.random() - 0.5) * 0.16 }
        : { x: balls[0].x, z: balls[0].z };
      const dx = apex.x - cuePos.x;
      const dz = apex.z - cuePos.z + (Math.random() - 0.5) * 0.014;
      const len = Math.hypot(dx, dz) || 1;
      return {
        dirX: dx / len,
        dirZ: dz / len,
        power: 0.90 + Math.random() * 0.08,
        spinX: 0,
        spinY: 0.18,
        placeCue: hasBallInHand ? cuePos : undefined,
      };
    }

    const legalIds = rules.getLegalTargetBallIds(rules.currentPlayer, balls);

    // 2. If AI has ball-in-hand, test candidate positions for the best straight-in pot
    let bestDecision: AIShotDecision | null = null;
    let bestScore = -Infinity;

    if (hasBallInHand) {
      const candidates = this.generateCuePlacementCandidates(physics, legalIds, behindHeadString);
      for (const pos of candidates) {
        const res = this.evaluateFromCuePos(physics, legalIds, pos.x, pos.z);
        if (res && res.score > bestScore) {
          bestScore = res.score;
          bestDecision = { ...res.decision, placeCue: pos };
        }
      }
      if (bestDecision) {
        return this.applyDifficultyNoise(bestDecision);
      }
      const fallbackPos = physics.findSafeCueSpot(behindHeadString);
      return this.buildSafetyShot(physics, legalIds, fallbackPos.x, fallbackPos.z, fallbackPos);
    }

    const cue = balls[0];
    const evaluated = this.evaluateFromCuePos(physics, legalIds, cue.x, cue.z);
    if (evaluated && evaluated.score > 0.15) {
      return this.applyDifficultyNoise(evaluated.decision);
    }

    // 2.5 Nine-Ball tactical Push Out: if snookered from the lowest ball right after break, push to open table!
    if (
      rules.ruleVariant === '9ball' &&
      rules.pushOutAvailable &&
      !hasBallInHand &&
      legalIds.length > 0
    ) {
      const lowBall = balls[legalIds[0]];
      if (lowBall && this.isPathBlocked(balls, cue.x, cue.z, lowBall.x, lowBall.z, 0, lowBall.id)) {
        const openX = cue.x > 0 ? -0.35 : 0.35;
        const openZ = cue.z > 0 ? -0.25 : 0.25;
        const dx = openX - cue.x;
        const dz = openZ - cue.z;
        const len = Math.hypot(dx, dz) || 1;
        return {
          dirX: dx / len,
          dirZ: dz / len,
          power: 0.32,
          spinX: 0,
          spinY: 0,
          declarePushOut: true,
        };
      }
    }

    // 3. Fallback: safe legal contact
    return this.applyDifficultyNoise(
      this.buildSafetyShot(physics, legalIds, cue.x, cue.z, undefined, rules.ruleVariant === '9ball' ? 9 : 8)
    );
  }

  /**
   * Nine-Ball Push Out response: AI decides whether to take the shot or hand it back to the pusher!
   */
  public decidePushOutResponse(physics: BilliardsPhysics, rules: EightBallRules): 'shoot' | 'pass' {
    const low = rules.getLowestBallId(physics.balls);
    if (low === null) return 'shoot';
    const cue = physics.getCueBall();
    const res = this.evaluateFromCuePos(physics, [low], cue.x, cue.z);
    const threshold = this.difficulty === 'pro' ? 0.38 : this.difficulty === 'normal' ? 0.28 : 0.18;
    return res && res.score >= threshold ? 'shoot' : 'pass';
  }

  private generateCuePlacementCandidates(
    physics: BilliardsPhysics,
    legalIds: number[],
    behindHeadString: boolean
  ): Array<{ x: number; z: number }> {
    const out: Array<{ x: number; z: number }> = [];
    const R = TABLE.BALL_RADIUS;

    // Ideal straight-in spots behind each legal ball toward each pocket
    for (const id of legalIds) {
      const target = physics.balls[id];
      if (!target || target.pocketed) continue;
      for (const p of physics.pockets) {
        const toPx = p.x - target.x;
        const toPz = p.z - target.z;
        const dist = Math.hypot(toPx, toPz);
        if (dist < 0.05) continue;
        const ux = toPx / dist;
        const uz = toPz / dist;

        for (const backDist of [0.24, 0.42, 0.65]) {
          const cx = target.x - ux * (backDist + R * 2);
          const cz = target.z - uz * (backDist + R * 2);
          if (physics.isValidCuePlacement(cx, cz, behindHeadString)) {
            out.push({ x: cx, z: cz });
          }
        }
      }
    }

    if (out.length === 0) {
      out.push(physics.findSafeCueSpot(behindHeadString));
    }
    return out.slice(0, 32);
  }

  private evaluateFromCuePos(
    physics: BilliardsPhysics,
    legalIds: number[],
    cueX: number,
    cueZ: number
  ): { decision: AIShotDecision; score: number } | null {
    const R = TABLE.BALL_RADIUS;
    const balls = physics.balls;

    let bestScore = -Infinity;
    let bestDecision: AIShotDecision | null = null;

    for (const id of legalIds) {
      const target = balls[id];
      if (!target || target.pocketed || target.pocketing) continue;

      for (const pocket of physics.pockets) {
        // Aim slightly inside the pocket mouth for clean drops
        const ptx = pocket.x - target.x;
        const ptz = pocket.z - target.z;
        const targetToPocketDist = Math.hypot(ptx, ptz);
        if (targetToPocketDist < 0.03) continue;

        const bDirX = ptx / targetToPocketDist;
        const bDirZ = ptz / targetToPocketDist;

        // Ghost ball center
        const ghostX = target.x - bDirX * (R * 2);
        const ghostZ = target.z - bDirZ * (R * 2);

        // Reject if ghost ball is off-table
        const margin = R * 0.92;
        if (
          Math.abs(ghostX) > TABLE.HALF_LENGTH - margin ||
          Math.abs(ghostZ) > TABLE.HALF_WIDTH - margin
        ) {
          continue;
        }

        const cgx = ghostX - cueX;
        const cgz = ghostZ - cueZ;
        const cueToGhostDist = Math.hypot(cgx, cgz);
        if (cueToGhostDist < 0.01) continue;

        const cDirX = cgx / cueToGhostDist;
        const cDirZ = cgz / cueToGhostDist;

        // Cut angle alignment (1 = dead straight, 0 = 90° impossible)
        const alignment = cDirX * bDirX + cDirZ * bDirZ;
        const minAlignment = this.difficulty === 'pro' ? 0.22 : this.difficulty === 'normal' ? 0.30 : 0.40;
        if (alignment < minAlignment) continue;

        // Check path obstructions
        if (this.isPathBlocked(balls, cueX, cueZ, ghostX, ghostZ, 0, id)) continue;
        if (this.isPathBlocked(balls, target.x, target.z, pocket.x, pocket.z, id, -1)) continue;

        // Scratch risk check along post-contact stun line
        let scratchPenalty = 0;
        const vn = alignment;
        const defX = cDirX - vn * bDirX;
        const defZ = cDirZ - vn * bDirZ;
        const defLen = Math.hypot(defX, defZ);
        if (defLen > 0.08) {
          const dux = defX / defLen;
          const duz = defZ / defLen;
          for (const pk of physics.pockets) {
            const toPkX = pk.x - ghostX;
            const toPkZ = pk.z - ghostZ;
            const proj = toPkX * dux + toPkZ * duz;
            if (proj > 0 && proj < 1.3) {
              const perp = Math.abs(toPkX * -duz + toPkZ * dux);
              if (perp < 0.085) {
                scratchPenalty += 0.75;
              }
            }
          }
        }
        // Straight-in follow scratch check
        if (alignment > 0.94 && targetToPocketDist < 0.55) {
          scratchPenalty += 0.22;
        }

        // Compute shot quality score
        const distScore = 1 / (1 + (cueToGhostDist + targetToPocketDist) * 0.65);
        const angleScore = Math.pow(alignment, 1.35);
        const pocketBonus = pocket.isCorner ? 1.05 : 0.92;
        const score = angleScore * 1.45 + distScore * 0.9 * pocketBonus - scratchPenalty;

        if (score > bestScore) {
          bestScore = score;
          // Choose calibrated power
          const rawPower =
            0.22 +
            (cueToGhostDist * 0.16 + targetToPocketDist * 0.19) / Math.max(0.35, alignment);
          const power = Math.max(0.24, Math.min(0.84, rawPower));

          // Smart subtle spin on normal/pro
          let spinY = 0;
          if (this.difficulty !== 'easy') {
            if (alignment > 0.92 && targetToPocketDist < 0.55) {
              // Stun/draw to avoid following straight into pocket
              spinY = -0.35;
            } else if (alignment > 0.75 && cueToGhostDist > 0.8) {
              spinY = 0.22;
            }
          }

          bestDecision = {
            dirX: cDirX,
            dirZ: cDirZ,
            power,
            spinX: 0,
            spinY,
            targetPocket: pocket.id,
          };
        }
      }
    }

    if (!bestDecision) return null;
    return { decision: bestDecision, score: bestScore };
  }

  private buildSafetyShot(
    physics: BilliardsPhysics,
    legalIds: number[],
    cueX: number,
    cueZ: number,
    placeCue?: { x: number; z: number },
    fallbackBallId = 8
  ): AIShotDecision {
    // Try to hit the clearest legal ball directly
    let bestTarget: BallState | null = null;
    let bestDist = Infinity;

    for (const id of legalIds) {
      const b = physics.balls[id];
      if (!b || b.pocketed || b.pocketing) continue;
      if (!this.isPathBlocked(physics.balls, cueX, cueZ, b.x, b.z, 0, id)) {
        const d = Math.hypot(b.x - cueX, b.z - cueZ);
        if (d < bestDist) {
          bestDist = d;
          bestTarget = b;
        }
      }
    }

    if (bestTarget) {
      const dx = bestTarget.x - cueX;
      const dz = bestTarget.z - cueZ;
      const len = Math.hypot(dx, dz) || 1;
      return {
        dirX: dx / len,
        dirZ: dz / len,
        power: Math.min(0.58, 0.28 + bestDist * 0.16),
        spinX: 0,
        spinY: 0,
        placeCue,
      };
    }

    // If completely snookered, pick first legal ball direction or rail kick
    const anyLegal = legalIds.length > 0 ? physics.balls[legalIds[0]] : physics.balls[fallbackBallId];
    const dx = (anyLegal?.x ?? 0) - cueX;
    const dz = (anyLegal?.z ?? 0) - cueZ;
    const len = Math.hypot(dx, dz) || 1;
    return {
      dirX: dx / len,
      dirZ: dz / len,
      power: 0.48,
      spinX: 0,
      spinY: 0,
      placeCue,
    };
  }

  private isPathBlocked(
    balls: BallState[],
    ax: number,
    az: number,
    bx: number,
    bz: number,
    ignoreIdA: number,
    ignoreIdB: number
  ): boolean {
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    if (lenSq < 1e-6) return false;

    const clearance = TABLE.BALL_RADIUS * 2.04;
    const clearanceSq = clearance * clearance;

    for (const b of balls) {
      if (b.pocketed || b.pocketing) continue;
      if (b.id === ignoreIdA || b.id === ignoreIdB) continue;

      const t = ((b.x - ax) * abx + (b.z - az) * abz) / lenSq;
      if (t <= 0.02 || t >= 0.98) continue;

      const cx = ax + abx * t;
      const cz = az + abz * t;
      const dx = b.x - cx;
      const dz = b.z - cz;
      if (dx * dx + dz * dz < clearanceSq) return true;
    }
    return false;
  }

  private applyDifficultyNoise(decision: AIShotDecision): AIShotDecision {
    const maxAngleDeg =
      this.difficulty === 'easy' ? 2.8 : this.difficulty === 'normal' ? 1.05 : 0.28;
    const powerJitter =
      this.difficulty === 'easy' ? 0.12 : this.difficulty === 'normal' ? 0.05 : 0.02;

    // Gaussian-ish noise (average of 2 uniforms)
    const rand = (Math.random() - Math.random());
    const angleRad = (rand * maxAngleDeg * Math.PI) / 180;
    const c = Math.cos(angleRad);
    const s = Math.sin(angleRad);

    const ndx = decision.dirX * c - decision.dirZ * s;
    const ndz = decision.dirX * s + decision.dirZ * c;
    const nPower = Math.max(0.16, Math.min(0.96, decision.power + (Math.random() - Math.random()) * powerJitter));

    return {
      ...decision,
      dirX: ndx,
      dirZ: ndz,
      power: nPower,
    };
  }
}
