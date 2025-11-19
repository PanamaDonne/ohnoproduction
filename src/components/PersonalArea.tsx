import { useState, useRef, useEffect } from 'react';
import { useGame } from '../context/GameContext';
import '../styles/terminal.css';

export function PersonalArea() {
  const { state, respondToPersonal, ignorePersonal, startCall, updateCallDuration, endCall } = useGame();
  const [showPhoneOptions, setShowPhoneOptions] = useState(false);
  const [showMessages, setShowMessages] = useState(false);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyInput, setReplyInput] = useState('');
  const replyInputRef = useRef<HTMLInputElement>(null);

  // Check for active personal interruptions (calls)
  const activeCall = state.personalInterruptions?.find(
    i => i.type === 'call' && i.status === 'active' && (!i.endTime || Date.now() < i.endTime)
  );

  // Get all messages (sorted by timestamp, newest first)
  const allMessages = state.personalInterruptions?.filter(i => i.type === 'message') || [];
  const unreadCount = allMessages.filter(m => m.status === 'active' && (!m.responseDeadline || Date.now() <= m.responseDeadline)).length;
  
  // Get missed calls
  const missedCalls = state.personalInterruptions?.filter(i => i.type === 'call' && i.status === 'missed') || [];

  // Handle 3-second call duration
  useEffect(() => {
    if (state.activeCallDuration !== undefined && state.activeCallDuration > 0) {
      const timer = setInterval(() => {
        const newDuration = (state.activeCallDuration || 0) - 1;
        if (newDuration <= 0) {
          updateCallDuration(0);
          endCall();
          // After call ends, mark as answered
          if (activeCall) {
            respondToPersonal(activeCall.id);
          }
        } else {
          updateCallDuration(newDuration);
        }
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [state.activeCallDuration, activeCall, respondToPersonal, updateCallDuration, endCall]);

  const handleAnswerCall = () => {
    if (activeCall) {
      startCall(activeCall.id); // Start 3-second call timer
    }
    setShowPhoneOptions(false);
  };

  const handleIgnoreCall = () => {
    if (activeCall) {
      ignorePersonal(activeCall.id);
    }
    setShowPhoneOptions(false);
  };

  const handleRespondToMessage = (messageId: string) => {
    setReplyingTo(messageId);
    setReplyInput('');
    setTimeout(() => replyInputRef.current?.focus(), 100);
  };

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

  const handleSendReply = (e: React.FormEvent, messageId: string) => {
    e.preventDefault();
    if (!replyInput.trim()) return;
    
    // Validate message length and content
    const validation = isValidMessage(replyInput);
    if (!validation.valid) {
      // Show error but don't submit
      alert(validation.error || 'Please write a complete sentence.');
      return;
    }
    
    respondToPersonal(messageId, replyInput.trim());
    setReplyingTo(null);
    setReplyInput('');
  };

  const handleCancelReply = () => {
    setReplyingTo(null);
    setReplyInput('');
  };

  const handleIgnoreMessage = (messageId: string) => {
    ignorePersonal(messageId);
  };

  const formatTime = () => {
    const now = new Date();
    return now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  };

  const formatMessageTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="personal-area">
      <div className="phone-screen">
        {/* Phone Status Bar */}
        <div className="phone-status-bar">
          <span className="phone-time">{formatTime()}</span>
          <div className="phone-status-icons">
            <span className="phone-battery">🔋</span>
            <span className="phone-signal">📶</span>
          </div>
        </div>

        {/* Phone Display */}
        <div className="phone-display">
          {activeCall ? (
            /* Incoming Call Screen or Active Call Screen */
            <div className={`phone-call-screen ${state.activeCallDuration !== undefined ? 'active-call' : showPhoneOptions ? 'active' : 'ringing'}`}>
              {state.activeCallDuration !== undefined ? (
                /* Active Call - 3 second timer */
                <>
                  <div className="phone-caller-info">
                    <div className="phone-caller-avatar">
                      <span className="phone-caller-icon">📞</span>
                    </div>
                    <div className="phone-caller-name">{activeCall.from}</div>
                    <div className="phone-call-status">
                      {state.activeCallDuration > 0 ? (
                        <>
                          <div className="call-duration-timer">{state.activeCallDuration}s</div>
                          <div>On call...</div>
                        </>
                      ) : (
                        <div>Call ended</div>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="phone-call-animation">
                    <div className="phone-call-rings">
                      <div className="ring ring-1"></div>
                      <div className="ring ring-2"></div>
                      <div className="ring ring-3"></div>
                    </div>
                  </div>
                  <div className="phone-caller-info">
                    <div className="phone-caller-avatar">
                      <span className="phone-caller-icon">📞</span>
                    </div>
                    <div className="phone-caller-name">{activeCall.from}</div>
                    <div className="phone-call-status">Incoming Call</div>
                  </div>
                  {!showPhoneOptions && (
                    <div className="phone-call-buttons">
                      <button 
                        className="phone-call-button phone-call-button-decline"
                        onClick={() => setShowPhoneOptions(true)}
                      >
                        <span className="phone-button-icon">✕</span>
                        <span className="phone-button-label">Decline</span>
                      </button>
                      <button 
                        className="phone-call-button phone-call-button-answer"
                        onClick={handleAnswerCall}
                      >
                        <span className="phone-button-icon">✓</span>
                        <span className="phone-button-label">Answer</span>
                      </button>
                    </div>
                  )}
                  {showPhoneOptions && (
                    <div className="phone-call-options">
                      <button 
                        className="phone-option-button"
                        onClick={handleIgnoreCall}
                      >
                        Ignore ({(state.ignoredCallsCount || 0)}/3)
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : showMessages ? (
            /* Messages Screen */
            <div className="phone-messages-screen">
              <div className="phone-messages-header">
                <button 
                  className="phone-back-button"
                  onClick={() => setShowMessages(false)}
                >
                  ←
                </button>
                <span className="phone-messages-title">Messages</span>
              </div>
              <div className="phone-messages-list">
                {missedCalls.length > 0 && (
                  <div style={{ marginBottom: '20px', paddingBottom: '20px', borderBottom: '1px solid rgba(255, 255, 255, 0.1)' }}>
                    <div style={{ color: '#ff6666', fontWeight: 'bold', marginBottom: '10px', fontSize: '14px' }}>Missed Calls</div>
                    {missedCalls
                      .sort((a, b) => b.timestamp - a.timestamp)
                      .map((call) => (
                        <div 
                          key={call.id} 
                          className="phone-message-item"
                          style={{ opacity: 0.7, borderLeft: '3px solid #ff6666', marginBottom: '10px' }}
                        >
                          <div className="phone-message-item-header">
                            <span className="phone-message-item-from">📞 {call.from}</span>
                            <span className="phone-message-item-time">{formatMessageTime(call.timestamp)}</span>
                            <span style={{ color: '#ff6666', fontSize: '12px' }}>Missed</span>
                          </div>
                          {call.message && (
                            <div className="phone-message-item-content" style={{ fontSize: '12px', color: '#aaa' }}>{call.message}</div>
                          )}
                        </div>
                      ))}
                  </div>
                )}
                {allMessages.length === 0 ? (
                  <div className="phone-message-empty">No messages</div>
                ) : (
                  allMessages
                    .sort((a, b) => b.timestamp - a.timestamp)
                    .map((msg) => {
                      const isActive = msg.status === 'active';
                      const requiresResponse = msg.requiresResponse && isActive;
                      const timeRemaining = msg.responseDeadline 
                        ? Math.max(0, Math.ceil((msg.responseDeadline - Date.now()) / 1000))
                        : null;
                      
                      return (
                        <div 
                          key={msg.id} 
                          className={`phone-message-item ${isActive ? 'unread' : ''} ${requiresResponse && timeRemaining !== null && timeRemaining < 30 ? 'urgent' : ''} ${requiresResponse && isActive ? 'requires-response' : ''}`}
                        >
                          <div className="phone-message-item-header">
                            <span className="phone-message-item-from">{msg.from}</span>
                            <span className="phone-message-item-time">{formatMessageTime(msg.timestamp)}</span>
                            {isActive && (
                              <span className="phone-message-item-unread-indicator">●</span>
                            )}
                          </div>
                          {msg.message && (
                            <div className="phone-message-item-content">{msg.message}</div>
                          )}
                          {requiresResponse && timeRemaining !== null && (
                            <div className="phone-message-deadline">
                              ⏰ Respond in {timeRemaining}s
                            </div>
                          )}
                          {requiresResponse && isActive && replyingTo !== msg.id && (
                            <div className="phone-message-actions">
                              <button
                                className="phone-message-button phone-message-respond"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRespondToMessage(msg.id);
                                }}
                              >
                                <span className="phone-button-icon">✓</span>
                                <span className="phone-button-label">Reply</span>
                              </button>
                              <button
                                className="phone-message-button phone-message-ignore"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleIgnoreMessage(msg.id);
                                }}
                              >
                                <span className="phone-button-icon">✕</span>
                                <span className="phone-button-label">Ignore</span>
                              </button>
                            </div>
                          )}
                          {replyingTo === msg.id && (
                            <form 
                              className="phone-reply-form"
                              onSubmit={(e) => handleSendReply(e, msg.id)}
                            >
                              <div className="phone-reply-header">
                                <span className="phone-reply-label">Replying to {msg.from}</span>
                              </div>
                              <input
                                ref={replyInputRef}
                                type="text"
                                value={replyInput}
                                onChange={(e) => setReplyInput(e.target.value)}
                                className="phone-reply-input"
                                placeholder="Type your message..."
                                autoFocus
                              />
                              <div className="phone-reply-actions">
                                <button
                                  type="button"
                                  className="phone-message-button phone-message-ignore"
                                  onClick={handleCancelReply}
                                >
                                  <span className="phone-button-icon">✕</span>
                                  <span className="phone-button-label">Cancel</span>
                                </button>
                                <button
                                  type="submit"
                                  disabled={!replyInput.trim()}
                                  className="phone-message-button phone-message-respond"
                                >
                                  <span className="phone-button-icon">✓</span>
                                  <span className="phone-button-label">Send</span>
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      );
                    })
                )}
              </div>
            </div>
          ) : (
            /* Home Screen */
            <div className="phone-home-screen">
              <div className="phone-home-content">
                <div className="phone-app-grid">
                  <div 
                    className="phone-app-icon" 
                    title="Messages"
                    onClick={() => setShowMessages(true)}
                  >
                    <span>💬</span>
                    {unreadCount > 0 && (
                      <span className="phone-app-badge">{unreadCount}</span>
                    )}
                    <span className="phone-app-label">Messages</span>
                  </div>
                  <div className="phone-app-icon" title="Contacts">
                    <span>👤</span>
                    <span className="phone-app-label">Contacts</span>
                  </div>
                  <div className="phone-app-icon" title="Settings">
                    <span>⚙️</span>
                    <span className="phone-app-label">Settings</span>
                  </div>
                </div>
                {missedCalls.length > 0 && (
                  <div className="phone-notification-banner" style={{ background: 'rgba(255, 68, 68, 0.2)', border: '1px solid rgba(255, 68, 68, 0.5)', marginBottom: '10px' }}>
                    <span>📞 {missedCalls.length} missed call{missedCalls.length > 1 ? 's' : ''}</span>
                  </div>
                )}
                {unreadCount > 0 && !showMessages && (
                  <div className="phone-notification-banner">
                    <span>💬 {unreadCount} new message{unreadCount > 1 ? 's' : ''}</span>
                  </div>
                )}
                <div className="phone-home-indicator">
                  <div className="phone-indicator-bar"></div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
