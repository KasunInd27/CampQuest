import React from 'react';
import { cn } from '../../lib/cn';

const VARIANT_CLASSES = {
  default: 'bg-forest-700 text-text-secondary border-border',
  primary: 'bg-trail-lime text-night-forest border-transparent font-bold',
  secondary: 'bg-forest-600 text-warm-paper border-transparent',
  success: 'bg-brand-600/20 text-trail-lime border-trail-lime/35',
  warning: 'bg-campfire/15 text-campfire border-campfire/35',
  danger: 'bg-danger/15 text-red-300 border-danger/35',
  info: 'bg-sky/15 text-sky border-sky/35',
  outline: 'bg-transparent text-text-secondary border-border-strong',
};

const SIZE_CLASSES = {
  sm: 'px-2 py-0.5 text-[11px]',
  md: 'px-2.5 py-1 text-xs',
};

/**
 * Compact status or category pill badge.
 */
export function Badge({
  variant = 'default',
  size = 'md',
  dot = false,
  className,
  children,
  ...props
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-semibold leading-none whitespace-nowrap',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.default,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        className
      )}
      {...props}
    >
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" aria-hidden="true" />}
      {children}
    </span>
  );
}
