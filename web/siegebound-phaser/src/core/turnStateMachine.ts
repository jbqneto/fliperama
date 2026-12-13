export type TurnPhase = 'TURN_START' | 'AIMING' | 'CHARGING' | 'PROJECTILE_FLYING' | 'IMPACT_RESOLUTION' | 'POST_IMPACT' | 'TURN_END' | 'NEXT_TURN' | 'MATCH_END';
export type TurnTransition = 'prepare' | 'begin-charge' | 'fire' | 'impact' | 'post-impact' | 'end-turn' | 'next-turn' | 'match-end' | 'cancel-charge';
export type TurnCommand = 'move' | 'aim' | 'power' | 'select-weapon' | 'start-charge' | 'fire' | 'pass' | 'use-item';

const ALLOWED: Record<TurnPhase, readonly TurnCommand[]> = {
  TURN_START: [],
  AIMING: ['move', 'aim', 'power', 'select-weapon', 'start-charge', 'fire', 'pass', 'use-item'],
  CHARGING: ['aim', 'fire', 'use-item'],
  PROJECTILE_FLYING: [],
  IMPACT_RESOLUTION: [],
  POST_IMPACT: [],
  TURN_END: [],
  NEXT_TURN: [],
  MATCH_END: [],
};

const TRANSITIONS: Record<TurnPhase, Partial<Record<TurnTransition, TurnPhase>>> = {
  TURN_START: { prepare: 'AIMING', 'match-end': 'MATCH_END' },
  AIMING: { 'begin-charge': 'CHARGING', 'end-turn': 'TURN_END', 'match-end': 'MATCH_END' },
  CHARGING: { fire: 'PROJECTILE_FLYING', 'cancel-charge': 'AIMING', 'match-end': 'MATCH_END' },
  PROJECTILE_FLYING: { impact: 'IMPACT_RESOLUTION', 'match-end': 'MATCH_END' },
  IMPACT_RESOLUTION: { 'post-impact': 'POST_IMPACT', 'match-end': 'MATCH_END' },
  POST_IMPACT: { 'end-turn': 'TURN_END', 'match-end': 'MATCH_END' },
  TURN_END: { 'next-turn': 'NEXT_TURN', 'match-end': 'MATCH_END' },
  NEXT_TURN: { prepare: 'TURN_START', 'match-end': 'MATCH_END' },
  MATCH_END: {},
};

export class TurnStateMachine {
  state: TurnPhase = 'TURN_START';

  canAccept(command: TurnCommand): boolean { return ALLOWED[this.state].includes(command); }

  transition(event: TurnTransition): boolean {
    const next = TRANSITIONS[this.state][event];
    if (!next) return false;
    this.state = next;
    return true;
  }

  reset(): void { this.state = 'TURN_START'; }
  sync(state: TurnPhase): void { this.state = state; }
}
