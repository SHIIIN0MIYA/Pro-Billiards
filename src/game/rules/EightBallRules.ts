import {
  BALL_SPECS,
  CallPocketMode,
  getSnookerBallName,
  getSnookerBallValue,
  POCKET_NAMES,
  RuleVariant,
  SNOOKER,
} from '../constants';
import { BallState, ShotTelemetry } from '../physics/BilliardsPhysics';

export type GameMode = 'ai' | 'pvp' | 'practice' | 'lan' | 'puzzle';
export type PlayerGroup = 'solid' | 'stripe' | null;
export type AIDifficulty = 'easy' | 'normal' | 'pro' | 'grandmaster' | 'extreme';
export const AI_LABELS: Record<AIDifficulty, string> = {
  easy: '新手', normal: '进阶', pro: '大师', grandmaster: '超级大师', extreme: '极限大师',
};
export type SnookerTargetPhase = 'red' | 'color' | 'colors-order' | 'respotted-black';

export interface ShotOutcome {
  foul: boolean;
  foulReason: string | null;
  ballInHand: boolean;
  behindHeadString: boolean;
  /** Snooker: ball-in-hand restricted strictly inside the baulk D-zone semicircle */
  inSnookerD?: boolean;
  continueTurn: boolean;
  groupAssigned: PlayerGroup;
  winner: number | null; // 0 or 1
  winReason: string | null;
  message: string;
  pottedOwnCount: number;
  /** Balls that must be respotted (e.g. 9-ball or Snooker color balls 16..21) */
  respotBallIds?: number[];
  /** Nine-Ball: incoming player may declare a Push Out right after a legal break */
  offerPushOut?: boolean;
  /** Nine-Ball: after a legal Push Out, opponent decides whether to shoot or pass back */
  awaitPushOutDecision?: boolean;
  /** Snooker: points awarded to shooter or opponent on this shot */
  snookerPointsAwarded?: number;
}

export class EightBallRules {
  public ruleVariant: RuleVariant = '8ball';
  public mode: GameMode = 'ai';
  public currentPlayer = 0; // 0 = Player 1, 1 = Player 2 / AI
  public playerGroups: [PlayerGroup, PlayerGroup] = [null, null];
  public isBreakShot = true;
  public winner: number | null = null;
  public streaks: [number, number] = [0, 0];
  public consecutiveFouls: [number, number] = [0, 0];
  public pushOutAvailable = false;
  public pushOutActive = false;
  public awaitingPushOutDecision = false;
  public pushOutShooter = 0;
  public turnCount = 1;
  public customNames: [string | null, string | null] = [null, null];

  // Snooker (v1.6.0) state
  public snookerScores: [number, number] = [0, 0];
  public snookerBreak = 0;
  public snookerTargetPhase: SnookerTargetPhase = 'red';

  public reset(
    mode: GameMode,
    names?: [string | null, string | null],
    variant?: RuleVariant
  ): void {
    if (variant) this.ruleVariant = variant;
    this.mode = mode;
    this.currentPlayer = 0;
    this.playerGroups = [null, null];
    this.isBreakShot = true;
    this.winner = null;
    this.streaks = [0, 0];
    this.consecutiveFouls = [0, 0];
    this.pushOutAvailable = false;
    this.pushOutActive = false;
    this.awaitingPushOutDecision = false;
    this.pushOutShooter = 0;
    this.turnCount = 1;
    this.customNames = names ? [names[0], names[1]] : [null, null];
    this.snookerScores = [0, 0];
    this.snookerBreak = 0;
    this.snookerTargetPhase = 'red';
  }

  public getSnookerRedsRemaining(balls: BallState[]): number {
    let count = 0;
    for (const id of SNOOKER.RED_IDS) {
      const b = balls[id];
      if (b && !b.pocketed && !b.pocketing) count++;
    }
    return count;
  }

  public getSnookerLowestColorId(balls: BallState[]): number | null {
    for (const id of SNOOKER.COLOR_IDS) {
      const b = balls[id];
      if (b && !b.pocketed && !b.pocketing) return id;
    }
    return null;
  }

  public getSnookerRemainingPoints(balls: BallState[]): number {
    if (this.snookerTargetPhase === 'respotted-black') return 7;
    const reds = this.getSnookerRedsRemaining(balls);
    let pts = reds * 8;
    if (this.snookerTargetPhase === 'color') pts += 7;
    for (const id of SNOOKER.COLOR_IDS) {
      const b = balls[id];
      if (b && !b.pocketed && !b.pocketing) {
        pts += getSnookerBallValue(id);
      }
    }
    return pts;
  }

  public getSnookerTargetLabel(balls: BallState[]): string {
    if (this.snookerTargetPhase === 'respotted-black') return '争黑球 (7分)';
    if (this.snookerTargetPhase === 'red') return `红球 (1分 · 剩${this.getSnookerRedsRemaining(balls)}颗)`;
    if (this.snookerTargetPhase === 'color') return '任选彩球 (2-7分)';
    const low = this.getSnookerLowestColorId(balls);
    return low !== null ? `${getSnookerBallName(low)} (${getSnookerBallValue(low)}分)` : '清台';
  }

  public getLowestBallId(balls: BallState[]): number | null {
    for (let id = 1; id <= 9; id++) {
      const b = balls[id];
      if (b && !b.pocketed && !b.pocketing) return id;
    }
    return null;
  }

  public declarePushOut(): boolean {
    if (this.ruleVariant !== '9ball' || !this.pushOutAvailable || this.mode === 'practice') {
      return false;
    }
    this.pushOutAvailable = false;
    this.pushOutActive = true;
    return true;
  }

  public resolvePushOutDecision(action: 'shoot' | 'pass'): number {
    if (!this.awaitingPushOutDecision) return this.currentPlayer;
    this.awaitingPushOutDecision = false;
    if (action === 'pass') {
      this.currentPlayer = this.pushOutShooter;
    }
    // If 'shoot', currentPlayer is already the opponent who made the decision!
    return this.currentPlayer;
  }

  public getPlayerName(playerIndex: number): string {
    if (this.customNames[playerIndex]) return this.customNames[playerIndex]!;
    if (this.mode === 'practice') return '自由练习';
    if (playerIndex === 0) return this.mode === 'ai' ? '你' : '玩家 1';
    return this.mode === 'ai' ? 'AI 对手' : this.mode === 'lan' ? '联机对手' : '玩家 2';
  }

