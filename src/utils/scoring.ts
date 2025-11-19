import { GameState, ScoreResult } from '../types/game';

/**
 * Calculate final score based on game state
 */
export function calculateScore(state: GameState): ScoreResult {
  const { timeRemaining, downtime, reputation, phase } = state;
  
  // Time score: More time remaining = better (max 1000 points)
  // If time ran out, score is 0
  const timeScore = phase === 'lost' && timeRemaining === 0 
    ? 0 
    : Math.floor((timeRemaining / (state.currentScenario?.initialTime || 600)) * 1000);
  
  // Downtime score: Less downtime = better (max 1000 points)
  // Inverse relationship - lower downtime = higher score
  const initialDowntime = state.currentScenario?.initialDowntime || 0;
  const maxDowntime = 60; // Assume max 60 minutes for scaling
  const downtimeScore = Math.max(0, Math.floor((1 - (downtime / maxDowntime)) * 1000));
  
  // Reputation score: Direct mapping from reputation to points (max 1000 points)
  const reputationScore = Math.floor((reputation / 100) * 1000);
  
  // Bonus for winning
  const winBonus = phase === 'won' ? 500 : 0;
  
  // Penalty for losing
  const losePenalty = phase === 'lost' ? -200 : 0;
  
  // Final score is weighted average plus bonuses/penalties
  const finalScore = Math.max(0, 
    timeScore * 0.2 + 
    downtimeScore * 0.4 + 
    reputationScore * 0.4 + 
    winBonus + 
    losePenalty
  );
  
  return {
    timeRemaining,
    downtime,
    reputation,
    finalScore: Math.floor(finalScore),
    timeScore,
    downtimeScore,
    reputationScore,
  };
}

/**
 * Format score for display
 */
export function formatScore(score: number): string {
  return score.toLocaleString();
}
