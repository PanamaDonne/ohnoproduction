import { useState, useEffect, useRef } from 'react';
import { useGame } from '../context/GameContext';
import { FileViewer } from './FileViewer';
import '../styles/terminal.css';

interface CommandHistoryProps {
  messages: string[];
}

export function CommandHistory({ messages }: CommandHistoryProps) {
  const { state, closeFile } = useGame();
  const [deploymentDots, setDeploymentDots] = useState('');
  const [deploymentProgress, setDeploymentProgress] = useState(0);
  const deploymentProgressRef = useRef<HTMLDivElement>(null);
  const terminalOutputRef = useRef<HTMLDivElement>(null);
  const userScrolledRef = useRef(false);
  const hasScrolledToTopRef = useRef(false);
  const lastScenarioIdRef = useRef<string | undefined>(undefined);

  // Animate deployment dots and update progress
  useEffect(() => {
    if (!state.deployment || state.deployment.status !== 'deploying') {
      setDeploymentDots('');
      setDeploymentProgress(0);
      return;
    }

    // If duration is 0, skip animation
    if (state.deployment.duration === 0) {
      setDeploymentProgress(100);
      setDeploymentDots('...');
      return;
    }

    const updateProgress = () => {
      const now = Date.now();
      const elapsed = (now - state.deployment!.startTime) / 1000;
      const progress = Math.min(100, (elapsed / state.deployment!.duration) * 100);
      setDeploymentProgress(progress);
    };

    updateProgress(); // Initial update
    
    // Track manual scrolling in terminal
    // Find the scrollable terminal-content container
    const terminalContent = terminalOutputRef.current?.closest('.terminal-content') as HTMLElement || 
                            deploymentProgressRef.current?.closest('.terminal-content') as HTMLElement;
    let scrollHandler: ((e: Event) => void) | null = null;
    
    if (terminalContent) {
      scrollHandler = () => {
        const isNearBottom = terminalContent.scrollHeight - terminalContent.scrollTop - terminalContent.clientHeight < 300;
        userScrolledRef.current = !isNearBottom;
      };
      terminalContent.addEventListener('scroll', scrollHandler, { passive: true });
      
      // Scroll to deployment progress when it first appears (only if user hasn't scrolled up)
      let hasScrolled = false;
      const scrollOnce = () => {
        if (!hasScrolled && deploymentProgressRef.current && !userScrolledRef.current) {
          const isNearBottom = terminalContent.scrollHeight - terminalContent.scrollTop - terminalContent.clientHeight < 300;
          if (isNearBottom) {
            deploymentProgressRef.current.scrollIntoView({ behavior: 'auto', block: 'nearest' });
            hasScrolled = true;
          }
        }
      };
      
      setTimeout(scrollOnce, 100);
    }
    
    const interval = setInterval(() => {
      updateProgress();
      setDeploymentDots(prev => {
        if (prev === '...') return '';
        return prev + '.';
      });
    }, 100); // Update every 100ms for smooth progress

    return () => {
      if (terminalContent && scrollHandler) {
        terminalContent.removeEventListener('scroll', scrollHandler);
      }
      clearInterval(interval);
    };
  }, [state.deployment]);

  // Track manual scrolling for messages
  useEffect(() => {
    const terminalOutput = terminalOutputRef.current;
    if (!terminalOutput) return;

    // Find the scrollable terminal-content container
    const terminalContent = terminalOutput.closest('.terminal-content') as HTMLElement;
    if (!terminalContent) return;

    const handleScroll = () => {
      // Increased threshold to 300px - gives user more freedom to scroll before disabling auto-scroll
      const isNearBottom = terminalContent.scrollHeight - terminalContent.scrollTop - terminalContent.clientHeight < 300;
      userScrolledRef.current = !isNearBottom;
    };

    terminalContent.addEventListener('scroll', handleScroll, { passive: true });
    return () => terminalContent.removeEventListener('scroll', handleScroll);
  }, []);

  // On initial scenario start, scroll to top to see the first messages
  useEffect(() => {
    // Reset scroll-to-top flag when a new scenario starts (phase changes to playing with a scenario)
    const scenarioId = state.currentScenario?.id;
    
    if (state.phase === 'playing' && scenarioId && scenarioId !== lastScenarioIdRef.current) {
      hasScrolledToTopRef.current = false;
      lastScenarioIdRef.current = scenarioId;
    }
    
    // Only scroll to top once when game starts (when we have initial messages)
    if (hasScrolledToTopRef.current || messages.length === 0 || state.phase !== 'playing') return;
    
    const terminalOutput = terminalOutputRef.current;
    if (!terminalOutput) return;

    const terminalContent = terminalOutput.closest('.terminal-content') as HTMLElement;
    if (terminalContent) {
      // Scroll to top on initial game start to show the first messages
      setTimeout(() => {
        terminalContent.scrollTop = 0;
        hasScrolledToTopRef.current = true;
      }, 100); // Small delay to ensure DOM is ready
    }
  }, [messages.length, state.phase, state.currentScenario]); // Trigger when scenario starts or messages first appear

  // Auto-scroll to bottom when new messages arrive (only if user hasn't scrolled up)
  useEffect(() => {
    if (userScrolledRef.current) return; // Don't auto-scroll if user is manually scrolling

    const terminalOutput = terminalOutputRef.current;
    if (!terminalOutput) return;

    // Find the scrollable terminal-content container
    const terminalContent = terminalOutput.closest('.terminal-content') as HTMLElement;
    if (terminalContent) {
      // Use setTimeout to ensure DOM has updated before scrolling
      setTimeout(() => {
        if (!userScrolledRef.current) {
          terminalContent.scrollTop = terminalContent.scrollHeight;
        }
      }, 0);
    }
  }, [messages]);

  const hasDeployment = state.deployment && state.deployment.status === 'deploying';

  return (
    <div ref={terminalOutputRef} className="terminal-output" style={{ minHeight: '200px', display: 'block', visibility: 'visible' }}>
      {messages.length === 0 && !hasDeployment && (
        <div className="terminal-output" style={{ color: 'rgba(0, 255, 0, 0.5)', fontStyle: 'italic' }}>
          No commands executed yet...
        </div>
      )}
      {messages.map((message, index) => {
        // Determine message type for styling
        let messageClass = 'terminal-output';
        if (message.includes('⏰') || message.includes('💔') || message.includes('📉')) {
          messageClass = 'terminal-error';
        } else if (message.includes('🚨')) {
          messageClass = 'terminal-warning';
        } else if (message.includes('git ') || message.includes('cat ') || message.includes('code ') || message.includes('vim ') || message.includes('view ')) {
          messageClass = 'terminal-command';
        } else if (message.includes('✅') || message.includes('Production') && message.includes('restored')) {
          messageClass = 'terminal-success';
        }
        
        // Split message by newlines to preserve formatting (for git status, etc.)
        const messageLines = message.split('\n');
        
        return (
          <div key={index} className={messageClass} style={{ display: 'block', visibility: 'visible', whiteSpace: 'pre-wrap', marginBottom: '4px', lineHeight: '1.4' }}>
            {messageLines.map((line, lineIndex) => (
              <div key={lineIndex} style={{ minHeight: '16px' }}>{line || '\u00A0'}</div>
            ))}
          </div>
        );
      })}
      {hasDeployment && (
        <div ref={deploymentProgressRef} className="terminal-deployment-progress" style={{ display: 'block', visibility: 'visible' }}>
          <div className="deployment-progress-text">
            🚀 Deploying{deploymentDots}
            <span className="deployment-progress-percent"> ({Math.ceil(deploymentProgress)}%)</span>
          </div>
          <div className="deployment-progress-bar-terminal">
            <div 
              className="deployment-progress-fill-terminal"
              style={{ width: `${deploymentProgress}%` }}
            />
          </div>
          <div style={{ marginTop: '8px', color: 'rgba(0, 255, 0, 0.7)', fontSize: '11px' }}>
            Deployment in progress... Please wait
          </div>
        </div>
      )}
      {state.viewingFile && state.currentScenario?.brokenFile && state.viewingFile === state.currentScenario.brokenFile.path && (
        <FileViewer file={state.currentScenario.brokenFile} onClose={closeFile} />
      )}
      {/* Large spacer to ensure full messages are visible above absolute prompt */}
      <div style={{ height: '280px', width: '100%', flexShrink: 0, display: 'block' }} aria-hidden="true" />
    </div>
  );
}
