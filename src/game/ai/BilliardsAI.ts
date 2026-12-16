import { CallPocketMode, getSnookerBallValue, SNOOKER, TABLE } from '../constants';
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

interface EvaluatedCandidate {
  decision: AIShotDecision;
  score: number;
  targetBallId: number;
  pocketId: number;
}

/**
 * Championship Billiards AI Engine (5 Tiers: easy | normal | pro | grandmaster | extreme):
 * - Direct cut shots with realistic throw/cut compensation & scratch avoidance
 * - Pro & Grandmaster: real deterministic 480Hz physics rollout verification!
 * - Grandmaster: multi-spin cue-ball position play (走位), 1-rail bank shots,
 *   2-ball combination/plant shots, 1-rail cushion kick escapes when snookered,
 *   and smart tactical safeties!
 */
export class BilliardsAI {
  public difficulty: AIDifficulty = 'normal';
  private scratchSim: BilliardsPhysics | null = null;

  private getSim(): BilliardsPhysics {
    if (!this.scratchSim) {
      this.scratchSim = new BilliardsPhysics();
    }
    return this.scratchSim;
  }

  public chooseShot(
    physics: BilliardsPhysics,
    rules: EightBallRules,
    hasBallInHand: boolean,
    behindHeadString: boolean,
    callMode: CallPocketMode = 'off'
  ): AIShotDecision {
    const balls = physics.balls;
    const isSnooker = rules.ruleVariant === 'snooker';
    const isGrandmaster = this.difficulty === 'grandmaster' || this.difficulty === 'extreme';
    const isProOrAbove = this.difficulty === 'pro' || isGrandmaster;

    // 1. Break shot
    if (rules.isBreakShot) {
      if (isSnooker) {
        const cuePos = hasBallInHand
          ? { x: SNOOKER.BAULK_X - 0.088, z: -0.095 }
          : { x: balls[0].x, z: balls[0].z };
        // Aim cleanly along the edge of the 15-red pack (past Blue & Pink) for a Crucible safety break!
        const edgeRed =
          balls[11] && !balls[11].pocketed ? balls[11] : { x: SNOOKER.PINK_SPOT.x + 0.22, z: -0.105 };
        const dx = edgeRed.x - cuePos.x;
        const dz = edgeRed.z - 0.022 - cuePos.z;
        const len = Math.hypot(dx, dz) || 1;
        return {
          dirX: dx / len,
          dirZ: dz / len,
          power: isGrandmaster ? 0.54 : 0.56 + Math.random() * 0.05,
          spinX: -0.22,
          spinY: 0.14,
          placeCue: hasBallInHand ? cuePos : undefined,
        };
      }
      const apex = balls[1] && !balls[1].pocketed ? balls[1] : { x: TABLE.FOOT_SPOT_X, z: 0 };
      const cuePos = hasBallInHand
        ? { x: TABLE.HEAD_STRING_X - 0.04, z: (Math.random() - 0.5) * (isGrandmaster ? 0.06 : 0.16) }
        : { x: balls[0].x, z: balls[0].z };
      const dx = apex.x - cuePos.x;
      const dz = apex.z - cuePos.z + (Math.random() - 0.5) * (isGrandmaster ? 0.004 : 0.014);
      const len = Math.hypot(dx, dz) || 1;
      return {
        dirX: dx / len,
        dirZ: dz / len,
        power: isGrandmaster ? 0.96 : 0.90 + Math.random() * 0.08,
        spinX: 0,
        spinY: isGrandmaster ? 0.10 : 0.18,
        placeCue: hasBallInHand ? cuePos : undefined,
      };
    }

    const legalIds = rules.getLegalTargetBallIds(rules.currentPlayer, balls);
    const inSnookerD = isSnooker && hasBallInHand;

    if (this.difficulty === 'extreme') {
      return this.chooseExtremeShot(physics, rules, legalIds, hasBallInHand, behindHeadString, callMode);
    }

    // 2. Ball-in-hand: search optimal cue placement + best verified pot & position!
    if (hasBallInHand) {
      const candidates = this.generateCuePlacementCandidates(physics, legalIds, behindHeadString, inSnookerD);
      const topEvaluated: Array<EvaluatedCandidate & { placeCue: { x: number; z: number } }> = [];

      for (const pos of candidates) {
        const list = this.collectDirectCandidates(physics, legalIds, pos.x, pos.z, isSnooker);
        if (list.length > 0) {
          topEvaluated.push({ ...list[0], placeCue: pos });
        }
      }
      topEvaluated.sort((a, b) => b.score - a.score);

      if (topEvaluated.length > 0) {
        if (isProOrAbove) {
          const verified = this.pickBestPhysicsVerified(
            physics,
            rules,
            legalIds,
            topEvaluated.slice(0, isGrandmaster ? 8 : 4)
          );
          if (verified) return this.applyDifficultyNoise(verified);
        }
        const best = topEvaluated[0];
        return this.applyDifficultyNoise({ ...best.decision, placeCue: best.placeCue });
      }

      const fallbackPos = physics.findSafeCueSpot(behindHeadString, inSnookerD);
      return this.applyDifficultyNoise(
        this.buildSmartSafetyOrKick(
          physics,
          rules,
          legalIds,
          fallbackPos.x,
          fallbackPos.z,
          fallbackPos
        )
      );
    }

    const cue = balls[0];

    // 3. Collect direct potting candidates from current cue position
    const directCandidates = this.collectDirectCandidates(physics, legalIds, cue.x, cue.z, isSnooker);

    if (isProOrAbove && directCandidates.length > 0) {
      const verifiedDirect = this.pickBestPhysicsVerified(
        physics,
        rules,
        legalIds,
        directCandidates.slice(0, isGrandmaster ? 9 : 4)
      );
      if (verifiedDirect) {
        return this.applyDifficultyNoise(verifiedDirect);
      }
    } else if (!isProOrAbove && directCandidates.length > 0 && directCandidates[0].score > 0.15) {
      return this.applyDifficultyNoise(directCandidates[0].decision);
    }

    // 4. Pro & Grandmaster: Try 2-ball Combination / Plant Shots & 1-Rail Bank Shots!
    if (isProOrAbove) {
      const specialCandidates: EvaluatedCandidate[] = [
        ...this.collectComboCandidates(physics, rules, legalIds, cue.x, cue.z),
        ...this.collectBankCandidates(physics, legalIds, cue.x, cue.z, isSnooker),
      ];
      specialCandidates.sort((a, b) => b.score - a.score);
      if (specialCandidates.length > 0) {
        const verifiedSpecial = this.pickBestPhysicsVerified(
          physics,
          rules,
          legalIds,
          specialCandidates.slice(0, isGrandmaster ? 8 : 3),
          false
        );
        if (verifiedSpecial) {
          return this.applyDifficultyNoise(verifiedSpecial);
        }
      }
    }

    // 5. Nine-Ball tactical Push Out right after break if snookered from lowest ball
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

    // 6. Smart Safety / 1-Rail Kick Escape when snookered!
    return this.applyDifficultyNoise(
      this.buildSmartSafetyOrKick(physics, rules, legalIds, cue.x, cue.z, undefined)
    );
  }

