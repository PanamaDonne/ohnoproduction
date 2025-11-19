import { useState, useEffect } from 'react';
import { useGame } from '../context/GameContext';
import '../styles/terminal.css';

export function DeploymentStatus() {
  const { state } = useGame();
  const [remaining, setRemaining] = useState(30);
  
  if (!state.deployment || state.deployment.status !== 'deploying') {
    return null;
  }

  useEffect(() => {
    if (!state.deployment || state.deployment.status !== 'deploying') {
      return;
    }

    const updateCountdown = () => {
      const now = Date.now();
      const elapsed = (now - state.deployment!.startTime) / 1000;
      const remainingTime = Math.max(0, state.deployment!.duration - elapsed);
      setRemaining(remainingTime);
    };

    updateCountdown(); // Initial update
    const interval = setInterval(updateCountdown, 100); // Update every 100ms for smooth countdown

    return () => clearInterval(interval);
  }, [state.deployment]);

  const now = Date.now();
  const elapsed = (now - state.deployment.startTime) / 1000;
  const progress = Math.min(100, (elapsed / state.deployment.duration) * 100);

  return (
    <div className="deployment-status">
      <div className="deployment-header">
        <span className="deployment-icon">🚀</span>
        <span className="deployment-title">Deploying to production...</span>
        <span className="deployment-countdown">{Math.ceil(remaining)}s</span>
      </div>
      <div className="deployment-progress-bar">
        <div 
          className="deployment-progress-fill"
          style={{ width: `${progress}%` }}
        />
      </div>
      <div className="deployment-info">
        <span>Commit: {state.deployment.commitHash.substring(0, 7)}</span>
        <span>{progress.toFixed(0)}% complete</span>
      </div>
    </div>
  );
}
