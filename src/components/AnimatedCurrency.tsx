import { useEffect, useRef, useState } from 'react';

interface AnimatedCurrencyProps {
  value: number;
  format: (val: number) => string;
  hideValues?: boolean;
  className?: string;
}

export default function AnimatedCurrency({
  value,
  format,
  hideValues = false,
  className = ''
}: AnimatedCurrencyProps) {
  const safeTarget = Number.isFinite(value) ? value : 0;
  const [displayValue, setDisplayValue] = useState<number>(safeTarget);
  const currentRef = useRef<number>(safeTarget);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (hideValues) {
      currentRef.current = safeTarget;
      setDisplayValue(safeTarget);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const startValue = currentRef.current;
    if (prefersReduced || Math.abs(safeTarget - startValue) < 0.01) {
      currentRef.current = safeTarget;
      setDisplayValue(safeTarget);
      return;
    }

    const duration = 220;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = startValue + (safeTarget - startValue) * eased;
      currentRef.current = next;
      setDisplayValue(next);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        currentRef.current = safeTarget;
        setDisplayValue(safeTarget);
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [safeTarget, hideValues]);

  if (hideValues) {
    return <span className={`tabular-nums tracking-wider select-none ${className}`}>R$ •••••</span>;
  }

  return <span className={`tabular-nums ${className}`}>{format(displayValue)}</span>;
}
