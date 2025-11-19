import React, { ReactNode } from 'react';
import '../styles/terminal.css';

interface TerminalProps {
  children: ReactNode;
}

export function Terminal({ children }: TerminalProps) {
  return (
    <div className="terminal">
      {children}
    </div>
  );
}
