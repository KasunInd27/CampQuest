import React, { useId, useState } from 'react';
import { cn } from '../../lib/cn';

const PLACEMENT_CLASSES = {
  top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
  bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
  left: 'right-full top-1/2 -translate-y-1/2 mr-2',
  right: 'left-full top-1/2 -translate-y-1/2 ml-2',
};

/**
 * Accessible tooltip triggered by hover and keyboard focus, dismissible via Escape.
 */
export function Tooltip({
  content,
  placement = 'top',
  children,
  className,
}) {
  const [visible, setVisible] = useState(false);
  const tooltipId = useId();

  if (!content) return children;

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      setVisible(false);
    }
  };

  return (
    <span
      className={cn('relative inline-flex items-center', className)}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
      onKeyDown={handleKeyDown}
    >
      <span aria-describedby={visible ? tooltipId : undefined} className="inline-flex">
        {children}
      </span>
      {visible && (
        <span
          id={tooltipId}
          role="tooltip"
          className={cn(
            'pointer-events-none absolute z-[var(--cq-z-tooltip)] whitespace-nowrap',
            'rounded-md bg-forest-700 border border-border-strong px-2.5 py-1.5',
            'text-xs font-medium text-warm-paper shadow-[var(--shadow-md)]',
            PLACEMENT_CLASSES[placement] || PLACEMENT_CLASSES.top
          )}
        >
          {content}
        </span>
      )}
    </span>
  );
}
