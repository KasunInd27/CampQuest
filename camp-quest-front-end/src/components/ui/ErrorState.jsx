import React from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Button } from './Button';

/**
 * Consistent error state panel with optional retry action.
 */
export function ErrorState({
  title = 'Something went wrong',
  message = 'We could not load this content right now. Please try again.',
  onRetry,
  retryLabel = 'Try Again',
  className,
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center text-center rounded-2xl',
        'bg-surface border border-danger/35 px-6 py-10',
        className
      )}
    >
      <div
        className="w-12 h-12 rounded-xl bg-danger/15 text-red-400 flex items-center justify-center mb-4"
        aria-hidden="true"
      >
        <AlertCircle className="w-6 h-6" />
      </div>
      <h3 className="cq-heading-4 text-warm-paper">{title}</h3>
      {message && <p className="cq-body-sm max-w-md mt-2">{message}</p>}
      {onRetry && (
        <Button
          variant="primary"
          size="md"
          onClick={onRetry}
          leftIcon={<RotateCcw className="w-4 h-4" />}
          className="mt-5"
        >
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