  public getRemainingBallsForGroup(balls: BallState[], group: 'solid' | 'stripe'): BallState[] {
    return balls.filter((b) => !b.pocketed && !b.pocketing && b.group === group);
  }

  public isPlayerOnEightBall(playerIndex: number, balls: BallState[]): boolean {
    if (this.ruleVariant === 'snooker') {
      return this.snookerTargetPhase === 'respotted-black' ||
        (this.snookerTargetPhase === 'colors-order' && this.getSnookerLowestColorId(balls) === 21);
    }
    if (this.ruleVariant === '9ball') {
      return this.getLowestBallId(balls) === 9;
    }
    const g = this.playerGroups[playerIndex];
    if (!g) return false;
    return this.getRemainingBallsForGroup(balls, g).length === 0;
  }

  public getLegalTargetBallIds(playerIndex: number, balls: BallState[]): number[] {
    if (this.ruleVariant === 'snooker') {
      if (this.mode === 'practice') {
        return balls.filter((b) => b.id !== 0 && !b.pocketed && !b.pocketing).map((b) => b.id);
      }
      if (this.snookerTargetPhase === 'red') {
        const reds = SNOOKER.RED_IDS.filter((id) => {
          const b = balls[id];
          return Boolean(b && !b.pocketed && !b.pocketing);
        });
        if (reds.length > 0) return reds;
        const low = this.getSnookerLowestColorId(balls);
        return low !== null ? [low] : [];
      }
      if (this.snookerTargetPhase === 'color') {
        return SNOOKER.COLOR_IDS.filter((id) => {
          const b = balls[id];
          return Boolean(b && !b.pocketed && !b.pocketing);
        });
      }
      if (this.snookerTargetPhase === 'respotted-black') {
        return balls[21] && !balls[21].pocketed ? [21] : [];
      }
      // colors-order: lowest remaining color 16..21
      const low = this.getSnookerLowestColorId(balls);
      return low !== null ? [low] : [];
    }
    if (this.ruleVariant === '9ball') {
      if (this.mode === 'practice' || this.pushOutActive) {
        return balls
          .filter((b) => b.id >= 1 && b.id <= 9 && !b.pocketed && !b.pocketing)
          .map((b) => b.id);
      }
      const low = this.getLowestBallId(balls);
      return low !== null ? [low] : [];
    }
    if (this.mode === 'practice') {
      return balls.filter((b) => b.id !== 0 && !b.pocketed && !b.pocketing).map((b) => b.id);
    }
    const g = this.playerGroups[playerIndex];
    if (!g) {
      // Open table: any solid or stripe (1-7, 9-15), NOT 8
      return balls
        .filter((b) => b.id !== 0 && b.id !== 8 && !b.pocketed && !b.pocketing)
        .map((b) => b.id);
    }
    const remaining = this.getRemainingBallsForGroup(balls, g);
    if (remaining.length === 0) {
      return balls[8] && !balls[8].pocketed ? [8] : [];
    }
    return remaining.map((b) => b.id);
  }

