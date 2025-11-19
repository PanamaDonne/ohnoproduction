import React from 'react';
import '../styles/terminal.css';

interface TimerProps {
  timeRemaining: number; // seconds
}

export function Timer({ timeRemaining }: TimerProps) {
  const minutes = Math.floor(timeRemaining / 60);
  const seconds = timeRemaining % 60;
  const formattedTime = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  
  let timerClass = 'timer';
  if (timeRemaining < 60) {
    timerClass += ' danger';
  } else if (timeRemaining < 180) {
    timerClass += ' warning';
  }

  return (
    <div className={timerClass}>
      ⏱️ TIME REMAINING: {formattedTime}
    </div>
  );
}
