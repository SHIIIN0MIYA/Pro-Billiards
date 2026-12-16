import { CallPocketMode, BallGroup, RuleVariant } from '../constants';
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
  surface?:string;boost?:boolean;mirror?:boolean;precision?:boolean;
  requestId: number;
  difficulty: AIDifficulty;
  callPocketMode: CallPocketMode;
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
    consecutiveFouls: [number, number];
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

  workerPhysics.configure(req.surface,req.boost,req.mirror,req.precision);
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

  workerRules.reset(req.rulesState.mode, undefined, req.rulesState.ruleVariant);
  Object.assign(workerRules, req.rulesState);

  workerAI.difficulty = req.difficulty;
  const decision = workerAI.chooseShot(
    workerPhysics,
    workerRules,
    req.hasBallInHand,
    req.behindHeadString,
    req.callPocketMode
  );

  const response: AIWorkerResponse = {
    requestId: req.requestId,
    decision,
  };
  (self as unknown as Worker).postMessage(response);
};