  /**
   * Evaluate shot outcome after all balls stop moving.
   * Note: `hadClearedGroupBeforeShot` & `lowestBallBeforeShot` must be computed BEFORE the shot was taken.
   */
  public evaluateShot(
    telemetry: ShotTelemetry,
    balls: BallState[],
    hadClearedGroupBeforeShot: boolean,
    callPocketMode: CallPocketMode = 'off',
    calledPocket: number | null = null,
    lowestBallBeforeShot: number | null = null
  ): ShotOutcome {
    if (this.ruleVariant === 'snooker') {
      return this.evaluateSnookerShot(telemetry, balls);
    }
    if (this.ruleVariant === '9ball') {
      return this.evaluateNineBallShot(
        telemetry,
        balls,
        callPocketMode,
        calledPocket,
        lowestBallBeforeShot ?? 1
      );
    }
    const p = this.currentPlayer;
    const opp = 1 - p;
    const potted = telemetry.pocketedBallIds;
    const cueScratched = potted.includes(0);
    const eightPotted = potted.includes(8);
    const pottedSolids = potted.filter((id) => id >= 1 && id <= 7);
    const pottedStripes = potted.filter((id) => id >= 9 && id <= 15);
    const pottedObjects = [...pottedSolids, ...pottedStripes];

    // Practice mode: relaxed & forgiving
    if (this.mode === 'practice') {
      this.isBreakShot = false;
      if (cueScratched) {
        return {
          foul: true,
          foulReason: '母球落袋',
          ballInHand: true,
          behindHeadString: false,
          continueTurn: true,
          groupAssigned: null,
          winner: null,
          winReason: null,
          message: '母球落袋 · 请重新摆放母球',
          pottedOwnCount: 0,
        };
      }
      if (pottedObjects.length > 0 || eightPotted) {
        this.streaks[0] += pottedObjects.length + (eightPotted ? 1 : 0);
        return {
          foul: false,
          foulReason: null,
          ballInHand: false,
          behindHeadString: false,
          continueTurn: true,
          groupAssigned: null,
          winner: null,
          winReason: null,
          message: this.streaks[0] >= 2 ? `漂亮进球！连进 x${this.streaks[0]}` : '漂亮进球！',
          pottedOwnCount: pottedObjects.length,
        };
      }
      this.streaks[0] = 0;
      return {
        foul: false,
        foulReason: null,
        ballInHand: false,
        behindHeadString: false,
        continueTurn: true,
        groupAssigned: null,
        winner: null,
        winReason: null,
        message: '继续练习',
        pottedOwnCount: 0,
      };
    }

    // --- BREAK SHOT ---
    if (this.isBreakShot) {
      this.isBreakShot = false;
      const objectRailsHit = Array.from(telemetry.cushionHitBallIds).filter((id) => id !== 0).length;

      if (eightPotted) {
        if (cueScratched) {
          this.winner = opp;
          return {
            foul: true,
            foulReason: '开球进8号球同时母球落袋',
            ballInHand: false,
            behindHeadString: false,
            continueTurn: false,
            groupAssigned: null,
            winner: opp,
            winReason: `${this.getPlayerName(p)} 开球进黑八并洗袋`,
            message: `${this.getPlayerName(opp)} 获胜！`,
            pottedOwnCount: 0,
          };
        }
        this.winner = p;
        return {
          foul: false,
          foulReason: null,
          ballInHand: false,
          behindHeadString: false,
          continueTurn: false,
          groupAssigned: null,
          winner: p,
          winReason: '开球直接打进8号球（Golden Break）！',
          message: `金色开球！${this.getPlayerName(p)} 获胜！`,
          pottedOwnCount: 1,
        };
      }

      if (cueScratched) {
        this.streaks[p] = 0;
        this.currentPlayer = opp;
        this.turnCount++;
        return {
          foul: true,
          foulReason: '开球母球落袋',
          ballInHand: true,
          behindHeadString: true,
          continueTurn: false,
          groupAssigned: null,
          winner: null,
          winReason: null,
          message: `开球犯规 · ${this.getPlayerName(opp)} 开球线后自由球`,
          pottedOwnCount: 0,
        };
      }

      if (pottedObjects.length === 0 && objectRailsHit < 4) {
        this.streaks[p] = 0;
        this.currentPlayer = opp;
        this.turnCount++;
        return {
          foul: true,
          foulReason: '开球力度不足（未进球且少于4颗球吃库）',
          ballInHand: true,
          behindHeadString: true,
          continueTurn: false,
          groupAssigned: null,
          winner: null,
          winReason: null,
          message: `开球犯规 · ${this.getPlayerName(opp)} 获自由球`,
          pottedOwnCount: 0,
        };
      }

      if (pottedObjects.length > 0) {
        this.streaks[p] += pottedObjects.length;
        return {
          foul: false,
          foulReason: null,
          ballInHand: false,
          behindHeadString: false,
          continueTurn: true,
          groupAssigned: null,
          winner: null,
          winReason: null,
          message: `开球进 ${pottedObjects.length} 球！球局仍开放，继续击球`,
          pottedOwnCount: pottedObjects.length,
        };
      }

      this.streaks[p] = 0;
      this.currentPlayer = opp;
      this.turnCount++;
      return {
        foul: false,
        foulReason: null,
        ballInHand: false,
        behindHeadString: false,
        continueTurn: false,
        groupAssigned: null,
        winner: null,
        winReason: null,
        message: `有效开球 · 轮到 ${this.getPlayerName(opp)}`,
        pottedOwnCount: 0,
      };
    }

    // --- NORMAL SHOT ---
    const myGroup = this.playerGroups[p];
    const firstId = telemetry.firstContactBallId;
    const firstSpec = firstId !== null ? BALL_SPECS[firstId] : null;

    let foulReason: string | null = null;
    if (cueScratched) {
      foulReason = '母球落袋（洗袋）';
    } else if (firstId === null) {
      foulReason = '未击中任何目标球';
    } else if (myGroup === null) {
      if (firstId === 8) foulReason = '开放球局不能先触碰8号球';
    } else if (hadClearedGroupBeforeShot) {
      if (firstId !== 8) foulReason = '本方球已清台，必须先击中8号球';
    } else if (firstSpec && firstSpec.group !== myGroup) {
      foulReason = firstId === 8 ? '未清台前不能先触碰8号球' : '首触球非本方花色';
    }

    if (!foulReason && potted.length === 0 && !telemetry.postContactCushionHit) {
      foulReason = '击球后无球落袋且无球吃库';
    }

    // 8-ball potted resolution
    if (eightPotted) {
      if (!hadClearedGroupBeforeShot || foulReason !== null) {
        this.winner = opp;
        const reason = !hadClearedGroupBeforeShot
          ? `${this.getPlayerName(p)} 提前打进8号球`
          : `${this.getPlayerName(p)} 击进8号球时犯规（${foulReason}）`;
        return {
          foul: true,
          foulReason: reason,
          ballInHand: false,
          behindHeadString: false,
          continueTurn: false,
          groupAssigned: null,
          winner: opp,
          winReason: reason,
          message: `${this.getPlayerName(opp)} 获胜！`,
          pottedOwnCount: 0,
        };
      }

      // Call Pocket check on 8-ball!
      const requireEightCall = callPocketMode === 'eight-only' || callPocketMode === 'all';
      const eightPocket = telemetry.pocketedPockets.get(8);
      if (
        requireEightCall &&
        calledPocket !== null &&
        eightPocket !== undefined &&
        eightPocket !== calledPocket
      ) {
        this.winner = opp;
        const reason = `${this.getPlayerName(p)} 黑8未打入指定袋口（指定：${POCKET_NAMES[calledPocket] || ''}）`;
        return {
          foul: true,
          foulReason: reason,
          ballInHand: false,
          behindHeadString: false,
          continueTurn: false,
          groupAssigned: null,
          winner: opp,
          winReason: reason,
          message: `黑8进错袋！${this.getPlayerName(opp)} 获胜！`,
          pottedOwnCount: 0,
        };
      }

      // Clean 8-ball win!
      this.winner = p;
      return {
        foul: false,
        foulReason: null,
        ballInHand: false,
        behindHeadString: false,
        continueTurn: false,
        groupAssigned: null,
        winner: p,
        winReason: `${this.getPlayerName(p)} 精彩清台并打进8号球！`,
        message: `黑八绝杀！${this.getPlayerName(p)} 获胜！`,
        pottedOwnCount: 1,
      };
    }

    // Standard foul (8-ball still on table)
    if (foulReason) {
      this.streaks[p] = 0;
      this.currentPlayer = opp;
      this.turnCount++;
      return {
        foul: true,
        foulReason,
        ballInHand: true,
        behindHeadString: false,
        continueTurn: false,
        groupAssigned: null,
        winner: null,
        winReason: null,
        message: `犯规：${foulReason} · ${this.getPlayerName(opp)} 获自由球`,
        pottedOwnCount: 0,
      };
    }

    // Legal shot — check group assignment if open table
    let groupAssigned: PlayerGroup = null;
    if (myGroup === null && pottedObjects.length > 0) {
      // Assign based on first potted object ball
      const firstPotted = pottedObjects[0];
      const chosen: 'solid' | 'stripe' = firstPotted <= 7 ? 'solid' : 'stripe';
      this.playerGroups[p] = chosen;
      this.playerGroups[opp] = chosen === 'solid' ? 'stripe' : 'solid';
      groupAssigned = chosen;
    }

    const activeGroup = this.playerGroups[p];
    const ownPottedIds =
      activeGroup === 'solid'
        ? pottedSolids
        : activeGroup === 'stripe'
          ? pottedStripes
          : [];
    const ownPottedCount = ownPottedIds.length;

    // In 'all' Call Pocket mode, at least one own ball must enter the called pocket to continue turn!
    const missedCalledPocket =
      callPocketMode === 'all' &&
      calledPocket !== null &&
      ownPottedCount > 0 &&
      !ownPottedIds.some((id) => telemetry.pocketedPockets.get(id) === calledPocket);

    if (ownPottedCount > 0 && !missedCalledPocket) {
      this.streaks[p] += ownPottedCount;
      const groupText =
        groupAssigned !== null
          ? `确定花色：${groupAssigned === 'solid' ? '全色球 (1-7)' : '花色球 (9-15)'}！`
          : this.streaks[p] >= 2
            ? `漂亮连进 x${this.streaks[p]}！`
            : '漂亮进球！继续击球';
      const nowOnEight = this.isPlayerOnEightBall(p, balls);
      return {
        foul: false,
        foulReason: null,
        ballInHand: false,
        behindHeadString: false,
        continueTurn: true,
        groupAssigned,
        winner: null,
        winReason: null,
        message: nowOnEight ? `${groupText} 准备冲击8号球！` : groupText,
        pottedOwnCount: ownPottedCount,
      };
    }

    // Legal shot, no own ball potted -> pass turn
    this.streaks[p] = 0;
    this.currentPlayer = opp;
    this.turnCount++;
    return {
      foul: false,
      foulReason: null,
      ballInHand: false,
      behindHeadString: false,
      continueTurn: false,
      groupAssigned,
      winner: null,
      winReason: null,
      message: missedCalledPocket
        ? `未打入指定袋口，轮到 ${this.getPlayerName(opp)}`
        : `轮到 ${this.getPlayerName(opp)}`,
      pottedOwnCount: 0,
    };
  }

