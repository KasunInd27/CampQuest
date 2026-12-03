import React from 'react';
import { Inbox } from 'lucide-react';
import { cn } from '../../lib/cn';

/**
 * Consistent empty state panel with optional icon and call-to-action.
 */
export function EmptyState({
  icon = Inbox,
  title = 'Nothing here yet',
  description,
  action,
  className,
}) {
  const IconComponent = icon;
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center rounded-2xl',
        'bg-surface border border-border px-6 py-12',
        className
      )}
    >
      <div
        className="w-14 h-14 rounded-2xl bg-forest-700 border border-border flex items-center justify-center text-trail-lime mb-4"
        aria-hidden="true"
      >
        <IconComponent className="w-7 h-7" />
      </div>
      <h3 className="cq-heading-3 text-warm-paper">{title}</h3>
      {description && (
        <p className="cq-body-sm max-w-md mt-2">{description}</p>
      )}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}
