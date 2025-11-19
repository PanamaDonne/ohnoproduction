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
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const userScrolledRef = useRef(false);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Track manual scrolling
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;

    const handleScroll = () => {
      // Check if user is near bottom
      const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;
      
      if (isNearBottom) {
        // User scrolled to bottom - allow auto-scroll again
        userScrolledRef.current = false;
      } else {
        // User scrolled up - disable auto-scroll
        userScrolledRef.current = true;
      }

      // Clear existing timeout
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }

      // Re-enable auto-scroll after a delay of no scrolling
      scrollTimeoutRef.current = setTimeout(() => {
        if (isNearBottom) {
          userScrolledRef.current = false;
        }
      }, 1000);
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      container.removeEventListener('scroll', handleScroll);
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    // Only auto-scroll if user hasn't manually scrolled up
    if (userScrolledRef.current) {
      return; // Don't auto-scroll if user is manually scrolling
    }

    const container = messagesContainerRef.current;
    if (container) {
      const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 150;
      if (isNearBottom && messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({ behavior: 'auto', block: 'nearest' });
      }
    } else if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'auto', block: 'nearest' });
    }
  }, [state.flowChatMessages]);

  // Check for pending messages every second
  useEffect(() => {
    if (state.phase !== 'playing') return;

    const interval = setInterval(() => {
      checkPendingMessages();
    }, 1000);

    return () => clearInterval(interval);
  }, [state.phase, checkPendingMessages]);

  const isValidMessage = (message: string): { valid: boolean; error?: string } => {
    const trimmed = message.trim();
    
    // Check minimum length
    if (trimmed.length < 10) {
      return { valid: false, error: 'Message must be at least 10 characters long. Please write a complete sentence.' };
    }
    
    // Check for single-word responses or very short responses
    const words = trimmed.split(/\s+/).filter(w => w.length > 0);
    if (words.length === 1) {
      return { valid: false, error: 'Single word responses are not allowed. Please write a complete sentence.' };
    }
    
    // Check for common short responses
    const lowerTrimmed = trimmed.toLowerCase();
    const shortResponses = ['ok', 'okay', 'yes', 'no', 'yep', 'nope', 'sure', 'fine', 'i\'m fine', 'i am fine', 'thx', 'thanks', 'ty'];
    if (shortResponses.includes(lowerTrimmed)) {
      return { valid: false, error: 'Short responses like "OK", "yes", "no" are not acceptable. Please write a complete sentence.' };
    }
    
    // Check if it's just a short phrase without a verb
    if (words.length === 2 && words.every(w => w.length < 5)) {
      return { valid: false, error: 'Please write a complete sentence with proper grammar.' };
    }
    
    // Check for duplicate messages
    const playerMessages = state.playerChatMessages || [];
    const normalizedMessage = trimmed.toLowerCase();
    if (playerMessages.includes(normalizedMessage)) {
      return { valid: false, error: 'You cannot send the same message twice. Please write a different response.' };
    }
    
    // Check for proper English (basic validation - at least one word should look like English)
    // This is a simple heuristic - check if message contains common English words or patterns
    const hasEnglishWords = /\b(the|and|or|but|in|on|at|to|for|of|with|by|is|are|was|were|been|have|has|had|will|would|could|should|can|may|might|not|that|this|from|as|an|a|i|you|we|they|he|she|it)\b/i.test(trimmed);
    const hasValidStructure = /[.!?]/.test(trimmed) || (words.length >= 3 && /[a-zA-Z]{3,}/.test(trimmed));
    
    if (!hasEnglishWords && !hasValidStructure && trimmed.length < 20) {
      // If it's short and has no English words, might be gibberish
      return { valid: false, error: 'Please write your message in proper English. Use complete sentences.' };
    }
    
    // Check for excessive repetition (like "ok ok ok" or "yes yes yes")
    const uniqueWords = new Set(words.map(w => w.toLowerCase()));
    if (uniqueWords.size < 2 && words.length > 3) {
      return { valid: false, error: 'Please avoid repeating words. Write a meaningful sentence.' };
    }
    
    return { valid: true };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || disabled) return;

    // Validate message length and content
    const validation = isValidMessage(input);
    if (!validation.valid) {
      // Show error but don't submit
      alert(validation.error || 'Please write a complete sentence.');
      return;
    }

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
      <div className="flowchat-messages" ref={messagesContainerRef}>
        {state.flowChatMessages.map((msg) => {
          const isUrgent = msg.requiresResponse && msg.responseDeadline && Date.now() < msg.responseDeadline;
          const timeUntilDeadline = msg.responseDeadline ? Math.max(0, Math.floor((msg.responseDeadline - Date.now()) / 1000)) : null;
          const isExpired = msg.responseDeadline && Date.now() > msg.responseDeadline;

          return (
            <div 
              key={msg.id} 
              className={`flowchat-message ${msg.isPlayer ? 'flowchat-message-player' : ''} ${isUrgent && msg.isCritical ? 'flowchat-message-critical' : ''} ${isUrgent && !msg.isCritical ? 'flowchat-message-urgent' : ''} ${isExpired ? 'flowchat-message-expired' : ''}`}
            >
              <div className="flowchat-message-user" style={{ color: getUserColor(msg.user) }}>
                {msg.user}
                {isUrgent && msg.isCritical && <span className="flowchat-urgent-indicator"> 📞 CRITICAL</span>}
                {isUrgent && !msg.isCritical && <span className="flowchat-urgent-indicator"> ⚠️</span>}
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
