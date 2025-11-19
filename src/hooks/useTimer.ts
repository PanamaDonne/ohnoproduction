import { useEffect, useRef, useState } from 'react';

interface UseTimerOptions {
  initialTime: number; // seconds
  onTimeUp?: () => void;
  active: boolean;
}

export function useTimer({ initialTime, onTimeUp, active }: UseTimerOptions) {
  const [timeRemaining, setTimeRemaining] = useState(initialTime);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    setTimeRemaining(initialTime);
  }, [initialTime]);

  useEffect(() => {
    if (!active || timeRemaining <= 0) {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    intervalRef.current = window.setInterval(() => {
      setTimeRemaining((prev) => {
        const newTime = Math.max(0, prev - 1);
        
        if (newTime === 0 && onTimeUp) {
          onTimeUp();
        }
        
        return newTime;
      });
    }, 1000);

    return () => {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [active, timeRemaining, onTimeUp]);

  const updateTime = (newTime: number) => {
    setTimeRemaining(Math.max(0, newTime));
  };

  return { timeRemaining, updateTime };
}
