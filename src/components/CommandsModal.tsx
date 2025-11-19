import { useEffect } from 'react';
import { Decision } from '../types/game';
import '../styles/terminal.css';

interface CommandsModalProps {
  decisions: Decision[];
  isOpen: boolean;
  onClose: () => void;
}

export function CommandsModal({ decisions, isOpen, onClose }: CommandsModalProps) {
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      return () => document.removeEventListener('keydown', handleEscape);
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const getTypeIcon = (type: Decision['type']) => {
    switch (type) {
      case 'git':
        return '📦';
      case 'aws':
        return '☁️';
      case 'flowchat':
        return '💬';
      default:
        return '⚡';
    }
  };

  const groupedDecisions = decisions.reduce((acc, decision) => {
    if (!acc[decision.type]) {
      acc[decision.type] = [];
    }
    acc[decision.type].push(decision);
    return acc;
  }, {} as Record<string, Decision[]>);

  const typeLabels: Record<string, string> = {
    git: 'Git Commands',
    aws: 'AWS Console Commands',
    flowchat: 'The Line Commands',
    other: 'Other Commands',
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">📋 Available Commands</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          {Object.entries(groupedDecisions).map(([type, typeDecisions]) => (
            <div key={type} className="command-group">
              <div className="command-group-title">{typeLabels[type] || type}</div>
              {typeDecisions.map((decision) => (
                <div key={decision.id} className="command-item">
                  <span className="command-icon">{getTypeIcon(decision.type)}</span>
                  <span className="command-command">{decision.command}</span>
                  <span className="command-label">- {decision.label}</span>
                  {decision.requiresTime && (
                    <span className="command-time">({decision.requiresTime}s)</span>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="modal-footer">
          <div className="modal-hint">Press ESC or click outside to close</div>
        </div>
      </div>
    </div>
  );
}
