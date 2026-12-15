import type { EquipmentShowcase } from '../career/EquipmentMastery';

export type Action = 'restart' | 'next' | 'rematch';
export interface Table {
  key: string;
  kind: Action;
  players: string[];
  humans: string[];
  host: string;
}
export type Request = {
  type: 'table-request';
  clientId: string;
  key: string;
  kind: Action;
  vote: 'ask' | 'yes' | 'no' | 'withdraw';
  id?: string;
};
export type Invite = {
  type: 'table-invite';
  key: string;
  kind: Action;
  id: string;
  from: string;
  seconds: number;
};
export type Result = {
  type: 'table-result';
  key: string;
  id: string;
  kind: Action;
  outcome: 'approved' | 'expired' | 'declined' | 'cancelled';
  showcase?: EquipmentShowcase;
  nextMatchId?: string;
  scores?: [number, number];
};
export type Notice = { type: 'table-notice'; target: string; text: string };
export type ConsentMessage = Request | Invite | Result | Notice;

export function canAsk(table: Table, id: string): boolean {
  return (
    table.players.length === 2 &&
    new Set(table.players).size === 2 &&
    (table.humans.length ? table.humans.includes(id) : table.host === id)
  );
}

// The host serializes all requests. A second independent request counts as a yes
// only when it describes the same table, action and generation.
export class MatchConsent {
  pending?: Invite;
  private until = 0;
  private cooldown = new Map<string, number>();

  reset() {
    this.pending = undefined;
    this.cooldown.clear();
  }

  finish(outcome: Result['outcome'], now = Date.now()): Result {
    const { key, id, kind, from } = this.pending!;
    this.pending = undefined;
    if (outcome === 'approved') this.cooldown.clear();
    else if (outcome !== 'cancelled') this.cooldown.set(from, now + 30000);
    return { type: 'table-result', id, key, kind, outcome };
  }

  check(table: Table | null, now = Date.now()): Result | undefined {
    if (!this.pending) return;
    if (
      !table ||
      table.key !== this.pending.key ||
      table.kind !== this.pending.kind ||
      !canAsk(table, this.pending.from)
    )
      return this.finish('cancelled', now);
    if (now >= this.until) return this.finish('expired', now);
  }

  receive(r: Request, table: Table | null, now = Date.now()): (Invite | Result | Notice)[] {
    const expired = this.check(table, now);
    if (expired) return [expired];
    const notice = (text: string): Notice[] => [{ type: 'table-notice', target: r.clientId, text }];
    if (!table || !canAsk(table, r.clientId) || table.key !== r.key || table.kind !== r.kind)
      return r.vote === 'ask' ? notice('对局状态已变化，请稍后再试') : [];
    const invite = this.pending;
    if (invite) {
      if (r.vote !== 'ask' && r.id !== invite.id) return [];
      if (r.clientId === invite.from) return r.vote === 'withdraw' ? [this.finish('cancelled', now)] : [];
      if (r.vote === 'no') return [this.finish('declined', now)];
      if (r.vote === 'ask' || r.vote === 'yes') return [this.finish('approved', now)];
      return [];
    }
    if (r.vote !== 'ask') return [];
    const remaining = (this.cooldown.get(r.clientId) || 0) - now;
    if (remaining > 0) return notice('请在 ' + Math.ceil(remaining / 1000) + ' 秒后再发起邀请');
    this.until = now + 15000;
    this.pending = {
      type: 'table-invite',
      key: r.key,
      id: now.toString(36) + '-' + Math.random().toString(36).slice(2),
      kind: r.kind,
      from: r.clientId,
      seconds: 15,
    };
    return table.humans.length < 2 ? [this.pending, this.finish('approved', now)] : [this.pending];
  }
}