  /** Geometry only. Used when background workers are unavailable or unresponsive. */
  public quickShot(physics: BilliardsPhysics, rules: EightBallRules, inHand: boolean, behind: boolean): AIShotDecision {
    if (rules.isBreakShot) return this.chooseShot(physics, rules, inHand, behind);
    const ids = rules.getLegalTargetBallIds(rules.currentPlayer, physics.balls);
    const snooker = rules.ruleVariant === 'snooker';
    const placeCue = inHand ? this.generateCuePlacementCandidates(physics, ids, behind, snooker)[0] : undefined;
    const cue = placeCue ?? physics.getCueBall();
    const direct = this.collectDirectCandidates(physics, ids, cue.x, cue.z, snooker)[0];
    if (direct) return { ...direct.decision, placeCue };
    // The normal tier's safety routine never runs a physics rollout.
    return new BilliardsAI().buildSmartSafetyOrKick(physics, rules, ids, cue.x, cue.z, placeCue);
  }

  /** Play through to rest and adjudicate with the same rules as the live table. */
  private previewShot(
    source: BilliardsPhysics, sim: BilliardsPhysics, rules: EightBallRules, legal: number[],
    shot: AIShotDecision, callMode: CallPocketMode, deadline: number
  ) {
    this.copyPhysicsState(source, sim);
    if (shot.placeCue) sim.placeCueBall(shot.placeCue.x, shot.placeCue.z);
    sim.strikeCueBall(shot.dirX, shot.dirZ, shot.power, shot.spinX, shot.spinY, 5);
    const tel = sim.telemetry;
    for (let frame = 0; frame < 1080; frame++) {
      if (!(frame % 8) && performance.now() >= deadline) return;
      sim.step(1 / 60);
      if (tel.pocketedBallIds.includes(0) ||
          (tel.firstContactBallId !== null && !legal.includes(tel.firstContactBallId))) return;
      if (!sim.isMoving()) break;
    }
    if (sim.isMoving()) return;

    const next = Object.assign(new EightBallRules(), rules, {
      playerGroups: [...rules.playerGroups], streaks: [...rules.streaks],
      consecutiveFouls: [...rules.consecutiveFouls], snookerScores: [...rules.snookerScores],
    });
    const onMoneyBall = rules.isPlayerOnEightBall(rules.currentPlayer, source.balls);
    const call = rules.ruleVariant !== 'snooker' && (callMode === 'all' || (callMode === 'eight-only' && onMoneyBall));
    // A bank or combination may reach a different pocket. Declare it BEFORE the live stroke.
    if (call) {
      const money = rules.ruleVariant === '9ball' ? 9 : 8;
      const potted = tel.pocketedBallIds.find(id => legal.includes(id)) ?? tel.pocketedBallIds[0];
      shot.targetPocket = tel.pocketedPockets.get(money) ?? tel.pocketedPockets.get(potted) ?? shot.targetPocket ?? 1;
    }
    const result = next.evaluateShot(tel, sim.balls, onMoneyBall, callMode,
      call ? shot.targetPocket ?? null : null, rules.getLowestBallId(source.balls));
    if (result.foul || (result.winner !== null && result.winner !== rules.currentPlayer)) return;
    for (const id of result.respotBallIds ?? []) sim.respotBall(id);
    return { next, result };
  }

  private followSim?: BilliardsPhysics;

