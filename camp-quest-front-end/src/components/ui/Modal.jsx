import React from 'react';
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
} from '@headlessui/react';
import { X } from 'lucide-react';
import { cn } from '../../lib/cn';

const SIZE_CLASSES = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
  '2xl': 'max-w-4xl',
};

/**
 * Accessible modal dialog with focus trapping, backdrop dismiss, and Escape support.
 */
export function Modal({
  open,
  onClose,
  size = 'md',
  className,
  children,
}) {
  return (
    <Dialog open={open} onClose={onClose} className="relative z-[var(--cq-z-modal)]">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity duration-200 motion-reduce:transition-none data-[closed]:opacity-0"
      />
      <div className="fixed inset-0 overflow-y-auto p-4 sm:p-6">
        <div className="flex min-h-full items-center justify-center">
          <DialogPanel
            transition
            className={cn(
              'w-full rounded-2xl bg-surface border border-border-strong text-text-primary shadow-[var(--shadow-xl)]',
              'transition duration-200 ease-out motion-reduce:transition-none data-[closed]:opacity-0 data-[closed]:scale-95',
              SIZE_CLASSES[size] || SIZE_CLASSES.md,
              className
            )}
          >
            {children}
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}

export function ModalHeader({
  title,
  description,
  icon,
  onClose,
  className,
  children,
}) {
  return (
    <div
      className={cn(
        'flex items-start justify-between gap-4 px-5 pt-5 pb-4 sm:px-6 sm:pt-6 border-b border-border',
        className
      )}
    >
      <div className="flex items-start gap-3 min-w-0">
        {icon && <div className="shrink-0">{icon}</div>}
        <div className="min-w-0">
          {title && (
            <DialogTitle className="cq-heading-3 text-warm-paper">
              {title}
            </DialogTitle>
          )}
          {description && (
            <p className="cq-body-sm mt-1">{description}</p>
          )}
          {children}
        </div>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="p-2 -mr-2 -mt-1 rounded-lg text-text-muted hover:text-warm-paper hover:bg-forest-700 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}

export function ModalBody({ className, children }) {
  return <div className={cn('p-5 sm:p-6', className)}>{children}</div>;
}

export function ModalFooter({ className, children }) {
  return (
    <div
      className={cn(
        'flex flex-col-reverse sm:flex-row sm:justify-end gap-3 px-5 pb-5 pt-4 sm:px-6 sm:pb-6 border-t border-border',
        className
      )}
    >
      {children}
    </div>
  );
}
