import React, { useId, useState } from 'react';
import { AlertCircle, Check, ChevronDown, Eye, EyeOff } from 'lucide-react';
import { cn } from '../../lib/cn';

const BASE_CONTROL_CLASSES =
  'w-full rounded-lg bg-night-forest/80 border text-warm-paper placeholder:text-text-muted/80 ' +
  'transition-colors duration-150 motion-reduce:transition-none ' +
  'focus:outline-none focus:ring-2 focus:ring-focus-ring/70 focus:border-trail-lime ' +
  'disabled:opacity-50 disabled:cursor-not-allowed';

const CONTROL_ERROR_CLASSES =
  'border-danger focus:ring-danger/70 focus:border-danger';

const CONTROL_VALID_CLASSES =
  'border-border hover:border-border-strong';

/**
 * Shared accessible form label.
 */
export function FormLabel({
  htmlFor,
  required = false,
  optional = false,
  className,
  children,
}) {
  if (!children) return null;

  return (
    <label
      htmlFor={htmlFor}
      className={cn(
        'block text-sm font-medium text-text-secondary mb-2',
        className
      )}
    >
      <span>{children}</span>
      {required && (
        <span className="text-red-400 ml-1" aria-hidden="true">
          *
        </span>
      )}
      {optional && (
        <span className="text-text-muted text-xs font-normal ml-1.5">
          (Optional)
        </span>
      )}
    </label>
  );
}

/**
 * Shared validation error message compatible with Formik/Yup errors.
 */
export function FormError({ id, error, className }) {
  if (!error) return null;

  return (
    <p
      id={id}
      role="alert"
      className={cn(
        'mt-1.5 text-xs sm:text-sm text-red-400 flex items-start gap-1.5 leading-snug',
        className
      )}
    >
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
      <span>{error}</span>
    </p>
  );
}

/**
 * Helper wrapper pairing label, control, hint, and validation error.
 * Works directly with Formik (`formik` prop or `error` + `touched`).
 */
export function FormField({
  id,
  name,
  label,
  required = false,
  optional = false,
  hint,
  error,
  touched,
  formik,
  className,
  children,
}) {
  const generatedId = useId();
  const fieldId = id || name || generatedId;
  const resolvedError =
    error !== undefined
      ? error
      : formik && name && formik.touched?.[name]
        ? formik.errors?.[name]
        : undefined;
  const showError = touched !== undefined ? Boolean(touched && resolvedError) : Boolean(resolvedError);
  const errorId = showError ? `${fieldId}-error` : undefined;
  const hintId = hint ? `${fieldId}-hint` : undefined;

  return (
    <div className={cn('w-full', className)}>
      {label && (
        <FormLabel htmlFor={fieldId} required={required} optional={optional}>
          {label}
        </FormLabel>
      )}
      {typeof children === 'function'
        ? children({
            id: fieldId,
            name,
            hasError: showError,
            describedBy: [hintId, errorId].filter(Boolean).join(' ') || undefined,
          })
        : children}
      {hint && !showError && (
        <p id={hintId} className="mt-1.5 text-xs text-text-muted">
          {hint}
        </p>
      )}
      {showError && <FormError id={errorId} error={resolvedError} />}
    </div>
  );
}

/**
 * Text / Email / Tel / Number / Search input.
 */
export function Input({
  id,
  type = 'text',
  error,
  hasError,
  leftIcon,
  rightElement,
  size = 'md',
  className,
  wrapperClassName,
  ref,
  ...props
}) {
  const invalid = Boolean(hasError || error);
  const sizeClasses = {
    sm: 'min-h-9 text-xs py-2',
    md: 'min-h-11 text-sm py-2.5',
    lg: 'min-h-12 text-base py-3',
  };

  return (
    <div className={cn('relative w-full', wrapperClassName)}>
      {leftIcon && (
        <span
          className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-text-muted"
          aria-hidden="true"
        >
          {leftIcon}
        </span>
      )}
      <input
        ref={ref}
        id={id}
        type={type}
        aria-invalid={invalid || undefined}
        className={cn(
          BASE_CONTROL_CLASSES,
          sizeClasses[size] || sizeClasses.md,
          leftIcon ? 'pl-10' : 'px-3.5',
          rightElement ? 'pr-11' : 'pr-3.5',
          invalid ? CONTROL_ERROR_CLASSES : CONTROL_VALID_CLASSES,
          className
        )}
        {...props}
      />
      {rightElement && (
        <div className="absolute inset-y-0 right-2 flex items-center">
          {rightElement}
        </div>
      )}
    </div>
  );
}

