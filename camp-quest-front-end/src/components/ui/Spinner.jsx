import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/cn';

const SIZE_CLASSES = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-6 h-6',
  lg: 'w-10 h-10',
  xl: 'w-12 h-12',
};

const TONE_CLASSES = {
  primary: 'text-trail-lime',
  light: 'text-warm-paper',
  dark: 'text-night-forest',
  muted: 'text-text-muted',
  current: 'text-current',
};

/**
 * Accessible loading spinner respecting reduced-motion preferences.
 */
export function Spinner({
  size = 'md',
  tone = 'primary',
  label = 'Loading',
  className,
}) {
  return (
    <span
      role="status"
      aria-label={label}
      className={cn('inline-flex items-center justify-center shrink-0', className)}
    >
      <Loader2
        aria-hidden="true"
        className={cn(
          'animate-spin motion-reduce:animate-none',
          SIZE_CLASSES[size] || SIZE_CLASSES.md,
          TONE_CLASSES[tone] || TONE_CLASSES.primary
        )}
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}

/**
 * Full-height centered loading indicator for route transitions and guarded views.
 */
export function PageLoader({ label = 'Loading...', fullScreen = true, className }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 bg-night-forest text-warm-paper px-4',
        fullScreen ? 'min-h-screen' : 'min-h-[16rem] py-12',
        className
      )}
    >
      <Spinner size="lg" tone="primary" label={label} />
      <p className="text-sm text-text-secondary">{label}</p>
    </div>
  );
}