  /**
   * Official WPA Nine-Ball (美式 9 球) rules evaluator:
   * - Must strike lowest-numbered ball (1–9) first
   * - Legal early 9-ball (break or combo/carom after hitting lowest ball) wins immediately!
   * - Illegally pocketed 9-ball or Push-Out 9-ball respots on the foot spot
   * - Push Out available right after any legal break shot (opponent then chooses Shoot or Pass)
   * - 3 consecutive fouls = instant loss of rack
   */
  private evaluateNineBallShot(
    telemetry: ShotTelemetry,
    balls: BallState[],
    callPocketMode: CallPocketMode,
    calledPocket: number | null,
    lowestBallBeforeShot: number
  ): ShotOutcome {
    const p = this.currentPlayer;
    const opp = 1 - p;
    const potted = telemetry.pocketedBallIds;
    const cueScratched = potted.includes(0);
    const ninePotted = potted.includes(9);
    const pottedObjects = potted.filter((id) => id >= 1 && id <= 9);

    // Practice mode: relaxed 9-ball training
    if (this.mode === 'practice') {
      this.isBreakShot = false;
      this.pushOutAvailable = false;
      this.pushOutActive = false;
      if (cueScratched) {
        return {
          foul: true,
          foulReason: '母球落袋',
          ballInHand: true,
          behindHeadString: false,
          continueTurn: true,
          groupAssigned: null,
          winner: null,
          winReason: null,
          respotBallIds: ninePotted ? [9] : undefined,
          message: ninePotted ? '母球洗袋，9号球已重置摆点 · 请重摆母球' : '母球落袋 · 请重新摆放母球',
          pottedOwnCount: 0,
        };
      }
      if (ninePotted) {
        this.streaks[0]++;
        return {
          foul: false,
          foulReason: null,
          ballInHand: false,
          behindHeadString: false,
          continueTurn: true,
          groupAssigned: null,
          winner: null,
          winReason: null,
          message: '🎯 漂亮打进 9 号球！可在设置中重新摆球继续特训',
          pottedOwnCount: pottedObjects.length,
        };
      }
      if (pottedObjects.length > 0) {
        this.streaks[0] += pottedObjects.length;
        const nextLow = this.getLowestBallId(balls);
        return {
          foul: false,
          foulReason: null,
          ballInHand: false,
          behindHeadString: false,
          continueTurn: true,
          groupAssigned: null,
          winner: null,
          winReason: null,
          message: nextLow ? `漂亮进球！下一颗最小号：${nextLow} 号球` : '漂亮进球！',
          pottedOwnCount: pottedObjects.length,
        };
      }
      this.streaks[0] = 0;
      return {
        foul: false,
        foulReason: null,
        ballInHand: false,
        behindHeadString: false,
        continueTurn: true,
        groupAssigned: null,
        winner: null,
        winReason: null,
        message: '继续 9 球练习',
        pottedOwnCount: 0,
      };
    }

    const applyNineBallFoul = (reason: string): ShotOutcome => {
      this.streaks[p] = 0;
      this.consecutiveFouls[p]++;
      const respot = ninePotted ? [9] : undefined;
      if (this.consecutiveFouls[p] >= 3) {
        this.winner = opp;
        const winText = `${this.getPlayerName(p)} 连续 3 次犯规（${reason}），直接判负！`;
        return {
          foul: true,
          foulReason: reason,
          ballInHand: false,
          behindHeadString: false,
          continueTurn: false,
          groupAssigned: null,
          winner: opp,
          winReason: winText,
          respotBallIds: respot,
          message: `三连犯判负！${this.getPlayerName(opp)} 获胜！`,
          pottedOwnCount: 0,
        };
      }
      this.currentPlayer = opp;
      this.turnCount++;
      const foulWarn =
        this.consecutiveFouls[p] === 2 ? '（⚠️ 已连犯 2 次，再犯直接判负！）' : '';
      const respotNote = ninePotted ? ' · 9号球重置置球点' : '';
      return {
        foul: true,
        foulReason: reason,
        ballInHand: true,
        behindHeadString: false, // WPA 9-Ball: full-table ball in hand on every foul!
        continueTurn: false,
        groupAssigned: null,
        winner: null,
        winReason: null,
        respotBallIds: respot,
        message: `犯规：${reason}${foulWarn}${respotNote} · ${this.getPlayerName(opp)} 全桌自由球`,
        pottedOwnCount: 0,
      };
    };

    // --- 1. BREAK SHOT ---
    if (this.isBreakShot) {
      this.isBreakShot = false;
      const firstId = telemetry.firstContactBallId;
      const objectRailsHit = Array.from(telemetry.cushionHitBallIds).filter((id) => id !== 0).length;

      if (cueScratched) {
        return applyNineBallFoul('开球母球落袋');
      }
      if (firstId !== 1) {
        return applyNineBallFoul('开球未先击中 1 号球');
      }
      if (pottedObjects.length === 0 && objectRailsHit < 2) {
        return applyNineBallFoul('开球力度不足（未进球且少于2颗目标球吃库）');
      }

      // Legal break!
      this.consecutiveFouls[p] = 0;

      // Golden Break: 9-ball potted legally on break = instant win!
      if (ninePotted) {
        this.winner = p;
        return {
          foul: false,
          foulReason: null,
          ballInHand: false,
          behindHeadString: false,
          continueTurn: false,
          groupAssigned: null,
          winner: p,
          winReason: '9 球金色开球（Golden Break），开球直接打进 9 号球！',
          message: `🏆 金色开球！${this.getPlayerName(p)} 一杆绝杀获胜！`,
          pottedOwnCount: pottedObjects.length,
        };
      }

      // Legal break -> Push Out is now available for the incoming shot!
      this.pushOutAvailable = true;

      if (pottedObjects.length > 0) {
        this.streaks[p] += pottedObjects.length;
        const nextLow = this.getLowestBallId(balls);
        return {
          foul: false,
          foulReason: null,
          ballInHand: false,
          behindHeadString: false,
          continueTurn: true,
          groupAssigned: null,
          winner: null,
          winReason: null,
          offerPushOut: true,
          message: `开球进 ${pottedObjects.length} 球！先碰 ${nextLow ?? 9} 号球（可选 Push Out 推杆）`,
          pottedOwnCount: pottedObjects.length,
        };
      }

      this.streaks[p] = 0;
      this.currentPlayer = opp;
      this.turnCount++;
      const nextLow = this.getLowestBallId(balls);
      return {
        foul: false,
        foulReason: null,
        ballInHand: false,
        behindHeadString: false,
        continueTurn: false,
        groupAssigned: null,
        winner: null,
        winReason: null,
        offerPushOut: true,
        message: `有效开球 · 轮到 ${this.getPlayerName(opp)}（先碰 ${nextLow ?? 1} 号，可选推杆）`,
        pottedOwnCount: 0,
      };
    }

    // --- 2. DECLARED PUSH OUT SHOT ---
    if (this.pushOutActive) {
      this.pushOutActive = false;
      this.pushOutAvailable = false;
      if (cueScratched) {
        return applyNineBallFoul('推杆时母球落袋');
      }
      // Valid Push Out: respot 9-ball if it dropped, pass decision to opponent!
      this.consecutiveFouls[p] = 0;
      this.streaks[p] = 0;
      this.pushOutShooter = p;
      this.currentPlayer = opp;
      this.awaitingPushOutDecision = true;
      this.turnCount++;
      return {
        foul: false,
        foulReason: null,
        ballInHand: false,
        behindHeadString: false,
        continueTurn: false,
        groupAssigned: null,
        winner: null,
        winReason: null,
        respotBallIds: ninePotted ? [9] : undefined,
        awaitPushOutDecision: true,
        message: `${this.getPlayerName(p)} 完成 Push Out 推杆 · 请 ${this.getPlayerName(opp)} 决定亲自击球或让对方打！`,
        pottedOwnCount: 0,
      };
    }

    // --- 3. NORMAL 9-BALL SHOT ---
    this.pushOutAvailable = false;
    const firstId = telemetry.firstContactBallId;

    let foulReason: string | null = null;
    if (cueScratched) {
      foulReason = '母球落袋（洗袋）';
    } else if (firstId === null) {
      foulReason = `未击中任何目标球（需先碰 ${lowestBallBeforeShot} 号球）`;
    } else if (firstId !== lowestBallBeforeShot) {
      foulReason = `未先击中最小号球（先碰了 ${firstId} 号，应先碰 ${lowestBallBeforeShot} 号）`;
    } else if (potted.length === 0 && !telemetry.postContactCushionHit) {
      foulReason = '击球后无球落袋且无球吃库';
    }

    if (foulReason) {
      return applyNineBallFoul(foulReason);
    }

    // Legal shot resets consecutive foul counter!
    this.consecutiveFouls[p] = 0;

    // 9-ball potted legally (either directly OR early combo/carom!)
    if (ninePotted) {
      const requireCall = callPocketMode === 'eight-only' || callPocketMode === 'all';
      const ninePocket = telemetry.pocketedPockets.get(9);
      if (
        requireCall &&
        calledPocket !== null &&
        ninePocket !== undefined &&
        ninePocket !== calledPocket
      ) {
        // Optional call-pocket mode: wrong pocket respots 9-ball and passes turn
        this.streaks[p] = 0;
        this.currentPlayer = opp;
        this.turnCount++;
        return {
          foul: false,
          foulReason: null,
          ballInHand: false,
          behindHeadString: false,
          continueTurn: false,
          groupAssigned: null,
          winner: null,
          winReason: null,
          respotBallIds: [9],
          message: `9 号球未进指定袋口，已重置摆点 · 轮到 ${this.getPlayerName(opp)}`,
          pottedOwnCount: 0,
        };
      }

      this.winner = p;
      const isEarlyCombo = lowestBallBeforeShot !== 9;
      const winReason = isEarlyCombo
        ? `${this.getPlayerName(p)} 传球/借力提前打进 9 号球绝杀！`
        : `${this.getPlayerName(p)} 精彩清台并打进 9 号球！`;
      return {
        foul: false,
        foulReason: null,
        ballInHand: false,
        behindHeadString: false,
        continueTurn: false,
        groupAssigned: null,
        winner: p,
        winReason,
        message: isEarlyCombo
          ? `🔥 提前进 9 绝杀！${this.getPlayerName(p)} 获胜！`
          : `🏆 9 球绝杀！${this.getPlayerName(p)} 获胜！`,
        pottedOwnCount: pottedObjects.length,
      };
    }

    const missedCalledPocket =
      callPocketMode === 'all' &&
      calledPocket !== null &&
      pottedObjects.length > 0 &&
      !pottedObjects.some((id) => telemetry.pocketedPockets.get(id) === calledPocket);

    if (pottedObjects.length > 0 && !missedCalledPocket) {
      this.streaks[p] += pottedObjects.length;
      const nextLow = this.getLowestBallId(balls);
      return {
        foul: false,
        foulReason: null,
        ballInHand: false,
        behindHeadString: false,
        continueTurn: true,
        groupAssigned: null,
        winner: null,
        winReason: null,
        message:
          nextLow === 9
            ? `漂亮进球！直面 9 号球决胜时刻！`
            : this.streaks[p] >= 2
              ? `漂亮连进 x${this.streaks[p]}！下一颗：${nextLow ?? 9} 号球`
              : `漂亮进球！继续攻打 ${nextLow ?? 9} 号球`,
        pottedOwnCount: pottedObjects.length,
      };
    }

    // Legal shot, no ball potted -> pass turn
    this.streaks[p] = 0;
    this.currentPlayer = opp;
    this.turnCount++;
    const nextLow = this.getLowestBallId(balls);
    return {
      foul: false,
      foulReason: null,
      ballInHand: false,
      behindHeadString: false,
      continueTurn: false,
      groupAssigned: null,
      winner: null,
      winReason: null,
      message: missedCalledPocket
        ? `未打入指定袋口，轮到 ${this.getPlayerName(opp)}（先碰 ${nextLow ?? 9} 号）`
        : `轮到 ${this.getPlayerName(opp)}（先碰 ${nextLow ?? 9} 号球）`,
      pottedOwnCount: 0,
    };
  }

