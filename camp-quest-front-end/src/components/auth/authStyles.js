import { cn } from '../../lib/cn';

/**
 * Class builders for controls placed on the Warm Paper authentication card.
 * Kept separate from the dark-surface FormControls so auth styling cannot leak
 * into account/admin forms.
 */

export const authLinkClass =
  'font-semibold text-moss underline-offset-4 decoration-moss/40 hover:underline hover:text-night-forest ' +
  'rounded-sm transition-colors duration-150';

export function authInputClass({ invalid = false, hasIcon = false, hasTrailing = false } = {}) {
  return cn(
    'block w-full h-12 rounded-lg border bg-white text-night-forest',
    // 16px on phones prevents iOS zoom-on-focus; slightly tighter on larger screens
    'text-base sm:text-[15px] placeholder:text-paper-subtle',
    'transition-[border-color,box-shadow] duration-150 motion-reduce:transition-none',
    'focus:outline-none focus:ring-4',
    // Keep autofilled fields white instead of the browser's tinted background
    'autofill:shadow-[inset_0_0_0_1000px_#fff] autofill:[-webkit-text-fill-color:#0E1512]',
    'disabled:cursor-not-allowed disabled:bg-mist disabled:text-paper-subtle disabled:border-mist-300',
    invalid
      ? 'border-red-600 focus:border-red-600 focus:ring-red-500/15'
      : 'border-paper-field-border hover:border-forest-600 focus:border-moss focus:ring-trail-lime/30',
    hasIcon ? 'pl-11' : 'pl-3.5',
    hasTrailing ? 'pr-12' : 'pr-3.5'
  );
}
