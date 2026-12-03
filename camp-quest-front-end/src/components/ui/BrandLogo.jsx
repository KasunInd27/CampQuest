import React from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/cn';
import fullEmblemSrc from '../../assets/brand/campquest-emblem-full.png';

const SIZE_PRESETS = {
  sm: {
    emblem: 'w-11 h-11',
    text: 'text-lg',
    sub: 'text-[11px]',
    gap: 'gap-2.5',
  },
  md: {
    emblem: 'w-14 h-14',
    text: 'text-xl sm:text-[1.45rem]',
    sub: 'text-xs',
    gap: 'gap-3',
  },
  admin: {
    emblem: 'w-11 h-11 sm:w-12 sm:h-12',
    text: 'text-lg',
    sub: 'text-[11px]',
    gap: 'gap-2.5',
  },
  navbar: {
    emblem: 'w-[52px] h-[52px] lg:w-[58px] lg:h-[58px]',
    text: 'text-[1.35rem] sm:text-2xl',
    sub: 'text-xs',
    gap: 'gap-3 sm:gap-3.5',
  },
  footer: {
    emblem: 'w-[88px] h-[88px] sm:w-24 sm:h-24',
    text: 'text-2xl',
    sub: 'text-xs',
    gap: 'gap-3.5',
  },
  auth: {
    emblem: 'w-24 h-24 sm:w-[120px] sm:h-[120px]',
    text: 'text-2xl',
    sub: 'text-xs',
    gap: 'gap-3',
  },
  lg: {
    emblem: 'w-24 h-24 sm:w-28 sm:h-28',
    text: 'text-2xl',
    sub: 'text-xs',
    gap: 'gap-3',
  },
  xl: {
    emblem: 'w-32 h-32 sm:w-36 sm:h-36',
    text: 'text-2xl sm:text-3xl',
    sub: 'text-sm',
    gap: 'gap-3.5',
  },
  '2xl': {
    emblem: 'w-40 h-40 sm:w-44 sm:h-44',
    text: 'text-3xl',
    sub: 'text-sm',
    gap: 'gap-4',
  },
};

const PRESENTATION_DEFAULTS = {
  lockup: { size: 'md', orientation: 'horizontal', showWordmark: true },
  emblem: { size: 'lg', orientation: 'stacked', showWordmark: false },
  navbar: { size: 'navbar', orientation: 'horizontal', showWordmark: true },
  auth: { size: 'auth', orientation: 'stacked', showWordmark: false },
  footer: { size: 'footer', orientation: 'horizontal', showWordmark: true },
  admin: { size: 'admin', orientation: 'horizontal', showWordmark: true },
};

/**
 * Central CampQuest brand identity component.
 * Preserves the exact original circular CampQuest emblem paired with a unified
 * Basecamp wordmark across navbar, authentication, footer, and admin surfaces.
 */
export function BrandLogo({
  to = '/',
  presentation = 'lockup',
  size,
  surface = 'dark',
  orientation,
  showWordmark,
  subtitle,
  alt,
  className,
  onClick,
}) {
  const preset = PRESENTATION_DEFAULTS[presentation] || PRESENTATION_DEFAULTS.lockup;
  const resolvedSize = size || preset.size;
  const resolvedOrientation = orientation || preset.orientation;
  const resolvedShowWordmark =
    showWordmark !== undefined ? showWordmark : preset.showWordmark;

  const isStacked = resolvedOrientation === 'stacked';
  const s = SIZE_PRESETS[resolvedSize] || SIZE_PRESETS.md;

  // Em dash written as an escape so the source stays pure ASCII and cannot be
  // mis-decoded by tools that assume a legacy code page.
  const defaultAlt = 'CampQuest Est. 2020 — Explore With Us circular emblem';
  const resolvedAlt =
    alt !== undefined ? alt : resolvedShowWordmark ? '' : defaultAlt;

  const primaryWordClass =
    surface === 'light' ? 'text-moss' : 'text-trail-lime';
  const secondaryWordClass =
    surface === 'light' ? 'text-night-forest' : 'text-warm-paper';
  const subtitleClass =
    surface === 'light' ? 'text-forest-700' : 'text-text-muted';

  const content = (
    <span
      className={cn(
        'inline-flex items-center select-none',
        isStacked ? 'flex-col text-center' : 'flex-row',
        s.gap,
        className
      )}
    >
      <span
        className={cn(
          'inline-flex items-center justify-center shrink-0 aspect-square',
          s.emblem
        )}
      >
        <img
          src={fullEmblemSrc}
          alt={resolvedAlt}
          className="w-full h-full object-contain block"
          decoding="async"
        />
      </span>

      {resolvedShowWordmark && (
        <span
          className={cn(
            'flex flex-col leading-none',
            isStacked ? 'items-center' : 'items-start'
          )}
        >
          <span
            className={cn(
              'inline-flex items-baseline font-bold tracking-[-0.025em] leading-none',
              s.text
            )}
          >
            <span className={primaryWordClass}>Camp</span>
            <span className={secondaryWordClass}>Quest</span>
          </span>
          {subtitle && (
            <span
              className={cn(
                'font-medium tracking-wide mt-1',
                subtitleClass,
                s.sub
              )}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );

  if (!to) {
    return content;
  }

  return (
    <Link
      to={to}
      onClick={onClick}
      className="inline-flex items-center rounded-xl focus-visible:outline-2 focus-visible:outline-focus-ring focus-visible:outline-offset-2"
      aria-label={subtitle ? `CampQuest ${subtitle}` : 'CampQuest Home'}
    >
      {content}
    </Link>
  );
}
