import React, { useState, useRef, useEffect } from 'react';
import { useGame } from '../context/GameContext';
import { Decision } from '../types/game';
import '../styles/terminal.css';

interface FlowChatChannelProps {
  flowChatDecisions: Decision[];
  onSelectDecision: (decision: Decision) => void;
  disabled?: boolean;
}

export function FlowChatChannel({ flowChatDecisions, onSelectDecision, disabled }: FlowChatChannelProps) {
  const { state, sendFlowChatMessage, checkPendingMessages } = useGame();
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.flowChatMessages]);

  // Check for pending messages every second
  useEffect(() => {
    if (state.phase !== 'playing') return;

    const interval = setInterval(() => {
      checkPendingMessages();
    }, 1000);

    return () => clearInterval(interval);
  }, [state.phase, checkPendingMessages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || disabled) return;

    // Check if message matches a flowchat decision
    const lowerInput = input.toLowerCase().trim();
    const matchedDecision = flowChatDecisions.find(d => {
      // Extract message from commands like "/flowchat message" or "/status message"
      const cmdLower = d.command.toLowerCase();
      const messagePart = cmdLower.includes(' ') ? cmdLower.split(' ').slice(1).join(' ') : '';
      return messagePart && lowerInput.includes(messagePart) || 
             d.command.toLowerCase().includes(lowerInput);
    });

    if (matchedDecision) {
      sendFlowChatMessage(input);
      onSelectDecision(matchedDecision);
      setInput('');
    } else {
      // Just send a generic message
      sendFlowChatMessage(input);
      setInput('');
    }
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  };

  const getUserColor = (user: string) => {
    const colors: Record<string, string> = {
      'You': '#00ff00',
      'CTO': '#ff4444',
      'Team Lead': '#ffaa00',
      'John': '#00ccff',
      'Sarah': '#ff44ff',
      'DevOps': '#44ff44',
      'On-call': '#ff8800',
    };
    return colors[user] || '#00ccff';
  };

  const getUnansweredCount = () => {
    const now = Date.now();
    return state.flowChatMessages.filter(
      msg => msg.requiresResponse && msg.responseDeadline && now < msg.responseDeadline
    ).length;
  };

  const unansweredCount = getUnansweredCount();

  return (
    <div className="flowchat-container">
      <div className="flowchat-header">
        <div className="flowchat-channel-name">
          <span className="flowchat-hash">#</span> production-incidents
          {unansweredCount > 0 && (
            <span className="flowchat-unread-badge">{unansweredCount}</span>
          )}
        </div>
      </div>
      <div className="flowchat-messages">
        {state.flowChatMessages.map((msg) => {
          const isUrgent = msg.requiresResponse && msg.responseDeadline && Date.now() < msg.responseDeadline;
          const timeUntilDeadline = msg.responseDeadline ? Math.max(0, Math.floor((msg.responseDeadline - Date.now()) / 1000)) : null;
          const isExpired = msg.responseDeadline && Date.now() > msg.responseDeadline;

          return (
            <div 
              key={msg.id} 
              className={`flowchat-message ${msg.isPlayer ? 'flowchat-message-player' : ''} ${isUrgent ? 'flowchat-message-urgent' : ''} ${isExpired ? 'flowchat-message-expired' : ''}`}
            >
              <div className="flowchat-message-user" style={{ color: getUserColor(msg.user) }}>
                {msg.user}
                {isUrgent && <span className="flowchat-urgent-indicator"> ⚠️</span>}
              </div>
              <div className="flowchat-message-content">{msg.message}</div>
              <div className="flowchat-message-time">
                {formatTime(msg.timestamp)}
                {isUrgent && timeUntilDeadline !== null && (
                  <span className="flowchat-deadline"> • {timeUntilDeadline}s to respond</span>
                )}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>
      <form onSubmit={handleSubmit} className="flowchat-input-form">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={disabled}
          className="flowchat-input"
          placeholder="Type a message..."
        />
        <button type="submit" disabled={disabled || !input.trim()} className="flowchat-send-button">
          Send
        </button>
      </form>
    </div>
  );
}
