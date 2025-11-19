import { Decision, GameState, Consequence } from '../types/game';

export interface ProcessDecisionResult {
  newState: Partial<GameState>;
  consequence: Consequence;
}

/**
 * Process a decision and calculate its consequences on the game state
 */
export function processDecision(
  currentState: GameState,
  decision: Decision
): ProcessDecisionResult {
  const consequence = decision.consequences;
  
  // Calculate time change (decision takes time + consequence time change)
  const timeCost = decision.requiresTime || 0;
  const newTimeRemaining = Math.max(0, currentState.timeRemaining - timeCost + consequence.timeChange);
  
  // Calculate downtime change
  const newDowntime = Math.max(0, currentState.downtime + consequence.downtimeChange);
  
  // Calculate reputation change (clamped between 0 and 100)
  const newReputation = Math.max(0, Math.min(100, currentState.reputation + consequence.reputationChange));
  
  // Build new messages
  const newMessages = [
    ...currentState.messages,
    `$ ${decision.command}`,
    consequence.message,
  ];
  
  // Update command history
  const newCommandHistory = [...currentState.commandHistory, decision.command];
  
  // Determine game phase based on consequences and conditions
  let newPhase = currentState.phase;
  
  if (consequence.isFixed) {
    newPhase = 'won';
  } else if (newTimeRemaining <= 0) {
    newPhase = 'lost';
    newMessages.push('⏰ Time ran out! Production incident unresolved.');
  } else if (newReputation <= 0) {
    newPhase = 'lost';
    newMessages.push('💔 Reputation too low. You\'ve lost the trust of your team.');
  } else if (currentState.currentScenario?.loseCondition?.downtimeTooHigh) {
    if (newDowntime >= currentState.currentScenario.loseCondition.downtimeTooHigh) {
      newPhase = 'lost';
      newMessages.push('📉 Too much downtime. The business has been severely impacted.');
    }
  }
  
  return {
    newState: {
      timeRemaining: newTimeRemaining,
      downtime: newDowntime,
      reputation: newReputation,
      messages: newMessages,
      commandHistory: newCommandHistory,
      phase: newPhase,
    },
    consequence,
  };
}

/**
 * Check if game should end based on current state
 */
export function checkGameEndConditions(state: GameState): { shouldEnd: boolean; reason?: string } {
  if (state.phase === 'won' || state.phase === 'lost') {
    return { shouldEnd: true };
  }
  
  if (state.timeRemaining <= 0) {
    return { shouldEnd: true, reason: 'Time exhausted' };
  }
  
  if (state.reputation <= 0) {
    return { shouldEnd: true, reason: 'Reputation too low' };
  }
  
  if (state.currentScenario?.loseCondition?.downtimeTooHigh) {
    if (state.downtime >= state.currentScenario.loseCondition.downtimeTooHigh) {
      return { shouldEnd: true, reason: 'Downtime too high' };
    }
  }
  
  return { shouldEnd: false };
}
