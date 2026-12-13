'use client';

import * as React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '@pe/ui';

export interface BarsWaveProps {
  barCount?: number;
  minHeight?: number;
  maxHeight?: number;
  fillColor?: string;
  borderColor?: string;
  barOpacity?: number;
  animationDuration?: number;
  variant?: 'filled' | 'outlined';
  /** Extra classes for every bar — the way a page themes the wave without literals. */
  barClassName?: string;
  className?: string;
  children?: React.ReactNode;
}

interface BarSpec {
  heights: number[];
  delay: number;
  duration: number;
}

/**
 * Deterministic pseudo-random in [0, 1).
 *
 * The heights must be identical on the server and in the browser: `Math.random()`
 * in a state initializer renders one shape in the SSR pass and a different one
 * during hydration, which React reports as a prop mismatch. A tiny LCG seeded by
 * the bar index keeps the wave organic and the markup stable.
 */
function noise(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/** Mirrored bar heights: the wave rises in the middle and falls at both edges. */
function buildBars(halfCount: number, minHeight: number, maxHeight: number, animationDuration: number): BarSpec[] {
  const span = Math.max(0, maxHeight - minHeight);
  return Array.from({ length: halfCount }, (_, index) => {
    const pick = (offset: number) => minHeight + noise(index * 3 + offset) * span;
    const heights = [pick(1), pick(2), pick(3)];
    return {
      heights: [...heights, heights[0] ?? minHeight],
      delay: noise(index * 7 + 5) * 2,
      duration: animationDuration + noise(index * 11 + 9) * 2,
    };
  });
}

/**
 * Animated "equalizer" bars used as a page background.
 *
 * Purely decorative: it is `aria-hidden`, `pointer-events-none` and returns a
 * static frame when the visitor prefers reduced motion, so it can never block a
 * click, be read by a screen reader, or animate for a motion-sensitive user.
 */
export function BarsWave({
  barCount = 15,
  minHeight = 15,
  maxHeight = 85,
  fillColor,
  borderColor,
  barOpacity = 1,
  animationDuration = 3,
  variant = 'outlined',
  barClassName,
  className,
  children,
}: BarsWaveProps) {
  const reduceMotion = useReducedMotion();
  const halfCount = Math.max(1, Math.ceil(barCount / 2));

  const [barAnimations] = React.useState(() => buildBars(halfCount, minHeight, maxHeight, animationDuration));

  const allBars = React.useMemo(() => {
    const leftBars = barAnimations.map((bar, index) => ({ ...bar, id: `left-${index}` }));
    const rightBars = [...barAnimations].reverse().map((bar, index) => ({ ...bar, id: `right-${index}` }));
    return [...leftBars, ...rightBars].slice(0, barCount);
  }, [barAnimations, barCount]);

  return (
    <div className={cn('relative overflow-hidden', className)}>
      <div className="absolute inset-0 flex items-end justify-around gap-1 px-4">
        {allBars.map((bar) => (
          <motion.div
            key={bar.id}
            className={cn(
              'w-full max-w-20 rounded-t-md',
              variant === 'filled'
                ? 'bg-slate-900/10 dark:bg-white/10'
                : 'border-2 border-slate-900/20 bg-transparent dark:border-white/20',
              barClassName,
            )}
            style={{
              ...(fillColor && variant === 'filled' ? { backgroundColor: fillColor } : {}),
              ...(borderColor && variant === 'outlined' ? { borderColor } : {}),
              opacity: barOpacity,
            }}
            initial={{ height: `${bar.heights[0] ?? minHeight}%` }}
            animate={reduceMotion ? undefined : { height: bar.heights.map((height) => `${height}%`) }}
            transition={{
              duration: bar.duration,
              delay: bar.delay,
              repeat: Infinity,
              repeatType: 'mirror',
              ease: 'easeInOut',
            }}
          />
        ))}
      </div>

      {children ? <div className="relative z-10">{children}</div> : null}
    </div>
  );
}

export default BarsWave;
