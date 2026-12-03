import React from 'react';
import { cn } from '../../lib/cn';
import { Spinner } from './Spinner';

const VARIANT_CLASSES = {
  primary:
    'bg-primary text-primary-foreground border border-transparent hover:bg-primary-hover shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-glow-lime)] active:scale-[0.98]',
  secondary:
    'bg-secondary text-secondary-foreground border border-border hover:bg-secondary-hover hover:border-border-strong active:scale-[0.98]',
  outline:
    'bg-transparent text-trail-lime border border-trail-lime/70 hover:bg-trail-lime/10 hover:border-trail-lime active:scale-[0.98]',
  ghost:
    'bg-transparent text-text-secondary border border-transparent hover:bg-forest-700/80 hover:text-warm-paper active:scale-[0.98]',
  danger:
    'bg-danger text-white border border-transparent hover:bg-danger-hover shadow-[var(--shadow-sm)] active:scale-[0.98]',
};

const SIZE_CLASSES = {
  sm: 'min-h-9 px-3 py-1.5 text-xs gap-1.5 rounded-md',
  md: 'min-h-11 px-4 py-2.5 text-sm gap-2 rounded-lg',
  lg: 'min-h-12 px-6 py-3 text-base gap-2.5 rounded-lg',
};

/**
 * Shared Basecamp button supporting primary, secondary, outline, ghost, danger,
 * loading, and disabled states. Can render as a Link or anchor via `as`.
 */
export function Button({
  as: Component = 'button',
  type = 'button',
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  className,
  children,
  ...props
}) {
  const isDisabled = disabled || loading;
  const isNativeButton = Component === 'button';

  return (
    <Component
      {...(isNativeButton ? { type, disabled: isDisabled } : {})}
      aria-busy={loading || undefined}
      aria-disabled={!isNativeButton && isDisabled ? true : undefined}
      className={cn(
        'inline-flex items-center justify-center font-semibold leading-none whitespace-nowrap select-none',
        'transition-all duration-200 ease-out motion-reduce:transition-none motion-reduce:active:scale-100',
        'focus-visible:outline-2 focus-visible:outline-focus-ring focus-visible:outline-offset-2',
        'disabled:opacity-50 disabled:pointer-events-none cursor-pointer',
        !isNativeButton && isDisabled && 'opacity-50 pointer-events-none',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        fullWidth && 'w-full',
        className
      )}
      {...props}
    >
      {loading ? (
        <Spinner
          size="sm"
          tone={variant === 'primary' ? 'dark' : 'current'}
          label="Submitting"
        />
      ) : (
        leftIcon && <span className="inline-flex shrink-0" aria-hidden="true">{leftIcon}</span>
      )}
      {children && <span>{children}</span>}
      {!loading && rightIcon && (
        <span className="inline-flex shrink-0" aria-hidden="true">{rightIcon}</span>
      )}
    </Component>
  );
}
