import { BALL_SPECS, CallPocketMode, POCKET_NAMES } from '../constants';
import { BallState, ShotTelemetry } from '../physics/BilliardsPhysics';

export type GameMode = 'ai' | 'pvp' | 'practice' | 'lan';
export type PlayerGroup = 'solid' | 'stripe' | null;
export type AIDifficulty = 'easy' | 'normal' | 'pro';

export interface ShotOutcome {
  foul: boolean;
  foulReason: string | null;
  ballInHand: boolean;
  behindHeadString: boolean;
  continueTurn: boolean;
  groupAssigned: PlayerGroup;
  winner: number | null; // 0 or 1
  winReason: string | null;
  message: string;
  pottedOwnCount: number;
}

export class EightBallRules {
  public mode: GameMode = 'ai';
  public currentPlayer = 0; // 0 = Player 1, 1 = Player 2 / AI
  public playerGroups: [PlayerGroup, PlayerGroup] = [null, null];
  public isBreakShot = true;
  public winner: number | null = null;
  public streaks: [number, number] = [0, 0];
  public turnCount = 1;
  public customNames: [string | null, string | null] = [null, null];

  public reset(mode: GameMode, names?: [string | null, string | null]): void {
    this.mode = mode;
    this.currentPlayer = 0;
    this.playerGroups = [null, null];
    this.isBreakShot = true;
    this.winner = null;
    this.streaks = [0, 0];
    this.turnCount = 1;
    this.customNames = names ? [names[0], names[1]] : [null, null];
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
    const g = this.playerGroups[playerIndex];
    if (!g) return false;
    return this.getRemainingBallsForGroup(balls, g).length === 0;
  }

  public getLegalTargetBallIds(playerIndex: number, balls: BallState[]): number[] {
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
   * Note: `hadClearedGroupBeforeShot` must be computed BEFORE the shot was taken.
   */
  public evaluateShot(
    telemetry: ShotTelemetry,
    balls: BallState[],
    hadClearedGroupBeforeShot: boolean,
    callPocketMode: CallPocketMode = 'off',
    calledPocket: number | null = null
  ): ShotOutcome {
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
}