/**
 * Password input with accessible visibility toggle.
 */
export function PasswordInput({
  id,
  error,
  hasError,
  leftIcon,
  size = 'md',
  className,
  wrapperClassName,
  ref,
  ...props
}) {
  const [visible, setVisible] = useState(false);

  return (
    <Input
      ref={ref}
      id={id}
      type={visible ? 'text' : 'password'}
      error={error}
      hasError={hasError}
      leftIcon={leftIcon}
      size={size}
      className={className}
      wrapperClassName={wrapperClassName}
      rightElement={
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="p-2 rounded-md text-text-muted hover:text-warm-paper hover:bg-forest-700/70 transition-colors cursor-pointer"
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      }
      {...props}
    />
  );
}

/**
 * Multi-line textarea with optional character counter.
 */
export function Textarea({
  id,
  rows = 4,
  error,
  hasError,
  maxLength,
  showCount = false,
  value,
  className,
  ref,
  ...props
}) {
  const invalid = Boolean(hasError || error);
  const length = typeof value === 'string' ? value.length : 0;

  return (
    <div className="w-full">
      <textarea
        ref={ref}
        id={id}
        rows={rows}
        maxLength={maxLength}
        value={value}
        aria-invalid={invalid || undefined}
        className={cn(
          BASE_CONTROL_CLASSES,
          'px-3.5 py-2.5 text-sm leading-relaxed resize-y min-h-[6rem]',
          invalid ? CONTROL_ERROR_CLASSES : CONTROL_VALID_CLASSES,
          className
        )}
        {...props}
      />
      {showCount && maxLength && (
        <div className="mt-1 flex justify-end">
          <span
            className={cn(
              'text-xs tabular-nums',
              length >= maxLength * 0.9 ? 'text-campfire' : 'text-text-muted'
            )}
          >
            {length}/{maxLength}
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * Styled native select control with custom chevron icon.
 */
export function Select({
  id,
  options,
  placeholder,
  error,
  hasError,
  size = 'md',
  className,
  wrapperClassName,
  children,
  ref,
  ...props
}) {
  const invalid = Boolean(hasError || error);
  const sizeClasses = {
    sm: 'min-h-9 text-xs py-2',
    md: 'min-h-11 text-sm py-2.5',
    lg: 'min-h-12 text-base py-3',
  };

  return (
    <div className={cn('relative w-full', wrapperClassName)}>
      <select
        ref={ref}
        id={id}
        aria-invalid={invalid || undefined}
        className={cn(
          BASE_CONTROL_CLASSES,
          'appearance-none pl-3.5 pr-10 cursor-pointer',
          sizeClasses[size] || sizeClasses.md,
          invalid ? CONTROL_ERROR_CLASSES : CONTROL_VALID_CLASSES,
          className
        )}
        {...props}
      >
        {placeholder && (
          <option value="" disabled={props.required}>
            {placeholder}
          </option>
        )}
        {options
          ? options.map((opt) => (
              <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                {opt.label}
              </option>
            ))
          : children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted"
        aria-hidden="true"
      />
    </div>
  );
}

/**
 * Accessible checkbox control compatible with Formik.
 */
export function Checkbox({
  id,
  name,
  label,
  description,
  checked = false,
  disabled = false,
  error,
  hasError,
  onChange,
  onBlur,
  className,
  ...props
}) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const invalid = Boolean(hasError || error);

  return (
    <div className={cn('flex flex-col', className)}>
      <label
        htmlFor={inputId}
        className={cn(
          'inline-flex items-start gap-3 select-none',
          disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
        )}
      >
        <span className="relative flex items-center justify-center mt-0.5 shrink-0">
          <input
            id={inputId}
            name={name}
            type="checkbox"
            checked={checked}
            disabled={disabled}
            onChange={onChange}
            onBlur={onBlur}
            aria-invalid={invalid || undefined}
            className="peer sr-only"
            {...props}
          />
          <span
            className={cn(
              'w-5 h-5 rounded-md border flex items-center justify-center transition-colors',
              'peer-focus-visible:outline-2 peer-focus-visible:outline-focus-ring peer-focus-visible:outline-offset-2',
              checked
                ? 'bg-trail-lime border-trail-lime text-night-forest'
                : invalid
                  ? 'bg-night-forest border-danger'
                  : 'bg-night-forest border-border-strong peer-hover:border-trail-lime/70'
            )}
            aria-hidden="true"
          >
            {checked && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
          </span>
        </span>
        {(label || description) && (
          <span className="flex flex-col">
            {label && (
              <span className="text-sm font-medium text-text-primary leading-snug">
                {label}
              </span>
            )}
            {description && (
              <span className="text-xs text-text-muted mt-0.5 leading-relaxed">
                {description}
              </span>
            )}
          </span>
        )}
      </label>
      {error && <FormError error={error} />}
    </div>
  );
}

/**
 * Accessible radio button compatible with Formik.
 */
export function Radio({
  id,
  name,
  value,
  label,
  description,
  checked = false,
  disabled = false,
  hasError = false,
  onChange,
  onBlur,
  className,
  ...props
}) {
  const generatedId = useId();
  const inputId = id || generatedId;

  return (
    <label
      htmlFor={inputId}
      className={cn(
        'inline-flex items-start gap-3 select-none',
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
        className
      )}
    >
      <span className="relative flex items-center justify-center mt-0.5 shrink-0">
        <input
          id={inputId}
          name={name}
          type="radio"
          value={value}
          checked={checked}
          disabled={disabled}
          onChange={onChange}
          onBlur={onBlur}
          className="peer sr-only"
          {...props}
        />
        <span
          className={cn(
            'w-5 h-5 rounded-full border flex items-center justify-center transition-colors',
            'peer-focus-visible:outline-2 peer-focus-visible:outline-focus-ring peer-focus-visible:outline-offset-2',
            checked
              ? 'border-trail-lime bg-night-forest'
              : hasError
                ? 'border-danger bg-night-forest'
                : 'border-border-strong bg-night-forest peer-hover:border-trail-lime/70'
          )}
          aria-hidden="true"
        >
          {checked && <span className="w-2.5 h-2.5 rounded-full bg-trail-lime" />}
        </span>
      </span>
      {(label || description) && (
        <span className="flex flex-col">
          {label && (
            <span className="text-sm font-medium text-text-primary leading-snug">
              {label}
            </span>
          )}
          {description && (
            <span className="text-xs text-text-muted mt-0.5 leading-relaxed">
              {description}
            </span>
          )}
        </span>
      )}
    </label>
  );
}

/**
 * Accessible radio group fieldset compatible with Formik/Yup.
 */
export function RadioGroup({
  legend,
  name,
  options = [],
  value,
  onChange,
  onBlur,
  error,
  orientation = 'vertical',
  className,
}) {
  return (
    <fieldset className={cn('space-y-2', className)}>
      {legend && (
        <legend className="text-sm font-medium text-text-secondary mb-2">
          {legend}
        </legend>
      )}
      <div
        className={cn(
          'flex gap-3',
          orientation === 'horizontal' ? 'flex-row flex-wrap gap-5' : 'flex-col'
        )}
      >
        {options.map((opt) => (
          <Radio
            key={opt.value}
            name={name}
            value={opt.value}
            label={opt.label}
            description={opt.description}
            disabled={opt.disabled}
            checked={value === opt.value}
            hasError={Boolean(error)}
            onChange={onChange}
            onBlur={onBlur}
          />
        ))}
      </div>
      {error && <FormError error={error} />}
    </fieldset>
  );
}