  /**
   * Authentic WPBSA Championship 15-Red Snooker Rules Engine:
   * - Red (1pt) -> Color (Yellow 2, Green 3, Brown 4, Blue 5, Pink 6, Black 7) alternation
   * - Respotted colors while reds remain (and on the color shot right after the last red)
   * - Ascending colors clearance (2 -> 3 -> 4 -> 5 -> 6 -> 7) once reds are cleared
   * - Foul penalties (4..7 pts to opponent), cue-in-D on scratch, re-spotted black tiebreaker
   */
  private evaluateSnookerShot(telemetry: ShotTelemetry, balls: BallState[]): ShotOutcome {
    const p = this.currentPlayer;
    const opp = 1 - p;
    const potted = telemetry.pocketedBallIds;
    const cueScratched = potted.includes(0);
    const pottedReds = potted.filter((id) => id >= 1 && id <= 15);
    const pottedColors = potted.filter((id) => id >= 16 && id <= 21);
    const firstId = telemetry.firstContactBallId;

    this.isBreakShot = false;

    // Practice mode: free scoring + automatic color respotting while reds remain
    if (this.mode === 'practice') {
      const redsLeft = this.getSnookerRedsRemaining(balls);
      const respotIds = redsLeft > 0 ? [...pottedColors] : [];
      const pts =
        pottedReds.length +
        pottedColors.reduce((sum, id) => sum + getSnookerBallValue(id), 0);
      if (!cueScratched && pts > 0) {
        this.snookerScores[0] += pts;
        this.snookerBreak += pts;
        this.streaks[0] += pottedReds.length + pottedColors.length;
      } else {
        this.snookerBreak = 0;
        this.streaks[0] = 0;
      }
      const allCleared = redsLeft === 0 && this.getSnookerLowestColorId(balls) === null;
      return {
        foul: cueScratched,
        foulReason: cueScratched ? '母球落袋，已在 D 区重置' : null,
        ballInHand: cueScratched,
        behindHeadString: false,
        inSnookerD: cueScratched,
        continueTurn: true,
        groupAssigned: null,
        winner: allCleared ? 0 : null,
        winReason: allCleared ? `斯诺克特训清台！总分 ${this.snookerScores[0]} 分` : null,
        respotBallIds: respotIds,
        snookerPointsAwarded: pts,
        message: cueScratched
          ? '母球洗袋，请在 D 区重新摆球'
          : pts > 0
            ? `斯诺克特训 +${pts} 分（单杆 ${this.snookerBreak} 分）`
            : '自由练习 · 继续击球',
        pottedOwnCount: cueScratched ? 0 : pottedReds.length + pottedColors.length,
      };
    }

    const redsLeftAfter = this.getSnookerRedsRemaining(balls);
    const phaseBefore = this.snookerTargetPhase;
    // Determine exact ball-on before the shot
    let expectedColorId: number | null = null;
    if (phaseBefore === 'colors-order') {
      // Find lowest color that was on table BEFORE this shot (could have just been pocketed!)
      for (const id of SNOOKER.COLOR_IDS) {
        const b = balls[id];
        if ((b && !b.pocketed && !b.pocketing) || pottedColors.includes(id)) {
          expectedColorId = id;
          break;
        }
      }
    } else if (phaseBefore === 'respotted-black') {
      expectedColorId = 21;
    }

    // Check foul conditions
    let foulReason: string | null = null;
    let nominatedColorId: number | null = null;

    if (phaseBefore === 'red') {
      if (cueScratched) foulReason = '母球洗袋';
      else if (firstId === null) foulReason = '未击中任何红球（空杆）';
      else if (firstId >= 16) foulReason = `误先击中${getSnookerBallName(firstId)}（本杆目标为红球）`;
      else if (pottedColors.length > 0) foulReason = `打红球时误将${getSnookerBallName(pottedColors[0])}打入袋中`;
    } else if (phaseBefore === 'color') {
      if (cueScratched) foulReason = '母球洗袋';
      else if (firstId === null) foulReason = '未击中任何彩球（空杆）';
      else if (firstId >= 1 && firstId <= 15) foulReason = '本杆应击打彩球，却先碰到了红球';
      else {
        nominatedColorId = firstId;
        if (pottedReds.length > 0) {
          foulReason = '打彩球时误将红球打入袋中';
        } else if (pottedColors.some((cid) => cid !== nominatedColorId)) {
          const wrong = pottedColors.find((cid) => cid !== nominatedColorId)!;
          foulReason = `误进了非目标彩球（${getSnookerBallName(wrong)}）`;
        }
      }
    } else {
      // colors-order OR respotted-black
      const reqId = expectedColorId ?? 21;
      if (cueScratched) foulReason = '母球洗袋';
      else if (firstId === null) foulReason = `未击中${getSnookerBallName(reqId)}（空杆）`;
      else if (firstId !== reqId) {
        foulReason = `未先击中${getSnookerBallName(reqId)}（误先碰了${getSnookerBallName(firstId)}）`;
      } else if (pottedReds.length > 0 || pottedColors.some((cid) => cid !== reqId)) {
        const wrong = pottedColors.find((cid) => cid !== reqId) ?? pottedReds[0];
        foulReason = `误进了${getSnookerBallName(wrong)}（本杆目标为${getSnookerBallName(reqId)}）`;
      }
    }

    // Handle Foul (4–7 penalty points to opponent, respot any pocketed colors, turn passes!)
    if (foulReason) {
      let penalty = 4;
      if (expectedColorId !== null) {
        penalty = Math.max(penalty, getSnookerBallValue(expectedColorId));
      }
      if (firstId !== null) {
        penalty = Math.max(penalty, getSnookerBallValue(firstId));
      }
      for (const pid of pottedColors) {
        penalty = Math.max(penalty, getSnookerBallValue(pid));
      }

      this.snookerScores[opp] += penalty;
      this.snookerBreak = 0;
      this.streaks[p] = 0;

      // In re-spotted black tiebreaker, any foul immediately decides the frame!
      if (phaseBefore === 'respotted-black') {
        this.winner = opp;
        const winReason = `${this.getPlayerName(p)} 争黑球犯规（${foulReason}），${this.getPlayerName(opp)} 获罚 ${penalty} 分并以 ${this.snookerScores[opp]}:${this.snookerScores[p]} 绝杀获胜！`;
        return {
          foul: true,
          foulReason,
          ballInHand: false,
          behindHeadString: false,
          inSnookerD: false,
          continueTurn: false,
          groupAssigned: null,
          winner: opp,
          winReason,
          respotBallIds: [...pottedColors],
          snookerPointsAwarded: penalty,
          message: `🏆 争黑球犯规！${this.getPlayerName(opp)} 夺得本局！`,
          pottedOwnCount: 0,
        };
      }

      // If final black alone was on table (only 21 left) and fouled, frame ends immediately unless tied (WPBSA rule)
      if (phaseBefore === 'colors-order' && expectedColorId === 21) {
        if (this.snookerScores[0] !== this.snookerScores[1]) {
          const w = this.snookerScores[0] > this.snookerScores[1] ? 0 : 1;
          this.winner = w;
          const winReason = `黑球阶段犯规（${foulReason}，罚 ${penalty} 分），最终比分 ${this.snookerScores[0]} : ${this.snookerScores[1]}，${this.getPlayerName(w)} 获胜！`;
          return {
            foul: true,
            foulReason,
            ballInHand: false,
            behindHeadString: false,
            inSnookerD: false,
            continueTurn: false,
            groupAssigned: null,
            winner: w,
            winReason,
            respotBallIds: [],
            snookerPointsAwarded: penalty,
            message: `🏆 ${this.getPlayerName(w)} 以 ${this.snookerScores[w]}:${this.snookerScores[1 - w]} 获胜！`,
            pottedOwnCount: 0,
          };
        } else {
          // Tied after black foul -> Re-spotted Black!
          this.snookerTargetPhase = 'respotted-black';
          this.currentPlayer = opp;
          this.turnCount++;
          return {
            foul: true,
            foulReason,
            ballInHand: true,
            behindHeadString: false,
            inSnookerD: true,
            continueTurn: false,
            groupAssigned: null,
            winner: null,
            winReason: null,
            respotBallIds: [21],
            snookerPointsAwarded: penalty,
            message: `⚡ 比分战平 ${this.snookerScores[0]}:${this.snookerScores[1]}！进入「争黑球」加赛，${this.getPlayerName(opp)} D 区开球！`,
            pottedOwnCount: 0,
          };
        }
      }

      // Standard foul: all pocketed colors respot; reds stay down! Next shooter is on Red if reds remain else Colors-order.
      this.snookerTargetPhase = redsLeftAfter > 0 ? 'red' : 'colors-order';
      this.currentPlayer = opp;
      this.turnCount++;
      const nextTarget = this.getSnookerTargetLabel(balls);
      return {
        foul: true,
        foulReason,
        ballInHand: cueScratched,
        behindHeadString: false,
        inSnookerD: cueScratched,
        continueTurn: false,
        groupAssigned: null,
        winner: null,
        winReason: null,
        respotBallIds: [...pottedColors],
        snookerPointsAwarded: penalty,
        message: `犯规：${foulReason}！${this.getPlayerName(opp)} 获罚 +${penalty} 分${cueScratched ? '（D 区自由球）' : ''} · 目标：${nextTarget}`,
        pottedOwnCount: 0,
      };
    }

    // ==================== LEGAL SNOOKER SHOT ====================
    if (phaseBefore === 'red') {
      if (pottedReds.length > 0) {
        const pts = pottedReds.length;
        this.snookerScores[p] += pts;
        this.snookerBreak += pts;
        this.streaks[p] += pottedReds.length;
        this.snookerTargetPhase = 'color';
        return {
          foul: false,
          foulReason: null,
          ballInHand: false,
          behindHeadString: false,
          inSnookerD: false,
          continueTurn: true,
          groupAssigned: null,
          winner: null,
          winReason: null,
          snookerPointsAwarded: pts,
          message: `🔴 红球入袋 +${pts} 分（单杆 ${this.snookerBreak} 分）· 请击打任意彩球！`,
          pottedOwnCount: pottedReds.length,
        };
      }
      // Legal safety on Red, no pot -> switch turn
      this.snookerBreak = 0;
      this.streaks[p] = 0;
      this.currentPlayer = opp;
      this.turnCount++;
      return {
        foul: false,
        foulReason: null,
        ballInHand: false,
        behindHeadString: false,
        inSnookerD: false,
        continueTurn: false,
        groupAssigned: null,
        winner: null,
        winReason: null,
        message: `安全球交换球权 · 轮到 ${this.getPlayerName(opp)}（目标：红球）`,
        pottedOwnCount: 0,
      };
    }

    if (phaseBefore === 'color') {
      if (pottedColors.length > 0 && nominatedColorId !== null) {
        const pts = getSnookerBallValue(nominatedColorId);
        this.snookerScores[p] += pts;
        this.snookerBreak += pts;
        this.streaks[p] += 1;
        // Color ALWAYS respots after a free color shot (even after the 15th red!)
        this.snookerTargetPhase = redsLeftAfter > 0 ? 'red' : 'colors-order';
        const milestone =
          this.snookerBreak >= 147
            ? '👑 满分 147 杆！'
            : this.snookerBreak >= 100
              ? `💯 单杆破百 ${this.snookerBreak} 分！`
              : this.snookerBreak >= 50
                ? `🔥 单杆 50+ (${this.snookerBreak} 分)！`
                : `单杆 ${this.snookerBreak} 分`;
        const nextHint =
          redsLeftAfter > 0 ? '请继续击打红球' : '红球已清完！请按 黄→绿→棕→蓝→粉→黑 顺序清彩！';
        return {
          foul: false,
          foulReason: null,
          ballInHand: false,
          behindHeadString: false,
          inSnookerD: false,
          continueTurn: true,
          groupAssigned: null,
          winner: null,
          winReason: null,
          respotBallIds: [nominatedColorId],
          snookerPointsAwarded: pts,
          message: `✨ ${getSnookerBallName(nominatedColorId)}入袋 +${pts} 分（${milestone}）· ${nextHint}`,
          pottedOwnCount: 1,
        };
      }
      // Missed color -> turn passes; if reds remain, next is Red, else Colors-order!
      this.snookerBreak = 0;
      this.streaks[p] = 0;
      this.snookerTargetPhase = redsLeftAfter > 0 ? 'red' : 'colors-order';
      this.currentPlayer = opp;
      this.turnCount++;
      const nextTarget = this.getSnookerTargetLabel(balls);
      return {
        foul: false,
        foulReason: null,
        ballInHand: false,
        behindHeadString: false,
        inSnookerD: false,
        continueTurn: false,
        groupAssigned: null,
        winner: null,
        winReason: null,
        message: `未进彩球，轮到 ${this.getPlayerName(opp)}（目标：${nextTarget}）`,
        pottedOwnCount: 0,
      };
    }

    // phaseBefore === 'colors-order' OR 'respotted-black'
    const reqId = expectedColorId ?? 21;
    if (pottedColors.includes(reqId)) {
      const pts = getSnookerBallValue(reqId);
      this.snookerScores[p] += pts;
      this.snookerBreak += pts;
      this.streaks[p] += 1;

      if (reqId === 21) {
        // Final Black potted! Check score comparison
        if (this.snookerScores[0] === this.snookerScores[1]) {
          // Tied! Re-spotted Black tiebreaker!
          this.snookerBreak = 0;
          this.streaks[p] = 0;
          this.snookerTargetPhase = 'respotted-black';
          this.currentPlayer = opp;
          this.turnCount++;
          return {
            foul: false,
            foulReason: null,
            ballInHand: true,
            behindHeadString: false,
            inSnookerD: true,
            continueTurn: false,
            groupAssigned: null,
            winner: null,
            winReason: null,
            respotBallIds: [21],
            snookerPointsAwarded: pts,
            message: `⚡ 神奇战平 ${this.snookerScores[0]}:${this.snookerScores[1]}！黑球归位，进入「争黑球」决胜！`,
            pottedOwnCount: 1,
          };
        }
        const w = this.snookerScores[0] > this.snookerScores[1] ? 0 : 1;
        this.winner = w;
        const winReason =
          phaseBefore === 'respotted-black'
            ? `${this.getPlayerName(w)} 争黑球绝杀成功！最终比分 ${this.snookerScores[0]} : ${this.snookerScores[1]}`
            : `清台结束！最终比分 ${this.snookerScores[0]} : ${this.snookerScores[1]}（本杆单杆 ${this.snookerBreak} 分），${this.getPlayerName(w)} 获胜！`;
        return {
          foul: false,
          foulReason: null,
          ballInHand: false,
          behindHeadString: false,
          inSnookerD: false,
          continueTurn: false,
          groupAssigned: null,
          winner: w,
          winReason,
          snookerPointsAwarded: pts,
          message: `🏆 黑球落袋！${this.getPlayerName(w)} 以 ${this.snookerScores[w]}:${this.snookerScores[1 - w]} 夺得本局！`,
          pottedOwnCount: 1,
        };
      }

      const nextLow = this.getSnookerLowestColorId(balls);
      return {
        foul: false,
        foulReason: null,
        ballInHand: false,
        behindHeadString: false,
        inSnookerD: false,
        continueTurn: true,
        groupAssigned: null,
        winner: null,
        winReason: null,
        snookerPointsAwarded: pts,
        message: `✨ ${getSnookerBallName(reqId)}清袋 +${pts} 分（单杆 ${this.snookerBreak} 分）· 下一颗：${nextLow ? getSnookerBallName(nextLow) : '黑球'}`,
        pottedOwnCount: 1,
      };
    }

    // Legal safety during colors clearance -> switch turn
    this.snookerBreak = 0;
    this.streaks[p] = 0;
    this.currentPlayer = opp;
    this.turnCount++;
    return {
      foul: false,
      foulReason: null,
      ballInHand: false,
      behindHeadString: false,
      inSnookerD: false,
      continueTurn: false,
      groupAssigned: null,
      winner: null,
      winReason: null,
      message: `轮到 ${this.getPlayerName(opp)}（目标：${getSnookerBallName(reqId)} ${getSnookerBallValue(reqId)}分）`,
      pottedOwnCount: 0,
    };
  }
}
