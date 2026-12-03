import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { cn } from '../../lib/cn';

const VARIANT_CONFIG = {
  info: {
    container: 'bg-sky/10 border-sky/30 text-warm-paper',
    iconColor: 'text-sky',
    titleColor: 'text-sky',
    Icon: Info,
    role: 'status',
  },
  success: {
    container: 'bg-brand-600/15 border-trail-lime/35 text-warm-paper',
    iconColor: 'text-trail-lime',
    titleColor: 'text-trail-lime',
    Icon: CheckCircle2,
    role: 'status',
  },
  warning: {
    container: 'bg-campfire/12 border-campfire/35 text-warm-paper',
    iconColor: 'text-campfire',
    titleColor: 'text-campfire',
    Icon: AlertTriangle,
    role: 'alert',
  },
  danger: {
    container: 'bg-danger/12 border-danger/35 text-warm-paper',
    iconColor: 'text-red-400',
    titleColor: 'text-red-300',
    Icon: AlertCircle,
    role: 'alert',
  },
};

/**
 * Contextual feedback alert banner.
 */
export function Alert({
  variant = 'info',
  title,
  children,
  icon: CustomIcon,
  onClose,
  className,
}) {
  const config = VARIANT_CONFIG[variant] || VARIANT_CONFIG.info;
  const IconComponent = CustomIcon || config.Icon;

  return (
    <div
      role={config.role}
      className={cn(
        'flex items-start gap-3 rounded-xl border p-4 text-sm',
        config.container,
        className
      )}
    >
      <IconComponent className={cn('w-5 h-5 shrink-0 mt-0.5', config.iconColor)} aria-hidden="true" />
      <div className="flex-1 min-w-0">
        {title && (
          <p className={cn('font-semibold mb-1 leading-snug', config.titleColor)}>
            {title}
          </p>
        )}
        {children && <div className="text-text-secondary leading-relaxed">{children}</div>}
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss alert"
          className="p-1.5 -m-1 rounded-lg text-text-muted hover:text-warm-paper hover:bg-forest-700/60 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
