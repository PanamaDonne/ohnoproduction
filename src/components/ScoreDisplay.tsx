import { useState, useEffect } from 'react';
import { useGame } from '../context/GameContext';
import '../styles/terminal.css';

interface ScoreDisplayProps {
  timeRemaining: number;
  downtime: number;
  reputation: number;
}

export function ScoreDisplay({ timeRemaining, downtime, reputation }: ScoreDisplayProps) {
  const { state } = useGame();
  const [currentTime, setCurrentTime] = useState(Date.now());
  
  // Update time every 100ms to show milliseconds accurately
  useEffect(() => {
    if (state.gameStartTime) {
      const interval = setInterval(() => {
        setCurrentTime(Date.now());
      }, 100);
      return () => clearInterval(interval);
    }
  }, [state.gameStartTime]);
  
  // Calculate downtime as elapsed time from game start (in milliseconds)
  const elapsedMs = state.gameStartTime 
    ? (currentTime - state.gameStartTime)
    : (downtime || 0) * 60000; // Convert minutes to ms if using fallback
  
  // Format as mm:ss:ms
  const totalMinutes = Math.floor(elapsedMs / 60000);
  const totalSeconds = Math.floor((elapsedMs % 60000) / 1000);
  const milliseconds = Math.floor((elapsedMs % 1000) / 100); // Show centiseconds (0-9)
  
  const formattedDowntime = `${totalMinutes.toString().padStart(2, '0')}:${totalSeconds.toString().padStart(2, '0')}:${milliseconds}`;
  
  // For class calculations, use minutes for comparison
  const downtimeInMinutes = elapsedMs / 60000;
  
  const timeClass = timeRemaining < 60 ? 'danger' : timeRemaining < 180 ? 'warning' : '';
  const downtimeClass = downtimeInMinutes > 20 ? 'danger' : downtimeInMinutes > 10 ? 'warning' : '';
  const reputationClass = reputation < 30 ? 'danger' : reputation < 60 ? 'warning' : '';

  return (
    <div className="score-display">
      <div className="score-item">
        <div className="score-label">Time</div>
        <div className={`score-value ${timeClass}`}>
          {Math.floor(timeRemaining / 60)}:{(timeRemaining % 60).toString().padStart(2, '0')}
        </div>
      </div>
      <div className="score-item">
        <div className="score-label">Downtime</div>
        <div className={`score-value ${downtimeClass}`}>
          {formattedDowntime}
        </div>
      </div>
      <div className="score-item">
        <div className="score-label">Reputation</div>
        <div className={`score-value ${reputationClass}`}>
          {reputation}/100
        </div>
      </div>
    </div>
  );
}
