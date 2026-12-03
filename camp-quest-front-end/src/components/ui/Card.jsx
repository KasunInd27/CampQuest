import React from 'react';
import { cn } from '../../lib/cn';

const VARIANT_CLASSES = {
  default: 'bg-surface border border-border text-text-primary shadow-[var(--shadow-sm)]',
  elevated: 'bg-surface-elevated border border-border-strong/70 text-text-primary shadow-[var(--shadow-md)]',
  outlined: 'bg-night-forest/70 border border-border text-text-primary',
  interactive:
    'bg-surface border border-border text-text-primary shadow-[var(--shadow-sm)] transition-all duration-200 hover:border-trail-lime/60 hover:shadow-[var(--shadow-md)]',
  paper: 'cq-surface-paper border border-mist-300 shadow-[var(--shadow-sm)]',
};

const PADDING_CLASSES = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

export function Card({
  variant = 'default',
  padding = 'none',
  className,
  children,
  ...props
}) {
  return (
    <div
      className={cn(
        'rounded-xl',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.default,
        PADDING_CLASSES[padding] || '',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className, children, ...props }) {
  return (
    <div
      className={cn('px-5 pt-5 pb-3 sm:px-6 sm:pt-6 border-b border-border/70', className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardTitle({ as = 'h3', className, children, ...props }) {
  const Tag = as;
  return (
    <Tag className={cn('cq-heading-4 text-text-primary', className)} {...props}>
      {children}
    </Tag>
  );
}

export function CardDescription({ className, children, ...props }) {
  return (
    <p className={cn('cq-body-sm mt-1', className)} {...props}>
      {children}
    </p>
  );
}

export function CardContent({ className, children, ...props }) {
  return (
    <div className={cn('p-5 sm:p-6', className)} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ className, children, ...props }) {
  return (
    <div
      className={cn(
        'px-5 py-4 sm:px-6 border-t border-border/70 flex flex-wrap items-center justify-between gap-3',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
