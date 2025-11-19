import { useEffect, useRef, useState } from 'react';
import { useGame } from '../context/GameContext';
import '../styles/terminal.css';

export function EditorNotifications() {
  const { state } = useGame();
  const [notifications, setNotifications] = useState<Array<{
    id: string;
    type: 'work-chat' | 'personal-message' | 'phone-call';
    message: string;
    timestamp: number;
  }>>([]);
  
  const prevMessagesRef = useRef<Set<string>>(new Set());
  const prevCallsRef = useRef<Set<string>>(new Set());
  const prevPersonalMessagesRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!state.editorOpen || state.phase !== 'playing') {
      return;
    }

    // Check for new work chat messages that require response
    const currentMessages = state.flowChatMessages.filter(
      m => m.requiresResponse && !m.isPlayer
    );
    const currentMessageIds = new Set(currentMessages.map(m => m.id));
    
    currentMessages.forEach(message => {
      if (!prevMessagesRef.current.has(message.id)) {
        // New message arrived
        setNotifications(prev => {
          // Avoid duplicates
          if (prev.some(n => n.id === `work-${message.id}`)) return prev;
          return [...prev, {
            id: `work-${message.id}`,
            type: 'work-chat',
            message: `${message.user}: ${message.message.substring(0, 50)}${message.message.length > 50 ? '...' : ''}`,
            timestamp: Date.now(),
          }];
        });
      }
    });
    prevMessagesRef.current = currentMessageIds;

    // Check for new personal calls
    const activeCall = state.personalInterruptions?.find(
      i => i.type === 'call' && i.status === 'active'
    );
    const currentCallIds = new Set(state.personalInterruptions?.filter(i => i.type === 'call' && i.status === 'active').map(i => i.id) || []);
    
    if (activeCall && !prevCallsRef.current.has(activeCall.id)) {
      setNotifications(prev => {
        if (prev.some(n => n.id === `call-${activeCall.id}`)) return prev;
        return [...prev, {
          id: `call-${activeCall.id}`,
          type: 'phone-call',
          message: `📞 ${activeCall.from} is calling...`,
          timestamp: Date.now(),
        }];
      });
    }
    prevCallsRef.current = currentCallIds;

    // Check for new personal messages
    const activePersonalMessages = state.personalInterruptions?.filter(
      i => i.type === 'message' && i.status === 'active' && (!i.responseDeadline || Date.now() <= i.responseDeadline)
    ) || [];
    const currentPersonalMessageIds = new Set(activePersonalMessages.map(m => m.id));
    
    activePersonalMessages.forEach(message => {
      if (!prevPersonalMessagesRef.current.has(message.id)) {
        setNotifications(prev => {
          if (prev.some(n => n.id === `personal-${message.id}`)) return prev;
          return [...prev, {
            id: `personal-${message.id}`,
            type: 'personal-message',
            message: `💬 ${message.from}: ${message.message?.substring(0, 40) || 'New message'}${message.message && message.message.length > 40 ? '...' : ''}`,
            timestamp: Date.now(),
          }];
        });
      }
    });
    prevPersonalMessagesRef.current = currentPersonalMessageIds;

  }, [state.editorOpen, state.flowChatMessages, state.personalInterruptions, state.phase]);

  // Auto-dismiss notifications after 5 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setNotifications(prev => {
        const now = Date.now();
        return prev.filter(n => now - n.timestamp < 5000); // Keep notifications less than 5 seconds old
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Initialize tracking when editor opens, clear when it closes
  useEffect(() => {
    if (state.editorOpen && state.phase === 'playing') {
      // Initialize tracking with current state when editor opens
      // This ensures we only notify on NEW messages/calls that arrive AFTER editor opens
      const currentMessages = state.flowChatMessages.filter(
        m => m.requiresResponse && !m.isPlayer
      );
      prevMessagesRef.current = new Set(currentMessages.map(m => m.id));
      
      const currentCallIds = new Set(state.personalInterruptions?.filter(i => i.type === 'call' && i.status === 'active').map(i => i.id) || []);
      prevCallsRef.current = currentCallIds;
      
      const activePersonalMessages = state.personalInterruptions?.filter(
        i => i.type === 'message' && i.status === 'active' && (!i.responseDeadline || Date.now() <= i.responseDeadline)
      ) || [];
      prevPersonalMessagesRef.current = new Set(activePersonalMessages.map(m => m.id));
    } else if (!state.editorOpen) {
      // Clear when editor closes
      setNotifications([]);
      prevMessagesRef.current.clear();
      prevCallsRef.current.clear();
      prevPersonalMessagesRef.current.clear();
    }
  }, [state.editorOpen, state.phase]);

  if (!state.editorOpen || notifications.length === 0) {
    return null;
  }

  return (
    <div className="editor-notifications">
      {notifications.map(notification => (
        <div
          key={notification.id}
          className={`editor-notification editor-notification-${notification.type}`}
        >
          <div className="editor-notification-content">
            <span className="editor-notification-icon">
              {notification.type === 'work-chat' && '💬'}
              {notification.type === 'personal-message' && '📱'}
              {notification.type === 'phone-call' && '📞'}
            </span>
            <span className="editor-notification-message">{notification.message}</span>
          </div>
          <button
            className="editor-notification-dismiss"
            onClick={() => setNotifications(prev => prev.filter(n => n.id !== notification.id))}
            aria-label="Dismiss notification"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}