  private chooseExtremeShot(
    physics: BilliardsPhysics, rules: EightBallRules, legal: number[], inHand: boolean,
    behind: boolean, callMode: CallPocketMode
  ): AIShotDecision {
    // One worker, one wall-clock budget (including the second ply), no work queued after the turn.
    const deadline = performance.now() + 450;
    const sim = this.getSim();
    const snooker = rules.ruleVariant === 'snooker';
    const spots = inHand ? this.generateCuePlacementCandidates(physics, legal, behind, snooker) : [undefined];
    const direct: EvaluatedCandidate[] = [];
    for (const spot of spots) {
      const cue = spot ?? physics.getCueBall();
      const pots = this.collectDirectCandidates(physics, legal, cue.x, cue.z, snooker);
      for (const pot of pots.slice(0, inHand ? 2 : 10)) {
        pot.decision.placeCue = spot;
        direct.push(pot);
      }
    }
    direct.sort((a, b) => b.score - a.score);
    const placeCue = direct[0]?.decision.placeCue ?? spots[0];
    const cue = placeCue ?? physics.getCueBall();
    const tricks = [
      ...this.collectComboCandidates(physics, rules, legal, cue.x, cue.z),
      ...this.collectBankCandidates(physics, legal, cue.x, cue.z, snooker),
    ].sort((a, b) => b.score - a.score).slice(0, 5);
    for (const t of tricks) t.decision.placeCue = placeCue;

    let best: AIShotDecision | undefined;
    let bestScore = -Infinity;
    let trials = 0;
    let followTrials = 0;
    const expired = () => trials >= 112 || performance.now() >= deadline || bestScore >= 1000;
    const consider = (shot: AIShotDecision) => {
      trials++;
      const preview = this.previewShot(physics, sim, rules, legal, shot, callMode, deadline);
      if (!preview) return;
      const { next, result } = preview;
      const nextIds = next.getLegalTargetBallIds(next.currentPlayer, sim.balls);
      const white = sim.getCueBall();
      const options = this.collectDirectCandidates(sim, nextIds, white.x, white.z, snooker);
      const quality = Math.max(0, options[0]?.score ?? 0);
      let score: number;
      if (result.winner !== null) {
        score = 1000;
      } else if (result.continueTurn) {
        score = 100 + 5 * (result.snookerPointsAwarded ?? result.pottedOwnCount)
          + 9 * quality + Math.min(4, options.length) - 2 * shot.power;
        // Check whether a promising leave actually yields another pot, including colour respots.
        if (options.length && score + 35 > bestScore && followTrials < 12 && performance.now() < deadline - 8) {
          followTrials++;
          const follow = this.previewShot(sim, this.followSim ??= new BilliardsPhysics(), next,
            nextIds, options[0].decision, callMode, deadline);
          if (follow?.result.winner != null) score += 35;
          else if (follow?.result.continueTurn) score += 18 + (follow.result.snookerPointsAwarded ?? 0);
        }
      } else {
        // If no pot is available, hide the cue ball or leave a long, difficult reply.
        let nearest = 3;
        let hidden = true;
        for (const id of nextIds) {
          const ball = sim.balls[id];
          nearest = Math.min(nearest, Math.hypot(ball.x - white.x, ball.z - white.z));
          if (!this.isPathBlocked(sim.balls, white.x, white.z, ball.x, ball.z, 0, id)) hidden = false;
        }
        score = (hidden ? 30 : 0) + nearest * 4 - quality * 10 - Math.min(6, options.length);
      }
      if (score > bestScore) {
        bestScore = score;
        best = shot;
      }
    };

    // Sample the strongest lines first. Scale aim corrections with cue distance so
    // a short cut receives the same contact-point adjustment as a long thin cut.
    const lines = [...direct.slice(0, 5), ...tricks.slice(0, 2), ...direct.slice(5, 9), ...tricks.slice(2)];
    const variants = [
      // contact offset (mm), power factor, follow/draw
      [0, 0.78, 0], [2, 0.8, 0.15], [-2, 0.8, 0.15], [0, 1, -0.38],
      [3.5, 0.92, -0.28], [-3.5, 0.92, -0.28], [1, 0.68, 0.48], [-1, 0.68, 0.48],
      [0, 0.65, -0.52], [5, 1, 0], [-5, 1, 0], [0, 1.05, 0.55],
    ];
    attack: for (const [mm, scale, spinY] of variants) {
      for (const line of lines) {
        if (expired() || (bestScore < 100 && (trials >= 72 || performance.now() > deadline - 100))) break attack;
        const d = line.decision;
        const from = d.placeCue ?? cue;
        const ball = physics.balls[line.targetBallId];
        const distance = Math.max(0.1, Math.hypot(ball.x - from.x, ball.z - from.z) - 2 * TABLE.BALL_RADIUS);
        const angle = Math.atan2(d.dirZ, d.dirX) + mm * 0.001 / distance;
        consider({ ...d, dirX: Math.cos(angle), dirZ: Math.sin(angle), power: d.power * scale, spinY });
      }
    }
    if (bestScore < 100) {
      const xRail = 2 * (TABLE.HALF_LENGTH - TABLE.BALL_RADIUS);
      const zRail = 2 * (TABLE.HALF_WIDTH - TABLE.BALL_RADIUS);
      const routes: number[] = [];
      for (const id of legal) {
        const ball = physics.balls[id];
        const dx = ball.x - cue.x, dz = ball.z - cue.z;
        const angle = Math.atan2(dz, dx);
        const edge = Math.asin(Math.min(1, 1.7 * TABLE.BALL_RADIUS / Math.hypot(dx, dz)));
        routes.push(angle, angle + edge, angle - edge);
        for (const sign of [-1, 1]) {
          routes.push(Math.atan2(dz, sign * xRail - ball.x - cue.x),
            Math.atan2(sign * zRail - ball.z - cue.z, dx));
        }
      }
      escape: for (const offset of [0, 0.025, -0.025, 0.055, -0.055, 0.09, -0.09, 0.13, -0.13]) {
        for (const angle of routes) {
          if (expired()) break escape;
          consider({ dirX: Math.cos(angle + offset), dirZ: Math.sin(angle + offset),
            power: offset === 0 ? 0.34 : 0.45, spinX: 0, spinY: 0, placeCue });
        }
      }
    }
    if (best) return best;
    const fallback = this.quickShot(physics, rules, inHand, behind);
    if (rules.ruleVariant === '9ball' && rules.pushOutAvailable && !inHand) fallback.declarePushOut = true;
    return fallback;
  }

  /**
   * Nine-Ball Push Out response: AI decides whether to take the shot or hand it back to the pusher!
   */
  public decidePushOutResponse(physics: BilliardsPhysics, rules: EightBallRules): 'shoot' | 'pass' {
    const low = rules.getLowestBallId(physics.balls);
    if (low === null) return 'shoot';
    const cue = physics.getCueBall();
    const list = this.collectDirectCandidates(physics, [low], cue.x, cue.z, false);
    const threshold =
      this.difficulty === 'grandmaster' || this.difficulty === 'extreme'
        ? 0.44
        : this.difficulty === 'pro'
          ? 0.38
          : this.difficulty === 'normal'
            ? 0.28
            : 0.18;
    return list.length > 0 && list[0].score >= threshold ? 'shoot' : 'pass';
  }

