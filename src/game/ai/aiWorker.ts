import { BallGroup, RuleVariant } from '../constants';
import { BilliardsPhysics } from '../physics/BilliardsPhysics';
import { AIDifficulty, EightBallRules, GameMode, PlayerGroup, SnookerTargetPhase } from '../rules/EightBallRules';
import { AIShotDecision, BilliardsAI } from './BilliardsAI';

export interface SerializedBallForAI {
  id: number;
  group: BallGroup;
  x: number;
  y: number;
  z: number;
  pocketed: boolean;
  pocketing: boolean;
  pocketIndex: number;
}

export interface AIWorkerRequest {
  requestId: number;
  difficulty: AIDifficulty;
  hasBallInHand: boolean;
  behindHeadString: boolean;
  balls: SerializedBallForAI[];
  rulesState: {
    mode: GameMode;
    ruleVariant: RuleVariant;
    currentPlayer: number;
    playerGroups: [PlayerGroup, PlayerGroup];
    isBreakShot: boolean;
    pushOutAvailable: boolean;
    pushOutActive: boolean;
    snookerTargetPhase: SnookerTargetPhase;
    snookerScores: [number, number];
    snookerBreak: number;
  };
}

export interface AIWorkerResponse {
  requestId: number;
  decision: AIShotDecision;
}

const workerPhysics = new BilliardsPhysics();
const workerRules = new EightBallRules();
const workerAI = new BilliardsAI();

self.onmessage = (e: MessageEvent<AIWorkerRequest>) => {
  const req = e.data;
  if (!req) return;

  // Hydrate reusable physics & rules instances
  for (let i = 0; i < req.balls.length; i++) {
    const sb = req.balls[i];
    const tb = workerPhysics.balls[i];
    if (!tb) continue;
    tb.id = sb.id;
    tb.group = sb.group;
    tb.x = sb.x;
    tb.y = sb.y;
    tb.z = sb.z;
    tb.vx = 0;
    tb.vy = 0;
    tb.vz = 0;
    tb.wx = 0;
    tb.wy = 0;
    tb.wz = 0;
    tb.pocketed = sb.pocketed;
    tb.pocketing = sb.pocketing;
    tb.pocketIndex = sb.pocketIndex;
    tb.pocketTime = 0;
  }

  workerRules.mode = req.rulesState.mode;
  workerRules.ruleVariant = req.rulesState.ruleVariant;
  workerRules.currentPlayer = req.rulesState.currentPlayer;
  workerRules.playerGroups = [req.rulesState.playerGroups[0], req.rulesState.playerGroups[1]];
  workerRules.isBreakShot = req.rulesState.isBreakShot;
  workerRules.pushOutAvailable = req.rulesState.pushOutAvailable;
  workerRules.pushOutActive = req.rulesState.pushOutActive;
  workerRules.snookerTargetPhase = req.rulesState.snookerTargetPhase;
  workerRules.snookerScores = [req.rulesState.snookerScores[0], req.rulesState.snookerScores[1]];
  workerRules.snookerBreak = req.rulesState.snookerBreak;

  workerAI.difficulty = req.difficulty;
  const decision = workerAI.chooseShot(
    workerPhysics,
    workerRules,
    req.hasBallInHand,
    req.behindHeadString
  );

  const response: AIWorkerResponse = {
    requestId: req.requestId,
    decision,
  };
  (self as unknown as Worker).postMessage(response);
};
