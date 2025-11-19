import { useState, useRef, useEffect } from 'react';
import { Decision } from '../types/game';
import { CommandsModal } from './CommandsModal';
import '../styles/terminal.css';

interface DecisionPanelProps {
  decisions: Decision[];
  onSelectDecision: (decision: Decision) => void;
  disabled?: boolean;
}

export function DecisionPanel({ decisions, onSelectDecision, disabled }: DecisionPanelProps) {
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [awaitingCommitMessage, setAwaitingCommitMessage] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!disabled && inputRef.current) {
      inputRef.current.focus();
    }
  }, [disabled]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInput(value);
    setError(null);
  };


  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (disabled || !input.trim()) {
      return;
    }

    const lowerInput = input.toLowerCase().trim();
    const trimmedInput = input.trim();
    
    // Handle commit message if awaiting one
    if (awaitingCommitMessage) {
      const commitMessage = trimmedInput;
      const commitDecision = decisions.find(d => d.command.toLowerCase().startsWith('git commit'));
      if (commitDecision && commitMessage) {
        // Pass the commit message to the decision handler
        const fullCommand = `git commit -m "${commitMessage}"`;
        onSelectDecision({ ...commitDecision, command: fullCommand });
        setInput('');
        setAwaitingCommitMessage(false);
        setError(null);
        return;
      }
    }
    
    // Handle git commit with -m flag (extract message)
    if (lowerInput.startsWith('git commit')) {
      const commitDecision = decisions.find(d => d.command.toLowerCase().startsWith('git commit'));
      if (commitDecision) {
        // Check if message is provided with -m flag
        // Match: git commit -m "message with spaces" or git commit -m 'message' or git commit -m message
        const quotedMatch = trimmedInput.match(/git commit\s+-m\s+(["'])(.*?)\1/i);
        const unquotedMatch = trimmedInput.match(/git commit\s+-m\s+(\S+)/i);
        
        if (quotedMatch && quotedMatch[2]) {
          // Message provided with quotes - update decision with actual command
          const updatedDecision = { ...commitDecision, command: trimmedInput };
          onSelectDecision(updatedDecision);
          setInput('');
          setError(null);
          setAwaitingCommitMessage(false);
          return;
        } else if (unquotedMatch && unquotedMatch[1]) {
          // Single word message without quotes
          const updatedDecision = { ...commitDecision, command: trimmedInput };
          onSelectDecision(updatedDecision);
          setInput('');
          setError(null);
          setAwaitingCommitMessage(false);
          return;
        } else if (lowerInput === 'git commit' || (lowerInput.startsWith('git commit ') && !trimmedInput.includes('-m'))) {
          // No message provided, prompt for it
          setAwaitingCommitMessage(true);
          setError(null);
          setInput('');
          return;
        }
      }
    }
    
    // Handle git add - stage files
    if (lowerInput.startsWith('git add')) {
      const addDecision = decisions.find(d => d.command.toLowerCase().startsWith('git add'));
      if (addDecision) {
        // Update decision with actual user command (may include file name or -A flag)
        const updatedDecision = { ...addDecision, command: trimmedInput };
        onSelectDecision(updatedDecision);
        setInput('');
        setError(null);
        setAwaitingCommitMessage(false);
        return;
      }
    }
    
    // Handle git status - show staged files
    if (lowerInput.startsWith('git status')) {
      const statusDecision = decisions.find(d => d.command.toLowerCase().startsWith('git status'));
      if (statusDecision) {
        onSelectDecision(statusDecision);
        setInput('');
        setError(null);
        setAwaitingCommitMessage(false);
        return;
      }
    }
    
    // Handle git log - show actual commits
    if (lowerInput.startsWith('git log')) {
      const logDecision = decisions.find(d => d.command.toLowerCase().startsWith('git log'));
      if (logDecision) {
        onSelectDecision(logDecision);
        setInput('');
        setError(null);
        return;
      }
    }
    
    // Try exact match first
    const exactMatch = decisions.find(d => 
      d.command.toLowerCase().trim() === lowerInput
    );

    if (exactMatch) {
      onSelectDecision(exactMatch);
      setInput('');
      setError(null);
      setAwaitingCommitMessage(false);
      return;
    }

    // Try fuzzy match - check if command contains all words from input
    const inputWords = lowerInput.split(/\s+/).filter(w => w.length > 0);
    const fuzzyMatch = decisions.find(d => {
      const cmd = d.command.toLowerCase().trim();
      return inputWords.every(word => cmd.includes(word));
    });

    if (fuzzyMatch) {
      onSelectDecision(fuzzyMatch);
      setInput('');
      setError(null);
      setAwaitingCommitMessage(false);
      return;
    }

    // No match found
    setError(`Command not recognized: "${input}". Click the info button (ℹ️) to see available commands.`);
  };


  return (
    <div>
      {awaitingCommitMessage && (
        <div className="terminal-output" style={{ marginBottom: '15px', color: '#ffaa00', fontSize: '14px' }}>
          <div>⚠️ Commit message required. Type your commit message and press Enter:</div>
          <div style={{ marginTop: '5px', color: '#666', fontSize: '12px' }}>
            Example: "fix: restore connection pool cleanup" or "Revert broken commit"
          </div>
        </div>
      )}
      
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
        <form onSubmit={handleSubmit} style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
          <span className="terminal-prompt">$</span>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={handleInputChange}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setInput('');
                setError(null);
              }
            }}
            disabled={disabled}
            className="terminal-input"
            autoComplete="off"
            style={{ flex: 1 }}
            placeholder={awaitingCommitMessage ? "Enter commit message..." : "Enter command..."}
          />
          <span className="cursor" style={{ marginLeft: '5px' }} />
        </form>
        <button
          type="button"
          className="info-button"
          onClick={() => setShowModal(true)}
          disabled={disabled}
          title="Show available commands"
        >
          ℹ️
        </button>
      </div>
      
      <CommandsModal
        decisions={decisions}
        isOpen={showModal}
        onClose={() => setShowModal(false)}
      />

      {error && (
        <div className="terminal-error" style={{ marginTop: '10px' }}>
          {error}
        </div>
      )}

    </div>
  );
}
