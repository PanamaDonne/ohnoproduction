import { useEffect } from 'react';
import { GameProvider, useGame } from './context/GameContext';
import { scenarios } from './data/scenarios';
import { Terminal } from './components/Terminal';
import { DecisionPanel } from './components/DecisionPanel';
import { CommandHistory } from './components/CommandHistory';
import { ScoreDisplay } from './components/ScoreDisplay';
import { Timer } from './components/Timer';
import { GameOverScreen } from './components/GameOverScreen';
import { FlowChatChannel } from './components/FlowChatChannel';
import { DeploymentStatus } from './components/DeploymentStatus';
import { PersonalArea } from './components/PersonalArea';
import { FileEditor } from './components/FileEditor';
import { EditorNotifications } from './components/EditorNotifications';
import './styles/index.css';

function GameContent() {
  const { state, startScenario, makeDecision, resetGame, updateTime, completeDeployment, checkPendingPersonalInterruptions, openEditor, closeEditor } = useGame();

  // Countdown timer when playing
  useEffect(() => {
    if (state.phase !== 'playing') {
      return;
    }

    let currentTime = state.timeRemaining;
    
    const interval = setInterval(() => {
      if (currentTime > 0) {
        currentTime = Math.max(0, currentTime - 1);
        updateTime(currentTime);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [state.phase, state.timeRemaining, updateTime]); // Restart when phase changes or time is manually updated

  // Deployment timer - check every second (or instant if duration is 0)
  useEffect(() => {
    if (!state.deployment || state.deployment.status !== 'deploying') {
      return;
    }

    // If duration is 0, complete immediately
    if (state.deployment.duration === 0) {
      completeDeployment();
      return;
    }

    const interval = setInterval(() => {
      const now = Date.now();
      const elapsed = (now - state.deployment!.startTime) / 1000;
      
      if (elapsed >= state.deployment!.duration) {
        // Deployment complete
        completeDeployment();
      }
    }, 100);

    return () => clearInterval(interval);
  }, [state.deployment, completeDeployment]);

  // Check for pending personal interruptions every second
  useEffect(() => {
    if (state.phase !== 'playing') {
      return;
    }

    const interval = setInterval(() => {
      checkPendingPersonalInterruptions();
    }, 1000);

    return () => clearInterval(interval);
  }, [state.phase, checkPendingPersonalInterruptions]);

  const handleStartScenario = (scenarioId: string) => {
    const scenario = scenarios.find(s => s.id === scenarioId);
    if (scenario) {
      startScenario(scenario);
    }
  };

  const handleDecision = (decision: any) => {
    if (state.phase === 'playing') {
      makeDecision(decision);
    }
  };

  const handleRestart = () => {
    resetGame();
  };

  if (state.phase === 'menu') {
    return (
      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '20px' }}>
        <Terminal>
          <div className="terminal-content">
            <h1 style={{ color: '#00ff00', textAlign: 'center', marginBottom: '30px' }}>
               --- YOU F***ED UP PRODUCTION ---
            </h1>
            <div className="terminal-output" style={{ marginBottom: '20px', lineHeight: '1.8' }}>
              Clean up your mess!
            </div>
            
            <div className="terminal-output" style={{ marginBottom: '20px', padding: '15px', background: 'rgba(0, 255, 0, 0.05)', border: '1px solid rgba(0, 255, 0, 0.3)', borderRadius: '4px', lineHeight: '1.8' }}>
              <div style={{ color: '#ffaa00', fontWeight: 'bold', marginBottom: '10px', fontSize: '14px' }}>
                📋 GAME RULES:
              </div>
              <div style={{ fontSize: '12px', lineHeight: '1.8' }}>
                <div style={{ marginBottom: '8px' }}>
                  <strong>📱 Phone Calls:</strong> You can ignore calls 3 times. After the 3rd ignored call, game over. 
                  When you answer, you'll be on a 3-second call, then can continue fixing the bug.
                </div>
                <div style={{ marginBottom: '8px' }}>
                  <strong>💬 Job Chat (the line):</strong> You must respond to ALL messages within the time limit, 
                  otherwise game over. Short responses like "OK", "yes", "no" are not accepted - write complete sentences.
                </div>
                <div style={{ marginBottom: '8px' }}>
                  <strong>📱 Personal Phone:</strong> You must respond to ALL SMS messages within the time limit, 
                  otherwise game over. Short responses are not accepted - write complete sentences.
                </div>
                <div style={{ marginBottom: '8px' }}>
                  <strong>🐛 Bug Fixing:</strong> Use "Open Editor" button next to terminal to fix the broken file. 
                  Edit the code, save, then use git commands: git add → git commit -m "message" → git push.
                </div>
                <div style={{ marginBottom: '8px' }}>
                  <strong>📊 Git Status:</strong> Shows file diffs when you've edited files. Complete the full git workflow.
                </div>
                <div style={{ marginBottom: '8px' }}>
                  <strong>🚀 Deployment:</strong> No deployment delay for frontend fixes - instant deployment after push.
                </div>
                <div style={{ marginBottom: '8px' }}>
                  <strong>❌ Game Over:</strong> The reason why the game ended will be shown on the game over screen.
                </div>
              </div>
            </div>
            <div style={{ marginTop: '200px' }}>
              <div className="terminal-output" style={{ color: '#ffaa00', marginBottom: '15px' }}>
                Select a scenario:
              </div>
              {scenarios.map((scenario) => (
                <button
                  key={scenario.id}
                  className="decision-button"
                  onClick={() => handleStartScenario(scenario.id)}
                  style={{ marginBottom: '15px' }}
                >
                  <span className="decision-command">{scenario.title}</span>
                  <span className="decision-label" style={{ fontSize: '12px', display: 'block', marginTop: '8px', color: '#00ccff', lineHeight: '1.4' }}>
                    {scenario.description.split('\n')[0]}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </Terminal>
      </div>
    );
  }

  if (state.phase === 'won' || state.phase === 'lost') {
    return (
      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '20px' }}>
        <Terminal>
          <GameOverScreen state={state} onRestart={handleRestart} />
        </Terminal>
      </div>
    );
  }

  if (state.phase === 'playing' && state.currentScenario) {
    const flowChatDecisions = state.currentScenario.decisions.filter(d => d.type === 'flowchat');
    const nonFlowChatDecisions = state.currentScenario.decisions.filter(d => d.type !== 'flowchat');

    return (
      <div>
        <div style={{ maxWidth: '1600px', margin: '0 auto', padding: '20px 20px 0' }}>
          <div style={{ marginBottom: '10px' }}>
            <ScoreDisplay
              timeRemaining={state.timeRemaining}
              downtime={state.downtime}
              reputation={state.reputation}
            />
          </div>
          <Timer timeRemaining={state.timeRemaining} />
          <DeploymentStatus />
        </div>
        <div className="game-layout" style={{ display: 'grid', visibility: 'visible' }}>
          <div className="game-layout-left">
            <PersonalArea />
          </div>
          <div className="game-layout-center" style={{ display: 'block', visibility: 'visible', position: 'relative' }}>
            {state.currentScenario?.brokenFile && (
              <div style={{ position: 'absolute', top: '10px', right: '10px', zIndex: 10 }}>
                <button
                  className="open-editor-button"
                  onClick={openEditor}
                  disabled={state.phase !== 'playing' || (state.deployment?.status === 'deploying')}
                  title="Open file editor to fix the bug"
                  style={{ fontSize: '12px', padding: '8px 16px' }}
                >
                  ✏️ Open Editor
                </button>
              </div>
            )}
            <Terminal>
              <div className="terminal-content" style={{ paddingTop: '50px' }}>
                <CommandHistory messages={state.messages} />
              </div>
              <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, borderTop: '1px solid rgba(0, 255, 0, 0.3)', paddingTop: '15px', paddingBottom: '10px', paddingLeft: '20px', paddingRight: '20px', background: '#0a0a0a', zIndex: 10 }}>
                <DecisionPanel
                  decisions={nonFlowChatDecisions}
                  onSelectDecision={handleDecision}
                  disabled={state.phase !== 'playing' || (state.deployment?.status === 'deploying')}
                />
              </div>
            </Terminal>
          </div>
          <div className="game-layout-right">
            <FlowChatChannel
              flowChatDecisions={flowChatDecisions}
              onSelectDecision={handleDecision}
              disabled={state.phase !== 'playing'}
            />
          </div>
        </div>
        {state.editorOpen && (
          <div className="editor-modal-overlay" onClick={(e) => {
            if (e.target === e.currentTarget) {
              closeEditor();
            }
          }}>
            <EditorNotifications />
            <div className="editor-modal-content" onClick={(e) => e.stopPropagation()}>
              <FileEditor />
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
}

function App() {
  return (
    <GameProvider>
      <GameContent />
    </GameProvider>
  );
}

export default App;