  private generateCuePlacementCandidates(
    physics: BilliardsPhysics,
    legalIds: number[],
    behindHeadString: boolean,
    inSnookerD = false
  ): Array<{ x: number; z: number }> {
    const out: Array<{ x: number; z: number }> = [];
    const R = TABLE.BALL_RADIUS;

    if (inSnookerD) {
      for (const r of [0.055, 0.125, 0.185]) {
        for (let a = Math.PI * 0.56; a <= Math.PI * 1.44; a += Math.PI / 8) {
          const cx = SNOOKER.BAULK_X + Math.cos(a) * r;
          const cz = Math.sin(a) * r;
          if (physics.isValidCuePlacement(cx, cz, false, true)) {
            out.push({ x: cx, z: cz });
          }
        }
      }
      if (out.length === 0) out.push(physics.findSafeCueSpot(false, true));
      return out.slice(0, 30);
    }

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

        for (const backDist of [0.22, 0.38, 0.62]) {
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
    return this.difficulty === 'extreme' ? out : out.slice(0, 36);
  }

  private collectDirectCandidates(
    physics: BilliardsPhysics,
    legalIds: number[],
    cueX: number,
    cueZ: number,
    isSnooker: boolean
  ): EvaluatedCandidate[] {
    const R = TABLE.BALL_RADIUS;
    const balls = physics.balls;
    const results: EvaluatedCandidate[] = [];
    const minAlignment = { easy: 0.40, normal: 0.30, pro: 0.21, grandmaster: 0.16, extreme: 0.11 }[this.difficulty];

    for (const id of legalIds) {
      const target = balls[id];
      if (!target || target.pocketed || target.pocketing) continue;

      for (const pocket of physics.pockets) {
        const ptx = pocket.x - target.x;
        const ptz = pocket.z - target.z;
        const targetToPocketDist = Math.hypot(ptx, ptz);
        if (targetToPocketDist < 0.03) continue;

        const bDirX = ptx / targetToPocketDist;
        const bDirZ = ptz / targetToPocketDist;

        const ghostX = target.x - bDirX * (R * 2);
        const ghostZ = target.z - bDirZ * (R * 2);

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

        const alignment = cDirX * bDirX + cDirZ * bDirZ;
        if (alignment < minAlignment) continue;

        if (this.isPathBlocked(balls, cueX, cueZ, ghostX, ghostZ, 0, id)) continue;
        if (this.isPathBlocked(balls, target.x, target.z, pocket.x, pocket.z, id, this.difficulty === 'extreme' ? 0 : -1)) continue;

        // Scratch risk heuristic along tangent line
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
              if (perp < 0.085) scratchPenalty += 0.75;
            }
          }
        }
        if (alignment > 0.94 && targetToPocketDist < 0.55) {
          scratchPenalty += 0.22;
        }

        const distScore = 1 / (1 + (cueToGhostDist + targetToPocketDist) * 0.65);
        const angleScore = Math.pow(alignment, 1.3);
        const pocketBonus = pocket.isCorner ? 1.06 : 0.94;
        const snookerColorBonus = isSnooker && id >= 16 ? getSnookerBallValue(id) * 0.085 : 0;
        const score = angleScore * 1.45 + distScore * 0.92 * pocketBonus + snookerColorBonus - scratchPenalty;

        const rawPower =
          0.22 +
          (cueToGhostDist * 0.16 + targetToPocketDist * 0.19) / Math.max(0.32, alignment);
        const power = Math.max(0.24, Math.min(0.84, rawPower));

        let spinY = 0;
        if (this.difficulty !== 'easy') {
          if (alignment > 0.92 && targetToPocketDist < 0.55) spinY = -0.35;
          else if (alignment > 0.75 && cueToGhostDist > 0.8) spinY = 0.22;
        }

        results.push({
          decision: {
            dirX: cDirX,
            dirZ: cDirZ,
            power,
            spinX: 0,
            spinY,
            targetPocket: pocket.id,
          },
          score,
          targetBallId: id,
          pocketId: pocket.id,
        });
      }
    }

    results.sort((a, b) => b.score - a.score);
    return results;
  }

  /**
   * 1-Rail Bank Shot generator: mirrors each pocket across all 4 cushions to find crisp bank shots!
   */
  private collectBankCandidates(
    physics: BilliardsPhysics,
    legalIds: number[],
    cueX: number,
    cueZ: number,
    isSnooker: boolean
  ): EvaluatedCandidate[] {
    const R = TABLE.BALL_RADIUS;
    const HL = TABLE.HALF_LENGTH - R;
    const HW = TABLE.HALF_WIDTH - R;
    const balls = physics.balls;
    const results: EvaluatedCandidate[] = [];

    const mirrorPocket = (px: number, pz: number): Array<{ mx: number; mz: number }> => [
      { mx: px, mz: -2 * HW - pz }, // Top rail (-HW)
      { mx: px, mz: 2 * HW - pz },  // Bottom rail (+HW)
      { mx: -2 * HL - px, mz: pz }, // Left rail (-HL)
      { mx: 2 * HL - px, mz: pz },  // Right rail (+HL)
    ];

    for (const id of legalIds.slice(0, 8)) {
      const target = balls[id];
      if (!target || target.pocketed || target.pocketing) continue;

      for (const pocket of physics.pockets) {
        for (const m of mirrorPocket(pocket.x, pocket.z)) {
          const ptx = m.mx - target.x;
          const ptz = m.mz - target.z;
          const bankDist = Math.hypot(ptx, ptz);
          if (bankDist < 0.45 || bankDist > 3.2) continue;

          const bDirX = ptx / bankDist;
          const bDirZ = ptz / bankDist;

          const ghostX = target.x - bDirX * (R * 2);
          const ghostZ = target.z - bDirZ * (R * 2);
          if (Math.abs(ghostX) > HL || Math.abs(ghostZ) > HW) continue;

          const cgx = ghostX - cueX;
          const cgz = ghostZ - cueZ;
          const cueDist = Math.hypot(cgx, cgz);
          if (cueDist < 0.04) continue;

          const cDirX = cgx / cueDist;
          const cDirZ = cgz / cueDist;
          const align = cDirX * bDirX + cDirZ * bDirZ;
          if (align < 0.36) continue;
          if (this.isPathBlocked(balls, cueX, cueZ, ghostX, ghostZ, 0, id)) continue;

          const power = Math.max(0.45, Math.min(0.86, 0.34 + (cueDist * 0.14 + bankDist * 0.15) / align));
          const snookerBonus = isSnooker && id >= 16 ? getSnookerBallValue(id) * 0.05 : 0;
          results.push({
            decision: {
              dirX: cDirX,
              dirZ: cDirZ,
              power,
              spinX: 0,
              spinY: 0,
              targetPocket: pocket.id,
            },
            score: align * 0.85 + 0.3 / (1 + bankDist) + snookerBonus,
            targetBallId: id,
            pocketId: pocket.id,
          });
        }
      }
    }
    return results;
  }

  /**
   * 2-Ball Combination / Plant Shot generator (ball A hits ball B into a pocket — killer in 9-ball & Snooker!).
   */
  private collectComboCandidates(
    physics: BilliardsPhysics,
    rules: EightBallRules,
    legalIds: number[],
    cueX: number,
    cueZ: number
  ): EvaluatedCandidate[] {
    const R = TABLE.BALL_RADIUS;
    const balls = physics.balls;
    const results: EvaluatedCandidate[] = [];

    // Potential potted second balls: in 9-ball, 9-ball is gold! In Snooker/8-ball, any legal target ball.
    const potTargetIds =
      rules.ruleVariant === '9ball'
        ? [9, ...legalIds]
        : legalIds;

    for (const firstId of legalIds.slice(0, 6)) {
      const b1 = balls[firstId];
      if (!b1 || b1.pocketed || b1.pocketing) continue;

      for (const secondId of potTargetIds) {
        if (secondId === firstId) continue;
        const b2 = balls[secondId];
        if (!b2 || b2.pocketed || b2.pocketing) continue;
        if (Math.hypot(b2.x - b1.x, b2.z - b1.z) > 0.72) continue;

        for (const pocket of physics.pockets) {
          const ptx = pocket.x - b2.x;
          const ptz = pocket.z - b2.z;
          const d2p = Math.hypot(ptx, ptz);
          if (d2p < 0.04 || d2p > 1.3) continue;
          const u2x = ptx / d2p;
          const u2z = ptz / d2p;

          const g2x = b2.x - u2x * (R * 2);
          const g2z = b2.z - u2z * (R * 2);
          const v12x = g2x - b1.x;
          const v12z = g2z - b1.z;
          const d12 = Math.hypot(v12x, v12z);
          if (d12 < 0.01) continue;
          const u1x = v12x / d12;
          const u1z = v12z / d12;
          const align2 = u1x * u2x + u1z * u2z;
          if (align2 < 0.62) continue;

          const g1x = b1.x - u1x * (R * 2);
          const g1z = b1.z - u1z * (R * 2);
          const cgx = g1x - cueX;
          const cgz = g1z - cueZ;
          const dc = Math.hypot(cgx, cgz);
          if (dc < 0.02) continue;
          const cDirX = cgx / dc;
          const cDirZ = cgz / dc;
          const align1 = cDirX * u1x + cDirZ * u1z;
          if (align1 < 0.45) continue;

          if (this.isPathBlocked(balls, cueX, cueZ, g1x, g1z, 0, firstId)) continue;
          if (this.isPathBlocked(balls, b2.x, b2.z, pocket.x, pocket.z, secondId, -1)) continue;

          const power = Math.max(0.42, Math.min(0.82, 0.36 + (dc + d12 + d2p) * 0.16));
          const nineBonus = rules.ruleVariant === '9ball' && secondId === 9 ? 0.9 : 0;
          results.push({
            decision: {
              dirX: cDirX,
              dirZ: cDirZ,
              power,
              spinX: 0,
              spinY: 0,
              targetPocket: pocket.id,
            },
            score: align1 * align2 * 1.15 + nineBonus,
            targetBallId: secondId,
            pocketId: pocket.id,
          });
        }
      }
    }
    return results;
  }

  /**
   * Deterministic 480Hz Physics Rollout Verifier & Position-Play Optimizer!
   * Tests top candidate shots (and for Grandmaster: draw/stun/follow spin variations!)
   * inside a fast scratch BilliardsPhysics instance to guarantee:
   * - Clean legal pot, ZERO scratch, ZERO early 8-ball / wrong-color foul
   * - Best resting cue-ball position for the NEXT ball on the table!
   */
  private pickBestPhysicsVerified(
    physics: BilliardsPhysics,
    rules: EightBallRules,
    legalIds: number[],
    candidates: Array<EvaluatedCandidate & { placeCue?: { x: number; z: number } }>,
    testPositionSpins = true
  ): AIShotDecision | null {
    const isGrandmaster = this.difficulty === 'grandmaster';
    const legalSet = new Set(legalIds);
    const sim = this.getSim();
    const isSnooker = rules.ruleVariant === 'snooker';

    let bestDecision: AIShotDecision | null = null;
    let bestFinalScore = -Infinity;

    for (const cand of candidates) {
      // Sweep fine cue-angle micro-offsets spanning ±0.46° and pick the CENTER of the LONGEST CONTIGUOUS dropping run
      // (ignores isolated jaw-rebound flukes so Grandmaster always aims dead center of the pocket mouth!)
      const angleOffsets = isGrandmaster
        ? [-0.008, -0.005, -0.0025, 0, 0.0025, 0.005, 0.008]
        : [-0.004, 0, 0.004];
      const dropMask: boolean[] = [];

      for (const dAng of angleOffsets) {
        const c = Math.cos(dAng);
        const s = Math.sin(dAng);
        const rx = cand.decision.dirX * c - cand.decision.dirZ * s;
        const rz = cand.decision.dirX * s + cand.decision.dirZ * c;

        this.copyPhysicsState(physics, sim);
        if (cand.placeCue) sim.placeCueBall(cand.placeCue.x, cand.placeCue.z);
        sim.resetTelemetry();
        sim.strikeCueBall(rx, rz, cand.decision.power, cand.decision.spinX, cand.decision.spinY, 5);

        // Lossless early-exit sweep: stop immediately on scratch/illegal first hit, and
        // stop shortly after a legal pot once cue-ball follow-scratch safety is confirmed!
        let postPotFrames = 0;
        let pottedLegalHere = false;
        let fouled = false;
        for (let step = 0; step < 150; step++) {
          sim.step(1 / 60);
          const tel = sim.telemetry;
          if (tel.pocketedBallIds.includes(0)) {
            fouled = true;
            break;
          }
          if (tel.firstContactBallId !== null && !legalSet.has(tel.firstContactBallId)) {
            fouled = true;
            break;
          }
          if (!pottedLegalHere) {
            pottedLegalHere = tel.pocketedBallIds.some((pid) =>
              rules.ruleVariant === '9ball' ? pid !== 0 : legalSet.has(pid)
            );
          } else {
            postPotFrames++;
            const cb = sim.getCueBall();
            const cbSpd = Math.hypot(cb.vx, cb.vz);
            if (postPotFrames >= 65 || cbSpd < 0.14) break;
          }
          if (!sim.isMoving()) break;
        }
        dropMask.push(!fouled && pottedLegalHere);
      }

      // Find longest contiguous run of true entries in dropMask (tie-break closest to 0)
      let bestRunStart = -1;
      let bestRunLen = 0;
      let bestRunDist = Infinity;
      let curStart = -1;
      for (let i = 0; i <= dropMask.length; i++) {
        if (i < dropMask.length && dropMask[i]) {
          if (curStart < 0) curStart = i;
        } else if (curStart >= 0) {
          const runLen = i - curStart;
          const runCenter = Math.abs((angleOffsets[curStart] + angleOffsets[i - 1]) * 0.5);
          if (runLen > bestRunLen || (runLen === bestRunLen && runCenter < bestRunDist)) {
            bestRunLen = runLen;
            bestRunStart = curStart;
            bestRunDist = runCenter;
          }
          curStart = -1;
        }
      }
      if (bestRunLen === 0) continue;

      // Exact center of the verified contiguous pocket acceptance window!
      const centerOffset =
        (angleOffsets[bestRunStart] + angleOffsets[bestRunStart + bestRunLen - 1]) * 0.5;
      const cc = Math.cos(centerOffset);
      const ss = Math.sin(centerOffset);
      const exactDirX = cand.decision.dirX * cc - cand.decision.dirZ * ss;
      const exactDirZ = cand.decision.dirX * ss + cand.decision.dirZ * cc;
      // Strongly prefer wide-window dead-center pots over razor-thin 1-angle bank shots!
      const pocketMarginBonus = bestRunLen * 0.28 - (bestRunLen === 1 ? 0.45 : 0);

      // Grandmaster tests 3 spin/power recipes (Draw / Stun / Follow) at the exact throw-compensated angle to nail ideal next-ball position!
      const variants: Array<{ power: number; spinY: number }> =
        isGrandmaster && testPositionSpins
          ? [
              { power: cand.decision.power, spinY: cand.decision.spinY },
              { power: Math.min(0.84, cand.decision.power + 0.07), spinY: -0.52 },
              { power: Math.max(0.24, cand.decision.power - 0.05), spinY: 0.46 },
            ]
          : [{ power: cand.decision.power, spinY: cand.decision.spinY }];

      for (const v of variants) {
        this.copyPhysicsState(physics, sim);
        if (cand.placeCue) {
          sim.placeCueBall(cand.placeCue.x, cand.placeCue.z);
        }
        sim.resetTelemetry();
        sim.strikeCueBall(exactDirX, exactDirZ, v.power, cand.decision.spinX, v.spinY, 5);

        // Full rollout for exact resting cue-ball position play, with instant early-exit on foul!
        let variantFouled = false;
        for (let step = 0; step < 240; step++) {
          sim.step(1 / 60);
          const telCheck = sim.telemetry;
          if (
            telCheck.pocketedBallIds.includes(0) ||
            (telCheck.firstContactBallId !== null && !legalSet.has(telCheck.firstContactBallId))
          ) {
            variantFouled = true;
            break;
          }
          if (!sim.isMoving()) break;
        }
        if (variantFouled) continue;

        const tel = sim.telemetry;
        // Must hit a legal ball first & NEVER scratch cue ball!
        if (tel.pocketedBallIds.includes(0)) continue;
        if (tel.firstContactBallId === null || !legalSet.has(tel.firstContactBallId)) continue;

        // Check mode-specific illegal pots
        if (rules.ruleVariant === '8ball') {
          const onEight = legalIds.length === 1 && legalIds[0] === 8;
          if (!onEight && tel.pocketedBallIds.includes(8)) continue;
        }
        if (isSnooker) {
          const pottedOtherIllegal = tel.pocketedBallIds.some((pid) => {
            if (rules.snookerTargetPhase === 'red') return pid >= 16;
            if (rules.snookerTargetPhase === 'color') return pid !== tel.firstContactBallId;
            return !legalSet.has(pid);
          });
          if (pottedOtherIllegal) continue;
        }

        // Must pot a valid scoring ball!
        const pottedLegal = tel.pocketedBallIds.some((pid) =>
          rules.ruleVariant === '9ball' ? pid !== 0 : legalSet.has(pid)
        );
        if (!pottedLegal) continue;

        // Score the resulting table layout for NEXT-SHOT POSITION PLAY (走位) BEFORE any extra sim checks!
        let posBonus = 0;
        if (isGrandmaster) {
          const nextIds = this.predictNextLegalIds(rules, sim.balls, tel.pocketedBallIds);
          if (nextIds.length > 0) {
            const simCue = sim.getCueBall();
            const nextList = this.collectDirectCandidates(sim, nextIds, simCue.x, simCue.z, isSnooker);
            if (nextList.length > 0) {
              posBonus = Math.min(1.6, nextList[0].score * 0.72);
            } else {
              posBonus = -0.35; // Penalize leaving oneself snookered!
            }
          } else {
            posBonus = 2.0; // Cleared final winning ball!
          }
        }

        // Verify pocket-jaw clearance around the chosen spin/power variant and nudge away from any grazing jaw!
        let finalDirX = exactDirX;
        let finalDirZ = exactDirZ;
        let spinMarginBonus = 0;
        if (isGrandmaster) {
          const checkAngle = (angOff: number): boolean => {
            const ce = Math.cos(angOff);
            const se = Math.sin(angOff);
            this.copyPhysicsState(physics, sim);
            if (cand.placeCue) sim.placeCueBall(cand.placeCue.x, cand.placeCue.z);
            sim.resetTelemetry();
            sim.strikeCueBall(
              exactDirX * ce - exactDirZ * se,
              exactDirX * se + exactDirZ * ce,
              v.power,
              cand.decision.spinX,
              v.spinY,
              5
            );
            for (let st = 0; st < 120; st++) {
              sim.step(1 / 60);
              const tCheck = sim.telemetry;
              if (tCheck.pocketedBallIds.includes(0)) return false;
              if (
                tCheck.pocketedBallIds.some((pid) =>
                  rules.ruleVariant === '9ball' ? pid !== 0 : legalSet.has(pid)
                )
              ) {
                return true;
              }
              if (!sim.isMoving()) break;
            }
            return false;
          };
          const leftOk = checkAngle(-0.00055);
          const rightOk = checkAngle(0.00055);
          if (leftOk && rightOk) {
            spinMarginBonus = 0.45;
          } else if (leftOk && !rightOk && checkAngle(-0.00028)) {
            const ce = Math.cos(-0.00028);
            const se = Math.sin(-0.00028);
            finalDirX = exactDirX * ce - exactDirZ * se;
            finalDirZ = exactDirX * se + exactDirZ * ce;
            spinMarginBonus = 0.05;
          } else if (rightOk && !leftOk && checkAngle(0.00028)) {
            const ce = Math.cos(0.00028);
            const se = Math.sin(0.00028);
            finalDirX = exactDirX * ce - exactDirZ * se;
            finalDirZ = exactDirX * se + exactDirZ * ce;
            spinMarginBonus = 0.05;
          } else {
            spinMarginBonus = -0.8;
          }
        }

        // Slight preference for potting higher-value Snooker color (Black 7 > Pink 6 > Blue 5...)
        const valueBonus = isSnooker ? getSnookerBallValue(cand.targetBallId) * 0.14 : 0;
        const totalScore = cand.score + pocketMarginBonus + spinMarginBonus + posBonus + valueBonus;

        if (totalScore > bestFinalScore) {
          bestFinalScore = totalScore;
          bestDecision = {
            ...cand.decision,
            dirX: finalDirX,
            dirZ: finalDirZ,
            power: v.power,
            spinY: v.spinY,
            placeCue: cand.placeCue,
          };
        }
      }
    }

    return bestDecision;
  }

  private predictNextLegalIds(
    rules: EightBallRules,
    simBalls: BallState[],
    pottedIds: number[]
  ): number[] {
    if (rules.ruleVariant === 'snooker') {
      if (rules.snookerTargetPhase === 'red') {
        // After potting a Red, next shot is ANY Color (preferring Black/Pink/Blue!)
        return SNOOKER.COLOR_IDS.filter((cid) => simBalls[cid] && !simBalls[cid].pocketed);
      }
      if (rules.snookerTargetPhase === 'color') {
        const redsLeft = SNOOKER.RED_IDS.filter((rid) => simBalls[rid] && !simBalls[rid].pocketed);
        if (redsLeft.length > 0) return redsLeft;
        const low = SNOOKER.COLOR_IDS.find((cid) => simBalls[cid] && !simBalls[cid].pocketed);
        return low !== undefined ? [low] : [];
      }
      const low = SNOOKER.COLOR_IDS.find((cid) => simBalls[cid] && !simBalls[cid].pocketed);
      return low !== undefined ? [low] : [];
    }
    if (rules.ruleVariant === '9ball') {
      if (pottedIds.includes(9)) return [];
      const low = rules.getLowestBallId(simBalls);
      return low !== null ? [low] : [];
    }
    return rules.getLegalTargetBallIds(rules.currentPlayer, simBalls);
  }

  /**
   * Smart Safety & 1-Rail Cushion Kick Escape (when snookered, bounces off a rail to hit legal ball legally!).
   */
  private buildSmartSafetyOrKick(
    physics: BilliardsPhysics,
    rules: EightBallRules,
    legalIds: number[],
    cueX: number,
    cueZ: number,
    placeCue?: { x: number; z: number }
  ): AIShotDecision {
    const balls = physics.balls;
    const isProOrAbove = this.difficulty === 'pro' || this.difficulty === 'grandmaster';

    // 1. Check direct unobstructed legal balls for a clean controlled safety touch
    let bestTarget: BallState | null = null;
    let bestDist = Infinity;

    for (const id of legalIds) {
      const b = balls[id];
      if (!b || b.pocketed || b.pocketing) continue;
      if (!this.isPathBlocked(balls, cueX, cueZ, b.x, b.z, 0, id)) {
        const d = Math.hypot(b.x - cueX, b.z - cueZ);
        if (d < bestDist) {
          bestDist = d;
          bestTarget = b;
        }
      }
    }

    if (bestTarget) {
      // Grandmaster plays a thinner edge-brush safety to send cue ball safely away (to baulk in Snooker!)
      const dx = bestTarget.x - cueX;
      const dz = bestTarget.z - cueZ;
      const len = Math.hypot(dx, dz) || 1;
      const ux = dx / len;
      const uz = dz / len;
      const edgeBias = this.difficulty === 'grandmaster' ? TABLE.BALL_RADIUS * 1.15 : 0;
      const aimX = bestTarget.x - uz * edgeBias - cueX;
      const aimZ = bestTarget.z + ux * edgeBias - cueZ;
      const aLen = Math.hypot(aimX, aimZ) || 1;

      return {
        dirX: aimX / aLen,
        dirZ: aimZ / aLen,
        power: Math.min(0.56, 0.26 + bestDist * 0.16),
        spinX: 0,
        spinY: 0,
        placeCue,
      };
    }

    // 2. COMPLETELY SNOOKERED! Compute physics-verified 1-rail cushion kick escape!
    if (isProOrAbove && legalIds.length > 0) {
      const R = TABLE.BALL_RADIUS;
      const HL = TABLE.HALF_LENGTH - R;
      const HW = TABLE.HALF_WIDTH - R;
      const sim = this.getSim();
      const legalSet = new Set(legalIds);

      for (const id of legalIds.slice(0, 6)) {
        const t = balls[id];
        if (!t || t.pocketed) continue;
        const mirrors = [
          { mx: t.x, mz: -2 * HW - t.z },
          { mx: t.x, mz: 2 * HW - t.z },
          { mx: -2 * HL - t.x, mz: t.z },
          { mx: 2 * HL - t.x, mz: t.z },
        ];
        for (const m of mirrors) {
          const dx = m.mx - cueX;
          const dz = m.mz - cueZ;
          const d = Math.hypot(dx, dz);
          if (d < 0.2) continue;
          const baseDirX = dx / d;
          const baseDirZ = dz / d;
          const power = Math.max(0.42, Math.min(0.76, 0.28 + d * 0.14));

          for (const kOff of [0, -0.055, 0.055, -0.11, 0.11]) {
            const c = Math.cos(kOff);
            const s = Math.sin(kOff);
            const dirX = baseDirX * c - baseDirZ * s;
            const dirZ = baseDirX * s + baseDirZ * c;

            this.copyPhysicsState(physics, sim);
            if (placeCue) sim.placeCueBall(placeCue.x, placeCue.z);
            sim.resetTelemetry();
            sim.strikeCueBall(dirX, dirZ, power, 0, 0, 5);
            for (let step = 0; step < 190; step++) {
              sim.step(1 / 60);
              if (!sim.isMoving()) break;
            }
            if (
              !sim.telemetry.pocketedBallIds.includes(0) &&
              sim.telemetry.firstContactBallId !== null &&
              legalSet.has(sim.telemetry.firstContactBallId)
            ) {
              return { dirX, dirZ, power, spinX: 0, spinY: 0, placeCue };
            }
          }
        }
      }
    }

    // 3. Last-resort fallback toward nearest legal ball
    const fallbackId = rules.ruleVariant === 'snooker' ? 21 : rules.ruleVariant === '9ball' ? 9 : 8;
    const anyLegal = legalIds.length > 0 ? balls[legalIds[0]] : balls[fallbackId];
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

  private copyPhysicsState(src: BilliardsPhysics, dst: BilliardsPhysics): void {
    dst.configure(src.surface,src.boost,src.mirror,src.precision);
    if (dst.balls.length !== src.balls.length) {
      dst.setupRack('snooker');
    }
    for (let i = 0; i < src.balls.length; i++) {
      const a = src.balls[i];
      const b = dst.balls[i];
      b.id = a.id;
      b.group = a.group;
      b.x = a.x;
      b.y = a.y;
      b.z = a.z;
      b.vx = 0;
      b.vy = 0;
      b.vz = 0;
      b.wx = 0;
      b.wy = 0;
      b.wz = 0;
      b.quaternion.copy(a.quaternion);
      b.pocketed = a.pocketed;
      b.pocketing = a.pocketing;
      b.pocketIndex = a.pocketIndex;
      b.pocketTime = a.pocketTime;
    }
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
      this.difficulty === 'easy'
        ? 2.6
        : this.difficulty === 'normal'
          ? 0.95
          : this.difficulty === 'pro'
            ? 0.22
            : 0.008; // Grandmaster: surgical pocket-center laser precision!
    const powerJitter =
      this.difficulty === 'easy'
        ? 0.11
        : this.difficulty === 'normal'
          ? 0.045
          : this.difficulty === 'pro'
            ? 0.018
            : 0.004;

    const rand = Math.random() - Math.random();
    const angleRad = (rand * maxAngleDeg * Math.PI) / 180;
    const c = Math.cos(angleRad);
    const s = Math.sin(angleRad);

    const ndx = decision.dirX * c - decision.dirZ * s;
    const ndz = decision.dirX * s + decision.dirZ * c;
    const nPower = Math.max(
      0.16,
      Math.min(0.97, decision.power + (Math.random() - Math.random()) * powerJitter)
    );

    return {
      ...decision,
      dirX: ndx,
      dirZ: ndz,
      power: nPower,
    };
  }
}
