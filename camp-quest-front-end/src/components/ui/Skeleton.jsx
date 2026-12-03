import React from 'react';
import { cn } from '../../lib/cn';

/**
 * Reduced-motion-safe skeleton placeholder block.
 */
export function Skeleton({ className, rounded = 'md' }) {
  const radii = {
    sm: 'rounded-sm',
    md: 'rounded-lg',
    lg: 'rounded-xl',
    full: 'rounded-full',
  };

  return (
    <div
      aria-hidden="true"
      className={cn(
        'bg-forest-700/90 motion-safe:animate-pulse',
        radii[rounded] || radii.md,
        className
      )}
    />
  );
}

export function SkeletonText({ lines = 3, className }) {
  return (
    <div className={cn('space-y-2.5', className)} aria-hidden="true">
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton
          key={idx}
          className={cn('h-3.5', idx === lines - 1 ? 'w-3/4' : 'w-full')}
        />
      ))}
    </div>
  );
}

export function SkeletonCard({ className }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'rounded-xl bg-surface border border-border p-5 space-y-4',
        className
      )}
    >
      <Skeleton className="h-40 w-full" rounded="lg" />
      <Skeleton className="h-5 w-2/3" />
      <SkeletonText lines={2} />
      <div className="flex justify-between items-center pt-2">
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-9 w-24" rounded="lg" />
      </div>
    </div>
  );
}
