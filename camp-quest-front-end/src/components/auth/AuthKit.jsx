import React, { useId } from 'react';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { cn } from '../../lib/cn';
import { BrandLogo, Button } from '../ui';
import { authInputClass } from './authStyles';

/**
 * Page shell shared by Login, Register, Forgot Password, Verify OTP and
 * Reset Password: emblem, Warm Paper card, heading, optional card footer and
 * an optional slot below the card.
 */
export function AuthShell({ title, description, footer, below, children }) {
  const headingId = useId();

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-6">
          <BrandLogo to="/" presentation="auth" />
        </div>

        <section
          aria-labelledby={headingId}
          className="cq-auth-card bg-warm-paper text-night-forest rounded-2xl border border-mist-300/80 shadow-[var(--shadow-lg)] px-5 py-7 sm:px-8 sm:py-8"
        >
          <header className="text-center mb-6">
            <h1
              id={headingId}
              className="text-[1.375rem] sm:text-2xl font-bold leading-tight tracking-tight text-night-forest"
            >
              {title}
            </h1>
            {description && (
              <div className="mt-2 text-sm leading-relaxed text-paper-muted">
                {description}
              </div>
            )}
          </header>

          {children}

          {footer && (
            <div className="mt-6 pt-5 border-t border-mist-300 text-center text-sm text-paper-muted">
              {footer}
            </div>
          )}
        </section>

        {below}
      </div>
    </div>
  );
}

/**
 * Labelled text-style input for the auth card. Label sits above the field so it
 * never overlaps the border or the entered value. Extra content (hints,
 * strength meters) can be passed as children and renders under the field.
 */
export function AuthField({
  id,
  label,
  icon: Icon,
  error,
  trailing,
  className,
  children,
  ...inputProps
}) {
  const invalid = Boolean(error);
  const errorId = `${id}-error`;

  return (
    <div className={className}>
      <label htmlFor={id} className="block mb-1.5 text-sm font-medium text-forest-700">
        {label}
      </label>
      <div className="group relative">
        {Icon && (
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute inset-y-0 left-0 flex w-11 items-center justify-center transition-colors duration-150',
              invalid ? 'text-red-600' : 'text-paper-subtle group-focus-within:text-moss'
            )}
          >
            <Icon className="w-[18px] h-[18px]" />
          </span>
        )}
        <input
          id={id}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          className={authInputClass({ invalid, hasIcon: Boolean(Icon), hasTrailing: Boolean(trailing) })}
          {...inputProps}
        />
        {trailing && (
          <div className="absolute inset-y-0 right-1 flex items-center">{trailing}</div>
        )}
      </div>
      {invalid && <AuthFieldError id={errorId}>{error}</AuthFieldError>}
      {children}
    </div>
  );
}

/** `spacing` replaces the default top margin (cn() does not dedupe classes). */
export function AuthFieldError({ id, spacing = 'mt-1.5', children }) {
  return (
    <p
      id={id}
      className={cn('flex items-start gap-1.5 text-[13px] leading-snug text-red-700', spacing)}
    >
      <AlertCircle className="w-3.5 h-3.5 mt-[3px] shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/**
 * Show/hide button rendered inside a password field. Keyboard reachable.
 */
export function PasswordToggle({ visible, onToggle, controls }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={visible ? 'Hide password' : 'Show password'}
      aria-pressed={visible}
      aria-controls={controls}
      className="inline-flex h-10 w-10 items-center justify-center rounded-md text-paper-subtle hover:text-night-forest hover:bg-mist transition-colors duration-150 cursor-pointer"
    >
      {visible ? (
        <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" />
      ) : (
        <Eye className="w-[18px] h-[18px]" aria-hidden="true" />
      )}
    </button>
  );
}

/**
 * Native checkbox (light color-scheme + Moss accent) with a 44px tall hit area.
 */
export function AuthCheckbox({ id, invalid = false, describedBy, className, children, ...inputProps }) {
  return (
    <label
      htmlFor={id}
      className={cn(
        'inline-flex items-start gap-2.5 min-h-11 py-2.5 cursor-pointer select-none text-sm leading-snug text-paper-muted',
        className
      )}
    >
      <input
        id={id}
        type="checkbox"
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={cn(
          'mt-px h-[18px] w-[18px] shrink-0 cursor-pointer rounded accent-moss',
          invalid && 'outline-2 outline-offset-1 outline-red-600'
        )}
        {...inputProps}
      />
      <span>{children}</span>
    </label>
  );
}

/**
 * Form-level error banner.
 */
export function AuthAlert({ title, children }) {
  return (
    <div
      role="alert"
      className="mb-5 flex gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
    >
      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" aria-hidden="true" />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && 'mt-0.5', 'text-red-700')}>{children}</div>}
      </div>
    </div>
  );
}

export function AuthDivider({ children }) {
  return (
    <div className="flex items-center gap-3 my-5 text-xs font-medium text-paper-muted">
      <span className="h-px flex-1 bg-mist-300" aria-hidden="true" />
      <span>{children}</span>
      <span className="h-px flex-1 bg-mist-300" aria-hidden="true" />
    </div>
  );
}

/**
 * Full-width primary submit button using the shared Basecamp Button. The
 * caller keeps control of `loading` / `disabled` exactly as before.
 */
export function AuthSubmitButton({ loading, disabled, loadingText, children, rightIcon }) {
  return (
    <Button
      type="submit"
      variant="primary"
      size="lg"
      fullWidth
      loading={loading}
      disabled={disabled}
      rightIcon={rightIcon}
    >
      {loading ? loadingText : children}
    </Button>
  );
}
