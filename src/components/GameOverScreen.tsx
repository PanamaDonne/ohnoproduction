import { GameState, ScoreResult } from '../types/game';
import { calculateScore } from '../utils/scoring';
import '../styles/terminal.css';

interface GameOverScreenProps {
  state: GameState;
  onRestart: () => void;
}

// Map bug types to summary patterns from FRONTEND_BUGS_REFERENCE.md (lines 432-441)
const bugTypeToSummary: Record<string, string> = {
  // Null/Undefined Checks
  'undefined-variable': '1. Null/Undefined Checks - Always check before accessing properties',
  'missing-property': '1. Null/Undefined Checks - Always check before accessing properties',
  
  // Error Handling
  'async-error': '2. Error Handling - Wrap async operations in try/catch',
  'race-condition': '2. Error Handling - Wrap async operations in try/catch',
  'storage-quota': '2. Error Handling - Wrap async operations in try/catch',
  'runtime-error': '2. Error Handling - Wrap async operations in try/catch',
  
  // useEffect Cleanup
  'infinite-loop': '3. useEffect Cleanup - Always return cleanup functions',
  'unmount-state-update': '3. useEffect Cleanup - Always return cleanup functions',
  
  // State Immutability
  'state-mutation': '4. State Immutability - Never mutate state directly',
  'logic': '4. State Immutability - Never mutate state directly',
  
  // Loading States
  'missing-loading-state': '5. Loading States - Show feedback during async operations',
  
  // Dependency Arrays
  'missing-dependency': '6. Dependency Arrays - Include all dependencies in useEffect',
  
  // Event Handlers
  'incorrect-prop-type': '7. Event Handlers - Ensure they\'re functions, not undefined',
  
  // Conditional Rendering
  'falsy-rendering': '8. Conditional Rendering - Watch out for falsy values (0, \'\', false)',
  
  // Type Safety
  'missing-key': '9. Type Safety - Verify prop types match expectations',
  'missing-validation': '9. Type Safety - Verify prop types match expectations',
  'missing-context-provider': '9. Type Safety - Verify prop types match expectations',
  'syntax': '9. Type Safety - Verify prop types match expectations',
  'type': '9. Type Safety - Verify prop types match expectations',
  
  // Memory Management
  'memory-leak': '10. Memory Management - Clean up listeners, timers, subscriptions',
};

export function GameOverScreen({ state, onRestart }: GameOverScreenProps) {
  const score: ScoreResult = calculateScore(state);
  const isWon = state.phase === 'won';
  
  // Calculate final downtime from gameStartTime if available (in milliseconds)
  const finalDowntimeMs = state.gameStartTime 
    ? (Date.now() - state.gameStartTime)
    : ((score.downtime || state.downtime || 0) * 60000); // Convert minutes to ms if using fallback

  // Format as mm:ss:ms
  const totalMinutes = Math.floor(finalDowntimeMs / 60000);
  const totalSeconds = Math.floor((finalDowntimeMs % 60000) / 1000);
  const milliseconds = Math.floor((finalDowntimeMs % 1000) / 100); // Show centiseconds (0-9)
  const formattedDowntime = `${totalMinutes.toString().padStart(2, '0')}:${totalSeconds.toString().padStart(2, '0')}:${milliseconds}`;

  // Get the summary pattern for the fixed bug
  const bugType = state.currentScenario?.brokenFile?.bugType;
  const summaryPattern = bugType && bugTypeToSummary[bugType];

  return (
    <div className="game-over">
      <div className={`game-over-title ${isWon ? 'won' : 'lost'}`}>
        {isWon ? '✅ INCIDENT RESOLVED!' : '❌ GAME OVER'}
      </div>
      
      <div className="game-over-message">
        {isWon 
          ? 'Congratulations! You successfully fixed the production incident.'
          : state.gameOverReason || 'The production incident could not be resolved in time.'}
      </div>
      
      {!isWon && state.gameOverReason && (
        <div className="game-over-reason" style={{ 
          marginTop: '20px', 
          padding: '15px', 
          background: 'rgba(255, 68, 68, 0.2)', 
          border: '1px solid rgba(255, 68, 68, 0.5)', 
          borderRadius: '4px',
          color: '#ff6666',
          fontSize: '14px',
          lineHeight: '1.6'
        }}>
          <strong>Reason:</strong> {state.gameOverReason}
        </div>
      )}

      <div className="score-breakdown">
        <div className="score-breakdown-item" style={{ fontSize: '18px', fontWeight: 'bold', marginTop: '20px' }}>
          <span>Production Downtime:</span>
          <span style={{ color: '#00ff00', marginLeft: '10px', fontFamily: 'monospace' }}>{formattedDowntime}</span>
        </div>
      </div>

      {isWon && summaryPattern && (
        <div className="game-over-summary" style={{ 
          marginTop: '30px', 
          padding: '20px', 
          background: 'rgba(0, 255, 0, 0.05)', 
          border: '1px solid rgba(0, 255, 0, 0.3)', 
          borderRadius: '4px',
          color: '#00ff00',
          fontSize: '14px',
          lineHeight: '1.8'
        }}>
          <div style={{ 
            color: '#ffaa00', 
            fontWeight: 'bold', 
            marginBottom: '10px', 
            fontSize: '16px' 
          }}>
            📚 Bug Fix Summary:
          </div>
          <div style={{ fontSize: '13px', lineHeight: '1.8' }}>
            <strong>Pattern You Applied:</strong>
            <div style={{ marginTop: '8px', paddingLeft: '10px', borderLeft: '2px solid rgba(0, 255, 0, 0.5)' }}>
              {summaryPattern}
            </div>
          </div>
        </div>
      )}

      <button className="restart-button" onClick={onRestart}>
        Play Again
      </button>
    </div>
  );
}
